import { pgTable, text, bigint, integer, boolean, timestamp, jsonb, primaryKey, index } from "drizzle-orm/pg-core";

export const players = pgTable("players", {
  wallet: text("wallet").primaryKey(),          // lowercased 0x address
  handle: text("handle"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const matches = pgTable("matches", {
  id: text("id").primaryKey(),                   // also the on-chain bytes32 (0x + 64 hex)
  gameType: text("game_type", { enum: ["ecard", "rps"] }).notNull(),
  creator: text("creator").notNull(),
  opponent: text("opponent"),
  stakeWei: bigint("stake_wei", { mode: "bigint" }).notNull().default(0n),
  status: text("status", {
    enum: ["open", "locked", "in_progress", "settled", "refunded"],
  }).notNull().default("open"),
  winner: text("winner"),
  isBot: boolean("is_bot").notNull().default(false),
  txCreate: text("tx_create"),
  txSettle: text("tx_settle"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => ({ statusIdx: index("matches_status_idx").on(t.gameType, t.status) }));

// server-authoritative game state; NEVER sent whole to clients
export const matchState = pgTable("match_state", {
  matchId: text("match_id").primaryKey().references(() => matches.id),
  state: jsonb("state").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const moves = pgTable("moves", {
  id: text("id").primaryKey(),                   // uuid (from crypto.randomUUID server-side)
  matchId: text("match_id").notNull().references(() => matches.id),
  player: text("player").notNull(),              // wallet
  round: integer("round").notNull(),
  pick: text("pick").notNull(),
  committedAt: timestamp("committed_at").defaultNow().notNull(),
});

export const elo = pgTable("elo", {
  wallet: text("wallet").notNull(),
  gameType: text("game_type", { enum: ["ecard", "rps"] }).notNull(),
  rating: integer("rating").notNull().default(1200),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => ({ pk: primaryKey({ columns: [t.wallet, t.gameType] }) }));

export const rewardEpochs = pgTable("reward_epochs", {
  gameType: text("game_type", { enum: ["ecard", "rps"] }).notNull(),
  week: integer("week").notNull(),
  merkleRoot: text("merkle_root").notNull(),
  totalPool: text("total_pool").notNull(),       // stored as decimal string of wei
  publishedAt: timestamp("published_at").defaultNow().notNull(),
}, (t) => ({ pk: primaryKey({ columns: [t.gameType, t.week] }) }));

export const rewardClaims = pgTable("reward_claims", {
  gameType: text("game_type", { enum: ["ecard", "rps"] }).notNull(),
  week: integer("week").notNull(),
  idx: integer("idx").notNull(),
  wallet: text("wallet").notNull(),
  amount: text("amount").notNull(),              // wei decimal string
}, (t) => ({ pk: primaryKey({ columns: [t.gameType, t.week, t.idx] }) }));
