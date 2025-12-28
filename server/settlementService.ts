import { storage } from "./storage";
import type { BetLeg, LegStatus, Order, BetSlip } from "@shared/schema";

const ALLSPORTS_API_KEY = process.env.ALLSPORTS_API_KEY;
const BASE_URL = 'https://apiv2.allsportsapi.com/football';

interface FixtureResult {
  event_key: string;
  event_date: string;
  event_time: string;
  event_home_team: string;
  event_away_team: string;
  event_final_result: string;
  event_status: string;
  event_live: string;
}

interface EvaluationResult {
  legId: string;
  status: LegStatus;
  actualResult: string;
}

interface SlipEvaluation {
  slipId: string;
  allLegsResolved: boolean;
  overallResult: 'won' | 'lost' | 'void' | 'pending';
  legResults: EvaluationResult[];
}

async function fetchFixtureById(fixtureId: string): Promise<FixtureResult | null> {
  if (!ALLSPORTS_API_KEY) {
    console.error('[Settlement] ALLSPORTS_API_KEY not configured');
    return null;
  }

  try {
    const url = `${BASE_URL}/?APIkey=${ALLSPORTS_API_KEY}&met=Fixtures&matchId=${fixtureId}`;
    const response = await fetch(url);
    
    if (!response.ok) {
      console.error(`[Settlement] Failed to fetch fixture ${fixtureId}: ${response.status}`);
      return null;
    }

    const data = await response.json();
    
    if (data.success !== 1 || !data.result || data.result.length === 0) {
      console.log(`[Settlement] No result for fixture ${fixtureId}`);
      return null;
    }

    return data.result[0] as FixtureResult;
  } catch (error) {
    console.error(`[Settlement] Error fetching fixture ${fixtureId}:`, error);
    return null;
  }
}

function parseScore(result: string): { home: number; away: number } | null {
  if (!result || result === '-' || result === '') return null;
  
  const match = result.trim().match(/^(\d+)\s*[-–:]\s*(\d+)$/);
  if (!match) return null;
  
  return {
    home: parseInt(match[1], 10),
    away: parseInt(match[2], 10)
  };
}

function evaluateLeg(leg: BetLeg, fixture: FixtureResult): EvaluationResult {
  const legId = leg.id;
  const actualResult = fixture.event_final_result || '';
  const score = parseScore(actualResult);
  
  if (!score) {
    return { legId, status: 'pending', actualResult };
  }
  
  const selection = leg.selection.toLowerCase().trim();
  const market = (leg.market || '').toLowerCase();
  
  let status: LegStatus = 'lost';
  
  if (market.includes('match result') || market.includes('1x2') || market.includes('h2h') || market === '') {
    if (selection.includes('home') || selection === '1') {
      status = score.home > score.away ? 'won' : 'lost';
    } else if (selection.includes('away') || selection === '2') {
      status = score.away > score.home ? 'won' : 'lost';
    } else if (selection.includes('draw') || selection === 'x') {
      status = score.home === score.away ? 'won' : 'lost';
    }
  }
  else if (market.includes('double chance')) {
    if (selection.includes('home or draw') || selection.includes('1x')) {
      status = score.home >= score.away ? 'won' : 'lost';
    } else if (selection.includes('home or away') || selection.includes('12')) {
      status = score.home !== score.away ? 'won' : 'lost';
    } else if (selection.includes('draw or away') || selection.includes('x2')) {
      status = score.away >= score.home ? 'won' : 'lost';
    }
  }
  else if (market.includes('over') || market.includes('under') || market.includes('total')) {
    const totalGoals = score.home + score.away;
    const lineMatch = selection.match(/(over|under)\s*([\d.]+)/i);
    
    if (lineMatch) {
      const direction = lineMatch[1].toLowerCase();
      const line = parseFloat(lineMatch[2]);
      
      if (totalGoals === line) {
        status = 'push';
      } else if (direction === 'over') {
        status = totalGoals > line ? 'won' : 'lost';
      } else if (direction === 'under') {
        status = totalGoals < line ? 'won' : 'lost';
      }
    }
  }
  else if (market.includes('btts') || market.includes('both teams')) {
    const bothScored = score.home > 0 && score.away > 0;
    
    if (selection.includes('yes')) {
      status = bothScored ? 'won' : 'lost';
    } else if (selection.includes('no')) {
      status = !bothScored ? 'won' : 'lost';
    }
  }
  else if (market.includes('handicap')) {
    const handicapMatch = selection.match(/(home|away)\s*([+-]?[\d.]+)/i);
    
    if (handicapMatch) {
      const side = handicapMatch[1].toLowerCase();
      const handicap = parseFloat(handicapMatch[2]);
      
      if (side === 'home') {
        const adjustedHome = score.home + handicap;
        if (adjustedHome === score.away) {
          status = 'push';
        } else {
          status = adjustedHome > score.away ? 'won' : 'lost';
        }
      } else {
        const adjustedAway = score.away + handicap;
        if (adjustedAway === score.home) {
          status = 'push';
        } else {
          status = adjustedAway > score.home ? 'won' : 'lost';
        }
      }
    }
  }
  else {
    if (selection.includes('home win')) {
      status = score.home > score.away ? 'won' : 'lost';
    } else if (selection.includes('away win')) {
      status = score.away > score.home ? 'won' : 'lost';
    } else if (selection.includes('draw')) {
      status = score.home === score.away ? 'won' : 'lost';
    }
  }
  
  return {
    legId,
    status,
    actualResult
  };
}

