import { useRoute, useLocation } from "wouter";
import { useState, useEffect } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import SportIcon, { SportType } from "@/components/SportIcon";
import { Clock, TrendingUp, Shield, Lock, Unlock, Flame, Trophy, User, Wallet, Trash2, ArrowLeft, ExternalLink } from "lucide-react";
import { Link } from "wouter";
import { useAccount } from 'wagmi';
import { useWeb3Modal } from '@web3modal/wagmi/react';

const mockSlipDetails = {
  id: "1",
  title: "Lakers & Chiefs Parlay Win",
  sports: ["basketball" as SportType, "football" as SportType],
  odds: 5.2,
  price: 10,
  potentialPayout: 52,
  status: "active", // active or settled
  creator: {
    username: "ProTipster",
    winRate: 68,
    rating: 4.8,
    totalSlips: 156,
    avgOdds: 5.4,
    profit: 8940,
    rank: 8,
  },
  legsCount: 2,
  startsIn: "2h 15m",
  isTrending: true,
  salesCount: 28,
  legs: [
    {
      event: "Los Angeles Lakers vs Golden State Warriors",
      selection: "Lakers to win",
      odds: 2.4,
      sport: "basketball" as SportType,
      league: "NBA",
      startTime: "7:30 PM EST",
    },
    {
      event: "Kansas City Chiefs vs Denver Broncos",
      selection: "Chiefs -7.5 spread",
      odds: 2.17,
      sport: "football" as SportType,
      league: "NFL",
      startTime: "8:20 PM EST",
    },
  ],
  insight: "Lakers have dominated at home this season with a 12-3 record. Warriors are on a 3-game road losing streak. Chiefs have covered the spread in 8 of their last 10 games, and Broncos defense has struggled against top-tier offenses.",
};

