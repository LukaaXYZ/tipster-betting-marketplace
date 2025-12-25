import type { SupportedCurrency } from "@shared/schema";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const CoinRemitter = require("coinremitter-api");

interface CoinRemitterConfig {
  apiKey: string;
  apiPassword: string;
}

interface CoinRemitterWalletCredentials {
  [currency: string]: CoinRemitterConfig;
}

interface CreateAddressResponse {
  success: boolean;
  data?: {
    wallet_id: string;
    wallet_name: string;
    coin: string;
    coin_symbol: string;
    address: string;
    explorer_url: string;
    label: string;
    qr_code: string;
    minimum_deposit_amount: string;
    expire_on: string;
    expire_on_timestamp: number;
  };
}

interface WithdrawResponse {
  success: boolean;
  data?: {
    id: string;
    txid: string;
    explorer_url: string;
    amount: string;
    transaction_fees: string;
    processing_fees: string;
    total_amount: string;
    to_address: string;
    wallet_id: string;
    wallet_name: string;
    coin_symbol: string;
    coin: string;
    date: string;
    transaction_timestamp: number;
  };
}

interface GetTransactionResponse {
  success: boolean;
  data?: {
    id: string;
    txid: string;
    explorer_url: string;
    type: string;
    status: string;
    status_code: number;
    coin: string;
    coin_symbol: string;
    wallet_id: string;
    address: string;
    amount: string;
    confirmations: number;
    date: string;
  };
}

interface EstimateWithdrawResponse {
  success: boolean;
  data?: {
    amount: string;
    transaction_fee: string;
    processing_fee: string;
    total_amount: string;
  };
}

interface GetTransactionsByAddressResponse {
  success: boolean;
  data?: {
    id: string;
    txid: string;
    explorer_url: string;
    type: string;
    status: string;
    status_code: number;
    coin: string;
    coin_symbol: string;
    wallet_id: string;
    address: string;
    amount: string;
    confirmations: number;
    date: string;
  }[];
}

interface WebhookPayload {
  id: string;
  txid: string;
  type: "receive" | "send";
  coin: string;
  coin_symbol: string;
  wallet_id: string;
  address: string;
  amount: string;
  confirmations: number;
  status: "pending" | "confirm";
  status_code: number;
  date: string;
}

export class CoinRemitterService {
  private wallets: CoinRemitterWalletCredentials = {};
  private clients: { [currency: string]: any } = {};

  constructor() {
    this.loadWalletCredentials();
  }

  private loadWalletCredentials() {
    const currencies: SupportedCurrency[] = ["BTC", "ETH", "USDT", "LTC", "TRX"];
    
    for (const currency of currencies) {
      const apiKey = process.env[`COINREMITTER_${currency}_API_KEY`];
      const apiPassword = process.env[`COINREMITTER_${currency}_API_PASSWORD`];
      
      if (apiKey && apiPassword) {
        this.wallets[currency] = { apiKey, apiPassword };
        // Initialize the official CoinRemitter client
        this.clients[currency] = new CoinRemitter(apiKey, apiPassword);
      }
    }
  }

  private getClient(currency: string): any | null {
    return this.clients[currency] || null;
  }

  isConfigured(currency: string): boolean {
    return !!this.getClient(currency);
  }

  getConfiguredCurrencies(): string[] {
    return Object.keys(this.clients);
  }

  async createAddress(currency: string, label?: string): Promise<CreateAddressResponse | null> {
    const client = this.getClient(currency);
    if (!client) {
      console.error(`No credentials configured for ${currency}`);
      return null;
    }

    try {
      const param: any = {};
      if (label) {
        param.label = label.slice(0, 20);
      }

      const result = await client.createAddress(param);
      console.log(`CoinRemitter ${currency} address response:`, JSON.stringify(result));
      
      if (result.success && result.data) {
        return {
          success: true,
          data: {
            wallet_id: result.data.wallet_id || "",
            wallet_name: result.data.wallet_name || "",
            coin: result.data.coin || currency,
            coin_symbol: result.data.coin_symbol || currency,
            address: result.data.address,
            explorer_url: result.data.explorer_url || "",
            label: result.data.label || label || "",
            qr_code: result.data.qr_code || "",
            minimum_deposit_amount: result.data.minimum_deposit_amount || "0",
            expire_on: result.data.expire_on || "",
            expire_on_timestamp: result.data.expire_on_timestamp || 0,
          }
        };
      }
      
      console.error(`CoinRemitter ${currency} address error:`, result.error || result.msg || "Unknown error");
      return null;
    } catch (error) {
      console.error(`Failed to create ${currency} address:`, error);
      return null;
    }
  }

  async validateAddress(currency: string, address: string): Promise<boolean> {
    const client = this.getClient(currency);
    if (!client) return false;

    try {
      const result = await client.validateAddress({ address });
      if (!result.success) {
        console.error(`CoinRemitter ${currency} validate error:`, result.error || "Unknown error");
      }
      return result.success && result.data?.valid === true;
    } catch (error) {
      console.error(`Failed to validate ${currency} address:`, error);
      return false;
    }
  }

  async estimateWithdraw(
    currency: string,
    amount: string,
    address?: string
  ): Promise<EstimateWithdrawResponse | null> {
    const client = this.getClient(currency);
    if (!client) return null;

    try {
      const param: any = { amount };
      if (address) {
        param.address = address;
      }

      const result = await client.estimateWithdraw(param);
      if (result.success) {
        return { success: true, data: result.data };
      }
      console.error(`CoinRemitter ${currency} estimate error:`, result.error || "Unknown error");
      return null;
    } catch (error) {
      console.error(`Failed to estimate ${currency} withdrawal:`, error);
      return null;
    }
  }

