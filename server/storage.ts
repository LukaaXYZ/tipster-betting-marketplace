import { 
  type Waitlist, type InsertWaitlist, 
  type Wallet, type InsertWallet,
  type Transaction, type InsertTransaction,
  type Order, type InsertOrder,
  type BetSlip, type InsertBetSlip,
  waitlist, wallets, transactions, orders, betSlips 
} from "@shared/schema";
import { db } from "./db";
import { eq, sql, desc } from "drizzle-orm";

export interface IStorage {
  
  // Waitlist methods
  addToWaitlist(email: InsertWaitlist): Promise<Waitlist>;
  getWaitlistByEmail(email: string): Promise<Waitlist | undefined>;
  getAllWaitlist(): Promise<Waitlist[]>;
  deleteWaitlistByEmail(email: string): Promise<boolean>;
  
  // Wallet methods
  getWalletById(id: string): Promise<Wallet | undefined>;
  getWalletByVisitorId(visitorId: string): Promise<Wallet | undefined>;
  getOrCreateWallet(visitorId: string): Promise<Wallet>;
  updateWalletBalance(walletId: string, newBalance: number): Promise<Wallet>;
  updateWalletAddress(walletId: string, walletAddress: string): Promise<Wallet>;
  
  // Transaction methods
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  getTransactionsByWalletId(walletId: string): Promise<Transaction[]>;
  getTransactionByStripeSessionId(sessionId: string): Promise<Transaction | undefined>;
  getTransactionByTxHash(txHash: string): Promise<Transaction | undefined>;
  getPendingTransactionsByType(type: string): Promise<Transaction[]>;
  updateTransactionStatus(id: string, status: string): Promise<Transaction>;
  updateTransactionWithHash(id: string, txHash: string, status: string): Promise<Transaction>;
  
  // User-Wallet methods
  getWalletByUserId(userId: string): Promise<Wallet | undefined>;
  linkUserToWallet(walletId: string, userId: string): Promise<Wallet>;
  
  // Order methods
  createOrder(order: InsertOrder): Promise<Order>;
  getOrderById(id: string): Promise<Order | undefined>;
  getOrdersByBuyerId(buyerId: string): Promise<Order[]>;
  getOrdersBySellerId(sellerId: string): Promise<Order[]>;
  updateOrderStatus(id: string, status: string, result?: string): Promise<Order>;
  
  // Bet Slip methods
  createBetSlip(slip: InsertBetSlip): Promise<BetSlip>;
  getBetSlipById(id: string): Promise<BetSlip | undefined>;
  getBetSlipsByCreatorId(creatorId: string): Promise<BetSlip[]>;
  getActiveBetSlips(limit?: number): Promise<BetSlip[]>;
  updateBetSlipStatus(id: string, status: string, result?: string): Promise<BetSlip>;
  incrementSlipSalesCount(id: string): Promise<BetSlip>;
}

export class DbStorage implements IStorage {
  async addToWaitlist(insertWaitlist: InsertWaitlist): Promise<Waitlist> {
    const result = await db.insert(waitlist).values(insertWaitlist).returning();
    return result[0];
  }

  async getWaitlistByEmail(email: string): Promise<Waitlist | undefined> {
    const result = await db
      .select()
      .from(waitlist)
      .where(sql`LOWER(${waitlist.email}) = LOWER(${email})`);
    return result[0];
  }

  async getAllWaitlist(): Promise<Waitlist[]> {
    return await db.select().from(waitlist);
  }

  async deleteWaitlistByEmail(email: string): Promise<boolean> {
    const result = await db
      .delete(waitlist)
      .where(sql`LOWER(${waitlist.email}) = LOWER(${email})`)
      .returning();
    return result.length > 0;
  }

  async getWalletById(id: string): Promise<Wallet | undefined> {
    const result = await db.select().from(wallets).where(eq(wallets.id, id));
    return result[0];
  }

  async getWalletByVisitorId(visitorId: string): Promise<Wallet | undefined> {
    const result = await db.select().from(wallets).where(eq(wallets.visitorId, visitorId));
    return result[0];
  }

  async getOrCreateWallet(visitorId: string): Promise<Wallet> {
    const existing = await this.getWalletByVisitorId(visitorId);
    if (existing) return existing;
    
    const result = await db.insert(wallets).values({ 
      visitorId, 
      balance: 0 
    }).returning();
    return result[0];
  }

  async updateWalletBalance(walletId: string, newBalance: number): Promise<Wallet> {
    const result = await db
      .update(wallets)
      .set({ balance: newBalance, updatedAt: new Date() })
      .where(eq(wallets.id, walletId))
      .returning();
    return result[0];
  }

  async updateWalletAddress(walletId: string, walletAddress: string): Promise<Wallet> {
    const result = await db
      .update(wallets)
      .set({ walletAddress, updatedAt: new Date() })
      .where(eq(wallets.id, walletId))
      .returning();
    return result[0];
  }

