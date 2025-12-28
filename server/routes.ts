import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertWaitlistSchema, insertBetSlipSchema } from "@shared/schema";
import { Resend } from "resend";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";
import { setupAuth, registerAuthRoutes, isAuthenticated, authStorage } from "./replit_integrations/auth";
import { createPublicClient, http, parseAbi } from "viem";
import { polygon, base, arbitrum, mainnet } from "viem/chains";
import * as sportsApi from "./sportsApi";

// ============================================
// Rate Limiting
// ============================================

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimits = new Map<string, RateLimitEntry>();

// Rate limit config: max requests per window
const RATE_LIMIT_CONFIG = {
  depositAddress: { maxRequests: 10, windowMs: 60 * 60 * 1000 }, // 10 per hour
  withdrawal: { maxRequests: 5, windowMs: 60 * 60 * 1000 }, // 5 per hour
};

function checkRateLimit(key: string, config: { maxRequests: number; windowMs: number }): { allowed: boolean; remaining: number; resetAt: Date } {
  const now = Date.now();
  const entry = rateLimits.get(key);
  
  if (!entry || now >= entry.resetAt) {
    // Reset or create new entry
    const newEntry = { count: 1, resetAt: now + config.windowMs };
    rateLimits.set(key, newEntry);
    return { allowed: true, remaining: config.maxRequests - 1, resetAt: new Date(newEntry.resetAt) };
  }
  
  if (entry.count >= config.maxRequests) {
    return { allowed: false, remaining: 0, resetAt: new Date(entry.resetAt) };
  }
  
  entry.count++;
  return { allowed: true, remaining: config.maxRequests - entry.count, resetAt: new Date(entry.resetAt) };
}

// Clean up old rate limit entries periodically
setInterval(() => {
  const now = Date.now();
  const keysToDelete: string[] = [];
  rateLimits.forEach((entry, key) => {
    if (now >= entry.resetAt) {
      keysToDelete.push(key);
    }
  });
  keysToDelete.forEach(key => rateLimits.delete(key));
}, 5 * 60 * 1000); // Clean up every 5 minutes

// USDC contract addresses per chain
const USDC_ADDRESSES: Record<string, `0x${string}`> = {
  polygon: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
  base: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  arbitrum: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
  ethereum: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
};

// Platform wallet address
const PLATFORM_WALLET = (process.env.PLATFORM_WALLET_ADDRESS || "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0").toLowerCase();

// Chain configs for viem
const CHAINS: Record<string, any> = {
  polygon,
  base,
  arbitrum,
  ethereum: mainnet,
};

// Get RPC URL for chain (use public RPCs, can upgrade to Alchemy/Infura later)
function getRpcUrl(chain: string): string {
  const rpcUrls: Record<string, string> = {
    polygon: process.env.POLYGON_RPC_URL || "https://polygon-rpc.com",
    base: process.env.BASE_RPC_URL || "https://mainnet.base.org",
    arbitrum: process.env.ARBITRUM_RPC_URL || "https://arb1.arbitrum.io/rpc",
    ethereum: process.env.ETHEREUM_RPC_URL || "https://eth.llamarpc.com",
  };
  return rpcUrls[chain] || rpcUrls.polygon;
}

// Create viem client for a chain
function getClient(chain: string) {
  return createPublicClient({
    chain: CHAINS[chain] || polygon,
    transport: http(getRpcUrl(chain)),
  });
}

// ERC20 Transfer event ABI for decoding
const ERC20_ABI = parseAbi([
  "event Transfer(address indexed from, address indexed to, uint256 value)",
]);

// Verify a USDC deposit transaction on-chain
async function verifyUsdcDeposit(txHash: string, chain: string, expectedAmount: number): Promise<{
  verified: boolean;
  actualAmount?: number;
  fromAddress?: string;
  error?: string;
}> {
  try {
    const client = getClient(chain);
    const usdcAddress = USDC_ADDRESSES[chain];
    
    if (!usdcAddress) {
      return { verified: false, error: `Unsupported chain: ${chain}` };
    }

    // Get transaction receipt
    const receipt = await client.getTransactionReceipt({ hash: txHash as `0x${string}` });
    
    if (!receipt) {
      return { verified: false, error: "Transaction not found" };
    }

    if (receipt.status !== "success") {
      return { verified: false, error: "Transaction failed" };
    }

    // Find USDC Transfer event to platform wallet
    for (const log of receipt.logs) {
      if (log.address.toLowerCase() !== usdcAddress.toLowerCase()) continue;
      
      try {
        // Decode the Transfer event
        const [from, to, value] = [
          `0x${log.topics[1]?.slice(26)}`.toLowerCase(),
          `0x${log.topics[2]?.slice(26)}`.toLowerCase(),
          BigInt(log.data),
        ];

        if (to === PLATFORM_WALLET) {
          // USDC has 6 decimals
          const amountInDollars = Number(value) / 1_000_000;
          const amountInCents = Math.round(amountInDollars * 100);
          
          return {
            verified: true,
            actualAmount: amountInCents,
            fromAddress: from,
          };
        }
      } catch (e) {
        // Not a valid Transfer event, continue
        continue;
      }
    }

    return { verified: false, error: "No USDC transfer to platform wallet found in transaction" };
  } catch (error: any) {
    console.error("Verification error:", error);
    return { verified: false, error: error.message || "Verification failed" };
  }
}

// Resend connector authentication (uses Replit's managed credentials)
interface ResendCredentials {
  apiKey: string;
  fromEmail: string;
}

async function getResendCredentials(): Promise<ResendCredentials | null> {
  try {
    const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
    const xReplitToken = process.env.REPL_IDENTITY 
      ? 'repl ' + process.env.REPL_IDENTITY 
      : process.env.WEB_REPL_RENEWAL 
      ? 'depl ' + process.env.WEB_REPL_RENEWAL 
      : null;

    if (!xReplitToken || !hostname) {
      return null;
    }

    const response = await fetch(
      'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
      {
        headers: {
          'Accept': 'application/json',
          'X_REPLIT_TOKEN': xReplitToken
        }
      }
    );

    const data = await response.json();
    const connectionSettings = data.items?.[0];

    if (!connectionSettings || !connectionSettings.settings?.api_key) {
      return null;
    }

    return {
      apiKey: connectionSettings.settings.api_key,
      fromEmail: connectionSettings.settings.from_email || "Tipster <onboarding@resend.dev>"
    };
  } catch (error) {
    console.error("Failed to get Resend credentials:", error);
    return null;
  }
}

