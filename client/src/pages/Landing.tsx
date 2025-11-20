import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Link } from "wouter";
import { TrendingUp, Shield, DollarSign, Trophy, ArrowRight, CheckCircle2, Star, Plus, ShoppingCart, User, Lock, Clock } from "lucide-react";
import heroImage from "@assets/generated_images/Sports_betting_hero_background_9a1207b7.png";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { BetSlip } from "@/components/BetSlipCard";
import SportIcon from "@/components/SportIcon";
import ScatteredBetIcons from "@/components/ScatteredBetIcons";

// Mock bet slips for tipsters
const mockBetSlips: BetSlip[] = [
  {
    id: "bm1",
    title: "Lakers & Chiefs Parlay Win",
    sports: ["basketball", "football"],
    odds: 5.2,
    price: 10,
    potentialPayout: 52,
    creator: { username: "BetMaster", winRate: 72, rating: 4.9 },
    legsCount: 2,
  },
  {
    id: "bm2",
    title: "Premier League Treble",
    sports: ["soccer"],
    odds: 7.5,
    price: 15,
    potentialPayout: 112,
    creator: { username: "BetMaster", winRate: 72, rating: 4.9 },
    legsCount: 3,
  },
  {
    id: "bm3",
    title: "NHL Multi-Game Parlay",
    sports: ["hockey"],
    odds: 6.8,
    price: 12,
    potentialPayout: 81,
    creator: { username: "BetMaster", winRate: 72, rating: 4.9 },
    legsCount: 4,
  },
  {
    id: "pp1",
    title: "NBA Total Points Over",
    sports: ["basketball"],
    odds: 3.1,
    price: 8,
    potentialPayout: 25,
    creator: { username: "ProPredictor", winRate: 68, rating: 4.8 },
    legsCount: 2,
  },
  {
    id: "pp2",
    title: "NFL Sunday Special",
    sports: ["football"],
    odds: 8.4,
    price: 18,
    potentialPayout: 151,
    creator: { username: "ProPredictor", winRate: 68, rating: 4.8 },
    legsCount: 4,
  },
  {
    id: "og1",
    title: "Multi-Sport Weekend",
    sports: ["football", "basketball", "soccer"],
    odds: 12.5,
    price: 20,
    potentialPayout: 250,
    creator: { username: "OddsGuru", winRate: 65, rating: 4.7 },
    legsCount: 5,
  },
  {
    id: "og2",
    title: "Champions League Picks",
    sports: ["soccer"],
    odds: 9.2,
    price: 16,
    potentialPayout: 147,
    creator: { username: "OddsGuru", winRate: 65, rating: 4.7 },
    legsCount: 3,
  },
];

