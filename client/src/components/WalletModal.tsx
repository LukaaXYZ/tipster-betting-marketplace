import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Wallet, ArrowDownToLine, ArrowUpFromLine, Copy, Check, Loader2, AlertCircle, RefreshCw, ChevronLeft, ChevronDown } from "lucide-react";
import { SiBitcoin, SiEthereum, SiLitecoin, SiTether } from "react-icons/si";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Currency = {
  symbol: string;
  name: string;
  configured: boolean;
};

type DepositAddress = {
  currency: string;
  address: string;
  qrCode?: string;
  expiresAt?: string;
  minimumDeposit?: string;
};

type Transaction = {
  id: string;
  type: string;
  amount: number;
  cryptoAmount?: string;
  currency?: string;
  status: string;
  createdAt: string;
  description?: string;
};

const CurrencyIcon = ({ symbol, className }: { symbol: string; className?: string }) => {
  const iconClass = cn("h-5 w-5", className);
  switch (symbol) {
    case "BTC": return <SiBitcoin className={cn(iconClass, "text-[#F7931A]")} />;
    case "ETH": return <SiEthereum className={cn(iconClass, "text-[#627EEA]")} />;
    case "LTC": return <SiLitecoin className={cn(iconClass, "text-[#345D9D]")} />;
    case "USDT": return <SiTether className={cn(iconClass, "text-[#26A17B]")} />;
    case "TRX": return <span className={cn(iconClass, "text-[#FF0013] font-bold text-xs flex items-center justify-center")}>TRX</span>;
    default: return <Wallet className={iconClass} />;
  }
};

type ViewMode = "overview" | "deposit" | "withdraw";

