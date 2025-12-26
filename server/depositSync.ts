import { storage } from "./storage";
import { coinRemitter } from "./coinremitter";
import { cryptoToUsdCents } from "./cryptoPrices";

interface SyncResult {
  synced: number;
  errors: number;
  details: string[];
  skipped?: boolean;
}

// Mutex lock to prevent concurrent sync operations
let isSyncing = false;

export async function syncDeposits(): Promise<SyncResult> {
  // Check if sync is already in progress
  if (isSyncing) {
    console.log("[DepositSync] Sync already in progress, skipping...");
    return { synced: 0, errors: 0, details: ["Skipped - sync already in progress"], skipped: true };
  }
  
  isSyncing = true;
  const result: SyncResult = { synced: 0, errors: 0, details: [] };
  
  try {
    const allAddresses = await storage.getAllDepositAddresses();
    console.log(`[DepositSync] Checking ${allAddresses.length} deposit addresses...`);
    
    for (const depositAddress of allAddresses) {
      try {
        if (!coinRemitter.isConfigured(depositAddress.currency)) {
          continue;
        }
        
        const txResponse = await coinRemitter.getTransactionsByAddress(
          depositAddress.currency,
          depositAddress.address
        );
        
        if (!txResponse || !txResponse.success || !txResponse.data) {
          continue;
        }
        
        // Handle both array and object responses
        const txList = Array.isArray(txResponse.data) ? txResponse.data : [];
        if (txList.length === 0) continue;
        
        for (const tx of txList) {
          if (tx.type !== "receive") continue;
          
          const existing = await storage.getTransactionByCoinremitterId(tx.id);
          
          if (existing) {
            const minConfirmations = coinRemitter.getMinConfirmations(tx.coin_symbol);
            const isNowConfirmed = tx.status === "confirm" && tx.confirmations >= minConfirmations;
            
            if (existing.status === "pending" && isNowConfirmed) {
              // Atomic conditional update - only succeeds if status is still "pending"
              const confirmed = await storage.confirmPendingTransaction(existing.id, tx.confirmations);
              if (confirmed) {
                // Only credit if we successfully updated the status
                await storage.creditWalletBalance(confirmed.walletId, confirmed.amount);
                // Also credit crypto balance
                const cryptoAmt = parseFloat(tx.amount);
                await storage.creditWalletCryptoBalance(confirmed.walletId, tx.coin_symbol, cryptoAmt);
                result.synced++;
                result.details.push(`Confirmed: ${tx.amount} ${tx.coin_symbol} to wallet ${confirmed.walletId}`);
                console.log(`[DepositSync] Confirmed deposit: ${tx.amount} ${tx.coin_symbol}`);
              } else {
                // Transaction was already confirmed by webhook or another sync
                console.log(`[DepositSync] Transaction ${tx.id} already confirmed, skipping credit`);
              }
            } else if (tx.confirmations > (existing.confirmations || 0)) {
              await storage.updateTransactionConfirmations(existing.id, tx.confirmations, existing.status);
            }
            continue;
          }
          
          if (depositAddress.coinremitterId && tx.wallet_id !== depositAddress.coinremitterId) {
            console.warn(`[DepositSync] Wallet ID mismatch for tx ${tx.id}`);
            continue;
          }
          
          const cryptoAmount = parseFloat(tx.amount);
          const usdAmount = await cryptoToUsdCents(cryptoAmount, tx.coin_symbol);
          const minConfirmations = coinRemitter.getMinConfirmations(tx.coin_symbol);
          const isConfirmed = tx.status === "confirm" && tx.confirmations >= minConfirmations;
          
          const transaction = await storage.createTransaction({
            walletId: depositAddress.walletId,
            type: "deposit",
            amount: usdAmount,
            cryptoAmount: tx.amount,
            currency: tx.coin_symbol,
            description: `${tx.coin_symbol} deposit (synced)`,
            coinremitterId: tx.id,
            txHash: tx.txid,
            toAddress: depositAddress.address,
            status: isConfirmed ? "completed" : "pending",
            confirmations: tx.confirmations,
          });
          
          if (isConfirmed) {
            await storage.creditWalletBalance(depositAddress.walletId, usdAmount);
            // Also credit crypto balance
            await storage.creditWalletCryptoBalance(depositAddress.walletId, tx.coin_symbol, cryptoAmount);
            result.synced++;
            result.details.push(`New deposit: ${tx.amount} ${tx.coin_symbol} ($${(usdAmount / 100).toFixed(2)})`);
            console.log(`[DepositSync] New deposit credited: ${tx.amount} ${tx.coin_symbol}`);
          } else {
            result.details.push(`Pending: ${tx.amount} ${tx.coin_symbol} (${tx.confirmations}/${minConfirmations} confirmations)`);
          }
        }
      } catch (addressError) {
        result.errors++;
        console.error(`[DepositSync] Error processing address ${depositAddress.address}:`, addressError);
      }
    }
    
    console.log(`[DepositSync] Complete. Synced: ${result.synced}, Errors: ${result.errors}`);
    return result;
  } catch (error) {
    console.error("[DepositSync] Fatal error:", error);
    result.errors++;
    return result;
  } finally {
    isSyncing = false;
  }
}

let syncInterval: NodeJS.Timeout | null = null;

export function startDepositSyncScheduler(intervalMs: number = 5 * 60 * 1000): void {
  if (syncInterval) {
    console.log("[DepositSync] Scheduler already running");
    return;
  }
  
  console.log(`[DepositSync] Starting scheduler (interval: ${intervalMs / 1000}s)`);
  
  syncInterval = setInterval(async () => {
    try {
      await syncDeposits();
    } catch (error) {
      console.error("[DepositSync] Scheduled sync error:", error);
    }
  }, intervalMs);
  
  setTimeout(() => syncDeposits(), 10000);
}

export function stopDepositSyncScheduler(): void {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
    console.log("[DepositSync] Scheduler stopped");
  }
}
