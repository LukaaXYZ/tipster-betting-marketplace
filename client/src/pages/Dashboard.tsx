import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StatCard from "@/components/StatCard";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { DollarSign, TrendingUp, ShoppingCart, FileText, CheckCircle2, XCircle, Clock, Plus, Lightbulb, Trophy, Unlock, Star, User, Settings, Camera, Lock, LogOut, Trash2, Loader2 } from "lucide-react";
import { Link } from "wouter";
import SportIcon, { SportType } from "@/components/SportIcon";
import type { BetSlip, BetLeg } from "@shared/schema";

const purchasedSlips = [
  { 
    id: "1", 
    title: "Lakers & Chiefs Parlay", 
    status: "pending", 
    price: 10, 
    potentialWin: 52,
    sports: ["basketball" as SportType, "football" as SportType],
    odds: 5.2,
    legsCount: 2,
    creator: "ProTipster",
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
    insight: "Lakers have dominated at home this season with a 12-3 record. Warriors are on a 3-game road losing streak. Chiefs have covered the spread in 8 of their last 10 games."
  },
  { 
    id: "2", 
    title: "Premier League Treble", 
    status: "won", 
    price: 15, 
    potentialWin: 112,
    sports: ["soccer" as SportType],
    odds: 7.5,
    legsCount: 3,
    creator: "OddsGuru",
    legs: [
      {
        event: "Arsenal vs Liverpool",
        selection: "Arsenal to win",
        odds: 2.5,
        sport: "soccer" as SportType,
        league: "EPL",
        startTime: "12:30 PM EST",
      },
      {
        event: "Manchester City vs Tottenham",
        selection: "Over 2.5 goals",
        odds: 1.8,
        sport: "soccer" as SportType,
        league: "EPL",
        startTime: "3:00 PM EST",
      },
      {
        event: "Newcastle vs Aston Villa",
        selection: "Newcastle -1 handicap",
        odds: 2.1,
        sport: "soccer" as SportType,
        league: "EPL",
        startTime: "5:30 PM EST",
      },
    ],
    insight: "All three matches feature strong home teams with excellent recent form. Arsenal unbeaten at home, City's attack is firing on all cylinders, and Newcastle dominant in front of their fans."
  },
  { 
    id: "3", 
    title: "NBA Total Points Over", 
    status: "lost", 
    price: 8, 
    potentialWin: 25,
    sports: ["basketball" as SportType],
    odds: 3.1,
    legsCount: 2,
    creator: "BetMaster",
    legs: [
      {
        event: "Phoenix Suns vs Boston Celtics",
        selection: "Over 225.5 total points",
        odds: 1.9,
        sport: "basketball" as SportType,
        league: "NBA",
        startTime: "7:30 PM EST",
      },
      {
        event: "Dallas Mavericks vs Miami Heat",
        selection: "Over 218.5 total points",
        odds: 1.85,
        sport: "basketball" as SportType,
        league: "NBA",
        startTime: "8:00 PM EST",
      },
    ],
    insight: "Both games feature high-powered offenses. Suns and Celtics averaging 118+ PPG each. Mavericks with elite scoring, Heat playing up-tempo basketball recently."
  },
];

// Mock data for purchased slips (to be replaced with real data later)

// Leaderboard data for creator profiles
const leaderboardData = [
  { 
    rank: 1, 
    username: "BetMaster", 
    winRate: 72, 
    avgOdds: 4.2,
    totalSlips: 234, 
    profit: 12450
  },
  { 
    rank: 2, 
    username: "ProTipster", 
    winRate: 68, 
    avgOdds: 5.1,
    totalSlips: 198, 
    profit: 10230
  },
  { 
    rank: 3, 
    username: "OddsGuru", 
    winRate: 65, 
    avgOdds: 6.8,
    totalSlips: 276, 
    profit: 8920
  },
];

