import { 
  type User, type InsertUser, 
  type Waitlist, type InsertWaitlist, 
  type Wallet, type InsertWallet,
  type Transaction, type InsertTransaction,
  users, waitlist, wallets, transactions 
} from "@shared/schema";
import { db } from "./db";
import { eq, sql, desc } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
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
  updateTransactionStatus(id: string, status: string): Promise<Transaction>;
}

export class DbStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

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
}

export const storage = new DbStorage();
