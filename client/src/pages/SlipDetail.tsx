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
import { Clock, TrendingUp, Shield, Lock, Unlock, Flame, Trophy, User, Wallet, Trash2, ArrowLeft, AlertCircle, Loader2, Share2 } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { BetLeg } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { AuthModal } from "@/components/AuthModal";

// Fixture status from the sports API
interface FixtureStatus {
  fixtureId: string;
  status: 'upcoming' | 'live' | 'finished';
  eventStatus: string;
  finalResult?: string;
  isLive: boolean;
}

interface DbBetSlip {
  id: number;
  title: string | null;
  legs: BetLeg[];
  combinedOdds: number;
  price: number;
  status: string;
  createdAt: Date;
  userId: string | null;
  creatorUsername?: string;
}

function transformDbBetSlipToDetails(dbSlip: DbBetSlip) {
  const odds = dbSlip.combinedOdds / 100;
  return {
    id: String(dbSlip.id),
    title: dbSlip.title || `${dbSlip.legs.length} Leg Parlay`,
    sports: ["soccer" as SportType],
    odds: odds,
    price: dbSlip.price,
    potentialPayout: Math.round(dbSlip.price * odds),
    status: dbSlip.status,
    ownerId: dbSlip.userId,
    creator: {
      username: dbSlip.creatorUsername || "Anonymous",
      winRate: 0,
      rating: 0,
      totalSlips: 0,
      avgOdds: 0,
      profit: 0,
      rank: 0,
    },
    legsCount: dbSlip.legs.length,
    startsIn: "",
    isTrending: false,
    salesCount: 0,
    legs: dbSlip.legs.map(leg => ({
      event: leg.event,
      selection: leg.selection,
      odds: leg.odds,
      sport: "soccer" as SportType,
      league: "Football",
      startTime: leg.startTime || "",
      fixtureId: leg.fixtureId,
    })),
    insight: "",
  };
}

