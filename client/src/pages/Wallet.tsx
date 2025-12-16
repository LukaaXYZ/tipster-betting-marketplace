import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Wallet as WalletIcon, Plus, ArrowUpRight, ArrowDownLeft, Loader2, CheckCircle2, Copy, ExternalLink } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract, useChainId, useSwitchChain } from 'wagmi';
import { useWeb3Modal } from '@web3modal/wagmi/react';
import { parseUnits, formatUnits } from 'viem';
import { USDC_ADDRESSES, USDC_ABI, PLATFORM_WALLET } from '@/lib/web3Config';
import { polygon } from 'wagmi/chains';

function getVisitorId(): string {
  let visitorId = localStorage.getItem('tipster_visitor_id');
  if (!visitorId) {
    visitorId = 'visitor_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
    localStorage.setItem('tipster_visitor_id', visitorId);
  }
  return visitorId;
}

export default function Wallet() {
  const { toast } = useToast();
  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawAddress, setWithdrawAddress] = useState("");
  const [isWithdrawDialogOpen, setIsWithdrawDialogOpen] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [pendingTxHash, setPendingTxHash] = useState<`0x${string}` | null>(null);
  const pendingAmountRef = useRef<string>("");
  
  const visitorId = getVisitorId();
  const { address, isConnected } = useAccount();
  const { open } = useWeb3Modal();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();

  const usdcAddress = chainId ? USDC_ADDRESSES[chainId] : undefined;

  const { data: usdcBalance, refetch: refetchUsdcBalance } = useReadContract({
    address: usdcAddress,
    abi: USDC_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
  });

  const { writeContract, data: txHash, isPending: isWritePending } = useWriteContract();

  const { isLoading: isTxPending, isSuccess: isTxSuccess } = useWaitForTransactionReceipt({
    hash: pendingTxHash ?? undefined,
  });

  const { data: walletData, isLoading: walletLoading, refetch: refetchWallet } = useQuery<{ balance: number; walletId: string }>({
    queryKey: ['/api/wallet', visitorId],
  });

  const { data: transactionsData, isLoading: transactionsLoading } = useQuery<{ transactions: Array<{
    id: string;
    type: string;
    amount: number;
    description: string | null;
    status: string;
    createdAt: string;
  }> }>({
    queryKey: ['/api/wallet', visitorId, 'transactions'],
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Link wallet address to platform account when connected
  useEffect(() => {
    if (isConnected && address) {
      const linkAddress = async () => {
        try {
          await fetch('/api/wallet/link-address', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ visitorId, walletAddress: address }),
          });
        } catch (error) {
          console.error('Failed to link wallet address:', error);
        }
      };
      linkAddress();
    }
  }, [isConnected, address, visitorId]);

  useEffect(() => {
    if (txHash) {
      setPendingTxHash(txHash);
    }
  }, [txHash]);

  useEffect(() => {
    if (isTxSuccess && pendingTxHash && pendingAmountRef.current) {
      const amountToRecord = parseFloat(pendingAmountRef.current);
      const recordDeposit = async () => {
        try {
          const response = await fetch('/api/wallet/crypto-deposit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              visitorId,
              txHash: pendingTxHash,
              amount: amountToRecord,
              chain: getChainName(chainId),
              fromAddress: address,
            }),
          });
          
          if (response.ok) {
            setShowSuccess(true);
            toast({
              title: "Deposit Successful!",
              description: `$${amountToRecord.toFixed(2)} USDC has been credited to your wallet.`,
            });
            refetchWallet();
            queryClient.invalidateQueries({ queryKey: ['/api/wallet', visitorId, 'transactions'] });
          }
        } catch (error) {
          console.error('Failed to record deposit:', error);
        }
      };
      
      recordDeposit();
      refetchUsdcBalance();
      setDepositAmount("");
      pendingAmountRef.current = "";
      setPendingTxHash(null);
      setTimeout(() => setShowSuccess(false), 5000);
    }
  }, [isTxSuccess, pendingTxHash]);

  const handleDeposit = async () => {
    if (!isConnected || !address) {
      open();
      return;
    }

    if (!usdcAddress) {
      toast({
        title: "Unsupported Network",
        description: "Please switch to Polygon, Base, or Arbitrum",
        variant: "destructive",
      });
      return;
    }

    const amount = parseFloat(depositAmount);
    if (!depositAmount || amount < 5) {
      toast({
        title: "Invalid Amount",
        description: "Minimum deposit is 5 USDC",
        variant: "destructive",
      });
      return;
    }

    try {
      const amountInUnits = parseUnits(depositAmount, 6);
      pendingAmountRef.current = depositAmount;
      
      writeContract({
        address: usdcAddress,
        abi: USDC_ABI,
        functionName: 'transfer',
        args: [PLATFORM_WALLET, amountInUnits],
      });
    } catch (error: any) {
      toast({
        title: "Transaction Failed",
        description: error.message || "Failed to send USDC",
        variant: "destructive",
      });
    }
  };

  const handleWithdraw = () => {
    setIsWithdrawDialogOpen(true);
  };

  const handleWithdrawComplete = () => {
    toast({
      title: "Withdrawal Requested",
      description: "Your withdrawal will be processed within 24 hours",
    });
    setIsWithdrawDialogOpen(false);
    setWithdrawAmount("");
    setWithdrawAddress("");
  };

  const copyPlatformAddress = () => {
    navigator.clipboard.writeText(PLATFORM_WALLET);
    toast({
      title: "Copied!",
      description: "Platform wallet address copied to clipboard",
    });
  };

  const balance = walletData?.balance ? walletData.balance / 100 : 0;
  const transactions = transactionsData?.transactions || [];
  const walletUsdcBalance = usdcBalance ? parseFloat(formatUnits(usdcBalance as bigint, 6)) : 0;

  const getChainName = (id: number) => {
    switch (id) {
      case 137: return 'Polygon';
      case 8453: return 'Base';
      case 42161: return 'Arbitrum';
      case 1: return 'Ethereum';
      default: return 'Unknown';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <WalletIcon className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">Wallet</h1>
          </div>

          {showSuccess && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-green-600" />
              <p className="text-green-600 font-medium">Deposit successful! Your balance will update shortly.</p>
            </div>
          )}

          {(isTxPending || isWritePending) && (
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 flex items-center gap-3">
              <Loader2 className="h-6 w-6 text-primary animate-spin" />
              <p className="text-primary font-medium">
                {isWritePending ? "Confirm transaction in your wallet..." : "Processing transaction..."}
              </p>
            </div>
          )}

          <Card className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
            <CardContent className="p-8">
              <div className="flex items-end justify-between flex-wrap gap-4">
                <div className="space-y-2">
                  <p className="text-primary-foreground/80">Platform Balance</p>
                  {walletLoading ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                  ) : (
                    <p className="text-5xl font-bold" data-testid="text-balance">
                      ${balance.toFixed(2)}
                    </p>
                  )}
                  <p className="text-sm text-primary-foreground/60">
                    Available for purchases and withdrawals
                  </p>
                </div>
                <Button 
                  variant="outline" 
                  className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10"
                  onClick={handleWithdraw}
                  data-testid="button-withdraw"
                >
                  <ArrowUpRight className="mr-2 h-4 w-4" />
                  Withdraw
                </Button>
              </div>
            </CardContent>
          </Card>

          {isConnected && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                      <WalletIcon className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium">{address?.slice(0, 6)}...{address?.slice(-4)}</p>
                      <p className="text-sm text-muted-foreground">
                        {walletUsdcBalance.toFixed(2)} USDC on {getChainName(chainId)}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-green-600 border-green-600">
                    Connected
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-xl font-semibold">Deposit USDC</h2>
                {chainId && chainId !== polygon.id && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => switchChain({ chainId: polygon.id })}
                  >
                    Switch to Polygon (Low Fees)
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isConnected ? (
                <div className="text-center py-6 space-y-4">
                  <WalletIcon className="h-12 w-12 mx-auto text-muted-foreground" />
                  <p className="text-muted-foreground">Connect your wallet to deposit USDC</p>
                  <Button onClick={() => open()} data-testid="button-connect-deposit">
                    <WalletIcon className="mr-2 h-4 w-4" />
                    Connect Wallet
                  </Button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="deposit-amount">Amount (minimum 5 USDC)</Label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-semibold">$</span>
                        <Input
                          id="deposit-amount"
                          type="number"
                          placeholder="Enter amount"
                          className="pl-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          value={depositAmount}
                          onChange={(e) => setDepositAmount(e.target.value)}
                          data-testid="input-deposit-amount"
                          min="5"
                        />
                      </div>
                      <Button 
                        onClick={handleDeposit} 
                        disabled={isWritePending || isTxPending}
                        data-testid="button-deposit"
                      >
                        {(isWritePending || isTxPending) ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Plus className="mr-2 h-4 w-4" />
                        )}
                        Deposit
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Your wallet balance: {walletUsdcBalance.toFixed(2)} USDC
                    </p>
                  </div>
                  
                  <div className="flex gap-2 flex-wrap">
                    <Button variant="outline" size="sm" onClick={() => setDepositAmount("10")} data-testid="button-preset-10">
                      $10
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDepositAmount("25")} data-testid="button-preset-25">
                      $25
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDepositAmount("50")} data-testid="button-preset-50">
                      $50
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDepositAmount("100")} data-testid="button-preset-100">
                      $100
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setDepositAmount(walletUsdcBalance.toString())}
                      data-testid="button-preset-max"
                    >
                      Max
                    </Button>
                  </div>

                  <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">Platform Deposit Address</p>
                      <Button variant="ghost" size="sm" onClick={copyPlatformAddress}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="text-xs font-mono text-muted-foreground break-all">{PLATFORM_WALLET}</p>
                    <p className="text-xs text-muted-foreground">
                      Send USDC on Polygon, Base, or Arbitrum for lowest fees
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-xl font-semibold">Transaction History</h2>
            </CardHeader>
            <CardContent>
              {transactionsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : transactions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <WalletIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No transactions yet</p>
                  <p className="text-sm">Deposit USDC to get started</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex items-center justify-between p-4 border rounded-md hover-elevate"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`rounded-full p-2 ${
                          transaction.type === "deposit" || transaction.type === "topup"
                            ? "bg-green-500/10"
                            : "bg-red-500/10"
                        }`}>
                          {transaction.type === "deposit" || transaction.type === "topup" ? (
                            <ArrowDownLeft className="h-4 w-4 text-green-600" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4 text-red-600" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium" data-testid={`text-transaction-${transaction.id}`}>
                            {transaction.description || transaction.type}
                          </p>
                          <div className="flex items-center gap-2">
                            <p className="text-sm text-muted-foreground">{formatDate(transaction.createdAt)}</p>
                            {transaction.status === 'pending' && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-600">
                                Pending
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`text-lg font-bold ${
                          transaction.type === "deposit" || transaction.type === "topup"
                            ? "text-green-600"
                            : "text-red-600"
                        }`}>
                          {transaction.type === "deposit" || transaction.type === "topup" ? "+" : "-"}${(transaction.amount / 100).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      
      <Footer />

      <Dialog open={isWithdrawDialogOpen} onOpenChange={setIsWithdrawDialogOpen}>
        <DialogContent className="max-w-md" data-testid="dialog-withdraw">
          <DialogHeader>
            <DialogTitle>Withdraw USDC</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="withdraw-address">Wallet Address</Label>
              <Input
                id="withdraw-address"
                type="text"
                placeholder="0x..."
                value={withdrawAddress}
                onChange={(e) => setWithdrawAddress(e.target.value)}
                data-testid="input-withdraw-address"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="withdraw-amount">Amount (USDC)</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-semibold">$</span>
                  <Input
                    id="withdraw-amount"
                    type="number"
                    placeholder="Enter amount"
                    className="pl-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    data-testid="input-withdraw-amount"
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={() => setWithdrawAmount(balance.toFixed(2))}
                  data-testid="button-max-withdraw"
                >
                  Max
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Available balance: ${balance.toFixed(2)}
              </p>
            </div>

            <Button 
              className="w-full" 
              size="lg"
              onClick={handleWithdrawComplete}
              disabled={!withdrawAmount || !withdrawAddress || parseFloat(withdrawAmount) <= 0 || parseFloat(withdrawAmount) > balance}
              data-testid="button-confirm-withdraw"
            >
              <ArrowUpRight className="h-5 w-5 mr-2" />
              Request Withdrawal
            </Button>
            
            <p className="text-xs text-muted-foreground text-center">
              Withdrawals are processed manually within 24 hours. USDC will be sent on Polygon.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