async function sendWaitlistEmail(email: string): Promise<void> {
  try {
    const credentials = await getResendCredentials();
    
    if (!credentials) {
      console.log("Resend not configured - skipping email to:", email);
      return;
    }

    console.log("Sending email with fromEmail:", credentials.fromEmail);
    const resend = new Resend(credentials.apiKey);

    const result = await resend.emails.send({
      from: credentials.fromEmail,
      to: email,
      subject: "Welcome to Tipster - You're on the Waitlist!",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 20px; text-align: center; border-radius: 8px; margin-bottom: 30px; }
              .header h1 { margin: 0; font-size: 32px; }
              .content { background: #f9fafb; padding: 30px; border-radius: 8px; margin-bottom: 20px; }
              .feature { background: white; padding: 20px; margin: 15px 0; border-radius: 6px; border-left: 4px solid #667eea; }
              .feature h3 { margin: 0 0 10px 0; color: #667eea; }
              .feature p { margin: 0; color: #666; }
              .cta { text-align: center; padding: 20px; }
              .footer { text-align: center; color: #999; font-size: 14px; margin-top: 30px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>Welcome to Tipster</h1>
              <p style="margin: 10px 0 0 0; font-size: 18px;">You're on the waitlist!</p>
            </div>
            
            <div class="content">
              <p>Thanks for joining our exclusive waitlist! You're among the first to experience the future of risk-free betting tips.</p>
              
              <div class="feature">
                <h3>Only Pay if it Wins</h3>
                <p>Revolutionary pay-on-win model - automatic refunds on losing bets. Zero risk for buyers.</p>
              </div>
              
              <div class="feature">
                <h3>Earn from Your Tips</h3>
                <p>Share your betting expertise and earn money when your predictions win. Turn knowledge into income.</p>
              </div>
              
              <div class="feature">
                <h3>Real-time Odds</h3>
                <p>Live odds integration ensures you always see current betting lines and maximize value.</p>
              </div>
              
              <div class="feature">
                <h3>Leaderboard Rankings</h3>
                <p>Track top tipsters by win rate and earnings. Follow the best performers and build your reputation.</p>
              </div>
            </div>
            
            <div class="cta">
              <p style="font-size: 16px; color: #666;">We'll notify you as soon as we launch. Stay tuned!</p>
            </div>
            
            <div class="footer">
              <p>You're receiving this because you signed up for the Tipster waitlist.</p>
              <p>Questions? Just reply to this email.</p>
            </div>
          </body>
        </html>
      `
    });
    console.log("Waitlist confirmation email sent to:", email);
    console.log("Resend API response:", JSON.stringify(result, null, 2));
  } catch (error) {
    // Don't fail the registration if email fails - just log it
    console.error("Failed to send waitlist email:", error);
    if (error && typeof error === 'object') {
      console.error("Error details:", JSON.stringify(error, null, 2));
    }
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication (BEFORE other routes)
  await setupAuth(app);
  registerAuthRoutes(app);

  // Waitlist registration endpoint
  app.post("/api/waitlist", async (req, res) => {
    try {
      // Validate request body
      const result = insertWaitlistSchema.safeParse(req.body);
      
      if (!result.success) {
        return res.status(400).json({ 
          error: "Invalid email address",
          details: result.error.issues 
        });
      }

      const { email } = result.data;

      // Check if email already exists
      const existing = await storage.getWaitlistByEmail(email);
      if (existing) {
        return res.status(200).json({ 
          message: "You're already on the waitlist!",
          alreadyRegistered: true,
          joinedAt: existing.joinedAt
        });
      }

      // Add to waitlist
      const waitlistEntry = await storage.addToWaitlist({ email });

      // Send confirmation email (non-blocking)
      sendWaitlistEmail(email).catch(err => 
        console.error("Email send failed:", err)
      );

      return res.status(201).json({ 
        message: "Successfully joined the waitlist!",
        alreadyRegistered: false,
        email: waitlistEntry.email,
        joinedAt: waitlistEntry.joinedAt
      });

    } catch (error) {
      console.error("Waitlist registration error:", error);
      return res.status(500).json({ 
        error: "Failed to join waitlist. Please try again." 
      });
    }
  });

  // Admin endpoint to delete waitlist entry (for testing - add auth later)
  app.delete("/api/waitlist/:email", async (req, res) => {
    try {
      const { email } = req.params;
      const deleted = await storage.deleteWaitlistByEmail(email);
      
      if (deleted) {
        return res.json({ 
          message: "Email removed from waitlist",
          email 
        });
      } else {
        return res.status(404).json({ 
          error: "Email not found in waitlist" 
        });
      }
    } catch (error) {
      console.error("Waitlist delete error:", error);
      return res.status(500).json({ 
        error: "Failed to delete from waitlist" 
      });
    }
  });

  // Export waitlist emails endpoint
  // NOTE: In production, add authentication to protect this endpoint
  app.get("/api/waitlist/export", async (req, res) => {
    try {
      const entries = await storage.getAllWaitlist();
      const format = req.query.format || 'json';

      if (format === 'csv') {
        // Export as CSV
        const csv = [
          'Email,Joined At',
          ...entries.map(e => `${e.email},${e.joinedAt.toISOString()}`)
        ].join('\n');
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=waitlist.csv');
        return res.send(csv);
      } else {
        // Export as JSON (default)
        return res.json({ 
          count: entries.length,
          exportedAt: new Date().toISOString(),
          entries: entries.map(e => ({
            email: e.email,
            joinedAt: e.joinedAt
          }))
        });
      }
    } catch (error) {
      console.error("Waitlist export error:", error);
      return res.status(500).json({ 
        error: "Failed to export waitlist" 
      });
    }
  });

  // ============================================
  // Sports API Routes (AllSportsAPI integration)
  // ============================================

  // Get all leagues
  app.get("/api/sports/leagues", async (req, res) => {
    try {
      const leagues = await sportsApi.getAllLeagues();
      return res.json({ leagues });
    } catch (error) {
      console.error("Get leagues error:", error);
      return res.status(500).json({ error: "Failed to fetch leagues" });
    }
  });

  // Get popular leagues
  app.get("/api/sports/leagues/popular", async (req, res) => {
    try {
      const leagues = await sportsApi.getPopularLeagues();
      return res.json({ leagues });
    } catch (error) {
      console.error("Get popular leagues error:", error);
      return res.status(500).json({ error: "Failed to fetch popular leagues" });
    }
  });

  // Get upcoming fixtures
  app.get("/api/sports/fixtures", async (req, res) => {
    try {
      const { leagueId, days } = req.query;
      const fixtures = await sportsApi.getUpcomingFixtures(
        leagueId as string | undefined,
        days ? parseInt(days as string) : 7
      );
      return res.json({ fixtures });
    } catch (error) {
      console.error("Get fixtures error:", error);
      return res.status(500).json({ error: "Failed to fetch fixtures" });
    }
  });

  // Get odds for a specific match (basic)
  app.get("/api/sports/odds/:matchId", async (req, res) => {
    try {
      const { matchId } = req.params;
      const odds = await sportsApi.getMatchOdds(matchId);
      return res.json({ odds });
    } catch (error) {
      console.error("Get odds error:", error);
      return res.status(500).json({ error: "Failed to fetch odds" });
    }
  });

  // Get full odds with all markets (100+ markets including cards, corners, goalscorer)
  // Use ?all=true to get all 200+ markets (default returns ~20-30 popular markets)
  // Supports POST with matchContext for smart Asian line filtering
  app.get("/api/sports/full-odds/:matchId", async (req, res) => {
    try {
      const { matchId } = req.params;
      const allMarkets = req.query.all === 'true';
      const odds = await sportsApi.getMatchFullOdds(matchId, { allMarkets });
      return res.json({ odds });
    } catch (error) {
      console.error("Get full odds error:", error);
      return res.status(500).json({ error: "Failed to fetch full odds" });
    }
  });
  
  // POST version with match context for smart Asian line filtering
  app.post("/api/sports/full-odds/:matchId", async (req, res) => {
    try {
      const { matchId } = req.params;
      const allMarkets = req.query.all === 'true';
      const matchContext = req.body?.matchContext;
      const odds = await sportsApi.getMatchFullOdds(matchId, { allMarkets, matchContext });
      return res.json({ odds });
    } catch (error) {
      console.error("Get full odds error:", error);
      return res.status(500).json({ error: "Failed to fetch full odds" });
    }
  });

  // ============================================
  // Basketball API Routes
  // ============================================

  // Get top basketball leagues
  app.get("/api/basketball/leagues", async (req, res) => {
    try {
      const leagues = await sportsApi.getTopBasketballLeagues();
      return res.json({ leagues });
    } catch (error) {
      console.error("Get basketball leagues error:", error);
      return res.status(500).json({ error: "Failed to fetch basketball leagues" });
    }
  });

  // Get basketball fixtures with odds
  app.get("/api/basketball/fixtures", async (req, res) => {
    try {
      const { leagueId } = req.query;
      const result = await sportsApi.getBasketballFixturesWithOdds(leagueId as string | undefined);
      return res.json(result);
    } catch (error) {
      console.error("Get basketball fixtures error:", error);
      return res.status(500).json({ error: "Failed to fetch basketball fixtures" });
    }
  });

  // Get basketball odds for a specific match
  app.get("/api/basketball/odds/:matchId", async (req, res) => {
    try {
      const { matchId } = req.params;
      const oddsData = await sportsApi.getBasketballOdds(matchId);
      const odds = sportsApi.transformBasketballOdds(matchId, oddsData);
      return res.json({ odds });
    } catch (error) {
      console.error("Get basketball odds error:", error);
      return res.status(500).json({ error: "Failed to fetch basketball odds" });
    }
  });

  // ============================================
  // Fixture Status API (for live/finished tracking)
  // ============================================

  // Get status for multiple fixtures (for bet slip status checking)
  app.post("/api/sports/fixtures/status", async (req, res) => {
    try {
      const { fixtureIds } = req.body;
      if (!fixtureIds || !Array.isArray(fixtureIds)) {
        return res.status(400).json({ error: "fixtureIds array is required" });
      }
      
      const statuses = await sportsApi.getFixturesStatus(fixtureIds);
      return res.json({ statuses });
    } catch (error) {
      console.error("Get fixture statuses error:", error);
      return res.status(500).json({ error: "Failed to fetch fixture statuses" });
    }
  });

  // Get wallet balance
  app.get("/api/wallet/:visitorId", async (req, res) => {
    try {
      const { visitorId } = req.params;
      const wallet = await storage.getOrCreateWallet(visitorId);
      return res.json({ 
        balance: wallet.balance,
        walletId: wallet.id
      });
    } catch (error) {
      console.error("Get wallet error:", error);
      return res.status(500).json({ error: "Failed to get wallet" });
    }
  });

  // Get transaction history
  app.get("/api/wallet/:visitorId/transactions", async (req, res) => {
    try {
      const { visitorId } = req.params;
      const wallet = await storage.getWalletByVisitorId(visitorId);
      
      if (!wallet) {
        return res.json({ transactions: [] });
      }
      
      const transactions = await storage.getTransactionsByWalletId(wallet.id);
      return res.json({ transactions });
    } catch (error) {
      console.error("Get transactions error:", error);
      return res.status(500).json({ error: "Failed to get transactions" });
    }
  });

  // Create checkout session for wallet top-up
  app.post("/api/wallet/topup", async (req, res) => {
    try {
      const { visitorId, amount } = req.body;
      
      if (!visitorId || !amount || amount < 5) {
        return res.status(400).json({ error: "Invalid request. Minimum top-up is $5." });
      }

      const wallet = await storage.getOrCreateWallet(visitorId);
      const stripe = await getUncachableStripeClient();
      
      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;
      
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'Wallet Top-up',
              description: `Add $${amount} to your Tipster wallet`,
            },
            unit_amount: amount * 100,
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${baseUrl}/wallet?success=true&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/wallet?canceled=true`,
        metadata: {
          walletId: wallet.id,
          visitorId,
          amount: amount.toString(),
        },
      });

      await storage.createTransaction({
        walletId: wallet.id,
        type: 'topup',
        amount: amount * 100,
        description: `Wallet top-up: $${amount}`,
        stripeSessionId: session.id,
        status: 'pending',
      });

      return res.json({ url: session.url });
    } catch (error) {
      console.error("Checkout error:", error);
      return res.status(500).json({ error: "Failed to create checkout session" });
    }
  });

  // Verify checkout session and credit wallet
  app.post("/api/wallet/verify-session", async (req, res) => {
    try {
      const { sessionId, visitorId } = req.body;
      
      if (!sessionId || !visitorId) {
        return res.status(400).json({ error: "Missing session ID or visitor ID" });
      }

      const transaction = await storage.getTransactionByStripeSessionId(sessionId);
      
      if (!transaction) {
        return res.status(404).json({ error: "Transaction not found" });
      }

      const transactionWallet = await storage.getWalletById(transaction.walletId);
      if (!transactionWallet || transactionWallet.visitorId !== visitorId) {
        return res.status(403).json({ error: "Unauthorized" });
      }

      if (transaction.status === 'completed') {
        return res.json({ 
          success: true, 
          alreadyProcessed: true,
          balance: transactionWallet.balance
        });
      }

      const stripe = await getUncachableStripeClient();
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      
      if (session.payment_status !== 'paid') {
        return res.json({ 
          success: false, 
          status: 'pending',
          balance: transactionWallet.balance
        });
      }

      const amountInCents = transaction.amount;
      const newBalance = transactionWallet.balance + amountInCents;
      
      await storage.updateWalletBalance(transactionWallet.id, newBalance);
      await storage.updateTransactionStatus(transaction.id, 'completed');

      return res.json({ 
        success: true, 
        balance: newBalance,
        credited: amountInCents
      });
    } catch (error) {
      console.error("Verify session error:", error);
      return res.status(500).json({ error: "Failed to verify session" });
    }
  });

  // Get Stripe publishable key for frontend
  app.get("/api/stripe/publishable-key", async (req, res) => {
    try {
      const publishableKey = await getStripePublishableKey();
      return res.json({ publishableKey });
    } catch (error) {
      console.error("Get publishable key error:", error);
      return res.status(500).json({ error: "Failed to get Stripe key" });
    }
  });

  // Link wallet address to platform account
  app.post("/api/wallet/link-address", async (req, res) => {
    try {
      const { visitorId, walletAddress } = req.body;
      
      if (!visitorId || !walletAddress) {
        return res.status(400).json({ error: "Missing visitor ID or wallet address" });
      }

      const wallet = await storage.getOrCreateWallet(visitorId);
      await storage.updateWalletAddress(wallet.id, walletAddress);
      
      return res.json({ success: true, walletId: wallet.id });
    } catch (error) {
      console.error("Link wallet address error:", error);
      return res.status(500).json({ error: "Failed to link wallet address" });
    }
  });

  // Record crypto deposit with on-chain verification
  app.post("/api/wallet/crypto-deposit", async (req, res) => {
    try {
      const { visitorId, txHash, amount, chain } = req.body;
      
      if (!visitorId || !txHash || !chain) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Check if transaction already processed
      const existingTx = await storage.getTransactionByTxHash(txHash);
      if (existingTx) {
        const wallet = await storage.getWalletByVisitorId(visitorId);
        return res.status(200).json({ 
          success: true, 
          alreadyProcessed: true,
          message: "Transaction already recorded",
          balance: wallet?.balance || 0
        });
      }

      // Verify the transaction on-chain
      console.log(`Verifying deposit: txHash=${txHash}, chain=${chain}`);
      const verification = await verifyUsdcDeposit(txHash, chain, amount ? Math.round(amount * 100) : 0);
      
      if (!verification.verified) {
        console.error(`Deposit verification failed: ${verification.error}`);
        return res.status(400).json({ 
          error: verification.error || "Transaction verification failed",
          verified: false
        });
      }

      const wallet = await storage.getOrCreateWallet(visitorId);
      const amountInCents = verification.actualAmount!;

      // Create verified transaction record
      const transaction = await storage.createTransaction({
        walletId: wallet.id,
        type: 'deposit',
        amount: amountInCents,
        description: `USDC deposit on ${chain} (verified)`,
        txHash,
        chain,
        fromAddress: verification.fromAddress,
        toAddress: PLATFORM_WALLET,
        status: 'completed',
      });

      // Credit wallet balance
      const newBalance = wallet.balance + amountInCents;
      await storage.updateWalletBalance(wallet.id, newBalance);

      console.log(`Deposit verified and credited: $${amountInCents / 100} to wallet ${wallet.id}`);

      return res.json({ 
        success: true, 
        verified: true,
        balance: newBalance,
        credited: amountInCents,
        transactionId: transaction.id
      });
    } catch (error) {
      console.error("Crypto deposit error:", error);
      return res.status(500).json({ error: "Failed to record deposit" });
    }
  });

  // Request withdrawal
  app.post("/api/wallet/withdraw", async (req, res) => {
    try {
      const { visitorId, amount, toAddress, chain } = req.body;
      
      if (!visitorId || !amount || !toAddress) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const wallet = await storage.getWalletByVisitorId(visitorId);
      
      if (!wallet) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      const amountInCents = Math.round(amount * 100);
      
      if (wallet.balance < amountInCents) {
        return res.status(400).json({ error: "Insufficient balance" });
      }

      // Create pending withdrawal transaction
      const transaction = await storage.createTransaction({
        walletId: wallet.id,
        type: 'withdrawal',
        amount: amountInCents,
        description: `USDC withdrawal request`,
        toAddress,
        chain: chain || 'polygon',
        status: 'pending',
      });

      // Deduct from balance immediately (hold)
      const newBalance = wallet.balance - amountInCents;
      await storage.updateWalletBalance(wallet.id, newBalance);

      // Auto-process withdrawal if system is configured
      const { processWithdrawal, isWithdrawalConfigured } = await import('./withdrawalService');
      
      if (isWithdrawalConfigured()) {
        const result = await processWithdrawal(transaction);
        
        // If txHash exists, transaction was sent on-chain (even if other errors occurred)
        if (result.txHash) {
          return res.json({ 
            success: true, 
            balance: newBalance,
            transactionId: transaction.id,
            txHash: result.txHash,
            message: "Withdrawal processed successfully."
          });
        }
        
        if (result.success) {
          return res.json({ 
            success: true, 
            balance: newBalance,
            transactionId: transaction.id,
            txHash: result.txHash,
            message: "Withdrawal processed successfully."
          });
        } else {
          // Only refund if no txHash - meaning no funds were actually sent
          await storage.updateWalletBalance(wallet.id, wallet.balance);
          return res.status(500).json({ 
            error: result.error || "Withdrawal processing failed",
            transactionId: transaction.id 
          });
        }
      }

      return res.json({ 
        success: true, 
        balance: newBalance,
        transactionId: transaction.id,
        message: "Withdrawal request submitted. Processing within 24 hours."
      });
    } catch (error) {
      console.error("Withdrawal error:", error);
      return res.status(500).json({ error: "Failed to process withdrawal" });
    }
  });

  // Admin: Process all pending withdrawals
  app.post("/api/admin/process-withdrawals", async (req, res) => {
    try {
      const { adminKey } = req.body;
      
      // Simple admin key check - should match ADMIN_KEY secret
      if (adminKey !== process.env.ADMIN_KEY) {
        return res.status(403).json({ error: "Unauthorized" });
      }

      const { processPendingWithdrawals, isWithdrawalConfigured } = await import('./withdrawalService');
      
      if (!isWithdrawalConfigured()) {
        return res.status(500).json({ error: "Withdrawal system not configured. Set WITHDRAWAL_PRIVATE_KEY secret." });
      }

      const result = await processPendingWithdrawals();
      
      return res.json(result);
    } catch (error) {
      console.error("Admin withdrawal processing error:", error);
      return res.status(500).json({ error: "Failed to process withdrawals" });
    }
  });

  // Admin: Check withdrawal system status
  app.get("/api/admin/withdrawal-status", async (req, res) => {
    try {
      const { isWithdrawalConfigured } = await import('./withdrawalService');
      const pendingWithdrawals = await storage.getPendingTransactionsByType('withdrawal');
      
      return res.json({
        configured: isWithdrawalConfigured(),
        pendingCount: pendingWithdrawals.length,
        pendingTotal: pendingWithdrawals.reduce((sum, t) => sum + t.amount, 0) / 100,
      });
    } catch (error) {
      return res.status(500).json({ error: "Failed to get status" });
    }
  });

  // === AUTHENTICATED ENDPOINTS ===

  // Update username
  app.patch("/api/user/username", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { username } = req.body;
      
      // Validate username
      if (!username || typeof username !== 'string') {
        return res.status(400).json({ error: "Username is required" });
      }
      
      const trimmedUsername = username.trim();
      
      // Username validation rules
      if (trimmedUsername.length < 3) {
        return res.status(400).json({ error: "Username must be at least 3 characters" });
      }
      if (trimmedUsername.length > 20) {
        return res.status(400).json({ error: "Username must be at most 20 characters" });
      }
      if (!/^[a-zA-Z0-9_]+$/.test(trimmedUsername)) {
        return res.status(400).json({ error: "Username can only contain letters, numbers, and underscores" });
      }
      
      // Check if username is already taken
      const existingUser = await authStorage.getUserByUsername(trimmedUsername);
      if (existingUser && existingUser.id !== userId) {
        return res.status(400).json({ error: "Username is already taken" });
      }
      
      // Update username
      const updatedUser = await authStorage.updateUsername(userId, trimmedUsername);
      
      if (!updatedUser) {
        return res.status(404).json({ error: "User not found" });
      }
      
      return res.json({ 
        success: true, 
        username: updatedUser.username,
        message: "Username updated successfully" 
      });
    } catch (error) {
      console.error("Update username error:", error);
      return res.status(500).json({ error: "Failed to update username" });
    }
  });

  // Get authenticated user's wallet (links visitor wallet to user account)
  app.get("/api/user/wallet", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      // First check if user already has a linked wallet
      let wallet = await storage.getWalletByUserId(userId);
      
      if (!wallet) {
        // Check if there's a visitorId in the request to migrate
        const visitorId = req.query.visitorId as string;
        if (visitorId) {
          wallet = await storage.getWalletByVisitorId(visitorId);
          if (wallet && !wallet.userId) {
            // Link this visitor wallet to the authenticated user
            wallet = await storage.linkUserToWallet(wallet.id, userId);
          }
        }
      }

      if (!wallet) {
        // Create a new wallet for the user
        const newVisitorId = `user_${userId}`;
        wallet = await storage.getOrCreateWallet(newVisitorId);
        wallet = await storage.linkUserToWallet(wallet.id, userId);
      }

      return res.json({
        wallet: {
          id: wallet.id,
          balance: wallet.balance,
          pendingBalance: wallet.pendingBalance,
          walletAddress: wallet.walletAddress,
          cryptoBalances: wallet.cryptoBalances,
        },
      });
    } catch (error) {
      console.error("Get user wallet error:", error);
      return res.status(500).json({ error: "Failed to get wallet" });
    }
  });

  // Get authenticated user's transactions
  app.get("/api/user/transactions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      const wallet = await storage.getWalletByUserId(userId);
      if (!wallet) {
        return res.json({ transactions: [] });
      }

      const transactions = await storage.getTransactionsByWalletId(wallet.id);
      
      return res.json({ 
        transactions: transactions.sort((a, b) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      });
    } catch (error) {
      console.error("Get user transactions error:", error);
      return res.status(500).json({ error: "Failed to get transactions" });
    }
  });

  // Check if user has purchased a specific slip
  app.get("/api/orders/check/:slipId", isAuthenticated, async (req: any, res) => {
    try {
      const buyerId = req.user.claims.sub;
      const { slipId } = req.params;

      const order = await storage.getOrderByBuyerAndSlip(buyerId, slipId);
      
      return res.json({ 
        purchased: !!order,
        order: order || null
      });
    } catch (error) {
      console.error("Check purchase status error:", error);
      return res.status(500).json({ error: "Failed to check purchase status" });
    }
  });

  // Purchase a bet slip
  app.post("/api/orders/purchase", isAuthenticated, async (req: any, res) => {
    try {
      const buyerId = req.user.claims.sub;
      const { slipId, sellerId, price } = req.body;

      if (!slipId || !sellerId || !price) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Prevent self-purchase: users cannot buy their own bet slips
      if (buyerId === sellerId) {
        console.log(`[Purchase] Self-purchase blocked: user ${buyerId} attempted to buy their own slip ${slipId}`);
        return res.status(400).json({ 
          error: "You cannot purchase your own bet slip",
          code: "SELF_PURCHASE_NOT_ALLOWED"
        });
      }

      // Get buyer's wallet
      const buyerWallet = await storage.getWalletByUserId(buyerId);
      if (!buyerWallet) {
        return res.status(400).json({ error: "No wallet found. Please set up your wallet first." });
      }

      const priceInCents = Math.round(price * 100);
      
      // Get crypto balances and current prices to calculate actual available balance
      const cryptoBalances = (buyerWallet.cryptoBalances as Record<string, number>) || {};
      const { getAllPrices } = await import('./cryptoPrices');
      const prices = await getAllPrices();
      
      // Calculate total available balance from crypto holdings at current market prices
      let totalAvailableCents = 0;
      for (const [symbol, amount] of Object.entries(cryptoBalances)) {
        if (amount > 0 && prices[symbol]) {
          totalAvailableCents += Math.round(amount * prices[symbol] * 100);
        }
      }
      
      // Use the higher of stored balance or crypto market value for backwards compatibility
      const effectiveBalance = Math.max(buyerWallet.balance, totalAvailableCents);

      // Check sufficient balance
      if (effectiveBalance < priceInCents) {
        return res.status(400).json({ 
          error: "Insufficient balance",
          required: priceInCents,
          available: effectiveBalance
        });
      }

      // Deduct from buyer's USD balance (funds held until settlement)
      const newBalance = Math.max(0, buyerWallet.balance - priceInCents);
      await storage.updateWalletBalance(buyerWallet.id, newBalance);
      
      // Also deduct equivalent crypto from holdings (use first currency with sufficient balance)
      let remainingToDeduct = priceInCents;
      let cryptoDeducted: { symbol: string; amount: number } | null = null;
      
      for (const [symbol, cryptoAmount] of Object.entries(cryptoBalances)) {
        if (remainingToDeduct <= 0) break;
        if (cryptoAmount <= 0 || !prices[symbol]) continue;
        
        const cryptoValueCents = Math.round(cryptoAmount * prices[symbol] * 100);
        
        if (cryptoValueCents >= remainingToDeduct) {
          // This currency can cover the remaining cost
          const cryptoToDeduct = remainingToDeduct / (prices[symbol] * 100);
          await storage.debitWalletCryptoBalance(buyerWallet.id, symbol, cryptoToDeduct);
          cryptoDeducted = { symbol, amount: cryptoToDeduct };
          remainingToDeduct = 0;
        } else {
          // Use all of this currency and continue to next
          await storage.debitWalletCryptoBalance(buyerWallet.id, symbol, cryptoAmount);
          remainingToDeduct -= cryptoValueCents;
        }
      }

      // Create the order with crypto details for proper settlement/refund
      const order = await storage.createOrder({
        buyerId,
        sellerId,
        slipId,
        amount: priceInCents,
        cryptoCurrency: cryptoDeducted?.symbol,
        cryptoAmount: cryptoDeducted?.amount?.toFixed(8),
        status: 'active',
      });

      // Record the transaction with crypto details
      await storage.createTransaction({
        walletId: buyerWallet.id,
        type: 'purchase',
        amount: priceInCents,
        currency: cryptoDeducted?.symbol,
        cryptoAmount: cryptoDeducted?.amount?.toFixed(8),
        description: `Purchase: Bet slip ${slipId}`,
        status: 'completed',
      });

      return res.json({
        success: true,
        orderId: order.id,
        balance: newBalance,
        message: "Bet slip purchased successfully!"
      });
    } catch (error) {
      console.error("Purchase error:", error);
      return res.status(500).json({ error: "Failed to complete purchase" });
    }
  });

  // Settle an order (win/lose) - typically called by admin or automated system
  app.post("/api/orders/:orderId/settle", isAuthenticated, async (req: any, res) => {
    try {
      const { orderId } = req.params;
      const { result } = req.body; // 'win' or 'lose'

      if (!result || !['win', 'lose'].includes(result)) {
        return res.status(400).json({ error: "Invalid result. Must be 'win' or 'lose'" });
      }

      const order = await storage.getOrderById(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      if (order.status !== 'active') {
        return res.status(400).json({ error: "Order already settled" });
      }

      if (result === 'win') {
        // Bet won - credit the seller with the crypto (or USD equivalent)
        const sellerWallet = await storage.getWalletByUserId(order.sellerId);
        if (sellerWallet) {
          // Credit USD balance
          const newSellerBalance = sellerWallet.balance + order.amount;
          await storage.updateWalletBalance(sellerWallet.id, newSellerBalance);
          
          // Also credit crypto balance if order has crypto details
          if (order.cryptoCurrency && order.cryptoAmount) {
            const cryptoAmt = parseFloat(order.cryptoAmount);
            if (cryptoAmt > 0) {
              await storage.creditWalletCryptoBalance(sellerWallet.id, order.cryptoCurrency, cryptoAmt);
            }
          }

          await storage.createTransaction({
            walletId: sellerWallet.id,
            type: 'sale',
            amount: order.amount,
            currency: order.cryptoCurrency || undefined,
            cryptoAmount: order.cryptoAmount || undefined,
            description: `Sale: Bet slip ${order.slipId} (winning tip)`,
            status: 'completed',
          });
        }

        await storage.updateOrderStatus(orderId, 'settled', 'win');
      } else {
        // Bet lost - refund the buyer with original crypto
        const buyerWallet = await storage.getWalletByUserId(order.buyerId);
        if (buyerWallet) {
          // Credit USD balance
          const newBuyerBalance = buyerWallet.balance + order.amount;
          await storage.updateWalletBalance(buyerWallet.id, newBuyerBalance);
          
          // Also credit back the crypto that was deducted
          if (order.cryptoCurrency && order.cryptoAmount) {
            const cryptoAmt = parseFloat(order.cryptoAmount);
            if (cryptoAmt > 0) {
              await storage.creditWalletCryptoBalance(buyerWallet.id, order.cryptoCurrency, cryptoAmt);
            }
          }

          await storage.createTransaction({
            walletId: buyerWallet.id,
            type: 'refund',
            amount: order.amount,
            currency: order.cryptoCurrency || undefined,
            cryptoAmount: order.cryptoAmount || undefined,
            description: `Refund: Bet slip ${order.slipId} (losing tip)`,
            status: 'completed',
          });
        }

        await storage.updateOrderStatus(orderId, 'settled', 'lose');
      }

      return res.json({
        success: true,
        orderId,
        result,
        message: result === 'win' ? 'Seller paid' : 'Buyer refunded'
      });
    } catch (error) {
      console.error("Settlement error:", error);
      return res.status(500).json({ error: "Failed to settle order" });
    }
  });

  // Get user's orders (as buyer)
  app.get("/api/user/orders", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const orders = await storage.getOrdersByBuyerId(userId);
      return res.json({ orders });
    } catch (error) {
      console.error("Get orders error:", error);
      return res.status(500).json({ error: "Failed to get orders" });
    }
  });

  // Get user's orders with bet slip details (for dashboard)
  app.get("/api/user/orders/details", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const orders = await storage.getOrdersByBuyerId(userId);
      
      // Fetch bet slip details for each order
      const ordersWithSlips = await Promise.all(
        orders.map(async (order) => {
          const betSlip = await storage.getBetSlipById(order.slipId);
          return {
            ...order,
            betSlip: betSlip || null
          };
        })
      );
      
      return res.json({ orders: ordersWithSlips });
    } catch (error) {
      console.error("Get orders with details error:", error);
      return res.status(500).json({ error: "Failed to get orders" });
    }
  });

  // Get user's sales (as seller)
  app.get("/api/user/sales", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const sales = await storage.getOrdersBySellerId(userId);
      return res.json({ sales });
    } catch (error) {
      console.error("Get sales error:", error);
      return res.status(500).json({ error: "Failed to get sales" });
    }
  });

  // ============================================
  // Bet Slip API Routes
  // ============================================

  // Create a new bet slip (requires authentication)
  app.post("/api/betslips", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      // Check if user has a username set
      const user = await authStorage.getUser(userId);
      if (!user?.username) {
        return res.status(400).json({ 
          error: "Username required",
          message: "Please set a username in your profile settings before creating bet slips."
        });
      }
      
      const result = insertBetSlipSchema.safeParse({
        ...req.body,
        userId,
      });
      
      if (!result.success) {
        return res.status(400).json({ 
          error: "Invalid bet slip data",
          details: result.error.issues 
        });
      }

      const betSlip = await storage.createBetSlip(result.data);
      
      return res.status(201).json({ 
        success: true,
        betSlip,
        message: "Bet slip created successfully!"
      });
    } catch (error) {
      console.error("Create bet slip error:", error);
      return res.status(500).json({ error: "Failed to create bet slip" });
    }
  });

  // Get current user's bet slips
  app.get("/api/user/betslips", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const betSlips = await storage.getBetSlipsByUserId(userId);
      return res.json({ betSlips });
    } catch (error) {
      console.error("Get user bet slips error:", error);
      return res.status(500).json({ error: "Failed to get bet slips" });
    }
  });

  // Get public bet slips (marketplace)
  app.get("/api/betslips/public", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const betSlips = await storage.getPublicBetSlips(limit);
      
      // Check fixture statuses for all bet slips and auto-deactivate finished ones
      // Filter out undefined/empty fixture IDs to prevent API errors
      const allFixtureIds = [...new Set(
        betSlips.flatMap(slip => slip.legs.map(leg => leg.fixtureId))
          .filter((id): id is string => !!id && id.trim() !== '')
      )];
      let fixtureStatusMap: Record<string, { status: string }> = {};
      
      if (allFixtureIds.length > 0) {
        try {
          const statuses = await sportsApi.getFixturesStatus(allFixtureIds);
          statuses.forEach(s => {
            fixtureStatusMap[s.fixtureId] = { status: s.status };
          });
        } catch (statusError) {
          console.error("Error fetching fixture statuses:", statusError);
          // Continue without status checking if API fails
        }
      }
      
      // Check each bet slip and deactivate if all matches are finished
      // Only deactivate if ALL legs have explicit 'finished' status - not unknown/error
      const activeSlips: typeof betSlips = [];
      for (const slip of betSlips) {
        // Only check legs that have valid fixture IDs
        const legsWithFixtureIds = slip.legs.filter(leg => leg.fixtureId && leg.fixtureId.trim() !== '');
        
        // If no legs have fixture IDs, keep the slip active
        if (legsWithFixtureIds.length === 0) {
          activeSlips.push(slip);
          continue;
        }
        
        const allMatchesFinished = legsWithFixtureIds.every(leg => {
          const status = fixtureStatusMap[leg.fixtureId];
          // Only count as finished if we have explicit 'finished' status
          return status?.status === 'finished';
        });
        
        if (allMatchesFinished && Object.keys(fixtureStatusMap).length > 0) {
          // Auto-deactivate the bet slip
          if (slip.status === 'active') {
            await storage.updateBetSlipStatus(slip.id, 'finished');
            console.log(`Auto-deactivated bet slip ${slip.id} - all matches finished`);
          }
          // Don't include finished slips in the response
        } else {
          activeSlips.push(slip);
        }
      }
      
      // Enrich bet slips with creator username
      const enrichedSlips = await Promise.all(
        activeSlips.map(async (slip) => {
          const creator = await authStorage.getUser(slip.userId);
          return {
            ...slip,
            creatorUsername: creator?.username || "Anonymous",
          };
        })
      );
      
      return res.json({ betSlips: enrichedSlips });
    } catch (error) {
      console.error("Get public bet slips error:", error);
      return res.status(500).json({ error: "Failed to get public bet slips" });
    }
  });

  // Get a specific bet slip by ID
  app.get("/api/betslips/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const betSlip = await storage.getBetSlipById(id);
      
      if (!betSlip) {
        return res.status(404).json({ error: "Bet slip not found" });
      }
      
      // Enrich with creator username
      const creator = await authStorage.getUser(betSlip.userId);
      const enrichedSlip = {
        ...betSlip,
        creatorUsername: creator?.username || "Anonymous",
      };
      
      return res.json({ betSlip: enrichedSlip });
    } catch (error) {
      console.error("Get bet slip error:", error);
      return res.status(500).json({ error: "Failed to get bet slip" });
    }
  });

  // Delete a bet slip (only owner can delete)
  app.delete("/api/betslips/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      
      const deleted = await storage.deleteBetSlip(id, userId);
      
      if (!deleted) {
        return res.status(404).json({ error: "Bet slip not found or not authorized" });
      }
      
      return res.json({ 
        success: true,
        message: "Bet slip deleted successfully"
      });
    } catch (error) {
      console.error("Delete bet slip error:", error);
      return res.status(500).json({ error: "Failed to delete bet slip" });
    }
  });

  // Update bet slip status (archive, etc.)
  app.patch("/api/betslips/:id/status", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      const { status } = req.body;
      
      if (!status || !['active', 'archived', 'expired'].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }
      
      const betSlip = await storage.getBetSlipById(id);
      if (!betSlip || betSlip.userId !== userId) {
        return res.status(404).json({ error: "Bet slip not found or not authorized" });
      }
      
      const updated = await storage.updateBetSlipStatus(id, status);
      
      return res.json({ 
        success: true,
        betSlip: updated
      });
    } catch (error) {
      console.error("Update bet slip status error:", error);
      return res.status(500).json({ error: "Failed to update bet slip" });
    }
  });

  // ============================================
  // CoinRemitter Crypto Wallet Routes
  // ============================================

  // Get deposit address for a specific currency
  app.get("/api/crypto/deposit-address/:currency", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { currency } = req.params;
      
      // Rate limit: 10 requests per hour per user
      const rateLimitKey = `deposit_address:${userId}`;
      const rateLimit = checkRateLimit(rateLimitKey, RATE_LIMIT_CONFIG.depositAddress);
      if (!rateLimit.allowed) {
        return res.status(429).json({
          error: "Too many requests. Please try again later.",
          retryAfter: rateLimit.resetAt.toISOString(),
        });
      }
      
      const { coinRemitter } = await import('./coinremitter');
      
      if (!coinRemitter.isConfigured(currency)) {
        return res.status(400).json({ 
          error: `${currency} deposits are not configured`,
          configured: coinRemitter.getConfiguredCurrencies()
        });
      }

      // Get or create wallet for user
      let wallet = await storage.getWalletByUserId(userId);
      if (!wallet) {
        const visitorId = `user_${userId}`;
        wallet = await storage.getOrCreateWallet(visitorId);
        wallet = await storage.linkUserToWallet(wallet.id, userId);
      }

      // Check for existing deposit address
      const existingAddress = await storage.getDepositAddress(wallet.id, currency);
      if (existingAddress) {
        return res.json({
          currency,
          address: existingAddress.address,
          qrCode: existingAddress.qrCodeUrl,
          expiresAt: existingAddress.expiresAt,
        });
      }

      // Create new address via CoinRemitter (label only accepts letters, numbers, hyphens, spaces)
      const safeLabel = `user-${userId.slice(0, 10).replace(/[^a-zA-Z0-9\-\s]/g, '')}`;
      const result = await coinRemitter.createAddress(currency, safeLabel);
      
      if (!result || !result.success || !result.data) {
        return res.status(500).json({ error: "Failed to generate deposit address" });
      }

      // Store the address
      const depositAddress = await storage.createDepositAddress({
        walletId: wallet.id,
        currency,
        address: result.data.address,
        label: result.data.label,
        coinremitterId: result.data.wallet_id,
        qrCodeUrl: result.data.qr_code,
        expiresAt: result.data.expire_on ? new Date(result.data.expire_on) : null,
      });

      return res.json({
        currency,
        address: depositAddress.address,
        qrCode: depositAddress.qrCodeUrl,
        expiresAt: depositAddress.expiresAt,
        minimumDeposit: result.data.minimum_deposit_amount,
      });
    } catch (error) {
      console.error("Get deposit address error:", error);
      return res.status(500).json({ error: "Failed to get deposit address" });
    }
  });

  // Get all deposit addresses for user
  app.get("/api/crypto/deposit-addresses", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      const wallet = await storage.getWalletByUserId(userId);
      if (!wallet) {
        return res.json({ addresses: [] });
      }

      const addresses = await storage.getDepositAddressesByWalletId(wallet.id);
      return res.json({ addresses });
    } catch (error) {
      console.error("Get deposit addresses error:", error);
      return res.status(500).json({ error: "Failed to get deposit addresses" });
    }
  });

  // Get configured currencies
  app.get("/api/crypto/currencies", async (req, res) => {
    try {
      const { coinRemitter } = await import('./coinremitter');
      const configured = coinRemitter.getConfiguredCurrencies();
      
      // Return all supported currencies with configured status
      const currencies = [
        { symbol: "BTC", name: "Bitcoin", configured: configured.includes("BTC") },
        { symbol: "ETH", name: "Ethereum", configured: configured.includes("ETH") },
        { symbol: "USDT", name: "Tether", configured: configured.includes("USDT") },
        { symbol: "LTC", name: "Litecoin", configured: configured.includes("LTC") },
        { symbol: "TRX", name: "Tron", configured: configured.includes("TRX") },
      ];
      
      return res.json({ currencies, configuredCount: configured.length });
    } catch (error) {
      console.error("Get currencies error:", error);
      return res.status(500).json({ error: "Failed to get currencies" });
    }
  });

  // Get current crypto prices in USD
  app.get("/api/crypto/prices", async (req, res) => {
    try {
      const { getAllPrices } = await import('./cryptoPrices');
      const prices = await getAllPrices();
      return res.json({ prices, timestamp: new Date().toISOString() });
    } catch (error) {
      console.error("Get crypto prices error:", error);
      return res.status(500).json({ error: "Failed to get crypto prices" });
    }
  });

  // CoinRemitter webhook for deposit notifications
  // SECURITY: This endpoint verifies transactions with CoinRemitter API before crediting balances
  app.post("/api/webhooks/coinremitter", async (req, res) => {
    try {
      console.log("CoinRemitter webhook raw payload:", JSON.stringify(req.body, null, 2));
      
      // Handle empty body or test pings - return success
      if (!req.body || Object.keys(req.body).length === 0) {
        console.log("CoinRemitter webhook: Empty body (likely test ping)");
        return res.json({ success: true, message: "Webhook endpoint active" });
      }
      
      const { coinRemitter } = await import('./coinremitter');
      const payload = coinRemitter.parseWebhook(req.body);
      
      // If payload doesn't have required fields, it might be a status check
      if (!payload) {
        console.log("CoinRemitter webhook: Payload without required fields, treating as ping");
        return res.json({ success: true, message: "Webhook received" });
      }

      console.log("CoinRemitter webhook received:", JSON.stringify(payload, null, 2));

      // Only process receive (deposit) transactions
      if (payload.type !== "receive") {
        return res.json({ success: true, message: "Non-deposit transaction ignored" });
      }

      // Check if already processed (idempotency) - do this early to avoid API calls
      const existing = await storage.getTransactionByCoinremitterId(payload.id);
      if (existing) {
        // Update confirmations if changed, but don't credit again
        if (payload.confirmations > (existing.confirmations || 0)) {
          const shouldConfirm = payload.status === "confirm";
          
          if (existing.status === "pending" && shouldConfirm) {
            // Use atomic conditional update to prevent double-credit race condition
            const confirmed = await storage.confirmPendingTransaction(existing.id, payload.confirmations);
            if (confirmed) {
              await storage.creditWalletBalance(confirmed.walletId, confirmed.amount);
              console.log(`Deposit confirmed (update): ${payload.amount} ${payload.coin_symbol} credited to wallet ${confirmed.walletId}`);
            } else {
              console.log(`Deposit ${payload.id} already confirmed, skipping credit`);
            }
          } else {
            // Just update confirmations without changing status
            await storage.updateTransactionConfirmations(existing.id, payload.confirmations, existing.status);
          }
        }
        return res.json({ success: true, message: "Transaction updated" });
      }

      // Find deposit address to identify wallet - address must be in our system
      const depositAddress = await storage.getDepositAddressByAddress(payload.address);
      if (!depositAddress) {
        console.error("SECURITY: Deposit address not found in database:", payload.address);
        return res.status(404).json({ error: "Deposit address not found" });
      }

      // Verify the deposit address belongs to the expected currency
      if (depositAddress.currency !== payload.coin_symbol) {
        console.error(`SECURITY: Currency mismatch. Address ${payload.address} is for ${depositAddress.currency}, not ${payload.coin_symbol}`);
        return res.status(400).json({ error: "Currency mismatch" });
      }

      // SECURITY: Verify this transaction exists in CoinRemitter by calling their API
      // This prevents forged webhook attacks - we verify address, wallet_id, and amount
      if (!depositAddress.coinremitterId) {
        console.error(`SECURITY: Deposit address ${depositAddress.address} has no CoinRemitter wallet ID`);
        return res.status(400).json({ error: "Invalid deposit address configuration" });
      }

      const minConfirmations = coinRemitter.getMinConfirmations(payload.coin_symbol);
      const verificationResult = await coinRemitter.verifyWebhookTransaction(
        payload.coin_symbol,
        payload.id,
        depositAddress.address, // Verify against OUR stored address
        depositAddress.coinremitterId, // Verify against OUR stored CoinRemitter wallet ID
        payload.amount, // Verify amount matches
        minConfirmations
      );
      
      if (!verificationResult) {
        console.error(`SECURITY: Webhook verification failed for transaction ${payload.id}`);
        return res.status(403).json({ error: "Transaction verification failed" });
      }

      const { data: verifiedTx, isConfirmed } = verificationResult;

      // Create transaction record using VERIFIED data from CoinRemitter API
      const cryptoAmount = parseFloat(verifiedTx.amount);
      
      // Convert crypto to USD using real-time prices
      const { cryptoToUsdCents } = await import('./cryptoPrices');
      const usdAmount = await cryptoToUsdCents(cryptoAmount, verifiedTx.coin_symbol);

      const transaction = await storage.createTransaction({
        walletId: depositAddress.walletId,
        type: "deposit",
        amount: usdAmount,
        cryptoAmount: verifiedTx.amount, // Use verified amount
        currency: verifiedTx.coin_symbol, // Use verified currency
        description: `${verifiedTx.coin_symbol} deposit (${verifiedTx.confirmations}/${minConfirmations} confirmations)`,
        coinremitterId: verifiedTx.id, // Use verified transaction ID
        txHash: verifiedTx.txid, // Use verified txid
        toAddress: depositAddress.address, // Use our stored address
        status: isConfirmed ? "completed" : "pending",
        confirmations: verifiedTx.confirmations, // Use verified confirmations
      });

      // Credit wallet only if confirmed (using verified status)
      if (isConfirmed) {
        await storage.creditWalletBalance(depositAddress.walletId, usdAmount);
        // Also credit crypto balance
        await storage.creditWalletCryptoBalance(depositAddress.walletId, verifiedTx.coin_symbol, cryptoAmount);
        console.log(`Deposit confirmed: ${payload.amount} ${payload.coin_symbol} credited to wallet ${depositAddress.walletId}`);
      }

      return res.json({ success: true, transactionId: transaction.id });
    } catch (error) {
      console.error("Webhook processing error:", error);
      return res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // Crypto withdrawal request
  app.post("/api/crypto/withdraw", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { currency, amount, address } = req.body;

      if (!currency || !amount || !address) {
        return res.status(400).json({ error: "Missing required fields: currency, amount, address" });
      }

      // Rate limit: 5 withdrawals per hour per user
      const rateLimitKey = `withdrawal:${userId}`;
      const rateLimit = checkRateLimit(rateLimitKey, RATE_LIMIT_CONFIG.withdrawal);
      if (!rateLimit.allowed) {
        return res.status(429).json({
          error: "Too many withdrawal requests. Please try again later.",
          retryAfter: rateLimit.resetAt.toISOString(),
        });
      }

      const { coinRemitter } = await import('./coinremitter');

      if (!coinRemitter.isConfigured(currency)) {
        return res.status(400).json({ error: `${currency} withdrawals are not configured` });
      }

      // Validate address
      const isValid = await coinRemitter.validateAddress(currency, address);
      if (!isValid) {
        return res.status(400).json({ error: "Invalid wallet address" });
      }

      // Get user wallet
      const wallet = await storage.getWalletByUserId(userId);
      if (!wallet) {
        return res.status(400).json({ error: "Wallet not found" });
      }

      // Convert crypto withdrawal amount to USD cents using real-time prices
      const { cryptoToUsdCents, getPrice } = await import('./cryptoPrices');
      const cryptoAmount = parseFloat(amount);
      const amountInCents = await cryptoToUsdCents(cryptoAmount, currency);
      const currentPrice = await getPrice(currency);
      
      if (wallet.balance < amountInCents) {
        return res.status(400).json({ 
          error: "Insufficient balance",
          requiredUsd: (amountInCents / 100).toFixed(2),
          availableUsd: (wallet.balance / 100).toFixed(2),
          cryptoAmount: amount,
          cryptoPrice: currentPrice,
        });
      }

      // Estimate withdrawal fee
      const estimate = await coinRemitter.estimateWithdraw(currency, amount, address);
      if (!estimate || !estimate.success) {
        return res.status(500).json({ error: "Failed to estimate withdrawal fees" });
      }

      // Deduct balance
      await storage.debitWalletBalance(wallet.id, amountInCents);

      // Create pending transaction
      const transaction = await storage.createTransaction({
        walletId: wallet.id,
        type: "withdrawal",
        amount: amountInCents,
        cryptoAmount: amount,
        currency,
        description: `${currency} withdrawal to ${address.slice(0, 10)}...`,
        toAddress: address,
        status: "pending",
      });

      // Process withdrawal via CoinRemitter
      const result = await coinRemitter.withdraw(currency, amount, address);

      if (result && result.success && result.data) {
        // Update transaction with blockchain details
        await storage.updateTransactionWithHash(transaction.id, result.data.txid, "completed");

        return res.json({
          success: true,
          transactionId: transaction.id,
          txHash: result.data.txid,
          explorerUrl: result.data.explorer_url,
          fees: {
            transaction: result.data.transaction_fees,
            processing: result.data.processing_fees,
          },
        });
      } else {
        // Refund balance on failure
        await storage.creditWalletBalance(wallet.id, amountInCents);
        await storage.updateTransactionStatus(transaction.id, "failed");
        
        return res.status(500).json({ error: "Withdrawal failed. Balance refunded." });
      }
    } catch (error) {
      console.error("Withdrawal error:", error);
      return res.status(500).json({ error: "Failed to process withdrawal" });
    }
  });

  // Manual deposit sync endpoint (admin/debug)
  app.post("/api/admin/sync-deposits", isAuthenticated, async (req: any, res) => {
    try {
      const { syncDeposits } = await import('./depositSync');
      console.log("[Admin] Manual deposit sync triggered");
      const result = await syncDeposits();
      return res.json({ 
        success: true, 
        synced: result.synced,
        errors: result.errors,
        details: result.details,
      });
    } catch (error) {
      console.error("Manual sync error:", error);
      return res.status(500).json({ error: "Failed to sync deposits" });
    }
  });

  // Manual settlement job trigger (admin/debug)
  app.post("/api/admin/run-settlement", isAuthenticated, async (req: any, res) => {
    try {
      const { runSettlementJob } = await import('./settlementService');
      console.log("[Admin] Manual settlement job triggered by", req.user?.username);
      const result = await runSettlementJob();
      return res.json({ 
        success: true, 
        processed: result.processed,
        settled: result.settled,
        errors: result.errors,
      });
    } catch (error) {
      console.error("Manual settlement error:", error);
      return res.status(500).json({ error: "Failed to run settlement job" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