export async function evaluateBetSlip(slip: BetSlip): Promise<SlipEvaluation> {
  const legs = slip.legs as BetLeg[];
  const legResults: EvaluationResult[] = [];
  let hasUnresolvedLegs = false;
  let hasLostLeg = false;
  let hasVoidLeg = false;
  
  for (const leg of legs) {
    if (!leg.fixtureId) {
      legResults.push({ legId: leg.id, status: 'void', actualResult: 'No fixture ID' });
      hasVoidLeg = true;
      continue;
    }
    
    const fixture = await fetchFixtureById(leg.fixtureId);
    
    if (!fixture) {
      legResults.push({ legId: leg.id, status: 'pending', actualResult: '' });
      hasUnresolvedLegs = true;
      continue;
    }
    
    const status = fixture.event_status?.toLowerCase() || '';
    const isFinished = status === 'finished' || status === 'after et' || status === 'after pen.';
    
    if (!isFinished) {
      legResults.push({ legId: leg.id, status: 'pending', actualResult: fixture.event_final_result || '' });
      hasUnresolvedLegs = true;
      continue;
    }
    
    const result = evaluateLeg(leg, fixture);
    legResults.push(result);
    
    if (result.status === 'lost') {
      hasLostLeg = true;
    } else if (result.status === 'void') {
      hasVoidLeg = true;
    }
  }
  
  let hasPushLeg = legResults.some(r => r.status === 'push');
  let overallResult: 'won' | 'lost' | 'void' | 'pending';
  
  if (hasUnresolvedLegs) {
    overallResult = 'pending';
  } else if (hasLostLeg) {
    overallResult = 'lost';
  } else if (legResults.every(r => r.status === 'void' || r.status === 'push')) {
    overallResult = 'void';
  } else {
    overallResult = 'won';
  }
  
  return {
    slipId: slip.id,
    allLegsResolved: !hasUnresolvedLegs,
    overallResult,
    legResults
  };
}