export default function Dashboard() {
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [selectedTipster, setSelectedTipster] = useState<typeof leaderboardData[0] | null>(null);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [deleteSlipId, setDeleteSlipId] = useState<string | null>(null);
  
  // Fetch user's created bet slips
  const { data: userSlipsData, isLoading: slipsLoading } = useQuery<{ betSlips: BetSlip[] }>({
    queryKey: ['/api/user/betslips'],
    enabled: isAuthenticated,
  });
  
  const createdSlips = userSlipsData?.betSlips || [];
  const hasCreatedSlips = createdSlips.length > 0;
  
  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/betslips/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/betslips'] });
      toast({
        title: "Bet slip deleted",
        description: "Your bet slip has been removed",
      });
      setDeleteSlipId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  const username = user?.firstName 
    ? `${user.firstName}${user.lastName ? ` ${user.lastName}` : ''}`
    : 'User';

  const handleSaveSettings = () => {
    toast({
      title: "Settings Saved",
      description: "Your settings have been updated successfully",
    });
    setIsSettingsOpen(false);
  };
  
  // Redirect to login if not authenticated
  if (!authLoading && !isAuthenticated) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-1 container mx-auto px-4 py-8 flex items-center justify-center">
          <Card className="w-full max-w-md">
            <CardContent className="p-8 text-center">
              <FileText className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-2xl font-bold mb-2">Sign in Required</h2>
              <p className="text-muted-foreground mb-6">
                Please sign in to view your dashboard and bet slips.
              </p>
              <Button onClick={() => window.location.href = '/api/login'} data-testid="button-login-dashboard">
                Sign In
              </Button>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }
  const getStatusColor = (status: string) => {
    switch (status) {
      case "won": return "text-green-600";
      case "lost": return "text-red-600";
      case "pending": return "text-yellow-600";
      default: return "text-muted-foreground";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "won": return <CheckCircle2 className="h-4 w-4" />;
      case "lost": return <XCircle className="h-4 w-4" />;
      case "pending": return <Clock className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="mb-8">
          <Card className="mb-8">
            <CardContent className="p-8">
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <Avatar className="h-24 w-24">
                  {user?.profileImageUrl && (
                    <AvatarImage src={user.profileImageUrl} alt={username} />
                  )}
                  <AvatarFallback className="text-3xl bg-primary text-[rgba(24,24,27,0.8)]">
                    {username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h1 className="text-3xl font-bold mb-2" data-testid="text-dashboard-username">
                        {username}
                      </h1>
                      <Badge variant="secondary">
                        <Trophy className="h-3 w-3 mr-1" />
                        Rank #8
                      </Badge>
                    </div>
                    <Button 
                      variant="outline" 
                      size="icon"
                      onClick={() => setIsSettingsOpen(true)}
                      data-testid="button-dashboard-settings"
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Purchases"
            value="24"
            icon={ShoppingCart}
            description="Total bought"
          />
          <StatCard
            title="Total Earnings"
            value={hasCreatedSlips ? "$1,234" : "$0"}
            icon={DollarSign}
            description="This month"
            trend={hasCreatedSlips ? { value: 12, positive: true } : undefined}
          />
          <StatCard
            title="Active Slips"
            value={hasCreatedSlips ? "8" : "0"}
            icon={FileText}
            description="Currently listed"
          />
          <StatCard
            title="Win Rate"
            value={hasCreatedSlips ? "68%" : "0%"}
            icon={TrendingUp}
            description="Last 30 days"
            trend={hasCreatedSlips ? { value: 5, positive: true } : undefined}
          />
        </div>

        <Tabs defaultValue="purchased" className="space-y-6">
          <TabsList>
            <TabsTrigger value="purchased" data-testid="tab-purchased">Purchased Slips</TabsTrigger>
            <TabsTrigger value="created" data-testid="tab-created">Created Slips</TabsTrigger>
          </TabsList>

          <TabsContent value="purchased" className="space-y-4">
            {purchasedSlips.map((slip) => (
              <Dialog key={slip.id}>
                <DialogTrigger asChild>
                  <Card className="hover-elevate cursor-pointer">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold" data-testid={`text-purchased-title-${slip.id}`}>
                              {slip.title}
                            </h3>
                            <Badge
                              variant="outline"
                              className={getStatusColor(slip.status)}
                            >
                              <span className="flex items-center gap-1">
                                {getStatusIcon(slip.status)}
                                {slip.status}
                              </span>
                            </Badge>
                          </div>
                          <div className="flex gap-6 text-sm">
                            <div>
                              <span className="text-muted-foreground">Paid: </span>
                              <span className="font-semibold">${slip.price}</span>
                            </div>
                          </div>
                        </div>
                        
                        <Button variant="outline" size="sm" data-testid={`button-view-${slip.id}`}>
                          View
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dialog-slip-detail">
                        <DialogHeader>
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <DialogTitle className="text-2xl mb-2">{slip.title}</DialogTitle>
                              <div className="flex items-center gap-2 flex-wrap">
                                {slip.sports.map((sport, idx) => (
                                  <SportIcon key={idx} sport={sport} size="sm" />
                                ))}
                                <Badge
                                  variant="outline"
                                  className={getStatusColor(slip.status)}
                                >
                                  <span className="flex items-center gap-1">
                                    {getStatusIcon(slip.status)}
                                    {slip.status}
                                  </span>
                                </Badge>
                                <Badge variant="secondary">
                                  {slip.legsCount}-leg parlay
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </DialogHeader>

                        <div className="space-y-6 pt-4">
                          {/* Game Timing */}
                          {slip.legs && slip.legs.length > 0 && slip.legs[0].startTime && (
                            <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap pb-2">
                              <div className="flex items-center gap-1">
                                <Clock className="h-4 w-4" />
                                <span>First game: {slip.legs[0].startTime}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Clock className="h-4 w-4" />
                                <span>Last game: {slip.legs[slip.legs.length - 1].startTime}</span>
                              </div>
                            </div>
                          )}

                          {/* Bet Legs - Unlocked */}
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-lg">Bet Legs</h3>
                              <div className="flex items-center gap-1 text-sm text-green-600">
                                <Unlock className="h-4 w-4" />
                                <span>Unlocked</span>
                              </div>
                            </div>
                            <div className="space-y-2">
                              {slip.legs.map((leg, idx) => (
                                <div key={idx} className="bg-muted/50 rounded-lg p-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-2">
                                        <SportIcon sport={leg.sport} size="sm" />
                                        <Badge variant="outline" className="text-xs">{leg.league}</Badge>
                                      </div>
                                      <p className="font-medium mb-2">{leg.event}</p>
                                      <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-md px-3 py-2">
                                        <div className="flex items-center gap-2">
                                          <Unlock className="h-4 w-4 text-green-600" />
                                          <p className="text-sm font-semibold text-green-800 dark:text-green-300">
                                            {leg.selection}
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-lg font-bold text-foreground">
                                        {leg.odds}x
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Stats Grid */}
                          <div className="grid grid-cols-2 gap-4">
                            <div className="text-center p-4 bg-muted/30 rounded-lg">
                              <p className="text-sm text-muted-foreground mb-1">Combined Odds</p>
                              <p className="text-3xl font-bold text-foreground">{slip.odds}x</p>
                            </div>
                            <div className="text-center p-4 bg-muted/30 rounded-lg">
                              <p className="text-sm text-muted-foreground mb-1">Paid</p>
                              <p className="text-3xl font-bold">${slip.price}</p>
                            </div>
                          </div>

                          {/* Creator Info */}
                          <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-lg">
                            <Avatar className="h-16 w-16">
                              <AvatarFallback className="text-xl bg-primary text-[rgba(24,24,27,0.8)]">
                                {slip.creator.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1">
                              <p className="font-semibold text-lg mb-1">{slip.creator}</p>
                              <div className="flex items-center gap-3 text-sm">
                                <div className="flex items-center gap-1">
                                  <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                                  <span>4.8</span>
                                </div>
                                <span className="text-muted-foreground">•</span>
                                <span className="text-green-600 font-medium">68% win rate</span>
                              </div>
                            </div>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => {
                                const tipster = leaderboardData.find(t => t.username === slip.creator);
                                if (tipster) {
                                  setSelectedTipster(tipster);
                                  setIsProfileDialogOpen(true);
                                }
                              }}
                            >
                              View Profile
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
            ))}
          </TabsContent>

          <TabsContent value="created" className="space-y-4">
            {!hasCreatedSlips ? (
              <Card className="border-2 border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 px-4 text-center">
                  <div className="rounded-full bg-primary/10 p-6 mb-6">
                    <FileText className="h-12 w-12 text-primary" />
                  </div>
                  
                  <h3 className="text-2xl font-bold mb-3" data-testid="text-empty-state-title">
                    Start Earning from Your Tips
                  </h3>
                  
                  <p className="text-muted-foreground text-lg mb-8 max-w-md">
                    You haven't created any bet slips yet. Share your winning predictions and earn money when they succeed!
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 max-w-3xl">
                    <div className="flex flex-col items-center gap-2 p-4">
                      <div className="rounded-full bg-primary/10 p-3">
                        <Lightbulb className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="font-semibold">Share Your Picks</h4>
                      <p className="text-sm text-muted-foreground">
                        Create slips with your best predictions
                      </p>
                    </div>
                    
                    <div className="flex flex-col items-center gap-2 p-4">
                      <div className="rounded-full bg-primary/10 p-3">
                        <DollarSign className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="font-semibold">Earn Revenue</h4>
                      <p className="text-sm text-muted-foreground">
                        Get paid when users buy your slips
                      </p>
                    </div>
                    
                    <div className="flex flex-col items-center gap-2 p-4">
                      <div className="rounded-full bg-primary/10 p-3">
                        <Trophy className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="font-semibold">Build Reputation</h4>
                      <p className="text-sm text-muted-foreground">
                        Climb the leaderboard as you win
                      </p>
                    </div>
                  </div>

                  <Link href="/create">
                    <Button size="lg" className="text-lg px-8" data-testid="button-create-first-slip">
                      <Plus className="mr-2 h-5 w-5" />
                      Create Your First Bet Slip
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : slipsLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-5 w-48" />
                          <Skeleton className="h-4 w-32" />
                        </div>
                        <Skeleton className="h-9 w-16" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {createdSlips.map((slip) => (
                  <Card key={slip.id} className="hover-elevate">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <h3 className="font-semibold" data-testid={`text-created-title-${slip.id}`}>
                              {slip.title || `${(slip.legs as BetLeg[]).length} Leg Parlay`}
                            </h3>
                            <Badge variant={slip.status === "active" ? "default" : "secondary"}>
                              {slip.status}
                            </Badge>
                            <Badge variant="outline">
                              {(slip.legs as BetLeg[]).length} leg{(slip.legs as BetLeg[]).length > 1 ? 's' : ''}
                            </Badge>
                          </div>
                          <div className="flex gap-4 text-sm flex-wrap">
                            <div>
                              <span className="text-muted-foreground">Price: </span>
                              <span className="font-semibold">${slip.price} USDC</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Odds: </span>
                              <span className="font-semibold">{(slip.combinedOdds / 100).toFixed(2)}x</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Created: </span>
                              <span className="font-semibold">
                                {new Date(slip.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                          
                          {/* Show legs preview */}
                          <div className="mt-3 space-y-1">
                            {(slip.legs as BetLeg[]).slice(0, 2).map((leg, idx) => (
                              <div key={idx} className="text-sm text-muted-foreground">
                                {leg.event}: <span className="font-medium text-foreground">{leg.selection}</span> @ {leg.odds.toFixed(2)}
                              </div>
                            ))}
                            {(slip.legs as BetLeg[]).length > 2 && (
                              <div className="text-sm text-muted-foreground">
                                +{(slip.legs as BetLeg[]).length - 2} more selection{(slip.legs as BetLeg[]).length - 2 > 1 ? 's' : ''}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="icon"
                            onClick={() => setDeleteSlipId(slip.id)}
                            data-testid={`button-delete-${slip.id}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
      
      <Footer />

      {/* User Profile Dialog */}
      <Dialog open={isProfileDialogOpen} onOpenChange={setIsProfileDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh]" data-testid="dialog-user-profile">
          {selectedTipster && (
            <div className="flex flex-col h-full">
              <DialogHeader className="pb-4">
                <div className="flex items-start gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarFallback className="text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                      {selectedTipster.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <DialogTitle className="text-3xl mb-2">{selectedTipster.username}</DialogTitle>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="gap-1">
                        <Trophy className="h-3 w-3" />
                        Rank #{selectedTipster.rank}
                      </Badge>
                      <Badge variant="default">
                        {selectedTipster.totalSlips} Total Slips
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
                          <p className="text-2xl font-bold text-green-600">{selectedTipster.winRate}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4 text-center">
                          <p className="text-sm text-muted-foreground mb-1">Avg Odds</p>
                          <p className="text-2xl font-bold text-foreground">{selectedTipster.avgOdds}x</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4 text-center">
                          <p className="text-sm text-muted-foreground mb-1">Total Slips</p>
                          <p className="text-2xl font-bold">{selectedTipster.totalSlips}</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4 text-center">
                          <p className="text-sm text-muted-foreground mb-1">Total Sales</p>
                          <p className="text-2xl font-bold text-green-600">${selectedTipster.profit.toLocaleString()}</p>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Active Bet Slips */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Active Bet Slips</h3>
                    <Card>
                      <CardContent className="p-8 text-center text-muted-foreground">
                        <User className="h-12 w-12 mx-auto mb-3 opacity-50" />
                        <p>No active bet slips available</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </ScrollArea>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dialog-dashboard-settings">
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 pt-4">
            {/* Profile Settings */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-muted-foreground" />
                <h3 className="text-lg font-semibold">Profile</h3>
              </div>
              
              <div className="space-y-3 pl-7">
                <div className="flex items-center gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarFallback className="text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
                      {username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <Button variant="outline" size="sm" data-testid="button-dashboard-change-avatar">
                    <Camera className="h-4 w-4 mr-2" />
                    Change Profile Picture
                  </Button>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-username">Username</Label>
                  <Input
                    id="dashboard-settings-username"
                    defaultValue={username}
                    data-testid="input-dashboard-settings-username"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-email">Email</Label>
                  <Input
                    id="dashboard-settings-email"
                    type="email"
                    placeholder="your.email@example.com"
                    data-testid="input-dashboard-settings-email"
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Security Settings */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-muted-foreground" />
                <h3 className="text-lg font-semibold">Security</h3>
              </div>
              
              <div className="space-y-3 pl-7">
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-current-password">Current Password</Label>
                  <Input
                    id="dashboard-settings-current-password"
                    type="password"
                    placeholder="••••••••"
                    data-testid="input-dashboard-current-password"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-new-password">New Password</Label>
                  <Input
                    id="dashboard-settings-new-password"
                    type="password"
                    placeholder="••••••••"
                    data-testid="input-dashboard-new-password"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="dashboard-settings-confirm-password">Confirm New Password</Label>
                  <Input
                    id="dashboard-settings-confirm-password"
                    type="password"
                    placeholder="••••••••"
                    data-testid="input-dashboard-confirm-password"
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Account Actions */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Account</h3>
              
              <div className="space-y-3 pl-7">
                <Button variant="outline" className="w-full justify-start" data-testid="button-dashboard-logout">
                  <LogOut className="h-4 w-4 mr-2" />
                  Log Out
                </Button>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setIsSettingsOpen(false)} data-testid="button-dashboard-cancel-settings">
                Cancel
              </Button>
              <Button onClick={handleSaveSettings} data-testid="button-dashboard-save-settings">
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteSlipId} onOpenChange={(open) => !open && setDeleteSlipId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Bet Slip</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this bet slip? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteSlipId(null)} disabled={deleteMutation.isPending}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteSlipId && deleteMutation.mutate(deleteSlipId)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
