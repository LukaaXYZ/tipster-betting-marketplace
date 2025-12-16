import { initiateDeveloperControlledWalletsClient } from '@circle-fin/developer-controlled-wallets';

const apiKey = process.env.CIRCLE_API_KEY;
const entitySecret = process.env.CIRCLE_ENTITY_SECRET;

if (!apiKey || !entitySecret) {
  console.warn('Circle API credentials not configured. Automated withdrawals will not work.');
}

export const circleSdk = apiKey && entitySecret 
  ? initiateDeveloperControlledWalletsClient({
      apiKey,
      entitySecret,
    })
  : null;

// USDC contract addresses by chain
const USDC_CONTRACTS: Record<string, string> = {
  'MATIC': '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', // Polygon
  'ETH': '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // Ethereum
  'ARB': '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', // Arbitrum  
  'BASE': '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // Base
};

// Map our chain names to Circle blockchain identifiers
const CHAIN_TO_CIRCLE: Record<string, string> = {
  'polygon': 'MATIC',
  'ethereum': 'ETH',
  'arbitrum': 'ARB',
  'base': 'BASE',
};

export interface WithdrawalResult {
  success: boolean;
  transactionId?: string;
  transactionHash?: string;
  error?: string;
}

/**
 * Execute a USDC withdrawal to a user's address
 * @param platformWalletId - The Circle wallet ID for the platform's treasury
 * @param recipientAddress - The user's EVM address to send USDC to
 * @param amountCents - Amount in cents (e.g., 1000 = $10.00)
 * @param chain - The blockchain to use (polygon, ethereum, arbitrum, base)
 */
export async function executeWithdrawal(
  platformWalletId: string,
  recipientAddress: string,
  amountCents: number,
  chain: string = 'polygon'
): Promise<WithdrawalResult> {
  if (!circleSdk) {
    return { success: false, error: 'Circle SDK not initialized' };
  }

  const circleChain = CHAIN_TO_CIRCLE[chain.toLowerCase()];
  if (!circleChain) {
    return { success: false, error: `Unsupported chain: ${chain}` };
  }

  const usdcContract = USDC_CONTRACTS[circleChain];
  if (!usdcContract) {
    return { success: false, error: `No USDC contract for chain: ${chain}` };
  }

  // Convert cents to USDC (6 decimals)
  // $10.00 = 1000 cents = 10000000 (10 * 10^6)
  const amountInUsdcUnits = BigInt(amountCents) * BigInt(10000) // cents to 6 decimals

  try {
    const response = await circleSdk.createContractExecutionTransaction({
      walletId: platformWalletId,
      contractAddress: usdcContract,
      abiFunctionSignature: 'transfer(address,uint256)',
      abiParameters: [recipientAddress, amountInUsdcUnits.toString()],
      fee: {
        type: 'level',
        config: {
          feeLevel: 'MEDIUM'
        }
      }
    });

    const data = response.data as any;
    if (data?.id) {
      return {
        success: true,
        transactionId: data.id,
        transactionHash: data.txHash
      };
    }

    return { success: false, error: 'No transaction ID returned' };
  } catch (error: any) {
    console.error('Circle withdrawal error:', error);
    return { 
      success: false, 
      error: error.message || 'Failed to execute withdrawal' 
    };
  }
}

/**
 * Check the status of a withdrawal transaction
 */
export async function checkTransactionStatus(transactionId: string) {
  if (!circleSdk) {
    return { status: 'ERROR', error: 'Circle SDK not initialized' };
  }

  try {
    const response = await circleSdk.getTransaction({ id: transactionId });
    const data = response.data as any;
    return {
      status: data?.state || 'UNKNOWN',
      txHash: data?.txHash,
      error: data?.errorReason
    };
  } catch (error: any) {
    return { status: 'ERROR', error: error.message };
  }
}

/**
 * Get the platform wallet balance
 */
export async function getWalletBalance(walletId: string, chain: string = 'polygon') {
  if (!circleSdk) {
    return { balance: '0', error: 'Circle SDK not initialized' };
  }

  const circleChain = CHAIN_TO_CIRCLE[chain.toLowerCase()];
  const usdcContract = USDC_CONTRACTS[circleChain];

  try {
    const response = await circleSdk.getWalletTokenBalance({
      id: walletId,
      tokenAddresses: usdcContract ? [usdcContract] : undefined
    });

    const usdcBalance = response.data?.tokenBalances?.find(
      (b: any) => b.token?.symbol === 'USDC'
    );

    return {
      balance: usdcBalance?.amount || '0',
      error: null
    };
  } catch (error: any) {
    return { balance: '0', error: error.message };
  }
}

/**
 * List all wallets in the wallet set
 */
export async function listWallets(walletSetId: string) {
  if (!circleSdk) {
    return { wallets: [], error: 'Circle SDK not initialized' };
  }

  try {
    const response = await circleSdk.listWallets({ walletSetId });
    return { wallets: response.data?.wallets || [], error: null };
  } catch (error: any) {
    return { wallets: [], error: error.message };
  }
}

/**
 * Create a new wallet in the wallet set
 */
export async function createWallet(walletSetId: string, blockchain: string = 'MATIC') {
  if (!circleSdk) {
    return { wallet: null, error: 'Circle SDK not initialized' };
  }

  try {
    const response = await circleSdk.createWallets({
      walletSetId,
      blockchains: [blockchain as any],
      count: 1,
      accountType: 'EOA'
    });

    return { 
      wallet: response.data?.wallets?.[0] || null, 
      error: null 
    };
  } catch (error: any) {
    return { wallet: null, error: error.message };
  }
}
