import { useState, useEffect, useRef } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BetSlipCard, { BetSlip } from "@/components/BetSlipCard";
import { SportType } from "@/components/SportIcon";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { Flame, Trophy, TrendingUp, Star, Lock, ArrowRight, ShoppingCart, CheckCircle, TrendingUpIcon, Plus, Minus, User, ChevronDown, ChevronUp, Clock, Calendar, CalendarDays, Infinity, Share2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import SportIcon from "@/components/SportIcon";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ScatteredBetIcons from "@/components/ScatteredBetIcons";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { BetLeg } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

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

interface ExtendedBetSlip extends BetSlip {
  ownerId?: string | null;
}

function transformDbBetSlipToCard(dbSlip: DbBetSlip): ExtendedBetSlip {
  const odds = dbSlip.combinedOdds / 100;
  const price = dbSlip.price;
  
  return {
    id: String(dbSlip.id),
    title: dbSlip.title || `${dbSlip.legs.length} Leg Parlay`,
    sports: ["soccer" as SportType],
    odds: odds,
    price: price,
    potentialPayout: Math.round(price * odds),
    creator: {
      username: dbSlip.creatorUsername || "Anonymous",
      winRate: 0,
      rating: 0,
    },
    legsCount: dbSlip.legs.length,
    isTrending: false,
    salesCount: 0,
    matchups: dbSlip.legs.map(leg => ({
      event: leg.event,
      league: "Football",
      startTime: leg.startTime || "",
      fixtureId: leg.fixtureId,
    })),
    ownerId: dbSlip.userId,
  };
}

const weeklyLeaderboard: { rank: number; username: string; winRate: number; avgOdds: number; totalSlips: number; profit: number; }[] = [];
const monthlyLeaderboard = weeklyLeaderboard;
const ytdLeaderboard = weeklyLeaderboard;
const allTimeLeaderboard = weeklyLeaderboard;

function CompactSlipCard({ slip, isOwnSlip, purchased }: { slip: ExtendedBetSlip; isOwnSlip?: boolean; purchased?: boolean }) {
  const getSportPills = (sports: string[]) => {
    const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);
    const counts: { [key: string]: number } = {};
    sports.forEach(sport => {
      counts[sport] = (counts[sport] || 0) + 1;
    });
    const entries = Object.entries(counts);
    const maxToShow = 4;
    const visibleEntries = entries.slice(0, maxToShow);
    const extraCount = entries.length - maxToShow;
    
    const pills = visibleEntries.map(([sport, count], idx) => (
      <span 
        key={idx}
        className="inline-block px-2 py-0.5 text-[10px] font-medium bg-muted/80 text-muted-foreground rounded-full"
      >
        {count > 1 ? `${capitalize(sport)} (${count})` : capitalize(sport)}
      </span>
    ));
    
    // Add "+X" pill if there are more than 4 sports
    if (extraCount > 0) {
      pills.push(
        <span 
          key="extra"
          className="inline-block px-2 py-0.5 text-[10px] font-medium bg-muted/80 text-muted-foreground rounded-full"
        >
          +{extraCount}
        </span>
      );
    }
    
    // Smart layout based on count
    if (pills.length === 3) {
      return (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex gap-1">{pills[0]}{pills[1]}</div>
          <div>{pills[2]}</div>
        </div>
      );
    }
    if (pills.length === 4) {
      return (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex gap-1">{pills[0]}{pills[1]}</div>
          <div className="flex gap-1">{pills[2]}{pills[3]}</div>
        </div>
      );
    }
    if (pills.length === 5) {
      // This happens when we have 4 sports + "+X" pill
      return (
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex gap-1">{pills[0]}{pills[1]}</div>
          <div className="flex gap-1">{pills[2]}{pills[3]}{pills[4]}</div>
        </div>
      );
    }
    // For 1, 2 items, single row centered
    return <div className="flex flex-wrap gap-1 justify-center">{pills}</div>;
  };

  return (
    <Card 
      className="hover-elevate border-primary h-full flex flex-col"
      data-testid={`card-slip-${slip.id}`}
    >
      <CardContent className="p-4 flex flex-col flex-1 gap-3">
        {/* Creator Header */}
        <div className="flex items-center gap-2">
          <Avatar className="h-10 w-10">
            <AvatarFallback className="text-sm bg-primary text-[rgba(24,24,27,0.8)]">
              {slip.creator.username.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate" data-testid={`text-creator-${slip.id}`}>
              {slip.creator.username}
            </p>
          </div>
        </div>

        {/* Dashed Box - Leg Info */}
        <div className="border border-muted/60 bg-muted/20 rounded-lg p-4 text-center flex-1 flex flex-col min-h-[120px]">
          <div>
            <h3 className="text-lg font-semibold mb-1">
              {slip.legsCount} Leg{slip.legsCount !== 1 ? 's' : ''}
            </h3>
            {getSportPills(slip.sports)}
          </div>
          {purchased || isOwnSlip ? (
            <p className="text-xs italic text-green-600 mt-auto pt-2">
              Selections unlocked
            </p>
          ) : (
            <p className="text-xs italic text-muted-foreground mt-auto pt-2">
              Purchase to reveal selections
            </p>
          )}
        </div>

        {/* Bottom Section - Odds + Button */}
        <div className="space-y-3">
          {/* Combined Odds */}
          <div>
            <p className="text-xs text-muted-foreground mb-1">Combined Odds</p>
            <p className="text-2xl font-bold text-foreground" data-testid={`text-odds-${slip.id}`}>
              {slip.odds}x
            </p>
          </div>

          {/* Purchase Button - styled as button but using div to avoid nesting issues */}
          {isOwnSlip ? (
            <div 
              className="w-full inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors bg-muted text-muted-foreground h-9 px-4 py-2"
              data-testid={`badge-own-slip-${slip.id}`}
            >
              Your Slip
            </div>
          ) : purchased ? (
            <div 
              className="w-full inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors bg-green-600 text-white h-9 px-4 py-2"
              data-testid={`badge-purchased-${slip.id}`}
            >
              <CheckCircle className="h-4 w-4" />
              Purchased
            </div>
          ) : (
            <div 
              className="w-full inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 h-9 px-4 py-2 hover-elevate active-elevate-2"
              data-testid={`button-buy-${slip.id}`}
            >
              <ShoppingCart className="h-4 w-4" />
              Buy $10
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Explore() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedSlip, setSelectedSlip] = useState<ExtendedBetSlip | null>(null);
  const [showAllLeaders, setShowAllLeaders] = useState(false);
  const [visibleSlipRows, setVisibleSlipRows] = useState(1);
  const [selectedTipster, setSelectedTipster] = useState<typeof weeklyLeaderboard[0] | null>(null);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  const [slipBeforeProfile, setSlipBeforeProfile] = useState<ExtendedBetSlip | null>(null);
  const [timePeriod, setTimePeriod] = useState<"weekly" | "monthly" | "ytd" | "all">("weekly");
  const [bottomView, setBottomView] = useState<"trending" | "leaderboard">("trending");
  const scrollPositionRef = useRef<number>(0);
  
  const { data: betSlipsData, isLoading: isLoadingSlips } = useQuery<{ betSlips: DbBetSlip[] }>({
    queryKey: ['/api/betslips/public'],
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  });
  
  // Fetch user's orders to check which slips are purchased
  const { data: userOrdersData } = useQuery<{ orders: { slipId: string }[] }>({
    queryKey: ['/api/user/orders'],
    enabled: !!user,
  });
  
  // Create a set of purchased slip IDs for quick lookup
  const purchasedSlipIds = new Set(
    userOrdersData?.orders?.map(order => order.slipId) || []
  );
  
  // Helper function to check if a slip is purchased
  const isPurchased = (slipId: string) => purchasedSlipIds.has(slipId);
  
  const trendingSlips: ExtendedBetSlip[] = betSlipsData?.betSlips
    ? betSlipsData.betSlips.map(transformDbBetSlipToCard)
    : [];
  
  // Extract all unique fixture IDs from bet slips (filter out undefined/empty IDs)
  const allFixtureIds = betSlipsData?.betSlips
    ? [...new Set(
        betSlipsData.betSlips.flatMap(slip => slip.legs.map(leg => leg.fixtureId))
          .filter((id): id is string => !!id && id.trim() !== '')
      )]
    : [];
  
  // Fetch fixture statuses for all fixtures in bet slips
  const { data: fixtureStatusData } = useQuery<{ statuses: FixtureStatus[] }>({
    queryKey: ['/api/sports/fixtures/status', allFixtureIds],
    queryFn: async (): Promise<{ statuses: FixtureStatus[] }> => {
      if (allFixtureIds.length === 0) return { statuses: [] };
      const response = await apiRequest('POST', '/api/sports/fixtures/status', { fixtureIds: allFixtureIds });
      return response.json() as Promise<{ statuses: FixtureStatus[] }>;
    },
    enabled: allFixtureIds.length > 0,
    refetchInterval: 60000, // Refresh every minute for live updates
  });
  
  // Create a map for quick lookup
  const fixtureStatusMap: Record<string, FixtureStatus> = {};
  if (fixtureStatusData?.statuses) {
    fixtureStatusData.statuses.forEach(status => {
      fixtureStatusMap[status.fixtureId] = status;
    });
  }
  
  // Helper function to check if a match is finished
  const isMatchFinished = (fixtureId: string | undefined) => {
    if (!fixtureId) return false;
    const status = fixtureStatusMap[fixtureId];
    return status?.status === 'finished';
  };
  
  // Helper function to check if a match is live
  const isMatchLive = (fixtureId: string | undefined) => {
    if (!fixtureId) return false;
    const status = fixtureStatusMap[fixtureId];
    return status?.status === 'live';
  };
  
  // Helper function to format date without day name (e.g., "Mon, Dec 30, 2024 8:00 PM" -> "Dec 30, 2024 8:00 PM")
  const formatGameTime = (dateStr: string | undefined) => {
    if (!dateStr) return '';
    // Remove day name and comma (e.g., "Mon, " or "Monday, ")
    return dateStr.replace(/^[A-Za-z]+,\s*/, '');
  };
  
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
        <Badge variant="default" className="text-[10px] px-1.5 py-0.5">
          FINISHED {status.finalResult || ''}
        </Badge>
      );
    }
    return null;
  };
  
  // Check if all matches in a slip are finished
  const areAllMatchesFinished = (slip: DbBetSlip): boolean => {
    if (!fixtureStatusData?.statuses || fixtureStatusData.statuses.length === 0) return false;
    return slip.legs.every(leg => {
      const status = fixtureStatusMap[leg.fixtureId];
      return status?.status === 'finished';
    });
  };
  
  // Check if a slip belongs to the current user
  const isOwnSlip = (slip: ExtendedBetSlip): boolean => {
    return !!(user?.id && slip.ownerId === user.id);
  };
  
  // Share a bet slip
  const handleShareSlip = async (slip: ExtendedBetSlip) => {
    const shareUrl = `${window.location.origin}/slip/${slip.id}`;
    const shareData = {
      title: `Check out this bet slip on Tipster`,
      text: `${slip.title || `${slip.legsCount} Leg Parlay`} - ${slip.odds}x odds`,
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
  
  // Track scroll position continuously
  useEffect(() => {
    const handleScroll = () => {
      const currentScroll = window.scrollY || document.documentElement.scrollTop || window.pageYOffset;
      scrollPositionRef.current = currentScroll;
      console.log('[Scroll Tracking] Current position:', currentScroll);
    };
    
    // Start tracking immediately
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // Capture initial position after a brief delay to ensure DOM is ready
    setTimeout(() => {
      handleScroll();
    }, 100);
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);
  
  // Function to handle opening a slip from scattered icons
  const handleOpenSlipFromScattered = (slip: BetSlip, event?: React.MouseEvent) => {
    // Use the already saved scroll position
    console.log('[Scattered Icon Click] Using saved scroll position:', scrollPositionRef.current);
    
    // Prevent any default scroll behavior
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    
    setSelectedSlip(slip);
  };
  
  // Prevent scroll jumping when dialog opens/closes
  useEffect(() => {
    if (selectedSlip && !isProfileDialogOpen) {
      // Apply fixed positioning to body to prevent scroll
      const savedScrollY = scrollPositionRef.current;
      console.log('[Dialog Open] Using saved scroll position:', savedScrollY);
      
      document.body.style.position = 'fixed';
      document.body.style.top = `-${savedScrollY}px`;
      document.body.style.width = '100%';
      
      return () => {
        // Restore scroll position when dialog closes
        console.log('[Dialog Close] Restoring scroll to:', savedScrollY);
        
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        
        window.scrollTo(0, savedScrollY);
      };
    }
  }, [selectedSlip, isProfileDialogOpen]);
  
  const getUserBetSlips = (username: string): BetSlip[] => {
    return trendingSlips.filter(slip => slip.creator.username === username);
  };

  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1: return "from-yellow-400 to-yellow-600";
      case 2: return "from-gray-300 to-gray-500";
      case 3: return "from-amber-500 to-amber-700";
      default: return "from-primary/20 to-primary/40";
    }
  };

  const getLeaderboardData = () => {
    switch (timePeriod) {
      case "weekly": return weeklyLeaderboard;
      case "monthly": return monthlyLeaderboard;
      case "ytd": return ytdLeaderboard;
      case "all": return allTimeLeaderboard;
      default: return weeklyLeaderboard;
    }
  };

  const leaderboardData = getLeaderboardData();
  const displayedLeaders = showAllLeaders ? leaderboardData : leaderboardData.slice(0, 8);
  const slipsPerRow = 6;
  const displayedSlips = trendingSlips.slice(0, visibleSlipRows * slipsPerRow);
  const hasMoreSlips = displayedSlips.length < trendingSlips.length;

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1">
        {/* Value Proposition Section */}
        <section className="bg-background py-10 relative">
          <div className="container mx-auto px-4 text-center relative z-10">
            <Badge className="mx-auto bg-primary text-[rgba(24,24,27,0.8)] border-primary mb-6">
              Risk-Free Betting Tips
            </Badge>
            
            <h1 className="text-3xl md:text-5xl font-bold mb-4 max-w-3xl mx-auto">
              Never Pay for a Losing Bet Slip Again
            </h1>
            
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              Buy expert predictions with auto-refund on losses, or earn by sharing your winning tips.
            </p>
          </div>
          
          {/* Scattered Bet Icons */}
          <ScatteredBetIcons 
            slips={trendingSlips} 
            onIconClick={handleOpenSlipFromScattered}
          />
        </section>

        {/* Toggle Switch for Trending/Leaderboard */}
        <section className="bg-background border-b">
          <div className="container mx-auto px-4 py-8">
            {/* View Toggle */}
            <div className="flex justify-center mb-8">
              <Tabs value={bottomView} onValueChange={(value) => setBottomView(value as "trending" | "leaderboard")}>
                <TabsList className="grid grid-cols-2 w-full sm:w-[400px] p-0 h-auto bg-muted overflow-hidden rounded-lg">
                  <TabsTrigger 
                    value="trending" 
                    data-testid="tab-trending"
                    className="data-[state=active]:bg-[#E1F33F] data-[state=active]:text-[rgba(24,24,27,0.8)] data-[state=active]:shadow-none rounded-none rounded-l-lg py-3 px-4"
                  >
                    <Flame className="h-4 w-4 mr-1 sm:mr-2 flex-shrink-0" />
                    <span className="text-sm sm:text-base font-medium">Trending Slips</span>
                  </TabsTrigger>
                  <TabsTrigger 
                    value="leaderboard" 
                    data-testid="tab-leaderboard"
                    className="data-[state=active]:bg-[#E1F33F] data-[state=active]:text-[rgba(24,24,27,0.8)] data-[state=active]:shadow-none rounded-none rounded-r-lg py-3 px-4"
                  >
                    <Trophy className="h-4 w-4 mr-1 sm:mr-2 flex-shrink-0" />
                    <span className="text-sm sm:text-base font-medium">Leaderboard</span>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Trending Slips View */}
            {bottomView === "trending" && (
              <>
                <div className="flex items-center gap-3 mb-6">
                  <div className="rounded-full bg-primary p-2">
                    <Flame className="h-6 w-6" style={{ color: 'rgba(24, 24, 27, 0.8)' }} />
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold">Trending Bet Slips</h2>
                    <p className="text-muted-foreground">
                      Hot picks with the most purchases today
                    </p>
                  </div>
                </div>
            
            {displayedSlips.length === 0 ? (
              <Card className="p-8 text-center" data-testid="empty-trending-slips">
                <div className="flex flex-col items-center gap-4">
                  <div className="rounded-full bg-muted p-4">
                    <Flame className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold mb-2">No Trending Slips Yet</h3>
                    <p className="text-muted-foreground mb-4 max-w-md mx-auto">
                      Be the first to create a winning bet slip and start earning from your predictions.
                    </p>
                  </div>
                  <Link href="/create">
                    <Button data-testid="button-create-first-slip">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Your First Slip
                    </Button>
                  </Link>
                </div>
              </Card>
            ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {displayedSlips.map((slip) => (
                <Dialog key={slip.id} open={selectedSlip?.id === slip.id} onOpenChange={(open) => {
                  if (!open) setSelectedSlip(null);
                }}>
                  <DialogTrigger asChild>
                    <button 
                      className="text-left w-full"
                      data-testid={`button-open-slip-${slip.id}`}
                      onClick={() => setSelectedSlip(slip)}
                    >
                      <CompactSlipCard slip={slip} isOwnSlip={isOwnSlip(slip)} purchased={isPurchased(slip.id)} />
                    </button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" data-testid="dialog-slip-detail">
                    <DialogHeader className="shrink-0 p-6 pb-4">
                      <div className="flex items-center gap-2 pr-8">
                        {/* Creator Info */}
                        <div 
                          className="flex items-center gap-2 cursor-pointer hover-elevate rounded-md p-2 -m-2"
                          onClick={() => {
                            const tipster = leaderboardData.find(t => t.username === slip.creator.username);
                            const tipsterProfile = tipster || {
                              rank: 999,
                              username: slip.creator.username,
                              winRate: slip.creator.winRate ?? 0,
                              avgOdds: 0,
                              totalSlips: 0,
                              profit: 0
                            };
                            setSlipBeforeProfile(slip);
                            setSelectedSlip(null);
                            setSelectedTipster(tipsterProfile);
                            setIsProfileDialogOpen(true);
                          }}
                        >
                          <Avatar className="h-16 w-16">
                            <AvatarFallback className="text-xl bg-primary text-[rgba(24,24,27,0.8)]">
                              {slip.creator.username.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <DialogTitle className="text-base sm:text-lg mb-1 text-left">{slip.creator.username}</DialogTitle>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm text-green-600 font-medium">{slip.creator.winRate}% win rate</span>
                              <Badge variant="default">
                                {leaderboardData.find(t => t.username === slip.creator.username)?.totalSlips || 0} Total Slips
                              </Badge>
                              {/* Share Button */}
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleShareSlip(slip);
                                }}
                                data-testid="button-share-slip"
                              >
                                <Share2 className="h-4 w-4 mr-1" />
                                Share
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </DialogHeader>

                    <div className="space-y-6 px-6 overflow-y-auto flex-1 min-h-0">
                      {/* Combined Odds */}
                      <div className="text-center p-4 bg-muted/30 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">Combined Odds</p>
                        <p className="text-3xl font-bold text-foreground">{slip.odds}x</p>
                      </div>

                      {/* Game Timing */}
                      {slip.matchups && slip.matchups.length > 0 && slip.matchups[0].startTime && (
                        <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap pb-2">
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            <span>First game: {formatGameTime(slip.matchups[0].startTime)}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            <span>Last game: {formatGameTime(slip.matchups[slip.matchups.length - 1].startTime)}</span>
                          </div>
                        </div>
                      )}

                      {/* Matchups */}
                      {slip.matchups && slip.matchups.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-lg">Matchups</h3>
                            {isPurchased(slip.id) || isOwnSlip(slip) ? (
                              <div className="flex items-center gap-1 text-sm text-green-600">
                                <CheckCircle className="h-4 w-4" />
                                <span>Selections unlocked</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                <Lock className="h-4 w-4" />
                                <span>Bets hidden until purchase</span>
                              </div>
                            )}
                          </div>
                          <div className="space-y-2">
                            {slip.matchups.map((matchup, idx) => {
                              const cleanEventName = matchup.event.replace(/\s*\((FINISHED|LIVE)\)\s*/gi, '');
                              return (
                                <div key={idx} className="bg-muted/50 rounded-lg p-3">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                      <span className={`font-medium truncate ${isMatchFinished(matchup.fixtureId) ? 'line-through decoration-primary decoration-2' : ''}`}>
                                        {cleanEventName}
                                      </span>
                                      {matchup.fixtureId && getMatchStatusBadge(matchup.fixtureId)}
                                    </div>
                                    {matchup.league && (
                                      <Badge variant="outline" className="shrink-0">
                                        {matchup.league}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Fixed Purchase Button - Detached and Static */}
                    <div className="shrink-0 border-t bg-card p-6 space-y-2 shadow-lg rounded-b-lg">
                      {isOwnSlip(slip) ? (
                        <>
                          <Link href={`/slip/${slip.id}`}>
                            <Button className="w-full" size="lg" variant="outline" data-testid="button-own-slip-dialog">
                              View Your Slip
                              <ArrowRight className="ml-2 h-5 w-5" />
                            </Button>
                          </Link>
                          <p className="text-xs text-center text-muted-foreground">
                            This is your bet slip
                          </p>
                        </>
                      ) : isPurchased(slip.id) ? (
                        <>
                          <Link href={`/slip/${slip.id}`}>
                            <Button className="w-full bg-green-600 hover:bg-green-700" size="lg" data-testid="button-view-purchased-dialog">
                              <CheckCircle className="mr-2 h-5 w-5" />
                              View Purchased Slip
                            </Button>
                          </Link>
                          <p className="text-xs text-center text-muted-foreground">
                            You own this slip - all selections are unlocked
                          </p>
                        </>
                      ) : (
                        <>
                          <Link href={`/slip/${slip.id}`}>
                            <Button className="w-full" size="lg" data-testid="button-purchase-dialog">
                              Purchase for $10
                              <ArrowRight className="ml-2 h-5 w-5" />
                            </Button>
                          </Link>
                          <p className="text-xs text-center text-muted-foreground">
                            Auto-refund if bets lose
                          </p>
                        </>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
              ))}
            </div>
            )}

                <div className="flex items-center justify-center gap-3 mt-6">
                  {displayedSlips.length > 0 && hasMoreSlips && (
                    <Button 
                      variant="outline" 
                      size="lg" 
                      onClick={() => setVisibleSlipRows(prev => prev + 1)}
                      data-testid="button-see-more-slips"
                    >
                      See More Hot Slips
                      <Plus className="ml-2 h-5 w-5" />
                    </Button>
                  )}
                  {displayedSlips.length > 0 && visibleSlipRows > 1 && (
                    <Button 
                      variant="outline" 
                      size="lg"
                      onClick={() => setVisibleSlipRows(1)}
                      data-testid="button-show-less-slips"
                    >
                      <Minus className="h-5 w-5" />
                    </Button>
                  )}
                </div>
              </>
            )}

            {/* Leaderboard View */}
            {bottomView === "leaderboard" && (
              <>
                <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-full bg-primary p-2">
                      <Trophy className="h-6 w-6 text-primary-foreground" />
                    </div>
                    <div>
                      <h2 className="text-3xl font-bold">Top Tipsters</h2>
                      <p className="text-muted-foreground">
                        Ranked by win rate and average odds
                      </p>
                    </div>
                  </div>

                  {/* Time Period Filter */}
                  <Tabs value={timePeriod} onValueChange={(value) => setTimePeriod(value as "weekly" | "monthly" | "ytd" | "all")}>
                    <TabsList data-testid="tabs-time-period">
                      <TabsTrigger value="weekly" data-testid="tab-weekly">
                        <Calendar className="h-4 w-4 mr-2" />
                        Weekly
                      </TabsTrigger>
                      <TabsTrigger value="monthly" data-testid="tab-monthly">
                        <CalendarDays className="h-4 w-4 mr-2" />
                        Monthly
                      </TabsTrigger>
                      <TabsTrigger value="ytd" data-testid="tab-ytd">
                        <Clock className="h-4 w-4 mr-2" />
                        Year to Date
                      </TabsTrigger>
                      <TabsTrigger value="all" data-testid="tab-all">
                        <Infinity className="h-4 w-4 mr-2" />
                        All Time
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>

            {displayedLeaders.length === 0 ? (
              <Card className="p-8 text-center" data-testid="empty-leaderboard">
                <div className="flex flex-col items-center gap-4">
                  <div className="rounded-full bg-muted p-4">
                    <Trophy className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold mb-2">No Tipsters Yet</h3>
                    <p className="text-muted-foreground mb-4 max-w-md mx-auto">
                      The leaderboard is empty. Create bet slips and build your reputation to climb the ranks.
                    </p>
                  </div>
                  <Link href="/create">
                    <Button data-testid="button-become-tipster">
                      <Plus className="h-4 w-4 mr-2" />
                      Become a Tipster
                    </Button>
                  </Link>
                </div>
              </Card>
            ) : (
              <>
            {/* Top 3 Champions */}
            <div className="grid grid-cols-3 gap-2 md:gap-4 mb-8">
              {displayedLeaders.slice(0, 3).map((tipster) => {
                const getRankBadgeColor = (rank: number) => {
                  if (rank === 1) return "bg-gradient-to-br from-[#E1F33F] to-[#C5D935]";
                  if (rank === 2) return "bg-gradient-to-br from-[#E1F33F] to-[#C5D935]";
                  if (rank === 3) return "bg-gradient-to-br from-[#E1F33F] to-[#C5D935]";
                  return "bg-primary";
                };

                const getRankSuffix = (rank: number) => {
                  if (rank === 1) return "st";
                  if (rank === 2) return "nd";
                  if (rank === 3) return "rd";
                  return "th";
                };

                return (
                  <Card 
                    key={tipster.rank}
                    className="hover-elevate cursor-pointer relative"
                    onClick={() => {
                      setSelectedTipster(tipster);
                      setIsProfileDialogOpen(true);
                    }}
                    data-testid={`card-champion-${tipster.rank}`}
                  >
                    <CardContent className="p-2 md:p-6 text-center">
                      {/* Rank Badge - Top Left */}
                      <div className="absolute top-1 left-1 md:top-3 md:left-3">
                        <div className={`${getRankBadgeColor(tipster.rank)} text-gray-900 rounded-full w-6 h-6 md:w-10 md:h-10 flex items-center justify-center font-bold shadow-lg text-[9px] md:text-sm`}>
                          {tipster.rank}<sup className="text-[7px] md:text-[10px]">{getRankSuffix(tipster.rank)}</sup>
                        </div>
                      </div>

                      {/* Avatar */}
                      <div className="mt-1 mb-1 md:mt-2 md:mb-4 flex justify-center">
                        <Avatar className="h-12 w-12 md:h-20 md:w-20">
                          <AvatarFallback className="text-sm md:text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                            {tipster.username.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </div>

                      {/* Name */}
                      <h3 className="text-[10px] md:text-xl font-bold mb-0.5 md:mb-1 truncate px-1" data-testid={`text-champion-${tipster.rank}`}>
                        {tipster.username}
                      </h3>
                      <p className="text-[9px] md:text-sm text-muted-foreground mb-2 md:mb-4">{tipster.totalSlips} slips</p>

                      {/* Stats Grid */}
                      <div className="grid grid-cols-3 gap-1 md:gap-3 mb-2 md:mb-4">
                        <div>
                          <p className="text-[8px] md:text-xs text-muted-foreground mb-0.5 md:mb-1">Slips</p>
                          <p className="text-xs md:text-lg font-bold">{tipster.totalSlips}</p>
                        </div>
                        <div>
                          <p className="text-[8px] md:text-xs text-muted-foreground mb-0.5 md:mb-1">Win</p>
                          <p className="text-xs md:text-lg font-bold text-green-600">{tipster.winRate}%</p>
                        </div>
                        <div>
                          <p className="text-[8px] md:text-xs text-muted-foreground mb-0.5 md:mb-1">Avg</p>
                          <p className="text-xs md:text-lg font-bold text-foreground">{tipster.avgOdds}x</p>
                        </div>
                      </div>

                      {/* Profile Button */}
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full text-[9px] md:text-sm h-6 md:h-8" 
                        data-testid={`button-profile-${tipster.rank}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTipster(tipster);
                          setIsProfileDialogOpen(true);
                        }}
                      >
                        Profile
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Full Leaderboard Table */}
            <div className="space-y-0 border rounded-lg overflow-hidden">
              {displayedLeaders.map((tipster, index) => (
                <div 
                  key={tipster.rank}
                  className={`flex items-center gap-4 p-4 hover-elevate cursor-pointer ${index !== displayedLeaders.length - 1 ? 'border-b' : ''}`}
                  data-testid={`row-tipster-${tipster.rank}`}
                  onClick={() => {
                    setSelectedTipster(tipster);
                    setIsProfileDialogOpen(true);
                  }}
                >
                  {/* Rank Number */}
                  <div className="text-xl font-bold text-muted-foreground w-8 text-center shrink-0">
                    {tipster.rank}
                  </div>

                  {/* Avatar & Name */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="text-xs bg-primary text-[rgba(24,24,27,0.8)]">
                        {tipster.username.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold truncate" data-testid={`text-tipster-${tipster.rank}`}>
                        {tipster.username}
                      </h4>
                      <p className="text-xs text-muted-foreground">{tipster.totalSlips} slips</p>
                    </div>
                  </div>

                  {/* Slips */}
                  <div className="text-center hidden lg:block w-20">
                    <p className="text-xs text-muted-foreground mb-1">Slips</p>
                    <p className="font-semibold">{tipster.totalSlips}</p>
                  </div>

                  {/* Win Rate */}
                  <div className="text-center hidden sm:block w-24">
                    <p className="text-xs text-muted-foreground mb-1">Win</p>
                    <p className="font-bold text-green-600">{tipster.winRate}%</p>
                  </div>

                  {/* Avg Odds */}
                  <div className="text-center hidden md:block w-24">
                    <p className="text-xs text-muted-foreground mb-1">Avg Odds</p>
                    <p className="font-bold">{tipster.avgOdds}x</p>
                  </div>

                  {/* Total Sales */}
                  <div className="text-right w-28">
                    <p className="text-xs text-muted-foreground mb-1">Total Sales</p>
                    <p className="font-bold text-green-600">${tipster.profit.toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>

                <div className="text-center mt-8">
                  <Button 
                    variant="outline" 
                    size="lg" 
                    onClick={() => setShowAllLeaders(!showAllLeaders)}
                    data-testid="button-view-full-leaderboard"
                  >
                    {showAllLeaders ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </Button>
                </div>
              </>
            )}
              </>
            )}
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="py-10 md:py-20 bg-background scroll-mt-20">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-faq-title">
                Frequently Asked Questions
              </h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto" data-testid="text-faq-subtitle">
                Everything you need to know about Tipster
              </p>
            </div>
            
            <div className="max-w-3xl mx-auto">
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="item-1" data-testid="faq-item-1">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-1">
                    What is Tipster?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-1">
                    Tipster is a betslip marketplace. Creators build betslips (single or bundled legs) and list them for sale. Buyers purchase a betslip to reveal the picks, then place the bets on their preferred sportsbook.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-2" data-testid="faq-item-2">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-2">
                    What if the betslip loses?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-2">
                    If a listed betslip is graded loss, we refund the purchase price of that slip to your Tipster wallet automatically. You only pay when tips win.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-3" data-testid="faq-item-3">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-3">
                    How do I create a betslip?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-3">
                    Go to Create Slip. Use filters (sport/league) and real-time odds to add legs, then publish. You can build singles or bundles (accas/parlays) just like major sportsbooks.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-4" data-testid="faq-item-4">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-4">
                    Are there platform fees?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-4">
                    Tipster charges no platform fee to buyers or sellers. Tipsters earn 100% of every winning tip sold.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-5" data-testid="faq-item-5">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-5">
                    How are creators ranked?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-5">
                    The leaderboard highlights win rate, average odds, and total sales over a recent window. Only creators with enough settled slips appear to keep rankings fair and transparent.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-6" data-testid="faq-item-6">
                  <AccordionTrigger className="text-left text-base font-medium hover:no-underline" data-testid="faq-question-6">
                    Is Tipster a sportsbook?
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground" data-testid="faq-answer-6">
                    No. Tipster does not take or settle wagers. We sell access to picks, which you then place yourself on your preferred sportsbook. You are responsible for using the service where lawful and following age requirements.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </section>
      </main>
      
      <Footer />

      {/* User Profile Dialog */}
      <Dialog open={isProfileDialogOpen} onOpenChange={(open) => {
        setIsProfileDialogOpen(open);
        if (!open && slipBeforeProfile) {
          // When closing profile dialog, restore the slip that was open
          setSelectedSlip(slipBeforeProfile);
          setSlipBeforeProfile(null);
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col" data-testid="dialog-user-profile">
          {selectedTipster && (
            <>
              <DialogHeader className="pb-4 flex-shrink-0">
                <div className="flex items-start gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarFallback className="text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                      {selectedTipster.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <DialogTitle className="text-xl sm:text-3xl mb-2 text-left">{selectedTipster.username}</DialogTitle>
                    <div className="flex items-center gap-2 flex-wrap">
                      {selectedTipster.rank !== 999 && (
                        <Badge variant="secondary" className="gap-1">
                          <Trophy className="h-3 w-3" />
                          Rank #{selectedTipster.rank}
                        </Badge>
                      )}
                      <Badge variant="default">
                        {selectedTipster.totalSlips} Total Slips
                      </Badge>
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <ScrollArea className="flex-1 -mx-6 px-4 sm:px-6 overflow-auto">
                <div className="space-y-4 sm:space-y-6 py-3 sm:py-4">
                  {/* Stats Grid */}
                  <div>
                    <h3 className="text-base sm:text-lg font-semibold mb-2 sm:mb-3">Performance Stats</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
                      <Card>
                        <CardContent className="p-3 sm:p-4 text-center">
                          <p className="text-xs sm:text-sm text-muted-foreground mb-1">Win Rate</p>
                          <p className="text-lg sm:text-2xl font-bold text-green-600">{selectedTipster.winRate}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3 sm:p-4 text-center">
                          <p className="text-xs sm:text-sm text-muted-foreground mb-1">Avg Odds</p>
                          <p className="text-lg sm:text-2xl font-bold text-foreground">
                            {selectedTipster.avgOdds > 0 ? `${selectedTipster.avgOdds}x` : 'N/A'}
                          </p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3 sm:p-4 text-center">
                          <p className="text-xs sm:text-sm text-muted-foreground mb-1">Total Slips</p>
                          <p className="text-lg sm:text-2xl font-bold">{selectedTipster.totalSlips}</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3 sm:p-4 text-center">
                          <p className="text-xs sm:text-sm text-muted-foreground mb-1">Total Sales</p>
                          <p className="text-lg sm:text-2xl font-bold text-green-600">${selectedTipster.profit.toLocaleString()}</p>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Active Bet Slips */}
                  <div>
                    <h3 className="text-base sm:text-lg font-semibold mb-2 sm:mb-3">Active Bet Slips</h3>
                    {getUserBetSlips(selectedTipster.username).length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {getUserBetSlips(selectedTipster.username).map((slip) => (
                          <Dialog key={slip.id} open={selectedSlip?.id === slip.id} onOpenChange={(open) => {
                            if (!open) setSelectedSlip(null);
                          }}>
                            <DialogTrigger asChild>
                              <div 
                                role="button"
                                tabIndex={0}
                                className="cursor-pointer"
                                data-testid={`button-open-slip-profile-${slip.id}`}
                                onClick={() => setSelectedSlip(slip)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedSlip(slip);
                                  }
                                }}
                              >
                                <CompactSlipCard slip={slip} isOwnSlip={isOwnSlip(slip)} purchased={isPurchased(slip.id)} />
                              </div>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" data-testid="dialog-slip-detail">
                              <DialogHeader className="shrink-0 p-6 pb-4">
                                {/* Creator Info */}
                                <div 
                                  className="flex items-center gap-2 cursor-pointer hover-elevate rounded-md p-2 -m-2"
                                  onClick={() => {
                                    const tipster = leaderboardData.find(t => t.username === slip.creator.username);
                                    const tipsterProfile = tipster || {
                                      rank: 999,
                                      username: slip.creator.username,
                                      winRate: slip.creator.winRate ?? 0,
                                      avgOdds: 0,
                                      totalSlips: 0,
                                      profit: 0
                                    };
                                    setSelectedSlip(null);
                                    setSelectedTipster(tipsterProfile);
                                    setIsProfileDialogOpen(true);
                                  }}
                                >
                                  <Avatar className="h-16 w-16">
                                    <AvatarFallback className="text-xl bg-primary text-[rgba(24,24,27,0.8)]">
                                      {slip.creator.username.slice(0, 2).toUpperCase()}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1 min-w-0">
                                    <DialogTitle className="text-base sm:text-lg mb-1 text-left">{slip.creator.username}</DialogTitle>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-sm text-green-600 font-medium">{slip.creator.winRate}% win rate</span>
                                      <Badge variant="default">
                                        {leaderboardData.find(t => t.username === slip.creator.username)?.totalSlips || 0} Total Slips
                                      </Badge>
                                    </div>
                                  </div>
                                </div>
                              </DialogHeader>

                              <div className="space-y-6 px-6 overflow-y-auto flex-1 min-h-0">
                                {/* Combined Odds */}
                                <div className="text-center p-4 bg-muted/30 rounded-lg">
                                  <p className="text-sm text-muted-foreground mb-1">Combined Odds</p>
                                  <p className="text-3xl font-bold text-foreground">{slip.odds}x</p>
                                </div>

                                {/* Game Timing */}
                                {slip.matchups && slip.matchups.length > 0 && slip.matchups[0].startTime && (
                                  <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap pb-2">
                                    <div className="flex items-center gap-1">
                                      <Clock className="h-4 w-4" />
                                      <span>First game: {formatGameTime(slip.matchups[0].startTime)}</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <Clock className="h-4 w-4" />
                                      <span>Last game: {formatGameTime(slip.matchups[slip.matchups.length - 1].startTime)}</span>
                                    </div>
                                  </div>
                                )}

                                {/* Matchups */}
                                {slip.matchups && slip.matchups.length > 0 && (
                                  <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                      <h3 className="font-semibold text-lg">Matchups</h3>
                                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                        <Lock className="h-4 w-4" />
                                        <span>Bets hidden until purchase</span>
                                      </div>
                                    </div>
                                    <div className="space-y-2">
                                      {slip.matchups.map((matchup, idx) => {
                                        const cleanEventName = matchup.event.replace(/\s*\((FINISHED|LIVE)\)\s*/gi, '');
                                        return (
                                          <div key={idx} className="bg-muted/50 rounded-lg p-3">
                                            <div className="flex items-center justify-between gap-2">
                                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                                <span className={`font-medium truncate ${isMatchFinished(matchup.fixtureId) ? 'line-through decoration-primary decoration-2' : ''}`}>
                                                  {cleanEventName}
                                                </span>
                                                {matchup.fixtureId && getMatchStatusBadge(matchup.fixtureId)}
                                              </div>
                                              {matchup.league && (
                                                <Badge variant="outline" className="shrink-0">
                                                  {matchup.league}
                                                </Badge>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Fixed Purchase Button */}
                              <div className="shrink-0 border-t bg-card p-6 space-y-2 shadow-lg rounded-b-lg">
                                {isOwnSlip(slip) ? (
                                  <>
                                    <Button className="w-full" size="lg" variant="outline" disabled data-testid="button-own-slip-dialog">
                                      This is your slip
                                    </Button>
                                    <p className="text-xs text-center text-muted-foreground">
                                      You cannot purchase your own bet slips
                                    </p>
                                  </>
                                ) : (
                                  <>
                                    <Link href={`/slip/${slip.id}`}>
                                      <Button className="w-full" size="lg" data-testid="button-purchase-dialog">
                                        Purchase for $10
                                        <ArrowRight className="ml-2 h-5 w-5" />
                                      </Button>
                                    </Link>
                                    <p className="text-xs text-center text-muted-foreground">
                                      Auto-refund if bets lose
                                    </p>
                                  </>
                                )}
                              </div>
                            </DialogContent>
                          </Dialog>
                        ))}
                      </div>
                    ) : (
                      <Card>
                        <CardContent className="p-8 text-center text-muted-foreground">
                          <User className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p>No active bet slips available</p>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </div>
              </ScrollArea>
            </>
          )}
        </DialogContent>
      </Dialog>
      
      {/* Global Dialog for Scattered Icons - Custom Implementation */}
      {selectedSlip && !isProfileDialogOpen && (
        <>
          {/* Custom Overlay */}
          <div 
            className="fixed inset-0 z-50 bg-black/80"
            onClick={() => setSelectedSlip(null)}
            data-testid="dialog-overlay"
          />
          
          {/* Custom Dialog Content */}
          <div 
            className="fixed left-[50%] top-[50%] z-50 w-full max-w-[600px] translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg rounded-lg max-h-[90vh] overflow-y-auto"
            data-testid="dialog-slip-detail-global"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={() => setSelectedSlip(null)}
              className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            >
              <X className="h-6 w-6" />
              <span className="sr-only">Close</span>
            </button>
            
            {/* Dialog Header */}
            <div className="pb-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="h-12 w-12 flex-shrink-0">
                    <AvatarFallback className="text-lg bg-primary text-[rgba(24,24,27,0.8)]">
                      {selectedSlip.creator.username.slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left min-w-0">
                    <p className="font-semibold text-base truncate">{selectedSlip.creator.username}</p>
                    <Badge variant="secondary" className="text-xs">
                      {selectedSlip.creator.winRate}% win rate
                    </Badge>
                    <Badge variant="outline" className="text-xs ml-2">
                      {selectedSlip.salesCount || 0} Total Slips
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="space-y-4">
              {/* Time Info */}
              {selectedSlip.matchups && selectedSlip.matchups.length > 0 && (
                <div className="flex items-center justify-between text-sm text-muted-foreground gap-4 flex-wrap">
                  <div className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    <span>First game: {formatGameTime(selectedSlip.matchups[0]?.startTime) || "TBD"}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    <span>Last game: {formatGameTime(selectedSlip.matchups[selectedSlip.matchups.length - 1]?.startTime) || "TBD"}</span>
                  </div>
                </div>
              )}
              
              {/* Matchups */}
              <div className="space-y-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  Matchups
                  <Lock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground font-normal">Bets hidden until purchase</span>
                </h3>
                {selectedSlip.matchups?.map((matchup, index) => (
                  <Card key={index} className="p-4 bg-muted/30">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium text-sm">{matchup.event}</p>
                        <p className="text-xs text-muted-foreground">{matchup.league}</p>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {matchup.league}
                      </Badge>
                    </div>
                  </Card>
                ))}
              </div>
              
              {/* Bottom Section */}
              <div className="flex justify-between items-center pt-2">
                <div>
                  <p className="text-sm text-muted-foreground">Combined Odds</p>
                  <p className="text-2xl font-bold">{selectedSlip.odds}x</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Price</p>
                  <p className="text-2xl font-bold">${selectedSlip.price}</p>
                </div>
              </div>
              
              <Link href={`/slip/${selectedSlip.id}`} onClick={() => setSelectedSlip(null)}>
                <Button className="w-full" size="lg">
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Purchase for ${selectedSlip.price}
                </Button>
              </Link>
              
              <p className="text-xs text-center text-muted-foreground">Auto-refund if bets lose</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
