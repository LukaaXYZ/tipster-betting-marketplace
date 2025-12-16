import { createWalletClient, createPublicClient, http, parseUnits, encodeFunctionData, type Chain } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { polygon, base, arbitrum, mainnet } from 'viem/chains';
import { storage } from './storage';
import type { Transaction } from '@shared/schema';

const USDC_ADDRESSES: Record<number, `0x${string}`> = {
  137: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
  8453: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  42161: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
  1: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
};

const CHAINS: Record<string, Chain> = {
  polygon: polygon,
  base: base,
  arbitrum: arbitrum,
  ethereum: mainnet,
};

const CHAIN_IDS: Record<string, number> = {
  polygon: 137,
  base: 8453,
  arbitrum: 42161,
  ethereum: 1,
};

const ERC20_TRANSFER_ABI = [
  {
    name: 'transfer',
    type: 'function',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
] as const;

const MAX_WITHDRAWAL_CENTS = 100000;
const DAILY_LIMIT_CENTS = 500000;

interface WithdrawalResult {
  success: boolean;
  txHash?: string;
  error?: string;
}

export async function processWithdrawal(transaction: Transaction): Promise<WithdrawalResult> {
  const privateKey = process.env.WITHDRAWAL_PRIVATE_KEY;
  
  if (!privateKey) {
    console.error('WITHDRAWAL_PRIVATE_KEY not configured');
    return { success: false, error: 'Withdrawal system not configured' };
  }

  if (!transaction.toAddress) {
    return { success: false, error: 'No destination address specified' };
  }

  if (!transaction.chain) {
    return { success: false, error: 'No chain specified' };
  }

  if (transaction.amount > MAX_WITHDRAWAL_CENTS) {
    return { success: false, error: `Withdrawal exceeds maximum of $${MAX_WITHDRAWAL_CENTS / 100}` };
  }

  const chain = CHAINS[transaction.chain.toLowerCase()];
  const chainId = CHAIN_IDS[transaction.chain.toLowerCase()];
  
  if (!chain || !chainId) {
    return { success: false, error: `Unsupported chain: ${transaction.chain}` };
  }

  const usdcAddress = USDC_ADDRESSES[chainId];
  if (!usdcAddress) {
    return { success: false, error: `USDC not supported on chain: ${transaction.chain}` };
  }

  let txHash: string | undefined;
  
  try {
    const formattedKey = privateKey.startsWith('0x') ? privateKey as `0x${string}` : `0x${privateKey}` as `0x${string}`;
    const account = privateKeyToAccount(formattedKey);

    const walletClient = createWalletClient({
      account,
      chain,
      transport: http(),
    });

    const usdcAmount = parseUnits((transaction.amount / 100).toString(), 6);

    const data = encodeFunctionData({
      abi: ERC20_TRANSFER_ABI,
      functionName: 'transfer',
      args: [transaction.toAddress as `0x${string}`, usdcAmount],
    });

    // Mark as processing before sending to prevent double-processing
    await storage.updateTransactionStatus(transaction.id, 'processing');

    // Send the transaction
    txHash = await walletClient.sendTransaction({
      to: usdcAddress,
      data,
    });

    console.log(`Withdrawal sent: ${txHash} for transaction ${transaction.id}`);

    // Update with hash - if this fails, tx was still sent successfully
    try {
      await storage.updateTransactionWithHash(transaction.id, txHash, 'completed');
    } catch (storageError) {
      console.error(`Storage update failed after successful tx ${txHash}:`, storageError);
      // Still return success since funds were sent
    }

    return { success: true, txHash };

  } catch (error: any) {
    console.error(`Withdrawal failed for transaction ${transaction.id}:`, error);
    
    // Only mark as failed if we haven't sent the transaction yet
    if (!txHash) {
      try {
        await storage.updateTransactionStatus(transaction.id, 'failed');
      } catch (e) {
        console.error('Failed to update transaction status:', e);
      }
    }
    
    return { 
      success: !txHash, // If txHash exists, tx was sent successfully despite error
      txHash,
      error: txHash ? undefined : (error.message || 'Transaction failed')
    };
  }
}

export async function processPendingWithdrawals(): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
  results: Array<{ transactionId: string; success: boolean; txHash?: string; error?: string }>;
}> {
  const pendingWithdrawals = await storage.getPendingTransactionsByType('withdrawal');
  
  const results: Array<{ transactionId: string; success: boolean; txHash?: string; error?: string }> = [];
  let succeeded = 0;
  let failed = 0;

  for (const withdrawal of pendingWithdrawals) {
    const result = await processWithdrawal(withdrawal);
    
    results.push({
      transactionId: withdrawal.id,
      success: result.success,
      txHash: result.txHash,
      error: result.error,
    });

    if (result.success) {
      succeeded++;
    } else {
      failed++;
    }

    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  return {
    processed: pendingWithdrawals.length,
    succeeded,
    failed,
    results,
  };
}

export function isWithdrawalConfigured(): boolean {
  return Boolean(process.env.WITHDRAWAL_PRIVATE_KEY);
}
