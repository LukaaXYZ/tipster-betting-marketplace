import { 
  type Waitlist, type InsertWaitlist, 
  type Wallet, type InsertWallet,
  type Transaction, type InsertTransaction,
  type Order, type InsertOrder,
  type BetSlip, type InsertBetSlip, type BetLeg,
  type DepositAddress, type InsertDepositAddress,
  type CurrencyBalances,
  waitlist, wallets, transactions, orders, betSlips, depositAddresses 
} from "@shared/schema";
import { db } from "./db";
import { eq, sql, desc, and } from "drizzle-orm";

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
  updateWalletCryptoBalances(walletId: string, balances: CurrencyBalances): Promise<Wallet>;
  creditWalletBalance(walletId: string, amount: number): Promise<Wallet>;
  debitWalletBalance(walletId: string, amount: number): Promise<Wallet>;
  creditWalletCryptoBalance(walletId: string, currency: string, cryptoAmount: number): Promise<Wallet>;
  debitWalletCryptoBalance(walletId: string, currency: string, cryptoAmount: number): Promise<Wallet>;
  
  // Deposit address methods
  createDepositAddress(address: InsertDepositAddress): Promise<DepositAddress>;
  getDepositAddress(walletId: string, currency: string): Promise<DepositAddress | undefined>;
  getDepositAddressByAddress(address: string): Promise<DepositAddress | undefined>;
  getDepositAddressesByWalletId(walletId: string): Promise<DepositAddress[]>;
  getAllDepositAddresses(): Promise<DepositAddress[]>;
  
  // Transaction methods
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  getTransactionsByWalletId(walletId: string): Promise<Transaction[]>;
  getTransactionByTxHash(txHash: string): Promise<Transaction | undefined>;
  getTransactionByCoinremitterId(coinremitterId: string): Promise<Transaction | undefined>;
  getTransactionByStripeSessionId(sessionId: string): Promise<Transaction | undefined>;
  getPendingTransactionsByType(type: string): Promise<Transaction[]>;
  updateTransactionStatus(id: string, status: string): Promise<Transaction>;
  updateTransactionConfirmations(id: string, confirmations: number, status: string): Promise<Transaction>;
  updateTransactionWithHash(id: string, txHash: string, status: string): Promise<Transaction>;
  confirmPendingTransaction(id: string, confirmations: number): Promise<Transaction | null>;
  
  // User-Wallet methods
  getWalletByUserId(userId: string): Promise<Wallet | undefined>;
  linkUserToWallet(walletId: string, userId: string): Promise<Wallet>;
  
  // Order methods
  createOrder(order: InsertOrder): Promise<Order>;
  getOrderById(id: string): Promise<Order | undefined>;
  getOrdersByBuyerId(buyerId: string): Promise<Order[]>;
  getOrdersBySellerId(sellerId: string): Promise<Order[]>;
  getOrderByBuyerAndSlip(buyerId: string, slipId: string): Promise<Order | undefined>;
  updateOrderStatus(id: string, status: string, result?: string): Promise<Order>;
  getPendingOrdersForSettlement(): Promise<Order[]>;
  settleOrder(id: string, result: string, payoutTxId?: string, refundTxId?: string, error?: string): Promise<Order>;
  
  // Bet Slip methods
  createBetSlip(betSlip: InsertBetSlip): Promise<BetSlip>;
  getBetSlipById(id: string): Promise<BetSlip | undefined>;
  getBetSlipsByUserId(userId: string): Promise<BetSlip[]>;
  getPublicBetSlips(limit?: number): Promise<BetSlip[]>;
  updateBetSlipStatus(id: string, status: string): Promise<BetSlip>;
  updateBetSlipLegs(id: string, legs: BetLeg[]): Promise<BetSlip>;
  deleteBetSlip(id: string, userId: string): Promise<boolean>;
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

  async updateWalletCryptoBalances(walletId: string, balances: CurrencyBalances): Promise<Wallet> {
    const result = await db
      .update(wallets)
      .set({ cryptoBalances: balances, updatedAt: new Date() })
      .where(eq(wallets.id, walletId))
      .returning();
    return result[0];
  }

  async creditWalletBalance(walletId: string, amount: number): Promise<Wallet> {
    const result = await db
      .update(wallets)
      .set({ 
        balance: sql`${wallets.balance} + ${amount}`,
        updatedAt: new Date() 
      })
      .where(eq(wallets.id, walletId))
      .returning();
    return result[0];
  }

  async debitWalletBalance(walletId: string, amount: number): Promise<Wallet> {
    const result = await db
      .update(wallets)
      .set({ 
        balance: sql`${wallets.balance} - ${amount}`,
        updatedAt: new Date() 
      })
      .where(eq(wallets.id, walletId))
      .returning();
    return result[0];
  }

  async creditWalletCryptoBalance(walletId: string, currency: string, cryptoAmount: number): Promise<Wallet> {
    const wallet = await this.getWalletById(walletId);
    if (!wallet) throw new Error("Wallet not found");
    
    const currentBalances = (wallet.cryptoBalances || {}) as CurrencyBalances;
    const currentAmount = currentBalances[currency] || 0;
    const newBalances = { ...currentBalances, [currency]: currentAmount + cryptoAmount };
    
    const result = await db
      .update(wallets)
      .set({ cryptoBalances: newBalances, updatedAt: new Date() })
      .where(eq(wallets.id, walletId))
      .returning();
    return result[0];
  }

  async debitWalletCryptoBalance(walletId: string, currency: string, cryptoAmount: number): Promise<Wallet> {
    const wallet = await this.getWalletById(walletId);
    if (!wallet) throw new Error("Wallet not found");
    
    const currentBalances = (wallet.cryptoBalances || {}) as CurrencyBalances;
    const currentAmount = currentBalances[currency] || 0;
    const newBalances = { ...currentBalances, [currency]: Math.max(0, currentAmount - cryptoAmount) };
    
    const result = await db
      .update(wallets)
      .set({ cryptoBalances: newBalances, updatedAt: new Date() })
      .where(eq(wallets.id, walletId))
      .returning();
    return result[0];
  }

  async createDepositAddress(address: InsertDepositAddress): Promise<DepositAddress> {
    const result = await db.insert(depositAddresses).values(address).returning();
    return result[0];
  }

  async getDepositAddress(walletId: string, currency: string): Promise<DepositAddress | undefined> {
    const result = await db
      .select()
      .from(depositAddresses)
      .where(and(eq(depositAddresses.walletId, walletId), eq(depositAddresses.currency, currency)));
    return result[0];
  }

  async getDepositAddressByAddress(address: string): Promise<DepositAddress | undefined> {
    const result = await db
      .select()
      .from(depositAddresses)
      .where(eq(depositAddresses.address, address));
    return result[0];
  }

  async getDepositAddressesByWalletId(walletId: string): Promise<DepositAddress[]> {
    return await db
      .select()
      .from(depositAddresses)
      .where(eq(depositAddresses.walletId, walletId));
  }

  async getAllDepositAddresses(): Promise<DepositAddress[]> {
    return await db.select().from(depositAddresses);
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

  async getTransactionByTxHash(txHash: string): Promise<Transaction | undefined> {
    const result = await db
      .select()
      .from(transactions)
      .where(eq(transactions.txHash, txHash));
    return result[0];
  }

  async getTransactionByCoinremitterId(coinremitterId: string): Promise<Transaction | undefined> {
    const result = await db
      .select()
      .from(transactions)
      .where(eq(transactions.coinremitterId, coinremitterId));
    return result[0];
  }

  async getTransactionByStripeSessionId(sessionId: string): Promise<Transaction | undefined> {
    const result = await db
      .select()
      .from(transactions)
      .where(eq(transactions.stripeSessionId, sessionId));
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

  async updateTransactionConfirmations(id: string, confirmations: number, status: string): Promise<Transaction> {
    const result = await db
      .update(transactions)
      .set({ confirmations, status })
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

  async confirmPendingTransaction(id: string, confirmations: number): Promise<Transaction | null> {
    // Atomic conditional update - only updates if status is still "pending"
    const result = await db
      .update(transactions)
      .set({ confirmations, status: "completed" })
      .where(and(eq(transactions.id, id), eq(transactions.status, "pending")))
      .returning();
    
    // Returns null if no rows were updated (transaction was already completed)
    return result.length > 0 ? result[0] : null;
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

  async getOrderByBuyerAndSlip(buyerId: string, slipId: string): Promise<Order | undefined> {
    const result = await db
      .select()
      .from(orders)
      .where(and(eq(orders.buyerId, buyerId), eq(orders.slipId, slipId)));
    return result[0];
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

  async getPendingOrdersForSettlement(): Promise<Order[]> {
    return await db
      .select()
      .from(orders)
      .where(eq(orders.status, 'pending'))
      .orderBy(orders.createdAt);
  }

  async settleOrder(id: string, result: string, payoutTxId?: string, refundTxId?: string, error?: string): Promise<Order> {
    const now = new Date();
    const updateData: any = {
      status: error ? 'pending' : 'settled', // Keep pending if there was an error
      result,
      settledAt: error ? null : now,
      evaluatedAt: now,
    };
    if (payoutTxId) updateData.payoutTxId = payoutTxId;
    if (refundTxId) updateData.refundTxId = refundTxId;
    if (error) updateData.settlementError = error;
    
    const resultRow = await db
      .update(orders)
      .set(updateData)
      .where(eq(orders.id, id))
      .returning();
    return resultRow[0];
  }

  async createBetSlip(betSlip: InsertBetSlip): Promise<BetSlip> {
    const result = await db.insert(betSlips).values(betSlip).returning();
    return result[0];
  }

  async getBetSlipById(id: string): Promise<BetSlip | undefined> {
    const result = await db.select().from(betSlips).where(eq(betSlips.id, id));
    return result[0];
  }

  async getBetSlipsByUserId(userId: string): Promise<BetSlip[]> {
    return await db
      .select()
      .from(betSlips)
      .where(eq(betSlips.userId, userId))
      .orderBy(desc(betSlips.createdAt));
  }

  async getPublicBetSlips(limit: number = 50): Promise<BetSlip[]> {
    return await db
      .select()
      .from(betSlips)
      .where(and(eq(betSlips.isPublic, true), eq(betSlips.status, 'active')))
      .orderBy(desc(betSlips.createdAt))
      .limit(limit);
  }

  async updateBetSlipStatus(id: string, status: string): Promise<BetSlip> {
    const result = await db
      .update(betSlips)
      .set({ status, updatedAt: new Date() })
      .where(eq(betSlips.id, id))
      .returning();
    return result[0];
  }

  async updateBetSlipLegs(id: string, legs: BetLeg[]): Promise<BetSlip> {
    const result = await db
      .update(betSlips)
      .set({ legs, updatedAt: new Date() })
      .where(eq(betSlips.id, id))
      .returning();
    return result[0];
  }

  async deleteBetSlip(id: string, userId: string): Promise<boolean> {
    const result = await db
      .delete(betSlips)
      .where(and(eq(betSlips.id, id), eq(betSlips.userId, userId)))
      .returning();
    return result.length > 0;
  }
}

export const storage = new DbStorage();