export function WalletModal() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("overview");
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawAddress, setWithdrawAddress] = useState("");
  const [copied, setCopied] = useState(false);

  // Always fetch balance for the header button display
  const { data: walletData, isLoading: walletLoading } = useQuery<{ wallet: { balance: number; cryptoBalances?: Record<string, number> } }>({
    queryKey: ["/api/user/wallet"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: currenciesData } = useQuery<{ currencies: Currency[]; configuredCount: number }>({
    queryKey: ["/api/crypto/currencies"],
    enabled: open,
  });

  // Always fetch prices so the button can display correct market value
  const { data: pricesData, refetch: refetchPrices } = useQuery<{ prices: Record<string, number>; timestamp: string }>({
    queryKey: ["/api/crypto/prices"],
    refetchInterval: 60000,
  });

  const { data: transactionsData, isLoading: transactionsLoading } = useQuery<{ transactions: Transaction[] }>({
    queryKey: ["/api/user/transactions"],
    enabled: open,
  });

  const { data: depositAddress, isLoading: addressLoading, refetch: refetchAddress } = useQuery<DepositAddress>({
    queryKey: ["/api/crypto/deposit-address", selectedCurrency],
    enabled: open && viewMode === "deposit" && !!selectedCurrency,
  });

  const withdrawMutation = useMutation({
    mutationFn: async ({ currency, amount, address }: { currency: string; amount: string; address: string }) => {
      const response = await apiRequest("POST", "/api/crypto/withdraw", { currency, amount, address });
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: "Withdrawal initiated", description: `TX: ${data.txHash?.slice(0, 20)}...` });
      queryClient.invalidateQueries({ queryKey: ["/api/user/wallet"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/transactions"] });
      setWithdrawAmount("");
      setWithdrawAddress("");
      setViewMode("overview");
    },
    onError: (error: any) => {
      toast({ title: "Withdrawal failed", description: error.message, variant: "destructive" });
    },
  });

  const handleCopyAddress = async (address: string) => {
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Address copied" });
  };

  const handleWithdraw = () => {
    if (!selectedCurrency || !withdrawAmount || !withdrawAddress) {
      toast({ title: "Fill all fields", variant: "destructive" });
      return;
    }
    withdrawMutation.mutate({
      currency: selectedCurrency,
      amount: withdrawAmount,
      address: withdrawAddress,
    });
  };

  const formatUSD = (cents: number) => {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  useEffect(() => {
    if (!open) {
      setSelectedCurrency(null);
      setWithdrawAmount("");
      setWithdrawAddress("");
      setCopied(false);
      setViewMode("overview");
    }
  }, [open]);

  const currencies = currenciesData?.currencies?.filter(c => c.configured) || [];

  // Auto-select first currency when entering deposit/withdraw view
  useEffect(() => {
    if ((viewMode === "deposit" || viewMode === "withdraw") && currencies.length > 0 && !selectedCurrency) {
      setSelectedCurrency(currencies[0].symbol);
    }
  }, [viewMode, currencies, selectedCurrency]);
  const storedBalance = walletData?.wallet?.balance || 0;
  const transactions = transactionsData?.transactions || [];
  
  const cryptoBalances = walletData?.wallet?.cryptoBalances || {};
  
  // Calculate total crypto value directly from cryptoBalances keys (doesn't need currencies API)
  const cryptoSymbols = Object.keys(cryptoBalances).filter(symbol => cryptoBalances[symbol] > 0);
  const totalCryptoValue = cryptoSymbols.reduce((sum, symbol) => {
    const price = pricesData?.prices?.[symbol] || 0;
    const cryptoBalance = cryptoBalances[symbol] || 0;
    return sum + (cryptoBalance * price);
  }, 0);
  
  // Show market value if we have crypto holdings and prices, otherwise show stored balance
  const displayBalance = (cryptoSymbols.length > 0 && pricesData?.prices) 
    ? Math.round(totalCryptoValue * 100) 
    : storedBalance;
  
  // For the modal list, filter currencies that have balance
  const currenciesWithBalance = currencies.filter(c => {
    const bal = cryptoBalances[c.symbol] || 0;
    return bal > 0;
  });

  const handleBack = () => {
    setViewMode("overview");
    setSelectedCurrency(null);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1 min-[420px]:gap-2 min-h-9 px-2 min-[420px]:px-2.5" data-testid="button-wallet">
          <Wallet className="h-4 w-4 flex-shrink-0" />
          <span className="hidden min-[420px]:inline text-xs min-[420px]:text-sm">{formatUSD(displayBalance)}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden bg-background">
        <DialogHeader className="p-4 pb-3 border-b">
          <DialogTitle className="flex items-center gap-2">
            {viewMode !== "overview" && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 -ml-2"
                onClick={handleBack}
                data-testid="button-back"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
            )}
            <Wallet className="h-5 w-5 text-primary" />
            {viewMode === "overview" && "Wallet"}
            {viewMode === "deposit" && "Deposit"}
            {viewMode === "withdraw" && "Withdraw"}
          </DialogTitle>
        </DialogHeader>

        <div className="p-4 space-y-4">
          {/* Overview View */}
          {viewMode === "overview" && (
            <>
              {/* Balance */}
              <div className="rounded-lg bg-card border p-4">
                <p className="text-sm text-muted-foreground mb-1">Balance</p>
                {walletLoading ? (
                  <div className="h-8 w-32 bg-muted animate-pulse rounded" />
                ) : (
                  <p className="text-3xl font-bold text-primary" data-testid="text-balance">
                    {formatUSD(displayBalance)}
                  </p>
                )}
              </div>
              
              {/* Currency List */}
              {currenciesWithBalance.length > 0 && (
                <div className="rounded-lg bg-card border overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2 border-b bg-muted/30">
                    <span className="text-sm font-medium text-muted-foreground">Currency</span>
                    <span className="text-sm font-medium text-muted-foreground">Value</span>
                  </div>
                  <div className="divide-y">
                    {currenciesWithBalance.map((currency) => {
                      const price = pricesData?.prices?.[currency.symbol] || 0;
                      const cryptoBalance = cryptoBalances[currency.symbol] || 0;
                      const usdValue = cryptoBalance * price;
                      return (
                        <div
                          key={currency.symbol}
                          className="flex items-center justify-between p-4"
                          data-testid={`currency-row-${currency.symbol}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                              <CurrencyIcon symbol={currency.symbol} className="h-6 w-6" />
                            </div>
                            <div>
                              <p className="font-medium">{currency.symbol}</p>
                              <p className="text-xs text-muted-foreground">{currency.name}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">{cryptoBalance.toFixed(8)}</p>
                            <p className="text-xs text-muted-foreground">
                              ${usdValue.toFixed(2)} USD
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Deposit / Withdraw Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  size="lg"
                  className="h-12"
                  onClick={() => setViewMode("withdraw")}
                  data-testid="button-goto-withdraw"
                >
                  <ArrowUpFromLine className="h-4 w-4 mr-2" />
                  Withdraw
                </Button>
                <Button
                  size="lg"
                  className="h-12"
                  onClick={() => setViewMode("deposit")}
                  data-testid="button-goto-deposit"
                >
                  <ArrowDownToLine className="h-4 w-4 mr-2" />
                  Deposit
                </Button>
              </div>

              {/* Recent Activity */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium">Recent Activity</h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/user/transactions"] })}
                    data-testid="button-refresh-transactions"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
                <div className="max-h-[150px] overflow-y-auto space-y-2">
                  {transactionsLoading ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="h-14 bg-muted animate-pulse rounded" />
                      ))}
                    </div>
                  ) : transactions.length === 0 ? (
                    <p className="text-center text-muted-foreground py-6 text-sm">
                      No transactions yet
                    </p>
                  ) : (
                    transactions.slice(0, 5).map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-card border"
                        data-testid={`transaction-${tx.id}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "h-8 w-8 rounded-full flex items-center justify-center",
                            tx.type === "deposit" ? "bg-green-500/10" : "bg-red-500/10"
                          )}>
                            {tx.type === "deposit" ? (
                              <ArrowDownToLine className="h-4 w-4 text-green-500" />
                            ) : (
                              <ArrowUpFromLine className="h-4 w-4 text-red-500" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-medium capitalize">
                              {tx.type}{tx.currency ? ` ${tx.currency}` : ''}
                            </p>
                            <p className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={cn(
                            "text-sm font-medium",
                            tx.type === "deposit" ? "text-green-500" : "text-red-500"
                          )}>
                            {tx.type === "deposit" ? "+" : "-"}
                            {tx.cryptoAmount && tx.currency 
                              ? `${tx.cryptoAmount} ${tx.currency}`
                              : formatUSD(tx.amount)
                            }
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {tx.cryptoAmount && tx.currency 
                              ? `≈ ${formatUSD(tx.amount)}`
                              : tx.status
                            }
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {/* Deposit View */}
          {viewMode === "deposit" && (
            <>
              {currencies.length === 0 ? (
                <div className="text-center py-8">
                  <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No crypto currencies configured</p>
                  <p className="text-sm text-muted-foreground mt-1">Contact support to enable deposits</p>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Currency Dropdown */}
                  <div>
                    <p className="text-sm font-medium mb-2">Currency</p>
                    <Select
                      value={selectedCurrency || ""}
                      onValueChange={(value) => setSelectedCurrency(value)}
                    >
                      <SelectTrigger className="w-full h-14" data-testid="select-deposit-currency">
                        <SelectValue placeholder="Select a currency">
                          {selectedCurrency && (
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                                <CurrencyIcon symbol={selectedCurrency} className="h-5 w-5" />
                              </div>
                              <div className="text-left">
                                <p className="font-medium">{selectedCurrency}</p>
                                <p className="text-xs text-muted-foreground">
                                  {currencies.find(c => c.symbol === selectedCurrency)?.name}
                                </p>
                              </div>
                            </div>
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {currencies.map((currency) => (
                          <SelectItem
                            key={currency.symbol}
                            value={currency.symbol}
                            data-testid={`select-currency-${currency.symbol}`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                                <CurrencyIcon symbol={currency.symbol} className="h-5 w-5" />
                              </div>
                              <div>
                                <p className="font-medium">{currency.symbol}</p>
                                <p className="text-xs text-muted-foreground">{currency.name}</p>
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Address and QR Code */}
                  {selectedCurrency && (
                    <>
                      {addressLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                      ) : depositAddress ? (
                        <>
                          <div>
                            <p className="text-sm font-medium mb-2">Address</p>
                            <div className="flex items-center gap-2">
                              <Input
                                value={depositAddress.address}
                                readOnly
                                className="font-mono text-sm bg-muted/50"
                                data-testid="input-deposit-address"
                              />
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={() => handleCopyAddress(depositAddress.address)}
                                data-testid="button-copy-address"
                              >
                                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                              </Button>
                            </div>
                          </div>

                          {depositAddress.qrCode && (
                            <div className="flex justify-center pt-2">
                              <div className="bg-white p-4 rounded-lg">
                                <img
                                  src={depositAddress.qrCode}
                                  alt="QR Code"
                                  className="h-44 w-44"
                                  data-testid="img-qr-code"
                                />
                              </div>
                            </div>
                          )}

                          {depositAddress.minimumDeposit && (
                            <p className="text-xs text-muted-foreground text-center">
                              Minimum deposit: {depositAddress.minimumDeposit} {selectedCurrency}
                            </p>
                          )}
                        </>
                      ) : (
                        <div className="text-center py-4">
                          <Button onClick={() => refetchAddress()} data-testid="button-generate-address">
                            Generate Deposit Address
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {/* Withdraw View */}
          {viewMode === "withdraw" && (
            <>
              <div className="rounded-lg bg-card border p-3">
                <p className="text-xs text-muted-foreground mb-1">Available to withdraw</p>
                <p className="text-xl font-bold text-primary">{formatUSD(displayBalance)}</p>
              </div>

              {currencies.length === 0 ? (
                <div className="text-center py-8">
                  <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No crypto currencies configured</p>
                </div>
              ) : (
                <>
                  <div>
                    <p className="text-sm font-medium mb-2">Select Currency</p>
                    <div className="grid grid-cols-3 gap-2">
                      {currencies.map((currency) => {
                        const price = pricesData?.prices?.[currency.symbol];
                        return (
                          <Button
                            key={currency.symbol}
                            variant={selectedCurrency === currency.symbol ? "default" : "outline"}
                            className={cn(
                              "flex flex-col items-center gap-1 h-auto py-3",
                              selectedCurrency === currency.symbol && "ring-2 ring-primary ring-offset-2 ring-offset-background"
                            )}
                            onClick={() => setSelectedCurrency(currency.symbol)}
                            data-testid={`button-withdraw-currency-${currency.symbol}`}
                          >
                            <CurrencyIcon symbol={currency.symbol} />
                            <span className="text-xs font-medium">{currency.symbol}</span>
                            {price && (
                              <span className="text-[10px] text-muted-foreground">
                                ${price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                              </span>
                            )}
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedCurrency && (
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium mb-2 block">Amount ({selectedCurrency})</label>
                        <div className="flex gap-2">
                          <Input
                            type="text"
                            inputMode="decimal"
                            placeholder="0.00"
                            value={withdrawAmount}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (value === '' || /^\d*\.?\d*$/.test(value)) {
                                setWithdrawAmount(value);
                              }
                            }}
                            className="flex-1"
                            data-testid="input-withdraw-amount"
                          />
                          <Button
                            variant="outline"
                            size="default"
                            onClick={() => {
                              if (selectedCurrency && displayBalance > 0 && pricesData?.prices) {
                                const usdBalance = displayBalance / 100;
                                const cryptoPrice = pricesData.prices[selectedCurrency];
                                if (cryptoPrice && cryptoPrice > 0) {
                                  const maxCrypto = usdBalance / cryptoPrice;
                                  const decimals = selectedCurrency === 'BTC' ? 8 : selectedCurrency === 'ETH' ? 6 : 4;
                                  setWithdrawAmount(maxCrypto.toFixed(decimals));
                                }
                              }
                            }}
                            disabled={!selectedCurrency || !pricesData?.prices}
                            data-testid="button-max-amount"
                          >
                            Max
                          </Button>
                        </div>
                      </div>
                      <div>
                        <label className="text-sm font-medium mb-2 block">{selectedCurrency} Address</label>
                        <Input
                          placeholder={`Enter your ${selectedCurrency} wallet address`}
                          value={withdrawAddress}
                          onChange={(e) => setWithdrawAddress(e.target.value)}
                          className="font-mono text-xs"
                          data-testid="input-withdraw-address"
                        />
                      </div>
                      <Button
                        className="w-full"
                        onClick={handleWithdraw}
                        disabled={withdrawMutation.isPending || !withdrawAmount || !withdrawAddress}
                        data-testid="button-submit-withdraw"
                      >
                        {withdrawMutation.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Processing...
                          </>
                        ) : (
                          <>
                            <ArrowUpFromLine className="h-4 w-4 mr-2" />
                            Withdraw {selectedCurrency}
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
