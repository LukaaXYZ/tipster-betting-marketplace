import type { SupportedCurrency } from "@shared/schema";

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

const API_BASE = "https://api.coinremitter.com/v1";

export class CoinRemitterService {
  private wallets: CoinRemitterWalletCredentials = {};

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
      }
    }
  }

  private getCredentials(currency: string): CoinRemitterConfig | null {
    return this.wallets[currency] || null;
  }

  isConfigured(currency: string): boolean {
    return !!this.getCredentials(currency);
  }

  getConfiguredCurrencies(): string[] {
    return Object.keys(this.wallets);
  }

  async createAddress(currency: string, label?: string): Promise<CreateAddressResponse | null> {
    const creds = this.getCredentials(currency);
    if (!creds) {
      console.error(`No credentials configured for ${currency}`);
      return null;
    }

    try {
      const formData = new URLSearchParams();
      if (label) {
        formData.append("label", label.slice(0, 20));
      }

      const response = await fetch(`${API_BASE}/address/create`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      const data = await response.json();
      console.log(`CoinRemitter ${currency} address response:`, JSON.stringify(data));
      
      // CoinRemitter v1 API returns success: true
      if (data.success && data.data) {
        return {
          success: true,
          data: {
            wallet_id: data.data.wallet_id || "",
            wallet_name: data.data.wallet_name || "",
            coin: data.data.coin || currency,
            coin_symbol: data.data.coin_symbol || currency,
            address: data.data.address,
            explorer_url: data.data.explorer_url || "",
            label: data.data.label || label || "",
            qr_code: data.data.qr_code || "",
            minimum_deposit_amount: data.data.minimum_deposit_amount || "0",
            expire_on: data.data.expire_on || "",
            expire_on_timestamp: data.data.expire_on_timestamp || 0,
          }
        };
      }
      
      console.error(`CoinRemitter ${currency} address error:`, data.error || data.msg || "Unknown error");
      return null;
    } catch (error) {
      console.error(`Failed to create ${currency} address:`, error);
      return null;
    }
  }

  async validateAddress(currency: string, address: string): Promise<boolean> {
    const creds = this.getCredentials(currency);
    if (!creds) return false;

    try {
      const formData = new URLSearchParams();
      formData.append("address", address);

      const response = await fetch(`${API_BASE}/address/validate`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      const data = await response.json();
      if (!data.success) {
        console.error(`CoinRemitter ${currency} validate error:`, data.error || "Unknown error");
      }
      return data.success && data.data?.valid === true;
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
    const creds = this.getCredentials(currency);
    if (!creds) return null;

    try {
      const formData = new URLSearchParams();
      formData.append("amount", amount);
      if (address) {
        formData.append("address", address);
      }

      const response = await fetch(`${API_BASE}/withdraw/estimate`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      const data = await response.json();
      if (data.success) {
        return { success: true, data: data.data };
      }
      console.error(`CoinRemitter ${currency} estimate error:`, data.error || "Unknown error");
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
    const creds = this.getCredentials(currency);
    if (!creds) {
      console.error(`No credentials configured for ${currency}`);
      return null;
    }

    try {
      const formData = new URLSearchParams();
      formData.append("amount", amount);
      formData.append("address", address);
      formData.append("withdrawal_speed", speed);

      const response = await fetch(`${API_BASE}/withdraw`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      const data = await response.json();
      if (data.success) {
        return { success: true, data: data.data };
      }
      console.error(`CoinRemitter ${currency} withdraw error:`, data.error || "Unknown error");
      return null;
    } catch (error) {
      console.error(`Failed to withdraw ${currency}:`, error);
      return null;
    }
  }

  async getTransaction(currency: string, transactionId: string): Promise<GetTransactionResponse | null> {
    const creds = this.getCredentials(currency);
    if (!creds) return null;

    try {
      const formData = new URLSearchParams();
      formData.append("id", transactionId);

      const response = await fetch(`${API_BASE}/transaction`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      const data = await response.json();
      if (data.success) {
        return { success: true, data: data.data };
      }
      console.error(`CoinRemitter ${currency} get-transaction error:`, data.error || "Unknown error");
      return null;
    } catch (error) {
      console.error(`Failed to get ${currency} transaction:`, error);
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
