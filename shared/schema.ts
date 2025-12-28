import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth schema
export * from "./models/auth";

// Supported cryptocurrencies
export const SUPPORTED_CURRENCIES = ["BTC", "ETH", "USDT", "LTC", "TRX"] as const;
export type SupportedCurrency = typeof SUPPORTED_CURRENCIES[number];

// Currency balances type for wallet
export const currencyBalancesSchema = z.record(z.string(), z.number());
export type CurrencyBalances = z.infer<typeof currencyBalancesSchema>;

export const wallets = pgTable("wallets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  visitorId: text("visitor_id").notNull().unique(),
  walletAddress: text("wallet_address"), // Legacy EVM wallet address
  // Single USD balance (all deposits converted to USD for simplicity)
  balance: integer("balance").notNull().default(0),
  pendingBalance: integer("pending_balance").notNull().default(0),
  // Multi-currency balances stored as JSON { BTC: 0.001, ETH: 0.5, etc }
  cryptoBalances: jsonb("crypto_balances").$type<CurrencyBalances>().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertWalletSchema = createInsertSchema(wallets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type Wallet = typeof wallets.$inferSelect;

// Deposit addresses - stores CoinRemitter generated addresses for each user/currency
export const depositAddresses = pgTable("deposit_addresses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletId: varchar("wallet_id").notNull(),
  currency: text("currency").notNull(), // BTC, ETH, USDT, etc
  address: text("address").notNull(),
  label: text("label"),
  coinremitterId: text("coinremitter_id"), // ID from CoinRemitter
  qrCodeUrl: text("qr_code_url"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDepositAddressSchema = createInsertSchema(depositAddresses).omit({
  id: true,
  createdAt: true,
});

export type InsertDepositAddress = z.infer<typeof insertDepositAddressSchema>;
export type DepositAddress = typeof depositAddresses.$inferSelect;

export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletId: varchar("wallet_id").notNull(),
  type: text("type").notNull(), // deposit, withdrawal, purchase, refund, sale
  amount: integer("amount").notNull(), // Amount in cents (USD)
  cryptoAmount: text("crypto_amount"), // Amount in crypto (e.g., "0.001")
  currency: text("currency"), // BTC, ETH, USDT, etc
  description: text("description"),
  stripeSessionId: text("stripe_session_id"), // Legacy Stripe checkout session
  coinremitterId: text("coinremitter_id"), // Transaction ID from CoinRemitter
  txHash: text("tx_hash"), // Blockchain transaction hash
  chain: text("chain"), // Legacy chain field (polygon, base, etc)
  fromAddress: text("from_address"),
  toAddress: text("to_address"),
  status: text("status").notNull().default("pending"), // pending, confirmed, failed
  confirmations: integer("confirmations").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  createdAt: true,
});

export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactions.$inferSelect;

export const waitlist = pgTable("waitlist", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
});

export const insertWaitlistSchema = createInsertSchema(waitlist).omit({
  id: true,
  joinedAt: true,
}).extend({
  email: z.string().email("Please enter a valid email address").trim().toLowerCase(),
});

export type InsertWaitlist = z.infer<typeof insertWaitlistSchema>;
export type Waitlist = typeof waitlist.$inferSelect;

// Orders table for bet slip purchases
export const orders = pgTable("orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  buyerId: varchar("buyer_id").notNull(),
  sellerId: varchar("seller_id").notNull(),
  slipId: varchar("slip_id").notNull(),
  amount: integer("amount").notNull(),
  cryptoCurrency: text("crypto_currency"),
  cryptoAmount: text("crypto_amount"),
  status: text("status").notNull().default("pending"), // pending, settled
  result: text("result"), // won, lost, void
  createdAt: timestamp("created_at").notNull().defaultNow(),
  settledAt: timestamp("settled_at"),
  // Settlement audit fields
  evaluatedAt: timestamp("evaluated_at"), // When the system evaluated the outcome
  payoutTxId: varchar("payout_tx_id"), // Transaction ID for seller payout
  refundTxId: varchar("refund_tx_id"), // Transaction ID for buyer refund
  settlementError: text("settlement_error"), // Error message if settlement failed
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
  settledAt: true,
});

export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof orders.$inferSelect;

// Leg status for settlement tracking
export const LEG_STATUSES = ["pending", "won", "lost", "void", "push"] as const;
export type LegStatus = typeof LEG_STATUSES[number];

// Bet leg schema for individual selections within a bet slip
export const betLegSchema = z.object({
  id: z.string(),
  fixtureId: z.string(),
  event: z.string(),
  selection: z.string(),
  odds: z.number(),
  market: z.string().optional(),
  startTime: z.string().optional(),
  // Settlement fields (added after fixture completes)
  legStatus: z.enum(LEG_STATUSES).optional(),
  actualResult: z.string().optional(), // e.g., "2-1" for match result
  resolvedAt: z.string().optional(), // ISO timestamp when leg was evaluated
});

export type BetLeg = z.infer<typeof betLegSchema>;

// Bet slips table - stores user-created bet slips
export const betSlips = pgTable("bet_slips", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  title: text("title"),
  legs: jsonb("legs").notNull().$type<BetLeg[]>(),
  combinedOdds: integer("combined_odds").notNull(),
  price: integer("price").notNull(),
  status: text("status").notNull().default("active"),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertBetSlipSchema = createInsertSchema(betSlips).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  legs: z.array(betLegSchema).min(1, "At least one selection is required"),
});

export type InsertBetSlip = z.infer<typeof insertBetSlipSchema>;
export type BetSlip = typeof betSlips.$inferSelect;
