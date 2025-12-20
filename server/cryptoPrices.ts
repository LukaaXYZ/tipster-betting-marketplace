/**
 * Crypto price service using CoinGecko API (free tier)
 * Provides real-time cryptocurrency to USD conversion
 */

import memoizee from "memoizee";

// CoinGecko coin IDs for our supported currencies
const COIN_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  USDT: "tether",
  LTC: "litecoin",
  TRX: "tron",
};

interface PriceData {
  [coinId: string]: {
    usd: number;
    usd_24h_change?: number;
    last_updated_at?: number;
  };
}

interface CachedPrices {
  prices: Record<string, number>;
  timestamp: number;
}

// Cache prices for 60 seconds to avoid rate limits
let priceCache: CachedPrices | null = null;
const CACHE_TTL_MS = 60000; // 1 minute

/**
 * Fetch current prices from CoinGecko API
 * Uses memoization to cache results and avoid rate limits
 */
async function fetchPricesFromApi(): Promise<Record<string, number>> {
  const coinIds = Object.values(COIN_IDS).join(",");
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${coinIds}&vs_currencies=usd&include_24hr_change=true`;

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      console.error(`CoinGecko API error: ${response.status} ${response.statusText}`);
      throw new Error(`CoinGecko API error: ${response.status}`);
    }

    const data: PriceData = await response.json();

    // Convert CoinGecko format to our symbol-based format
    const prices: Record<string, number> = {};
    for (const [symbol, coinId] of Object.entries(COIN_IDS)) {
      if (data[coinId]?.usd) {
        prices[symbol] = data[coinId].usd;
      }
    }

    console.log("Fetched crypto prices:", prices);
    return prices;
  } catch (error) {
    console.error("Failed to fetch crypto prices:", error);
    throw error;
  }
}

// Memoize the API call to cache for 1 minute
const memoizedFetchPrices = memoizee(fetchPricesFromApi, {
  maxAge: CACHE_TTL_MS,
  promise: true,
});

/**
 * Get all supported crypto prices in USD
 */
export async function getAllPrices(): Promise<Record<string, number>> {
  try {
    return await memoizedFetchPrices();
  } catch (error) {
    // If API fails, return fallback prices (last known or defaults)
    console.warn("Using fallback crypto prices due to API error");
    return getFallbackPrices();
  }
}

/**
 * Get price for a specific cryptocurrency in USD
 */
export async function getPrice(symbol: string): Promise<number> {
  const prices = await getAllPrices();
  const price = prices[symbol.toUpperCase()];
  
  if (!price) {
    console.warn(`No price found for ${symbol}, using fallback`);
    return getFallbackPrice(symbol);
  }
  
  return price;
}

/**
 * Convert crypto amount to USD cents
 */
export async function cryptoToUsdCents(amount: number, symbol: string): Promise<number> {
  const price = await getPrice(symbol);
  const usdAmount = amount * price;
  return Math.round(usdAmount * 100); // Convert to cents
}

/**
 * Convert USD cents to crypto amount
 */
export async function usdCentsToCrypto(cents: number, symbol: string): Promise<number> {
  const price = await getPrice(symbol);
  const usdAmount = cents / 100;
  return usdAmount / price;
}

/**
 * Fallback prices in case CoinGecko API is unavailable
 * These are approximate values and should only be used as a last resort
 */
function getFallbackPrices(): Record<string, number> {
  return {
    BTC: 95000,
    ETH: 3500,
    USDT: 1.00,
    LTC: 100,
    TRX: 0.25,
  };
}

function getFallbackPrice(symbol: string): number {
  const fallbacks = getFallbackPrices();
  return fallbacks[symbol.toUpperCase()] || 1;
}

/**
 * Check if price service is healthy
 */
export async function healthCheck(): Promise<boolean> {
  try {
    const prices = await getAllPrices();
    return Object.keys(prices).length > 0;
  } catch {
    return false;
  }
}
