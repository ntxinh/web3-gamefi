# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

All pnpm commands require the store flag due to a full `/home` partition:
```bash
PNPM_HOME=/home/exodia/.local/share/pnpm pnpm --store-dir /home/exodia/.local/share/pnpm/store <command>
```

| Task | Command |
|------|---------|
| Dev server | `pnpm dev` |
| Build | `pnpm build` |
| Lint | `pnpm lint` |
| Type-check | `./node_modules/.bin/tsc --noEmit` |
| DB push (needs `DATABASE_URL`) | `pnpm drizzle-kit push` |
| Contract tests | `cd contracts && mise exec -- forge test` |
| Single test | `cd contracts && mise exec -- forge test --match-test test_settlePaysWinnerAndFee -vv` |
| Compile contracts | `cd contracts && mise exec -- forge build` |
| Deploy to Sepolia | `cd contracts && mise exec -- forge script script/Deploy.s.sol --rpc-url $NEXT_PUBLIC_RPC_URL --broadcast` |
| Sanity-check engine | `./node_modules/.bin/tsx -e "<script>"` |
| Trigger rewards cron locally | `curl -X POST localhost:3000/api/cron/rewards -H "x-cron-secret: $CRON_SECRET"` |

`forge` is only on PATH via `mise exec --`; direct `forge` calls fail.

## Architecture

### Trust boundary: off-chain game, on-chain money

All game logic runs server-side (Next.js API routes + Supabase Postgres). The chain only holds ETH stakes. A server oracle wallet calls `settleMatch(matchId, winner)` on `ECardEscrow` after the game engine declares a winner.

```
Client (wagmi/viem)
    ↓ on-chain tx
ECardEscrow.sol ← oracle wallet (src/lib/oracle.ts)
                     ↑ called by API route after game ends

Client (ky)
    ↓ REST
Next.js API routes
    ↓
Drizzle ORM → Supabase Postgres
    ↓
GameEngine (pure TS, server-only)
```

### Game engine (`src/lib/games/`)

`engine.ts` defines the `GameEngine<State>` interface. `rps.ts` and `ecard.ts` implement it. `registry.ts` maps `GameType → engine`. Engines are pure functions with no side effects — `applyMove` returns a new state. `serializeStateFor(state, player)` strips the opponent's unrevealed picks before sending to clients.

### Match lifecycle

1. Client POSTs `/api/matches` → gets a `bytes32` id → sends on-chain `createMatch(id, gameType)` tx
2. Opponent sends on-chain `joinMatch(id)` tx → POSTs `/api/matches/[id]/join` → engine inits state in DB
3. Both players POST `/api/matches/[id]/move` → engine applies moves in DB; when `engine.isOver()`, `settleAndRecord` fires
4. `settleAndRecord` (`src/lib/settle.ts`): calls oracle → marks match settled → updates ELO (PvP only)

Bot matches (`/api/bot`) follow the same DB flow but skip chain txs and ELO entirely (`isBot=true`).

### Hidden state

`match_state.state` (jsonb) is **never sent whole to clients**. The route at `GET /api/matches/[id]` calls `engine.serializeStateFor(state, slot)` keyed to the requesting wallet — opponent's pending picks become booleans only.

### Contracts (`contracts/src/`)

- `ECardEscrow.sol`: escrow for both games. `FEE_BPS=1000` (10%). Status enum: `NONE→OPEN→LOCKED→SETTLED/REFUNDED`. Oracle-only `settleMatch`.
- `RewardToken.sol`: ERC20 (ECRD). Owner must mint tokens to `MerkleDistributor` after deploy.
- `MerkleDistributor.sol`: bitmap-based claim, one root per `(gameType, week)` epoch. Root immutable once set.

ABIs are exported to `src/lib/abis/` after `forge build` and imported in `src/lib/contracts.ts`.

### Weekly rewards flow

`POST /api/cron/rewards` (guarded by `x-cron-secret`): snapshots top-10 ELO per game → builds `StandardMerkleTree` → writes root on-chain via oracle → stores claim rows in DB. `GET /api/rewards/[game]/[week]` rebuilds the tree from DB rows and returns a Merkle proof for the caller.

### Environment

Key env vars (see `.env.example`):
- `DATABASE_URL` — Supabase pooler URL
- `ORACLE_PRIVATE_KEY` — server-only wallet; never expose client-side
- `NEXT_PUBLIC_RPC_URL` — Sepolia RPC
- `NEXT_PUBLIC_ESCROW_ADDRESS` / `NEXT_PUBLIC_REWARD_TOKEN_ADDRESS` / `NEXT_PUBLIC_DISTRIBUTOR_ADDRESS` — set after deploy
- `CRON_SECRET` — guards `/api/cron/*` and `/api/matches/[id]/settle`

### Known gaps (MVP)

- No DB transactions on move→settle: concurrent requests can double-settle (mitigated by status guard in `settleAndRecord`)
- Orphan `open` rows if create-tx fails (manual prune)
- Board score labels are from creator POV; opponent sees them reversed
- Vercel cron sends GET; `/api/cron/rewards` expects POST — trigger manually or via proxy
