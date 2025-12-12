import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Wallet as WalletIcon, Plus, ArrowUpRight, ArrowDownLeft, CreditCard, Loader2, CheckCircle2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";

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
  const [, setLocation] = useLocation();
  const [addAmount, setAddAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [isWithdrawDialogOpen, setIsWithdrawDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  
  const visitorId = getVisitorId();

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

  const topUpMutation = useMutation({
    mutationFn: async (amount: number) => {
      const response = await apiRequest('POST', '/api/wallet/topup', { visitorId, amount });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to initiate payment",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    window.scrollTo(0, 0);
    
    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get('success');
    const sessionId = urlParams.get('session_id');
    const canceled = urlParams.get('canceled');

    if (success === 'true' && sessionId) {
      setIsProcessing(true);
      
      apiRequest('POST', '/api/wallet/verify-session', { sessionId, visitorId })
        .then(response => response.json())
        .then(data => {
          setIsProcessing(false);
          if (data.success) {
            setShowSuccess(true);
            refetchWallet();
            queryClient.invalidateQueries({ queryKey: ['/api/wallet', visitorId, 'transactions'] });
            
            const creditedAmount = data.credited ? (data.credited / 100).toFixed(2) : 'your';
            toast({
              title: "Payment Successful",
              description: `$${creditedAmount} has been added to your wallet`,
            });
            
            setTimeout(() => setShowSuccess(false), 3000);
          }
        })
        .catch(err => {
          setIsProcessing(false);
          console.error('Verify session error:', err);
        });

      window.history.replaceState({}, '', '/wallet');
    } else if (canceled === 'true') {
      toast({
        title: "Payment Canceled",
        description: "Your payment was canceled. No charges were made.",
        variant: "destructive",
      });
      window.history.replaceState({}, '', '/wallet');
    }
  }, []);

  const handleAddFunds = () => {
    const amount = parseFloat(addAmount);
    if (!addAmount || amount < 5) {
      toast({
        title: "Invalid Amount",
        description: "Minimum top-up amount is $5",
        variant: "destructive",
      });
      return;
    }
    
    topUpMutation.mutate(amount);
  };

  const handleWithdraw = () => {
    setIsWithdrawDialogOpen(true);
  };

  const handleWithdrawComplete = (method: string) => {
    toast({
      title: "Coming Soon",
      description: "Withdrawals will be available once the platform launches",
    });
    setIsWithdrawDialogOpen(false);
    setWithdrawAmount("");
  };

  const balance = walletData?.balance ? walletData.balance / 100 : 0;
  const transactions = transactionsData?.transactions || [];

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
              <p className="text-green-600 font-medium">Payment successful! Your wallet has been credited.</p>
            </div>
          )}

          {isProcessing && (
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 flex items-center gap-3">
              <Loader2 className="h-6 w-6 text-primary animate-spin" />
              <p className="text-primary font-medium">Processing your payment...</p>
            </div>
          )}

          <Card className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
            <CardContent className="p-8">
              <div className="flex items-end justify-between flex-wrap gap-4">
                <div className="space-y-2">
                  <p className="text-primary-foreground/80">Available Balance</p>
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
                    Funds available for purchases and withdrawals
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

          <Card>
            <CardHeader>
              <h2 className="text-xl font-semibold">Add Funds</h2>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Amount (minimum $5)</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-semibold">$</span>
                    <Input
                      id="amount"
                      type="number"
                      placeholder="Enter amount"
                      className="pl-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      value={addAmount}
                      onChange={(e) => setAddAmount(e.target.value)}
                      data-testid="input-amount"
                      min="5"
                    />
                  </div>
                  <Button 
                    onClick={handleAddFunds} 
                    disabled={topUpMutation.isPending}
                    data-testid="button-add-funds"
                  >
                    {topUpMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="mr-2 h-4 w-4" />
                    )}
                    Add Funds
                  </Button>
                </div>
              </div>
              
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAddAmount("10")}
                  data-testid="button-preset-10"
                >
                  $10
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAddAmount("25")}
                  data-testid="button-preset-25"
                >
                  $25
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAddAmount("50")}
                  data-testid="button-preset-50"
                >
                  $50
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAddAmount("100")}
                  data-testid="button-preset-100"
                >
                  $100
                </Button>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <CreditCard className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Secure payment powered by Stripe
                </p>
              </div>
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
                  <p className="text-sm">Add funds to get started</p>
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
                          transaction.type === "topup"
                            ? "bg-green-500/10"
                            : "bg-red-500/10"
                        }`}>
                          {transaction.type === "topup" ? (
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
                          transaction.type === "topup"
                            ? "text-green-600"
                            : "text-red-600"
                        }`}>
                          {transaction.type === "topup" ? "+" : "-"}${(transaction.amount / 100).toFixed(2)}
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

      {/* Withdrawal Dialog */}
      <Dialog open={isWithdrawDialogOpen} onOpenChange={setIsWithdrawDialogOpen}>
        <DialogContent className="max-w-md" data-testid="dialog-withdraw">
          <DialogHeader>
            <DialogTitle>Withdraw Funds</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="withdraw-amount">Amount to Withdraw</Label>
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

            <div className="space-y-3">
              <p className="text-sm font-medium text-muted-foreground">Select Withdrawal Method</p>
              
              <Button 
                className="w-full justify-start" 
                size="lg"
                variant="default"
                onClick={() => handleWithdrawComplete("Bank Transfer")}
                disabled={!withdrawAmount || parseFloat(withdrawAmount) <= 0}
                data-testid="button-withdraw-bank"
              >
                <CreditCard className="h-5 w-5 mr-2" />
                <span>Bank Transfer</span>
              </Button>
            </div>
            
            <p className="text-xs text-muted-foreground text-center">
              Withdrawals will be processed within 1-3 business days
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