export default function SlipDetail() {
  const { user } = useAuth();
  const [, params] = useRoute("/slip/:id");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isPurchased, setIsPurchased] = useState(false);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  
  const slipId = params?.id;
  const [isPurchasing, setIsPurchasing] = useState(false);
  
  const { data: slipData, isLoading, error } = useQuery<{ betSlip: DbBetSlip }>({
    queryKey: ['/api/betslips', slipId],
    enabled: !!slipId,
  });
  
  // Check if user has already purchased this slip
  const { data: purchaseStatus } = useQuery<{ purchased: boolean }>({
    queryKey: ['/api/orders/check', slipId],
    enabled: !!slipId && !!user,
  });
  
  // Set isPurchased from API response
  const hasPurchased = purchaseStatus?.purchased || isPurchased;
  
  const slipDetails = slipData?.betSlip ? transformDbBetSlipToDetails(slipData.betSlip) : null;
  
  // Extract fixture IDs from the bet slip legs (filter out undefined/empty IDs)
  const fixtureIds = slipData?.betSlip?.legs
    .map(leg => leg.fixtureId)
    .filter((id): id is string => !!id && id.trim() !== '') || [];
  
  // Fetch fixture statuses for status badges
  const { data: fixtureStatusData } = useQuery<{ statuses: FixtureStatus[] }>({
    queryKey: ['/api/sports/fixtures/status', fixtureIds],
    queryFn: async (): Promise<{ statuses: FixtureStatus[] }> => {
      if (fixtureIds.length === 0) return { statuses: [] };
      const response = await apiRequest('POST', '/api/sports/fixtures/status', { fixtureIds });
      return response.json() as Promise<{ statuses: FixtureStatus[] }>;
    },
    enabled: fixtureIds.length > 0,
    refetchInterval: 60000, // Refresh every minute for live updates
  });
  
  // Create a map for quick lookup
  const fixtureStatusMap: Record<string, FixtureStatus> = {};
  if (fixtureStatusData?.statuses) {
    fixtureStatusData.statuses.forEach(status => {
      fixtureStatusMap[status.fixtureId] = status;
    });
  }
  
  // Helper function to get match status badge
  const getMatchStatusBadge = (fixtureId: string) => {
    const status = fixtureStatusMap[fixtureId];
    if (!status) return null;
    
    if (status.status === 'live') {
      return (
        <Badge variant="destructive" className="text-[10px] px-1.5 py-0.5 animate-pulse">
          LIVE
        </Badge>
      );
    }
    if (status.status === 'finished') {
      return (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">
          FT {status.finalResult || ''}
        </Badge>
      );
    }
    return null;
  };
  
  // Mock wallet balance - in real app this would come from user data
  const walletBalance = 25.50;
  
  // Check if user owns this slip (compare with auth user ID)
  const isOwnSlip = !!(user?.id && slipDetails?.ownerId === user.id);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  
  if (isLoading) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-1 container mx-auto px-4 py-8 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground">Loading bet slip...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }
  
  if (error || !slipDetails) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-1 container mx-auto px-4 py-8 flex items-center justify-center">
          <Card className="max-w-md">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-bold mb-2">Bet Slip Not Found</h2>
              <p className="text-muted-foreground mb-4">This bet slip doesn't exist or has been removed.</p>
              <Button onClick={() => setLocation('/explore')} data-testid="button-back-to-explore">
                Browse Available Slips
              </Button>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  const handlePurchase = async () => {
    // Check if user is logged in first
    if (!user) {
      toast({
        title: "Sign in required",
        description: "Please click Login in the header to sign in or create an account.",
      });
      return;
    }
    
    // Prevent double-clicks
    if (isPurchasing) return;
    
    setIsPurchasing(true);
    try {
      const response = await apiRequest('POST', '/api/orders/purchase', {
        slipId: slipId,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Purchase failed');
      }
      
      setIsPurchased(true);
      toast({
        title: "Slip Purchased!",
        description: "Bet details unlocked! You'll only be charged if it wins.",
      });
    } catch (error) {
      toast({
        title: "Purchase Failed",
        description: error instanceof Error ? error.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsPurchasing(false);
    }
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
  
  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: `Check out this bet slip on Tipster`,
      text: `${slipDetails?.title || 'Bet Slip'} - ${slipDetails?.odds}x odds`,
      url: shareUrl,
    };
    
    // Try native share API first (mobile)
    if (navigator.share && navigator.canShare?.(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        // User cancelled or share failed, fall through to clipboard
        if ((err as Error).name === 'AbortError') return;
      }
    }
    
    // Fallback to clipboard
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({
        title: "Link copied!",
        description: "Bet slip link copied to clipboard",
      });
    } catch (err) {
      toast({
        title: "Share failed",
        description: "Could not copy link to clipboard",
        variant: "destructive",
      });
    }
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
                        <AvatarFallback className="bg-primary text-[rgba(24,24,27,0.8)] text-xl">
                          {slipDetails.creator.username.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="font-semibold text-lg mb-1" data-testid="text-creator-name">
                          {slipDetails.creator.username}
                        </p>
                        <div className="flex items-center gap-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Win Rate: </span>
                            <span className="font-semibold">{slipDetails.creator.winRate}%</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Total Slips: </span>
                            <span className="font-semibold">{slipDetails.creator.totalSlips}</span>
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

              <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  {slipDetails.isTrending && (
                    <Badge variant="default" className="bg-orange-500 hover:bg-orange-600 text-white gap-1">
                      <Flame className="h-3 w-3" />
                      Trending
                    </Badge>
                  )}
                  <Badge variant="secondary">
                    {slipDetails.legsCount}-leg parlay
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleShare}
                  data-testid="button-share-slip"
                >
                  <Share2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xl font-semibold">Bet Legs</h2>
                  {!isOwnSlip && !hasPurchased && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Lock className="h-4 w-4" />
                      <span>Purchase to unlock picks</span>
                    </div>
                  )}
                  {(!isOwnSlip && hasPurchased) || isOwnSlip && (
                    <div className="flex items-center gap-1 text-sm text-green-600">
                      <Unlock className="h-4 w-4" />
                      <span>Unlocked</span>
                    </div>
                  )}
                </div>
                
                {slipDetails.legs.length > 0 && (
                  <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>First game: {slipDetails.legs[0]?.startTime || "TBD"}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>Last game: {slipDetails.legs[slipDetails.legs.length - 1]?.startTime || "TBD"}</span>
                    </div>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {slipDetails.legs.map((leg, idx) => (
                  <div key={idx} className="border rounded-md p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <SportIcon sport={leg.sport} size="sm" />
                          <Badge variant="outline" className="text-xs">{leg.league}</Badge>
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                          <p className="font-medium">{leg.event}</p>
                          {leg.fixtureId && getMatchStatusBadge(leg.fixtureId)}
                        </div>
                        
                        {hasPurchased || isOwnSlip ? (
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
                      {(hasPurchased || isOwnSlip) && (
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
                    {slipDetails.odds}x
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="sticky top-24">
              <CardHeader>
                <h2 className="text-xl font-semibold">
                  {isOwnSlip ? "Slip Details" : hasPurchased ? "Purchased" : "Purchase Summary"}
                </h2>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Price:</span>
                    <span className="text-2xl font-bold" data-testid="text-price">${slipDetails.price}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Combined Odds:</span>
                    <span className="text-xl font-bold text-foreground">
                      {slipDetails.odds}x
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

                {!isOwnSlip && !hasPurchased && (
                  <div className="space-y-4">
                    {!user ? (
                      <>
                        {/* Not logged in - Show Sign In CTA */}
                        <AuthModal 
                          defaultTab="login"
                          onSuccess={() => {
                            queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
                          }}
                          trigger={
                            <Button 
                              className="w-full" 
                              size="lg"
                              data-testid="button-sign-in-to-purchase"
                            >
                              Sign In to Purchase
                            </Button>
                          }
                        />
                        <p className="text-xs text-center text-muted-foreground">
                          Create an account or sign in to unlock this slip
                        </p>
                      </>
                    ) : (
                      <>
                        {/* Wallet Balance Display */}
                        <div className="flex justify-between items-center p-3 bg-muted/30 rounded-lg">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Wallet className="h-4 w-4" />
                            <span className="text-sm">Your Balance</span>
                          </div>
                          <span className="font-semibold" data-testid="text-wallet-balance">${walletBalance.toFixed(2)}</span>
                        </div>
                        
                        {walletBalance >= slipDetails.price ? (
                          <>
                            {/* Sufficient Balance - Show Purchase Button */}
                            <Button 
                              className="w-full" 
                              size="lg"
                              onClick={handlePurchase}
                              disabled={isPurchasing}
                              data-testid="button-pay-wallet"
                            >
                              {isPurchasing ? (
                                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                              ) : (
                                <Wallet className="h-5 w-5 mr-2" />
                              )}
                              {isPurchasing ? "Processing..." : `Pay $${slipDetails.price} from Wallet`}
                            </Button>
                            <p className="text-xs text-center text-muted-foreground">
                              Remaining balance after purchase: ${(walletBalance - slipDetails.price).toFixed(2)}
                            </p>
                          </>
                        ) : (
                          <>
                            {/* Insufficient Balance - Show Deposit CTA */}
                            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                              <div className="flex items-start gap-3">
                                <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                                <div className="space-y-1">
                                  <p className="font-medium text-sm text-amber-800 dark:text-amber-200">Insufficient Balance</p>
                                  <p className="text-xs text-amber-700 dark:text-amber-300">
                                    You need ${(slipDetails.price - walletBalance).toFixed(2)} more to purchase this slip.
                                  </p>
                                </div>
                              </div>
                            </div>
                            
                            <Link href="/wallet">
                              <Button 
                                className="w-full" 
                                size="lg"
                                variant="outline"
                                data-testid="button-deposit-funds"
                              >
                                <Wallet className="h-5 w-5 mr-2" />
                                Deposit USDC to Wallet
                              </Button>
                            </Link>
                            
                            <p className="text-xs text-center text-muted-foreground">
                              Deposit USDC on Polygon, Base, or Arbitrum for the lowest fees
                            </p>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {!isOwnSlip && hasPurchased && (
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

                {isOwnSlip && slipDetails.status === "active" && (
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
                        This is your own created bet slip. {slipDetails.status === "active" ? "You can delete it from sale while bets are ongoing." : "Bets are finished - this is for viewing only."}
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
                  <AvatarFallback className="text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                    {slipDetails.creator.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <DialogTitle className="text-3xl mb-2">{slipDetails.creator.username}</DialogTitle>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary" className="gap-1">
                      <Trophy className="h-3 w-3" />
                      Rank #{slipDetails.creator.rank}
                    </Badge>
                    <Badge variant="default">
                      {slipDetails.creator.totalSlips} Total Slips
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
                        <p className="text-2xl font-bold text-green-600">{slipDetails.creator.winRate}%</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-1">Avg Odds</p>
                        <p className="text-2xl font-bold text-foreground">{slipDetails.creator.avgOdds}x</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-1">Total Slips</p>
                        <p className="text-2xl font-bold">{slipDetails.creator.totalSlips}</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground mb-1">Total Sales</p>
                        <p className="text-2xl font-bold text-green-600">${slipDetails.creator.profit.toLocaleString()}</p>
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
