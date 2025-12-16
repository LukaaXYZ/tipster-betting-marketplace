import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth schema
export * from "./models/auth";

export const wallets = pgTable("wallets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  visitorId: text("visitor_id").notNull().unique(),
  walletAddress: text("wallet_address"),
  balance: integer("balance").notNull().default(0),
  pendingBalance: integer("pending_balance").notNull().default(0),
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

export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  walletId: varchar("wallet_id").notNull(),
  type: text("type").notNull(),
  amount: integer("amount").notNull(),
  description: text("description"),
  stripeSessionId: text("stripe_session_id"),
  txHash: text("tx_hash"),
  chain: text("chain"),
  fromAddress: text("from_address"),
  toAddress: text("to_address"),
  status: text("status").notNull().default("pending"),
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
  status: text("status").notNull().default("pending"),
  result: text("result"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  settledAt: timestamp("settled_at"),
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
  settledAt: true,
});

export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof orders.$inferSelect;

// Bet Slips table for storing created slips
export const betSlips = pgTable("bet_slips", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  creatorId: varchar("creator_id").notNull(),
  title: text("title"),
  description: text("description"),
  legs: text("legs").notNull(), // JSON string of bet legs
  totalOdds: text("total_odds").notNull(), // Stored as string for precision
  price: integer("price").notNull(), // Price in cents
  status: text("status").notNull().default("active"), // active, settled
  result: text("result"), // win, lose, pending
  salesCount: integer("sales_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at"),
});

// Zod schema for individual bet leg validation
export const betLegSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  sportKey: z.string(),
  event: z.string(),
  selection: z.string(),
  selectionLabel: z.string(),
  odds: z.number().positive(),
  commenceTime: z.string(),
});

export const insertBetSlipSchema = createInsertSchema(betSlips).omit({
  id: true,
  createdAt: true,
  salesCount: true,
}).extend({
  legs: z.string().refine((val) => {
    try {
      const parsed = JSON.parse(val);
      if (!Array.isArray(parsed) || parsed.length === 0) return false;
      return parsed.every((leg: unknown) => betLegSchema.safeParse(leg).success);
    } catch {
      return false;
    }
  }, { message: "Invalid legs format - must be a valid JSON array of bet legs" }),
});

export type InsertBetSlip = z.infer<typeof insertBetSlipSchema>;
export type BetSlip = typeof betSlips.$inferSelect;

// Type for individual bet leg within a slip
export interface BetLeg {
  id: string;
  eventId: string;
  sportKey: string;
  event: string; // "Team A vs Team B"
  selection: string; // "home", "away", "draw"
  selectionLabel: string; // "Team A to Win"
  odds: number;
  commenceTime: string;
}