  async withdraw(
    currency: string,
    amount: string,
    address: string,
    speed: "low" | "medium" | "priority" = "medium"
  ): Promise<WithdrawResponse | null> {
    const client = this.getClient(currency);
    if (!client) {
      console.error(`No credentials configured for ${currency}`);
      return null;
    }

    try {
      const result = await client.withdraw({
        amount,
        address,
        withdrawal_speed: speed,
      });

      if (result.success) {
        return { success: true, data: result.data };
      }
      console.error(`CoinRemitter ${currency} withdraw error:`, result.error || "Unknown error");
      return null;
    } catch (error) {
      console.error(`Failed to withdraw ${currency}:`, error);
      return null;
    }
  }

  async getTransaction(currency: string, transactionId: string): Promise<GetTransactionResponse | null> {
    const client = this.getClient(currency);
    if (!client) return null;

    try {
      const result = await client.getTransaction({ id: transactionId });
      if (result.success) {
        return { success: true, data: result.data };
      }
      console.error(`CoinRemitter ${currency} get-transaction error:`, result.error || "Unknown error");
      return null;
    } catch (error) {
      console.error(`Failed to get ${currency} transaction:`, error);
      return null;
    }
  }

  /**
   * Get all transactions for a specific address (used for polling fallback)
   */
  async getTransactionsByAddress(currency: string, address: string): Promise<GetTransactionsByAddressResponse | null> {
    const client = this.getClient(currency);
    if (!client) return null;

    try {
      const result = await client.getTransactionByAddress({ address });
      if (result.success) {
        return { success: true, data: result.data || [] };
      }
      console.error(`CoinRemitter ${currency} get-transactions-by-address error:`, result.error || "Unknown error");
      return null;
    } catch (error) {
      console.error(`Failed to get ${currency} transactions for address ${address}:`, error);
      return null;
    }
  }

  parseWebhook(payload: any): WebhookPayload | null {
    if (!payload || !payload.id || !payload.coin_symbol) {
      return null;
    }
    return payload as WebhookPayload;
  }

  /**
   * Verify webhook authenticity by checking if the transaction exists in CoinRemitter
   * Returns the verified transaction data if valid, null if verification fails
   * This is more secure than just trusting the payload - we verify with CoinRemitter API
   * 
   * @param currency - The currency symbol (BTC, ETH, etc)
   * @param transactionId - The CoinRemitter transaction ID
   * @param expectedAddress - Our stored deposit address to verify against
   * @param expectedWalletId - Our stored CoinRemitter wallet ID to verify against
   * @param expectedAmount - The amount from the webhook to verify matches
   * @param minConfirmations - Minimum confirmations required to consider transaction valid
   */
  async verifyWebhookTransaction(
    currency: string, 
    transactionId: string, 
    expectedAddress: string,
    expectedWalletId: string,
    expectedAmount: string,
    minConfirmations: number = 1
  ): Promise<{ data: NonNullable<GetTransactionResponse["data"]>; isConfirmed: boolean } | null> {
    try {
      const tx = await this.getTransaction(currency, transactionId);
      if (!tx || !tx.success || !tx.data) {
        console.error(`SECURITY: Transaction ${transactionId} not found in CoinRemitter`);
        return null;
      }

      // Verify the address matches our stored address
      if (tx.data.address !== expectedAddress) {
        console.error(`SECURITY: Address mismatch. Expected ${expectedAddress}, got ${tx.data.address}`);
        return null;
      }

      // Verify the CoinRemitter wallet_id matches our stored wallet id
      if (tx.data.wallet_id !== expectedWalletId) {
        console.error(`SECURITY: Wallet ID mismatch. Expected ${expectedWalletId}, got ${tx.data.wallet_id}`);
        return null;
      }

      // Verify the currency matches
      if (tx.data.coin_symbol !== currency) {
        console.error(`SECURITY: Currency mismatch. Expected ${currency}, got ${tx.data.coin_symbol}`);
        return null;
      }

      // Verify transaction type is receive (deposit)
      if (tx.data.type !== "receive") {
        console.error(`SECURITY: Transaction type is ${tx.data.type}, expected receive`);
        return null;
      }

      // Verify amount matches what was reported
      if (tx.data.amount !== expectedAmount) {
        console.error(`SECURITY: Amount mismatch. Expected ${expectedAmount}, got ${tx.data.amount}`);
        return null;
      }

      // Enforce strict confirmation check: status must be "confirm" AND confirmations >= minimum
      const isConfirmed = tx.data.status === "confirm" && tx.data.confirmations >= minConfirmations;

      console.log(`Webhook verified: ${transactionId} - amount: ${tx.data.amount}, confirmations: ${tx.data.confirmations}/${minConfirmations}, status: ${tx.data.status}, confirmed: ${isConfirmed}`);
      
      return { data: tx.data, isConfirmed };
    } catch (error) {
      console.error("Webhook verification error:", error);
      return null;
    }
  }

  /**
   * Get minimum confirmations required for each currency
   */
  getMinConfirmations(currency: string): number {
    const confirmations: Record<string, number> = {
      BTC: 3,   // Bitcoin: 3 confirmations (~30 min)
      ETH: 12,  // Ethereum: 12 confirmations (~3 min)
      USDT: 12, // USDT (ERC20): 12 confirmations
      LTC: 6,   // Litecoin: 6 confirmations (~15 min)
      TRX: 20,  // Tron: 20 confirmations (~1 min)
    };
    return confirmations[currency] || 6;
  }
}

export const coinRemitter = new CoinRemitterService();
