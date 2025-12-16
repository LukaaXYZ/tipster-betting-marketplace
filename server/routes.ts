import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertWaitlistSchema } from "@shared/schema";
import { Resend } from "resend";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";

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

  // Record crypto deposit (called after on-chain transaction is confirmed)
  app.post("/api/wallet/crypto-deposit", async (req, res) => {
    try {
      const { visitorId, txHash, amount, chain, fromAddress } = req.body;
      
      if (!visitorId || !txHash || !amount || !chain || !fromAddress) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Check if transaction already processed
      const existingTx = await storage.getTransactionByTxHash(txHash);
      if (existingTx) {
        return res.status(200).json({ 
          success: true, 
          alreadyProcessed: true,
          message: "Transaction already recorded"
        });
      }

      const wallet = await storage.getOrCreateWallet(visitorId);
      const amountInCents = Math.round(amount * 100);

      // Create transaction record
      const transaction = await storage.createTransaction({
        walletId: wallet.id,
        type: 'deposit',
        amount: amountInCents,
        description: `USDC deposit on ${chain}`,
        txHash,
        chain,
        fromAddress,
        toAddress: process.env.PLATFORM_WALLET_ADDRESS || '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
        status: 'completed',
      });

      // Credit wallet balance
      const newBalance = wallet.balance + amountInCents;
      await storage.updateWalletBalance(wallet.id, newBalance);

      return res.json({ 
        success: true, 
        balance: newBalance,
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
      const { visitorId, amount, toAddress } = req.body;
      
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
        chain: 'polygon',
        status: 'pending',
      });

      // Deduct from balance immediately (hold)
      const newBalance = wallet.balance - amountInCents;
      await storage.updateWalletBalance(wallet.id, newBalance);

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

  const httpServer = createServer(app);

  return httpServer;
}
