# Web3 GameFi — Design Spec

**Date:** 2026-05-30
**Status:** Approved (design phase)

## Overview

A Web3 GameFi platform on Ethereum (Sepolia testnet for MVP) hosting two
two-player psychological games: **E-Card** (Kaiji-style, asymmetric) and
**Rock-Paper-Scissors** (symmetric). Players stake ETH (default 0.01, creator-
adjustable) into an escrow contract. On match end the house takes 10% of the
pot, the winner receives the remaining 90%. Modes: Human vs Human (staked),
Human vs Bot (free practice). Weekly per-game ranked ELO leaderboards and
weekly per-game ERC20 token rewards (Merkle claim).

## Tech Stack

- **Framework:** Next.js v16 (App Router), TypeScript
- **Toolchain:** Mise
- **State:** Zustand (UI/local), TanStack Query (server state + polling)
- **UI:** Radix UI + TailwindCSS, responsive/mobile-first
- **Data/Forms:** TanStack Table, TanStack Form, Zod
- **HTTP:** ky
- **DB:** Supabase (Postgres) via **Drizzle ORM** (owns migrations)
- **Chain:** Solidity contracts on Sepolia; MetaMask via wagmi/viem
- **Tests:** Contract tests only (Foundry or Hardhat). No frontend/engine tests.

## Architecture

Three layers:

```
Browser (Next.js)
  ├─ wagmi/viem → MetaMask → Sepolia contracts   (money: stake, settle, claim)
  └─ ky/TanStack Query → Next API routes          (game: moves, state, polling)
                              │
              Next.js API routes (game server + oracle)
                              ├─ Supabase Postgres (Drizzle)
                              └─ Oracle wallet → contract.settleMatch(winner)
```

### Trust model (MVP, Sepolia)
- Game logic + hidden cards live **server-side**. Clients never receive
  opponent's hidden cards/picks until simultaneous reveal.
- Chain holds only ETH. Backend **oracle wallet** signs payouts.
- Oracle-key trust is acceptable on testnet. NOT for mainnet without a
  dispute/commit-reveal upgrade.

### Decisions locked
- **Trust split:** off-chain game, on-chain money.
- **Payout auth:** backend oracle key (`settleMatch(matchId, winner)`).
- **Realtime:** polling via TanStack Query (~1.5s), turn-based fits.
- **Persistence:** Supabase Postgres + Drizzle ORM.
- **MVP scope:** core loop + ranked + token rewards + bot (all in this spec).
- **Bot:** free play only — no ETH staked, no payout, no ELO, never touches
  contracts.
- **Adjust bet:** creator can raise/lower stake while match is `OPEN` (before
  opponent joins); locked once joined.
- **Match format:** E-Card = Best-of-2 with Emperor/Slave side swap, tie →
  sudden-death game (random side). RPS = Best-of-3, symmetric, no swap.
- **Ranked:** weekly ELO, **per game**.
- **Rewards:** new ERC20, claim-based via Merkle, **per game** (`(gameType, week)`).
- **Network:** Sepolia testnet.

## Smart Contracts (Solidity, Sepolia)

### `ECardEscrow.sol` (game-agnostic escrow; `gameType` is a label)
- `createMatch(matchId, gameType)` payable — creator stakes ETH; status `OPEN`.
- `adjustStake(matchId)` payable / withdraw-diff — raise/lower while `OPEN`.
- `cancelMatch(matchId)` — creator reclaims stake while `OPEN`.
- `joinMatch(matchId)` payable — opponent stakes; `require(msg.value == stake)`;
  status `LOCKED`.
- `settleMatch(matchId, winner)` — `onlyOracle`; pays winner 90% of pot,
  `feeRecipient` 10%; status `SETTLED`.
- `refundTimeout(matchId)` — if `LOCKED` with no settle within N hours, either
  player triggers split refund (server-crash safety net).
- Events: `MatchCreated, StakeAdjusted, MatchJoined, MatchSettled, MatchRefunded`.

**Security:**
- `matchId` from backend; revert on duplicate.
- Exact-stake check on join.
- Oracle + feeRecipient set at deploy, owner-updatable.
- Reentrancy guard on payout paths; consider pull-over-push.
- Fee = 10% of total pot, integer math, remainder to winner.
- ETH stored in wei; no hardcoded 0.01.

### `RewardToken.sol` + `MerkleDistributor.sol`
- ERC20 (OpenZeppelin); mint authority = backend/owner.
- Weekly per game: compute top-N by ELO → build Merkle tree →
  `setRoot(gameType, week, root)` → mint pool.
- `claim(gameType, week, index, amount, proof)` — winner claims (pays own gas);
  double-claim prevented via bitmap.