export async function processOrderSettlement(order: Order): Promise<{ success: boolean; error?: string }> {
  try {
    const freshOrder = await storage.getOrderById(order.id);
    if (!freshOrder || freshOrder.status !== 'pending') {
      console.log(`[Settlement] Order ${order.id}: Already processed (status: ${freshOrder?.status}), skipping`);
      return { success: false, error: 'Order already processed' };
    }
    
    const slip = await storage.getBetSlipById(order.slipId);
    
    if (!slip) {
      await storage.settleOrder(order.id, 'void', undefined, undefined, 'Bet slip not found');
      return { success: false, error: 'Bet slip not found' };
    }
    
    const evaluation = await evaluateBetSlip(slip);
    
    if (!evaluation.allLegsResolved) {
      console.log(`[Settlement] Order ${order.id}: Slip ${slip.id} has unresolved legs, skipping`);
      return { success: false, error: 'Legs not resolved yet' };
    }
    
    const updatedLegs = (slip.legs as BetLeg[]).map(leg => {
      const result = evaluation.legResults.find(r => r.legId === leg.id);
      if (result) {
        return {
          ...leg,
          legStatus: result.status,
          actualResult: result.actualResult,
          resolvedAt: new Date().toISOString()
        };
      }
      return leg;
    });
    
    await storage.updateBetSlipLegs(slip.id, updatedLegs);
    
    let payoutTxId: string | undefined;
    let refundTxId: string | undefined;
    
    const recheck = await storage.getOrderById(order.id);
    if (recheck?.payoutTxId || recheck?.refundTxId) {
      console.log(`[Settlement] Order ${order.id}: Already has payout/refund tx, skipping fund transfer`);
      return { success: false, error: 'Funds already transferred' };
    }
    
    if (evaluation.overallResult === 'won') {
      const sellerWallet = await storage.getWalletByUserId(order.sellerId);
      
      if (sellerWallet) {
        const tx = await storage.createTransaction({
          walletId: sellerWallet.id,
          type: 'sale',
          amount: order.amount,
          currency: order.cryptoCurrency || undefined,
          cryptoAmount: order.cryptoAmount || undefined,
          description: `Sale payout for slip ${slip.id}`,
          status: 'completed'
        });
        payoutTxId = tx.id;
        
        await storage.creditWalletBalance(sellerWallet.id, order.amount);
        console.log(`[Settlement] Order ${order.id}: Credited ${order.amount} cents to seller ${order.sellerId}`);
      }
    } else if (evaluation.overallResult === 'lost') {
      const buyerWallet = await storage.getWalletByUserId(order.buyerId);
      
      if (buyerWallet && order.cryptoCurrency && order.cryptoAmount) {
        const cryptoAmount = parseFloat(order.cryptoAmount);
        
        const tx = await storage.createTransaction({
          walletId: buyerWallet.id,
          type: 'refund',
          amount: order.amount,
          currency: order.cryptoCurrency,
          cryptoAmount: order.cryptoAmount,
          description: `Refund for losing slip ${slip.id}`,
          status: 'completed'
        });
        refundTxId = tx.id;
        
        await storage.creditWalletCryptoBalance(buyerWallet.id, order.cryptoCurrency, cryptoAmount);
        console.log(`[Settlement] Order ${order.id}: Refunded ${order.cryptoAmount} ${order.cryptoCurrency} to buyer ${order.buyerId}`);
      } else if (buyerWallet) {
        const tx = await storage.createTransaction({
          walletId: buyerWallet.id,
          type: 'refund',
          amount: order.amount,
          description: `Refund for losing slip ${slip.id}`,
          status: 'completed'
        });
        refundTxId = tx.id;
        
        await storage.creditWalletBalance(buyerWallet.id, order.amount);
        console.log(`[Settlement] Order ${order.id}: Refunded ${order.amount} cents to buyer ${order.buyerId}`);
      }
    }
    
    await storage.settleOrder(order.id, evaluation.overallResult, payoutTxId, refundTxId);
    
    if (evaluation.overallResult === 'won' || evaluation.overallResult === 'lost') {
      await storage.updateBetSlipStatus(slip.id, 'settled');
    }
    
    console.log(`[Settlement] Order ${order.id} settled as ${evaluation.overallResult}`);
    return { success: true };
    
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error(`[Settlement] Error processing order ${order.id}:`, error);
    await storage.settleOrder(order.id, 'pending', undefined, undefined, errorMsg);
    return { success: false, error: errorMsg };
  }
}

let isJobRunning = false;

export async function runSettlementJob(): Promise<{ processed: number; settled: number; errors: number }> {
  if (isJobRunning) {
    console.log('[Settlement] Job already running, skipping');
    return { processed: 0, settled: 0, errors: 0 };
  }
  
  isJobRunning = true;
  console.log('[Settlement] Starting settlement job...');
  
  try {
    const pendingOrders = await storage.getPendingOrdersForSettlement();
    console.log(`[Settlement] Found ${pendingOrders.length} pending orders`);
    
    let processed = 0;
    let settled = 0;
    let errors = 0;
    
    for (const order of pendingOrders) {
      try {
        processed++;
        const result = await processOrderSettlement(order);
        
        if (result.success) {
          settled++;
        } else if (result.error && result.error !== 'Legs not resolved yet' && result.error !== 'Order already processed') {
          errors++;
        }
        
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (orderError) {
        console.error(`[Settlement] Error processing order ${order.id}:`, orderError);
        errors++;
      }
    }
    
    console.log(`[Settlement] Job complete: ${processed} processed, ${settled} settled, ${errors} errors`);
    return { processed, settled, errors };
  } finally {
    isJobRunning = false;
  }
}

let settlementInterval: NodeJS.Timeout | null = null;

export function startSettlementScheduler(intervalMs: number = 5 * 60 * 1000): void {
  if (settlementInterval) {
    console.log('[Settlement] Scheduler already running');
    return;
  }
  
  console.log(`[Settlement] Starting scheduler (interval: ${intervalMs / 1000}s)`);
  
  setTimeout(() => {
    runSettlementJob().catch(err => {
      console.error('[Settlement] Initial job failed:', err);
    });
  }, 10000);
  
  settlementInterval = setInterval(() => {
    runSettlementJob().catch(err => {
      console.error('[Settlement] Scheduled job failed:', err);
    });
  }, intervalMs);
}

export function stopSettlementScheduler(): void {
  if (settlementInterval) {
    clearInterval(settlementInterval);
    settlementInterval = null;
    console.log('[Settlement] Scheduler stopped');
  }
}