function CompactSlipCard({ slip }: { slip: BetSlip }) {
  const getSportLabel = (sports: string[]) => {
    const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);
    if (sports.length === 1) {
      return capitalize(sports[0]);
    }
    const counts: { [key: string]: number } = {};
    sports.forEach(sport => {
      counts[sport] = (counts[sport] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([sport, count]) => count > 1 ? `${capitalize(sport)} (${count})` : capitalize(sport))
      .join(", ");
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
            <AvatarFallback className="text-sm bg-primary text-primary-foreground">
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
        <div className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-4 text-center space-y-1 flex-1 flex flex-col justify-center">
          <h3 className="text-lg font-semibold">
            {slip.legsCount} Leg{slip.legsCount !== 1 ? 's' : ''}
          </h3>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {getSportLabel(slip.sports)}
          </p>
          <p className="text-xs italic text-muted-foreground pt-1">
            Purchase to reveal selections
          </p>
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

          {/* Purchase Button */}
          <Link href={`/slip/${slip.id}`} onClick={(e) => e.stopPropagation()}>
            <Button 
              className="w-full" 
              data-testid={`button-buy-${slip.id}`}
            >
              <ShoppingCart className="mr-2 h-4 w-4" />
              Buy ₾{slip.price}
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Landing() {
  const [selectedSlip, setSelectedSlip] = useState<BetSlip | null>(null);
  const [selectedTipster, setSelectedTipster] = useState<typeof topTipsters[0] | null>(null);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);

  const getUserBetSlips = (username: string): BetSlip[] => {
    return mockBetSlips.filter(slip => slip.creator.username === username);
  };
  const features = [
    {
      icon: Shield,
      title: "Only Pay if it Wins",
      description: "Get automatically refunded on losing tips. Zero risk for buyers.",
    },
    {
      icon: DollarSign,
      title: "Earn from Your Tips",
      description: "Share your winning predictions and earn money from successful tips.",
    },
    {
      icon: TrendingUp,
      title: "Real-time Odds",
      description: "Access live market data and up-to-date betting information.",
    },
    {
      icon: Trophy,
      title: "Top Tipsters Leaderboard",
      description: "Compete with the best and build your reputation as a tipster.",
    },
  ];

  const topTipsters = [
    { rank: 1, username: "BetMaster", winRate: 72, avgOdds: 4.2, totalSlips: 234, profit: 12450 },
    { rank: 2, username: "ProPredictor", winRate: 68, avgOdds: 5.1, totalSlips: 198, profit: 10230 },
    { rank: 3, username: "OddsGuru", winRate: 65, avgOdds: 6.8, totalSlips: 276, profit: 8920 },
  ];
  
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
    <div className="flex flex-col min-h-screen">
      <Header />
      <section className="relative min-h-[90vh] flex items-center justify-center bg-background">
        {/* Scattered Bet Icons */}
        <ScatteredBetIcons 
          slips={mockBetSlips} 
          onIconClick={(slip) => setSelectedSlip(slip)} 
        />
        
        <div className="container mx-auto px-4 py-20 text-center space-y-8 relative z-10">
          <Badge className="mx-auto bg-primary text-foreground/80 border-primary">
            Risk-Free Betting Tips
          </Badge>
          
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-foreground max-w-4xl mx-auto leading-tight" data-testid="text-hero-title">
            Never Pay for a Losing Bet Slip Again
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Buy expert predictions with auto-refund on losses, or earn by sharing your winning tips.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
            <Link href="/explore">
              <Button size="lg" className="text-lg px-8 w-56" data-testid="button-get-started">
                Marketplace
                <ShoppingCart className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/create">
              <Button
                size="lg"
                variant="outline"
                className="text-lg px-8 w-56"
                data-testid="button-create-slip"
              >
                Create Bet Slip
                <Plus className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
          
          <div className="flex flex-wrap gap-8 justify-center pt-8">
            <div>
              <p className="text-3xl font-bold text-foreground">10,000+</p>
              <p className="text-sm text-muted-foreground">Successful Slips</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-foreground">₾250K+</p>
              <p className="text-sm text-muted-foreground">Total Payouts</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-foreground">500+</p>
              <p className="text-sm text-muted-foreground">Active Tipsters</p>
            </div>
          </div>
        </div>
      </section>
      <section className="py-20 bg-card">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Key Features</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Everything you need for successful betting
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, idx) => (
              <Card key={idx} className="no-default-hover-elevate">
                <CardContent className="p-6">
                  <div className="rounded-lg bg-primary p-3 w-fit mb-4">
                    <feature.icon className="h-6 w-6 text-foreground/80" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
      <section className="py-20 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Top Tipsters</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Join our community of successful tipsters
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto">
            {topTipsters.map((tipster) => (
              <Card 
                key={tipster.rank}
                className="hover-elevate cursor-pointer relative"
                onClick={() => {
                  setSelectedTipster(tipster);
                  setIsProfileDialogOpen(true);
                }}
                data-testid={`card-champion-${tipster.rank}`}
              >
                <CardContent className="p-6 text-center">
                  {/* Rank Badge - Top Left */}
                  <div className="absolute top-1 left-1 md:top-3 md:left-3">
                    <div className={`${getRankBadgeColor(tipster.rank)} text-gray-900 rounded-full w-6 h-6 md:w-10 md:h-10 flex items-center justify-center font-bold shadow-lg text-[9px] md:text-sm`}>
                      {tipster.rank}<sup className="text-[7px] md:text-[10px]">{getRankSuffix(tipster.rank)}</sup>
                    </div>
                  </div>

                  {/* Avatar */}
                  <div className="mt-2 mb-4 flex justify-center">
                    <Avatar className="h-20 w-20">
                      <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                        {tipster.username.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </div>

                  {/* Name */}
                  <h3 className="text-xl font-bold mb-1" data-testid={`text-champion-${tipster.rank}`}>
                    {tipster.username}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">{tipster.totalSlips} slips</p>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Slips</p>
                      <p className="text-lg font-bold">{tipster.totalSlips}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Win</p>
                      <p className="text-lg font-bold text-green-600">{tipster.winRate}%</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Avg</p>
                      <p className="text-lg font-bold text-foreground">{tipster.avgOdds}x</p>
                    </div>
                  </div>

                  {/* Profile Button */}
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full" 
                    data-testid={`button-profile-${tipster.rank}`}
                  >
                    View Profile
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          
          <div className="text-center mt-8">
            <Link href="/explore">
              <Button variant="outline" size="lg" data-testid="button-view-full-leaderboard">
                View Full Leaderboard
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Ready to Start Winning?
          </h2>
          <p className="text-lg mb-8 text-primary-foreground/90 max-w-2xl mx-auto">
            Join thousands of users who are making smarter bets with Tipster
          </p>
          <Link href="/explore">
            <Button size="lg" variant="outline" className="text-lg px-8 bg-white text-foreground hover:bg-white/90 border-white" data-testid="button-explore-cta">
              Explore Bet Slips
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>
      <Footer />

      {/* Bet Slip Detail Dialog */}
      <Dialog open={!!selectedSlip} onOpenChange={(open) => !open && setSelectedSlip(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" data-testid="dialog-slip-detail">
          {selectedSlip && (
            <>
              <DialogHeader className="shrink-0 p-6 pb-4">
                {/* Creator Info */}
                <div className="flex items-center gap-2">
                  <Avatar className="h-16 w-16">
                    <AvatarFallback className="text-xl bg-primary text-primary-foreground">
                      {selectedSlip.creator.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <DialogTitle className="text-base sm:text-lg mb-1 text-left">{selectedSlip.creator.username}</DialogTitle>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm text-green-600 font-medium">{selectedSlip.creator.winRate}% win rate</span>
                      <Badge variant="default">
                        {selectedSlip.legsCount} Leg{selectedSlip.legsCount !== 1 ? 's' : ''}
                      </Badge>
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-6 px-6 overflow-y-auto flex-1 min-h-0">
                {/* Game Timing if available */}
                {selectedSlip.matchups && selectedSlip.matchups.length > 0 && selectedSlip.matchups[0].startTime && (
                  <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap pb-2">
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>First game: {selectedSlip.matchups[0].startTime}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>Last game: {selectedSlip.matchups[selectedSlip.matchups.length - 1].startTime}</span>
                    </div>
                  </div>
                )}

                {/* Matchups */}
                {selectedSlip.matchups && selectedSlip.matchups.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-lg">Matchups</h3>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Lock className="h-4 w-4" />
                        <span>Bets hidden until purchase</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {selectedSlip.matchups.map((matchup, idx) => (
                        <div key={idx} className="bg-muted/50 rounded-lg p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{matchup.event}</span>
                            {matchup.league && (
                              <Badge variant="outline" className="shrink-0">
                                {matchup.league}
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-muted/30 rounded-lg">
                    <p className="text-sm text-muted-foreground mb-1">Combined Odds</p>
                    <p className="text-3xl font-bold text-foreground">{selectedSlip.odds}x</p>
                  </div>
                  <div className="text-center p-4 bg-muted/30 rounded-lg">
                    <p className="text-sm text-muted-foreground mb-1">Price</p>
                    <p className="text-3xl font-bold">₾{selectedSlip.price}</p>
                  </div>
                </div>
              </div>

              {/* Fixed Purchase Button */}
              <div className="shrink-0 border-t bg-card p-6 space-y-2 shadow-lg">
                <Link href={`/slip/${selectedSlip.id}`}>
                  <Button className="w-full" size="lg" data-testid="button-purchase-dialog">
                    Purchase for ₾{selectedSlip.price}
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </Link>
                <p className="text-xs text-center text-muted-foreground">
                  Auto-refund if bets lose
                </p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* User Profile Dialog */}
      <Dialog open={isProfileDialogOpen} onOpenChange={setIsProfileDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh]" data-testid="dialog-user-profile">
          {selectedTipster && (
            <div className="flex flex-col h-full">
              <DialogHeader className="pb-4">
                <div className="flex items-start gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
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
                          <p className="text-2xl font-bold text-green-600">₾{selectedTipster.profit.toLocaleString()}</p>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Active Bet Slips */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Active Bet Slips</h3>
                    {getUserBetSlips(selectedTipster.username).length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {getUserBetSlips(selectedTipster.username).map((slip) => (
                          <CompactSlipCard key={slip.id} slip={slip} />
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
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