  async createTransaction(transaction: InsertTransaction): Promise<Transaction> {
    const result = await db.insert(transactions).values(transaction).returning();
    return result[0];
  }

  async getTransactionsByWalletId(walletId: string): Promise<Transaction[]> {
    return await db
      .select()
      .from(transactions)
      .where(eq(transactions.walletId, walletId))
      .orderBy(desc(transactions.createdAt));
  }

  async getTransactionByStripeSessionId(sessionId: string): Promise<Transaction | undefined> {
    const result = await db
      .select()
      .from(transactions)
      .where(eq(transactions.stripeSessionId, sessionId));
    return result[0];
  }

  async getTransactionByTxHash(txHash: string): Promise<Transaction | undefined> {
    const result = await db
      .select()
      .from(transactions)
      .where(eq(transactions.txHash, txHash));
    return result[0];
  }

  async updateTransactionStatus(id: string, status: string): Promise<Transaction> {
    const result = await db
      .update(transactions)
      .set({ status })
      .where(eq(transactions.id, id))
      .returning();
    return result[0];
  }

  async updateTransactionWithHash(id: string, txHash: string, status: string): Promise<Transaction> {
    const result = await db
      .update(transactions)
      .set({ txHash, status })
      .where(eq(transactions.id, id))
      .returning();
    return result[0];
  }

  async getPendingTransactionsByType(type: string): Promise<Transaction[]> {
    return await db
      .select()
      .from(transactions)
      .where(sql`${transactions.type} = ${type} AND ${transactions.status} = 'pending'`)
      .orderBy(transactions.createdAt);
  }

  async getWalletByUserId(userId: string): Promise<Wallet | undefined> {
    const result = await db.select().from(wallets).where(eq(wallets.userId, userId));
    return result[0];
  }

  async linkUserToWallet(walletId: string, userId: string): Promise<Wallet> {
    const result = await db
      .update(wallets)
      .set({ userId, updatedAt: new Date() })
      .where(eq(wallets.id, walletId))
      .returning();
    return result[0];
  }

  async createOrder(order: InsertOrder): Promise<Order> {
    const result = await db.insert(orders).values(order).returning();
    return result[0];
  }

  async getOrderById(id: string): Promise<Order | undefined> {
    const result = await db.select().from(orders).where(eq(orders.id, id));
    return result[0];
  }

  async getOrdersByBuyerId(buyerId: string): Promise<Order[]> {
    return await db
      .select()
      .from(orders)
      .where(eq(orders.buyerId, buyerId))
      .orderBy(desc(orders.createdAt));
  }

  async getOrdersBySellerId(sellerId: string): Promise<Order[]> {
    return await db
      .select()
      .from(orders)
      .where(eq(orders.sellerId, sellerId))
      .orderBy(desc(orders.createdAt));
  }

  async updateOrderStatus(id: string, status: string, result?: string): Promise<Order> {
    const updateData: any = { status };
    if (result !== undefined) {
      updateData.result = result;
      updateData.settledAt = new Date();
    }
    const resultRow = await db
      .update(orders)
      .set(updateData)
      .where(eq(orders.id, id))
      .returning();
    return resultRow[0];
  }

  async createBetSlip(slip: InsertBetSlip): Promise<BetSlip> {
    const result = await db.insert(betSlips).values(slip).returning();
    return result[0];
  }

  async getBetSlipById(id: string): Promise<BetSlip | undefined> {
    const result = await db.select().from(betSlips).where(eq(betSlips.id, id));
    return result[0];
  }

  async getBetSlipsByCreatorId(creatorId: string): Promise<BetSlip[]> {
    return await db
      .select()
      .from(betSlips)
      .where(eq(betSlips.creatorId, creatorId))
      .orderBy(desc(betSlips.createdAt));
  }

  async getActiveBetSlips(limit: number = 50): Promise<BetSlip[]> {
    return await db
      .select()
      .from(betSlips)
      .where(eq(betSlips.status, "active"))
      .orderBy(desc(betSlips.createdAt))
      .limit(limit);
  }

  async updateBetSlipStatus(id: string, status: string, result?: string): Promise<BetSlip> {
    const updateData: any = { status };
    if (result !== undefined) {
      updateData.result = result;
    }
    const resultRow = await db
      .update(betSlips)
      .set(updateData)
      .where(eq(betSlips.id, id))
      .returning();
    return resultRow[0];
  }

  async incrementSlipSalesCount(id: string): Promise<BetSlip> {
    const result = await db
      .update(betSlips)
      .set({ salesCount: sql`${betSlips.salesCount} + 1` })
      .where(eq(betSlips.id, id))
      .returning();
    return result[0];
  }
}

export const storage = new DbStorage();
