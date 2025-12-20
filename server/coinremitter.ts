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
      const formData = new FormData();
      if (label) {
        formData.append("label", label.slice(0, 20));
      }

      const response = await fetch(`${API_BASE}/address/create`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
        },
        body: formData,
      });

      const data = await response.json();
      return data as CreateAddressResponse;
    } catch (error) {
      console.error(`Failed to create ${currency} address:`, error);
      return null;
    }
  }

  async validateAddress(currency: string, address: string): Promise<boolean> {
    const creds = this.getCredentials(currency);
    if (!creds) return false;

    try {
      const formData = new FormData();
      formData.append("address", address);

      const response = await fetch(`${API_BASE}/address/validate`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
        },
        body: formData,
      });

      const data = await response.json();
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
      const formData = new FormData();
      formData.append("amount", amount);
      if (address) {
        formData.append("address", address);
      }

      const response = await fetch(`${API_BASE}/withdraw/estimate`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
        },
        body: formData,
      });

      return (await response.json()) as EstimateWithdrawResponse;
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
      const formData = new FormData();
      formData.append("amount", amount);
      formData.append("address", address);
      formData.append("withdrawal_speed", speed);

      const response = await fetch(`${API_BASE}/withdraw`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
        },
        body: formData,
      });

      return (await response.json()) as WithdrawResponse;
    } catch (error) {
      console.error(`Failed to withdraw ${currency}:`, error);
      return null;
    }
  }

  async getTransaction(currency: string, transactionId: string): Promise<GetTransactionResponse | null> {
    const creds = this.getCredentials(currency);
    if (!creds) return null;

    try {
      const formData = new FormData();
      formData.append("id", transactionId);

      const response = await fetch(`${API_BASE}/transaction`, {
        method: "POST",
        headers: {
          "x-api-key": creds.apiKey,
          "x-api-password": creds.apiPassword,
        },
        body: formData,
      });

      return (await response.json()) as GetTransactionResponse;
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
}

export const coinRemitter = new CoinRemitterService();