export default function SlipDetail() {
  const [, params] = useRoute("/slip/:id");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isPurchased, setIsPurchased] = useState(false);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  
  // Web3 wallet connection
  const { address, isConnected } = useAccount();
  const { open } = useWeb3Modal();
  
  // Mock wallet balance - in real app this would come from user data
  const walletBalance = 25.50;
  const hasSufficientBalance = walletBalance >= mockSlipDetails.price;
  
  // Check if this is the user's own slip (IDs starting with 'c' are created by user)
  const isOwnSlip = params?.id?.startsWith('c');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handlePurchase = () => {
    setIsPurchased(true);
    toast({
      title: "Slip Purchased!",
      description: "Bet details unlocked! You'll only be charged if it wins.",
    });
    console.log("Purchased slip:", params?.id);
  };

  const handleDirectPay = () => {
    if (!isConnected) {
      open();
      return;
    }
    // In production, this would trigger a USDC transfer
    // For now, mock the purchase
    setIsPurchased(true);
    toast({
      title: "Slip Purchased!",
      description: "Payment confirmed! Bet details unlocked.",
    });
    console.log("Direct pay for slip:", params?.id, "from:", address);
  };

  const handleDelete = () => {
    toast({
      title: "Slip Deleted",
      description: "Your bet slip has been removed from sale.",
      variant: "destructive",
    });
    // Redirect to profile after deletion
    setTimeout(() => {
      setLocation("/profile?tab=created");
    }, 1000);
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        {/* Back button - only show for own slips */}
        {isOwnSlip && (
          <Button 
            variant="ghost" 
            size="sm" 
            className="mb-4"
            onClick={() => setLocation('/profile?tab=created')}
            data-testid="button-back-to-profile"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to My Created Slips
          </Button>
        )}
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div>
              {/* Creator Info - Only show for other people's slips */}
              {!isOwnSlip && (
                <Card className="mb-6">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-16 w-16">
                        <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                          {mockSlipDetails.creator.username.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="font-semibold text-lg mb-1" data-testid="text-creator-name">
                          {mockSlipDetails.creator.username}
                        </p>
                        <div className="flex items-center gap-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Win Rate: </span>
                            <span className="font-semibold">{mockSlipDetails.creator.winRate}%</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Total Slips: </span>
                            <span className="font-semibold">{mockSlipDetails.creator.totalSlips}</span>
                          </div>
                        </div>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        data-testid="button-view-profile"
                        onClick={() => setIsProfileDialogOpen(true)}
                      >
                        View Profile
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="flex items-center gap-2 mb-3 flex-wrap">
                {mockSlipDetails.isTrending && (
                  <Badge variant="default" className="bg-orange-500 hover:bg-orange-600 text-white gap-1">
                    <Flame className="h-3 w-3" />
                    Trending
                  </Badge>
                )}
                <Badge variant="secondary">
                  {mockSlipDetails.legsCount}-leg parlay
                </Badge>
              </div>
            </div>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xl font-semibold">Bet Legs</h2>
                  {!isOwnSlip && !isPurchased && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Lock className="h-4 w-4" />
                      <span>Purchase to unlock picks</span>
                    </div>
                  )}
                  {(!isOwnSlip && isPurchased) || isOwnSlip && (
                    <div className="flex items-center gap-1 text-sm text-green-600">
                      <Unlock className="h-4 w-4" />
                      <span>Unlocked</span>
                    </div>
                  )}
                </div>
                
                <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                  <div className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    <span>First game: {mockSlipDetails.legs[0].startTime}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    <span>Last game: {mockSlipDetails.legs[mockSlipDetails.legs.length - 1].startTime}</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {mockSlipDetails.legs.map((leg, idx) => (
                  <div key={idx} className="border rounded-md p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <SportIcon sport={leg.sport} size="sm" />
                          <Badge variant="outline" className="text-xs">{leg.league}</Badge>
                        </div>
                        <p className="font-medium mb-2">{leg.event}</p>
                        
                        {isPurchased || isOwnSlip ? (
                          <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-md px-3 py-2">
                            <div className="flex items-center gap-2">
                              <Unlock className="h-4 w-4 text-green-600" />
                              <p className="text-sm font-semibold text-green-800 dark:text-green-300">
                                {leg.selection}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-muted/50 border border-dashed rounded-md px-3 py-2">
                            <div className="flex items-center gap-2">
                              <Lock className="h-4 w-4 text-muted-foreground" />
                              <p className="text-sm text-muted-foreground italic">
                                Bet details hidden - Purchase to unlock
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                      {(isPurchased || isOwnSlip) && (
                        <div className="text-right">
                          <p className="text-lg font-bold text-foreground" data-testid={`text-leg-odds-${idx}`}>
                            {leg.odds}x
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                
                <div className="border-t pt-4 flex justify-between items-center">
                  <span className="font-semibold">Combined Odds:</span>
                  <span className="text-2xl font-bold text-foreground" data-testid="text-combined-odds">
                    {mockSlipDetails.odds}x
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="sticky top-24">
              <CardHeader>
                <h2 className="text-xl font-semibold">
                  {isOwnSlip ? "Slip Details" : isPurchased ? "Purchased" : "Purchase Summary"}
                </h2>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Price:</span>
                    <span className="text-2xl font-bold" data-testid="text-price">${mockSlipDetails.price}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Combined Odds:</span>
                    <span className="text-xl font-bold text-foreground">
                      {mockSlipDetails.odds}x
                    </span>
                  </div>
                </div>

                {!isOwnSlip && (
                  <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                    <div className="flex items-start gap-2">
                      <Shield className="h-5 w-5 text-primary mt-0.5" />
                      <div>
                        <p className="font-medium text-sm">Risk-Free Guarantee</p>
                        <p className="text-xs text-muted-foreground">
                          You will be automatically refunded to your wallet if the betslip loses.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {!isOwnSlip && !isPurchased && (
                  <div className="space-y-4">
                    <p className="text-sm font-medium text-muted-foreground">Payment Options</p>
                    
                    {/* Option 1: Pay from Tipster Wallet */}
                    <div className="space-y-2">
                      <Button 
                        className="w-full justify-between" 
                        size="lg"
                        variant={hasSufficientBalance ? "default" : "outline"}
                        onClick={handlePurchase}
                        disabled={!hasSufficientBalance}
                        data-testid="button-pay-wallet"
                      >
                        <div className="flex items-center gap-2">
                          <Wallet className="h-5 w-5" />
                          <span>Pay from Wallet</span>
                        </div>
                        <span className={hasSufficientBalance ? "" : "text-muted-foreground"}>
                          ${walletBalance.toFixed(2)}
                        </span>
                      </Button>
                      {hasSufficientBalance ? (
                        <p className="text-xs text-center text-muted-foreground">
                          Remaining after purchase: ${(walletBalance - mockSlipDetails.price).toFixed(2)}
                        </p>
                      ) : (
                        <p className="text-xs text-center text-muted-foreground">
                          Need ${(mockSlipDetails.price - walletBalance).toFixed(2)} more · <Link href="/wallet" className="text-primary hover:underline">Deposit funds</Link>
                        </p>
                      )}
                    </div>

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-card px-2 text-muted-foreground">or</span>
                      </div>
                    </div>

                    {/* Option 2: Pay directly with crypto wallet */}
                    <div className="space-y-2">
                      <Button 
                        className="w-full justify-between" 
                        size="lg"
                        variant="outline"
                        onClick={handleDirectPay}
                        data-testid="button-pay-crypto"
                      >
                        <div className="flex items-center gap-2">
                          <ExternalLink className="h-5 w-5" />
                          <span>{isConnected ? "Pay with Connected Wallet" : "Connect Wallet to Pay"}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">USDC</span>
                      </Button>
                      <p className="text-xs text-center text-muted-foreground">
                        {isConnected 
                          ? `Connected: ${address?.slice(0, 6)}...${address?.slice(-4)} · Refunds go to your Tipster wallet`
                          : "Pay directly via MetaMask, WalletConnect, etc."
                        }
                      </p>
                    </div>
                  </div>
                )}

                {!isOwnSlip && isPurchased && (
                  <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                      <Unlock className="h-5 w-5" />
                      <div>
                        <p className="font-semibold">Slip Unlocked!</p>
                        <p className="text-sm">Bet details are now visible above</p>
                      </div>
                    </div>
                  </div>
                )}

                {isOwnSlip && mockSlipDetails.status === "active" && (
                  <Button 
                    variant="destructive" 
                    className="w-full" 
                    size="lg"
                    onClick={handleDelete}
                    data-testid="button-delete-slip"
                  >
                    <Trash2 className="h-5 w-5 mr-2" />
                    Delete Slip from Sale
                  </Button>
                )}

                {isOwnSlip && (
                  <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <div className="text-blue-700 dark:text-blue-300">
                      <p className="font-semibold text-sm mb-1">Your Bet Slip</p>
                      <p className="text-xs text-blue-600 dark:text-blue-400">
                        This is your own created bet slip. {mockSlipDetails.status === "active" ? "You can delete it from sale while bets are ongoing." : "Bets are finished - this is for viewing only."}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      
      <Footer />

      {/* User Profile Dialog */}
      <Dialog open={isProfileDialogOpen} onOpenChange={setIsProfileDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh]" data-testid="dialog-user-profile">
          <div className="flex flex-col h-full">
            <DialogHeader className="pb-4">
              <div className="flex items-start gap-4">
                <Avatar className="h-20 w-20">
                  <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                    {mockSlipDetails.creator.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <DialogTitle className="text-3xl mb-2">{mockSlipDetails.creator.username}</DialogTitle>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary" className="gap-1">
                      <Trophy className="h-3 w-3" />
                      Rank #{mockSlipDetails.creator.rank}
                    </Badge>
                    <Badge variant="default">
                      {mockSlipDetails.creator.totalSlips} Total Slips
                    </Badge>
                  </div>
                </div>
              </div>
            </DialogHeader>

            <ScrollArea className="flex-1 -mx-6 px-6">
              <div className="space-y-6 py-4">
                {/* Stats Grid */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Performance Stats</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-1">Win Rate</p>
                        <p className="text-2xl font-bold text-green-600">{mockSlipDetails.creator.winRate}%</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-1">Avg Odds</p>
                        <p className="text-2xl font-bold text-foreground">{mockSlipDetails.creator.avgOdds}x</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-1">Total Slips</p>
                        <p className="text-2xl font-bold">{mockSlipDetails.creator.totalSlips}</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-1">Total Sales</p>
                        <p className="text-2xl font-bold text-green-600">${mockSlipDetails.creator.profit.toLocaleString()}</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Active Bet Slips - Empty state for now */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Active Bet Slips</h3>
                  <Card>
                    <CardContent className="p-8 text-center text-muted-foreground">
                      <User className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>View all slips from this tipster on the Explore page</p>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
