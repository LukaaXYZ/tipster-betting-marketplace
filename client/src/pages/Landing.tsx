import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Link } from "wouter";
import { TrendingUp, Shield, DollarSign, Trophy, ArrowRight, Plus, ShoppingCart, Lock, Clock } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { BetSlip } from "@/components/BetSlipCard";
import SportIcon, { SportType } from "@/components/SportIcon";
import ScatteredBetIcons from "@/components/ScatteredBetIcons";
import { useQuery } from "@tanstack/react-query";
import type { BetLeg } from "@shared/schema";

interface DbBetSlip {
  id: number;
  title: string | null;
  legs: BetLeg[];
  combinedOdds: number;
  price: number;
  status: string;
  createdAt: Date;
  userId: string | null;
}

function transformDbBetSlipToCard(dbSlip: DbBetSlip): BetSlip {
  const odds = dbSlip.combinedOdds / 100;
  const price = dbSlip.price;
  
  return {
    id: String(dbSlip.id),
    title: dbSlip.title || `${dbSlip.legs.length} Leg Parlay`,
    sports: [], // Derived from leg data in future
    odds: odds,
    price: price,
    potentialPayout: Math.round(price * odds),
    creator: {
      username: dbSlip.userId ? `User ${dbSlip.userId.slice(0, 8)}` : "Unknown", // Show user ID prefix or "Unknown" fallback
    },
    legsCount: dbSlip.legs.length,
    isTrending: false,
    // salesCount omitted - not tracked yet
    matchups: dbSlip.legs.map(leg => ({
      event: leg.event,
      league: "Football",
      startTime: leg.startTime || "",
    })),
  };
}

function CompactSlipCard({ slip }: { slip: BetSlip }) {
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
        <div className="border border-muted/60 bg-muted/20 rounded-lg p-4 text-center space-y-1 flex-1 flex flex-col justify-center">
          <h3 className="text-lg font-semibold">
            {slip.legsCount} Leg{slip.legsCount !== 1 ? 's' : ''}
          </h3>
          {getSportPills(slip.sports)}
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
              Buy ${slip.price}
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Landing() {
  const [selectedSlip, setSelectedSlip] = useState<BetSlip | null>(null);
  // Removed selectedTipster state - leaderboard coming soon
  
  const { data: betSlipsData } = useQuery<{ betSlips: DbBetSlip[] }>({
    queryKey: ['/api/betslips/public'],
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  });
  
  const betSlips: BetSlip[] = betSlipsData?.betSlips
    ? betSlipsData.betSlips.map(transformDbBetSlipToCard)
    : [];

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


  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <section className="relative min-h-[90vh] flex items-center justify-center bg-background">
        {/* Scattered Bet Icons */}
        <ScatteredBetIcons 
          slips={betSlips} 
          onIconClick={(slip) => setSelectedSlip(slip)} 
        />
        
        <div className="container mx-auto px-4 py-20 text-center space-y-8 relative z-10">
          <Badge className="mx-auto bg-primary text-[rgba(24,24,27,0.8)] border-primary">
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
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <span className="text-muted-foreground">Pay Only for Winners</span>
            </div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <span className="text-muted-foreground">Real-time Odds</span>
            </div>
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-primary" />
              <span className="text-muted-foreground">Earn as a Tipster</span>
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
                    <feature.icon className="h-6 w-6" style={{ color: 'rgba(24, 24, 27, 0.8)' }} />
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
          
          <Card className="max-w-2xl mx-auto">
            <CardContent className="p-12 text-center">
              <Trophy className="h-16 w-16 mx-auto mb-4 text-primary" />
              <h3 className="text-xl font-semibold mb-2">Leaderboard Coming Soon</h3>
              <p className="text-muted-foreground mb-6">
                Track top-performing tipsters and their success rates. 
                Be among the first to climb the ranks!
              </p>
              <Link href="/explore">
                <Button variant="outline" size="lg" data-testid="button-explore-marketplace">
                  Explore Marketplace
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Ready to Start Winning?
          </h2>
          <p className="text-lg mb-8 text-primary-foreground/90 max-w-2xl mx-auto">
            Start making smarter bets with Tipster today
          </p>
          <Link href="/explore">
            <Button size="lg" variant="outline" className="text-lg px-8 bg-white text-gray-900 hover:bg-white/90 border-white" data-testid="button-explore-cta">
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
                    <AvatarFallback className="text-xl bg-primary text-[rgba(24,24,27,0.8)]">
                      {selectedSlip.creator.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <DialogTitle className="text-base sm:text-lg mb-1 text-left">{selectedSlip.creator.username}</DialogTitle>
                    <div className="flex items-center gap-2 flex-wrap">
                      {selectedSlip.creator.winRate !== undefined && (
                        <span className="text-sm text-green-600 font-medium">{selectedSlip.creator.winRate}% win rate</span>
                      )}
                      <Badge variant="default">
                        {selectedSlip.legsCount} Leg{selectedSlip.legsCount !== 1 ? 's' : ''}
                      </Badge>
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-6 px-6 overflow-y-auto flex-1 min-h-0">
                {/* Combined Odds */}
                <div className="text-center p-4 bg-muted/30 rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Combined Odds</p>
                  <p className="text-3xl font-bold text-foreground">{selectedSlip.odds}x</p>
                </div>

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
              </div>

              {/* Fixed Purchase Button */}
              <div className="shrink-0 border-t bg-card p-6 space-y-2 shadow-lg rounded-b-lg">
                <Link href={`/slip/${selectedSlip.id}`}>
                  <Button className="w-full" size="lg" data-testid="button-purchase-dialog">
                    Purchase for ${selectedSlip.price}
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

    </div>
  );
}