### Tests
- Foundry/Hardhat unit tests for escrow (create/join/adjust/cancel/settle/
  refund, fee math, access control, reentrancy) and distributor (root set,
  claim, double-claim guard). No other tests.

## Data Model (Drizzle / Supabase)

- **`players`** — `wallet_address` PK, `handle`, `created_at`.
- **`matches`** — `id`, `game_type` (`ecard`|`rps`), `creator`, `opponent`,
  `stake_wei`, `status` (`open`|`locked`|`in_progress`|`settled`|`refunded`),
  `winner`, `is_bot`, `tx_create`, `tx_settle`, timestamps.
- **`match_state`** — server-authoritative state JSON (hands, current sub-game,
  side assignment, move history). Filtered per-player before send.
- **`moves`** — `match_id`, `player`, `round`, `pick`, `committed_at` (audit/replay).
- **`elo`** — `(wallet, game_type)` → rating; updated on settle.
- **`reward_epochs`** — `(game_type, week)` → `merkle_root`, `total_pool`,
  `published_at`.
- **`reward_claims`** — computed top-N per epoch (index, wallet, amount) for
  proof generation.

## Game Engines (server-side)

Shared `GameEngine` interface: `init`, `applyMove`, `isOver`, `winner`,
`serializeStateFor(player)` (strips opponent secrets until simultaneous reveal).

- **E-Card:** Best-of-2, swap Emperor/Slave between sub-games. Each sub-game per
  `docs/game-rule.md` (secret pick → reveal → Emperor-beats-Citizen ends,
  Slave-beats-Emperor ends, Citizen-vs-Citizen continues). Tie after Bo2 →
  sudden-death game, random side. Aggregate winner → `settleMatch`.
- **RPS:** Best-of-3, simultaneous reveal each round, first to 2; tie game →
  sudden-death.
- **Simultaneous reveal (both games):** server accepts both picks, reveals only
  once both submitted, or per-turn timeout auto-forfeits the staller.

## Frontend (Next.js v16 App Router)

Routes:
- `/` — **game list screen**: cards for E-Card, RPS; wallet connect in header.
- `/play/[game]` — lobby: `OPEN` match list (TanStack Table), create match
  (TanStack Form + Zod: stake), "Play vs Bot" (free). Create/adjust/cancel/join
  → MetaMask tx via wagmi.
- `/match/[id]` — game board; polls state ~1.5s via TanStack Query; per-game UI
  (E-Card hand / RPS signs); secret pick → submit → wait for reveal; shows
  stakes/pot/result/match-end + payout tx.
- `/leaderboard/[game]` — weekly ELO table; claim button if eligible
  (Merkle proof → `claim` tx).
- `/profile` — my matches, per-game ELO, claimable rewards.

State split:
- **Zustand** — UI/local: selected card, wallet UI, modals, optimistic pick.
- **TanStack Query** — server state: match list, match polling, leaderboard,
  claim eligibility; polling only on active match.
- **wagmi/viem** — chain reads/writes, tx status, MetaMask events.
- **Responsive** — Tailwind + Radix (Dialog, Tabs, Toast), mobile-first board.

## Ranked + Token Rewards Flow

- ELO updates server-side on each `settled` PvP match (bot excluded), per
  `(wallet, game_type)`.
- Weekly cron (Supabase scheduled fn or Vercel cron) per game: snapshot top-N →
  Merkle tree → `setRoot(gameType, week, root)` → mint pool.
- Frontend reads claim eligibility from backend, builds proof, user calls `claim`.

## Build Order (single MVP spec)

1. **Toolchain + scaffold** — Mise, Next.js v16, TS, Tailwind, Radix,
   Drizzle+Supabase schema, wagmi.
2. **Contracts** — `ECardEscrow` (+ tests), deploy Sepolia; `RewardToken` +
   `MerkleDistributor` (+ tests).
3. **Game engines** — `GameEngine` interface, E-Card (Bo2 swap), RPS (Bo3),
   API routes + per-player state filtering.
4. **Core loop UI** — game list, lobby, create/join/adjust (MetaMask), match
   board with polling, oracle settle → payout.
5. **Bot** — free-play engine path, no chain.
6. **Ranked** — ELO on settle, leaderboard screen.
7. **Token rewards** — weekly cron, Merkle distributor, claim UI.

## Risks / Notes

- **Oracle key = single point of trust.** Acceptable on Sepolia only. Mainnet
  promotion requires commit-reveal or optimistic-dispute upgrade.
- **Contracts move real value even on testnet patterns.** Contract tests
  required before any mainnet promotion; frontend/engine untested by choice.
- **Timeout/forfeit handling** must cover both off-chain (staller in a turn)
  and on-chain (`refundTimeout` for stuck `LOCKED` matches).
