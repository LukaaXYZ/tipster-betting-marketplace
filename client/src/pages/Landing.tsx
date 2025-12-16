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

// Mock bet slips for tipsters - matches exactly the Explore page
const mockBetSlips: BetSlip[] = [
  {
    id: "t0",
    title: "Ultimate 4-Sport Extravaganza",
    sports: ["football", "basketball", "hockey", "baseball"],
    odds: 15.8,
    price: 25,
    potentialPayout: 395,
    creator: { username: "AllSportsPro", winRate: 75, rating: 5.0 },
    legsCount: 4,
    isTrending: true,
    salesCount: 52,
    matchups: [
      { event: "Kansas City Chiefs vs Denver Broncos", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Los Angeles Lakers vs Golden State Warriors", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Toronto Maple Leafs vs Montreal Canadiens", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Yankees vs Red Sox", league: "MLB", startTime: "10:10 PM EST" },
    ],
  },
  {
    id: "t1",
    title: "Multi-Sport Weekend Parlay",
    sports: ["football", "basketball", "soccer"],
    odds: 12.5,
    price: 20,
    potentialPayout: 250,
    creator: { username: "AllSportsPro", winRate: 75, rating: 5.0 },
    legsCount: 5,
    isTrending: true,
    salesCount: 48,
    matchups: [
      { event: "Kansas City Chiefs vs Denver Broncos", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Los Angeles Lakers vs Golden State Warriors", league: "NBA", startTime: "3:30 PM EST" },
      { event: "Manchester United vs Chelsea", league: "EPL", startTime: "5:00 PM EST" },
      { event: "Phoenix Suns vs Boston Celtics", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Real Madrid vs Barcelona", league: "La Liga", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t2",
    title: "Premier League Treble",
    sports: ["soccer"],
    odds: 7.5,
    price: 15,
    potentialPayout: 112,
    creator: { username: "SoccerGuru", winRate: 72, rating: 4.9 },
    legsCount: 3,
    isTrending: true,
    salesCount: 35,
    matchups: [
      { event: "Arsenal vs Liverpool", league: "EPL", startTime: "12:30 PM EST" },
      { event: "Manchester City vs Tottenham", league: "EPL", startTime: "3:00 PM EST" },
      { event: "Newcastle vs Aston Villa", league: "EPL", startTime: "5:30 PM EST" },
    ],
  },
  {
    id: "t3",
    title: "Lakers & Chiefs Parlay Win",
    sports: ["basketball", "football"],
    odds: 5.2,
    price: 10,
    potentialPayout: 52,
    creator: { username: "ProTipster", winRate: 68, rating: 4.8 },
    legsCount: 2,
    isTrending: true,
    salesCount: 28,
    matchups: [
      { event: "Los Angeles Lakers vs Golden State Warriors", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Kansas City Chiefs vs Denver Broncos", league: "NFL", startTime: "8:20 PM EST" },
    ],
  },
  {
    id: "t4",
    title: "NHL Multi-Game Parlay",
    sports: ["hockey"],
    odds: 6.8,
    price: 12,
    potentialPayout: 81,
    creator: { username: "IceKing", winRate: 70, rating: 4.8 },
    legsCount: 4,
    isTrending: true,
    salesCount: 22,
    matchups: [
      { event: "Toronto Maple Leafs vs Montreal Canadiens", league: "NHL", startTime: "7:00 PM EST" },
      { event: "Edmonton Oilers vs Calgary Flames", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Boston Bruins vs New York Rangers", league: "NHL", startTime: "9:00 PM EST" },
      { event: "Tampa Bay Lightning vs Florida Panthers", league: "NHL", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t5",
    title: "NBA Triple Header",
    sports: ["basketball"],
    odds: 8.2,
    price: 18,
    potentialPayout: 147,
    creator: { username: "HoopsExpert", winRate: 73, rating: 4.9 },
    legsCount: 3,
    isTrending: true,
    salesCount: 31,
    matchups: [
      { event: "Milwaukee Bucks vs Brooklyn Nets", league: "NBA", startTime: "6:00 PM EST" },
      { event: "Dallas Mavericks vs LA Clippers", league: "NBA", startTime: "8:30 PM EST" },
      { event: "Miami Heat vs Philadelphia 76ers", league: "NBA", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t6",
    title: "College Football Parlay",
    sports: ["football"],
    odds: 9.5,
    price: 16,
    potentialPayout: 152,
    creator: { username: "CollegePro", winRate: 69, rating: 4.7 },
    legsCount: 4,
    isTrending: true,
    salesCount: 19,
    matchups: [
      { event: "Alabama vs Georgia", league: "NCAA", startTime: "12:00 PM EST" },
      { event: "Ohio State vs Michigan", league: "NCAA", startTime: "3:30 PM EST" },
      { event: "USC vs Notre Dame", league: "NCAA", startTime: "7:00 PM EST" },
      { event: "Texas vs Oklahoma", league: "NCAA", startTime: "8:00 PM EST" },
    ],
  },
  {
    id: "t7",
    title: "MLB Power Picks",
    sports: ["baseball"],
    odds: 6.3,
    price: 14,
    potentialPayout: 88,
    creator: { username: "BaseballKing", winRate: 71, rating: 4.8 },
    legsCount: 3,
    isTrending: true,
    salesCount: 17,
    matchups: [
      { event: "Yankees vs Red Sox", league: "MLB", startTime: "7:05 PM EST" },
      { event: "Dodgers vs Giants", league: "MLB", startTime: "9:40 PM EST" },
      { event: "Astros vs Rangers", league: "MLB", startTime: "10:05 PM EST" },
    ],
  },
  {
    id: "t8",
    title: "Tennis Grand Slam Picks",
    sports: ["tennis"],
    odds: 4.8,
    price: 11,
    potentialPayout: 52,
    creator: { username: "TennisAce", winRate: 74, rating: 4.9 },
    legsCount: 2,
    isTrending: true,
    salesCount: 15,
    matchups: [
      { event: "Djokovic vs Alcaraz", league: "ATP", startTime: "2:00 PM EST" },
      { event: "Swiatek vs Sabalenka", league: "WTA", startTime: "4:30 PM EST" },
    ],
  },
  {
    id: "t9",
    title: "NHL Weekend Special",
    sports: ["hockey"],
    odds: 7.1,
    price: 13,
    potentialPayout: 92,
    creator: { username: "HockeyPro", winRate: 67, rating: 4.7 },
    legsCount: 3,
    isTrending: true,
    salesCount: 14,
    matchups: [
      { event: "Avalanche vs Kraken", league: "NHL", startTime: "7:00 PM EST" },
      { event: "Devils vs Islanders", league: "NHL", startTime: "8:30 PM EST" },
      { event: "Stars vs Wild", league: "NHL", startTime: "9:00 PM EST" },
    ],
  },
  {
    id: "t10",
    title: "European Soccer Combo",
    sports: ["soccer"],
    odds: 8.9,
    price: 17,
    potentialPayout: 151,
    creator: { username: "FootballWiz", winRate: 70, rating: 4.8 },
    legsCount: 4,
    isTrending: true,
    salesCount: 21,
    matchups: [
      { event: "Bayern Munich vs Dortmund", league: "Bundesliga", startTime: "12:30 PM EST" },
      { event: "Juventus vs AC Milan", league: "Serie A", startTime: "2:45 PM EST" },
      { event: "PSG vs Marseille", league: "Ligue 1", startTime: "3:00 PM EST" },
      { event: "Barcelona vs Atletico Madrid", league: "La Liga", startTime: "4:00 PM EST" },
    ],
  },
  {
    id: "t11",
    title: "NBA Monday Night Special",
    sports: ["basketball"],
    odds: 5.5,
    price: 12,
    potentialPayout: 66,
    creator: { username: "BballGuru", winRate: 72, rating: 4.9 },
    legsCount: 3,
    isTrending: true,
    salesCount: 18,
    matchups: [
      { event: "Warriors vs Suns", league: "NBA", startTime: "7:00 PM EST" },
      { event: "Nuggets vs Lakers", league: "NBA", startTime: "9:00 PM EST" },
      { event: "Celtics vs Heat", league: "NBA", startTime: "10:30 PM EST" },
    ],
  },
  {
    id: "t12",
    title: "NFL Sunday Picks",
    sports: ["football"],
    odds: 6.9,
    price: 15,
    potentialPayout: 103,
    creator: { username: "NFLInsider", winRate: 69, rating: 4.7 },
    legsCount: 4,
    isTrending: true,
    salesCount: 16,
    matchups: [
      { event: "Cowboys vs Eagles", league: "NFL", startTime: "1:00 PM EST" },
      { event: "49ers vs Seahawks", league: "NFL", startTime: "4:05 PM EST" },
      { event: "Bills vs Dolphins", league: "NFL", startTime: "4:25 PM EST" },
      { event: "Packers vs Vikings", league: "NFL", startTime: "8:20 PM EST" },
    ],
  },
  {
    id: "t13",
    title: "Champions League Special",
    sports: ["soccer"],
    odds: 10.2,
    price: 22,
    potentialPayout: 224,
    creator: { username: "UCLExpert", winRate: 71, rating: 4.8 },
    legsCount: 5,
    isTrending: true,
    salesCount: 25,
    matchups: [
      { event: "Real Madrid vs Manchester City", league: "UCL", startTime: "3:00 PM EST" },
      { event: "Bayern Munich vs PSG", league: "UCL", startTime: "3:00 PM EST" },
      { event: "Liverpool vs Barcelona", league: "UCL", startTime: "3:00 PM EST" },
    ],
  },
  {
    id: "t14",
    title: "NBA West Coast Action",
    sports: ["basketball"],
    odds: 4.5,
    price: 9,
    potentialPayout: 40,
    creator: { username: "WestCoastBets", winRate: 66, rating: 4.6 },
    legsCount: 2,
    isTrending: true,
    salesCount: 12,
    matchups: [
      { event: "Lakers vs Clippers", league: "NBA", startTime: "9:30 PM EST" },
      { event: "Warriors vs Kings", league: "NBA", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t15",
    title: "Baseball Playoff Special",
    sports: ["baseball"],
    odds: 7.8,
    price: 16,
    potentialPayout: 124,
    creator: { username: "PlayoffPicks", winRate: 70, rating: 4.7 },
    legsCount: 4,
    isTrending: true,
    salesCount: 20,
    matchups: [
      { event: "Yankees vs Astros", league: "MLB", startTime: "7:07 PM EST" },
      { event: "Dodgers vs Braves", league: "MLB", startTime: "8:08 PM EST" },
      { event: "Phillies vs Padres", league: "MLB", startTime: "9:05 PM EST" },
    ],
  },
  {
    id: "t16",
    title: "Tennis Masters Combo",
    sports: ["tennis"],
    odds: 5.9,
    price: 13,
    potentialPayout: 76,
    creator: { username: "CourtMaster", winRate: 73, rating: 4.9 },
    legsCount: 3,
    isTrending: true,
    salesCount: 11,
    matchups: [
      { event: "Nadal vs Medvedev", league: "ATP", startTime: "11:00 AM EST" },
      { event: "Tsitsipas vs Rublev", league: "ATP", startTime: "2:00 PM EST" },
    ],
  },
  {
    id: "t17",
    title: "Hockey Hat Trick",
    sports: ["hockey"],
    odds: 6.4,
    price: 14,
    potentialPayout: 89,
    creator: { username: "PuckMaster", winRate: 68, rating: 4.7 },
    legsCount: 3,
    isTrending: true,
    salesCount: 13,
    matchups: [
      { event: "Penguins vs Capitals", league: "NHL", startTime: "7:00 PM EST" },
      { event: "Blackhawks vs Blues", league: "NHL", startTime: "8:00 PM EST" },
      { event: "Canucks vs Flames", league: "NHL", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t18",
    title: "College Basketball Action",
    sports: ["basketball"],
    odds: 8.7,
    price: 17,
    potentialPayout: 147,
    creator: { username: "MarchMadness", winRate: 67, rating: 4.6 },
    legsCount: 4,
    isTrending: true,
    salesCount: 15,
    matchups: [
      { event: "Duke vs UNC", league: "NCAA", startTime: "6:00 PM EST" },
      { event: "Kansas vs Kentucky", league: "NCAA", startTime: "8:00 PM EST" },
      { event: "Gonzaga vs UCLA", league: "NCAA", startTime: "10:00 PM EST" },
    ],
  },
  {
    id: "t19",
    title: "Sunday NFL Primetime",
    sports: ["football"],
    odds: 5.7,
    price: 11,
    potentialPayout: 62,
    creator: { username: "SundayPicks", winRate: 71, rating: 4.8 },
    legsCount: 3,
    isTrending: true,
    salesCount: 19,
    matchups: [
      { event: "Ravens vs Bengals", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Chargers vs Raiders", league: "NFL", startTime: "4:05 PM EST" },
    ],
  },
  {
    id: "t20",
    title: "International Soccer Mix",
    sports: ["soccer"],
    odds: 9.3,
    price: 19,
    potentialPayout: 176,
    creator: { username: "GlobalGoals", winRate: 69, rating: 4.7 },
    legsCount: 4,
    isTrending: true,
    salesCount: 17,
    matchups: [
      { event: "Brazil vs Argentina", league: "International", startTime: "2:00 PM EST" },
      { event: "France vs Germany", league: "International", startTime: "2:45 PM EST" },
      { event: "Spain vs Italy", league: "International", startTime: "3:00 PM EST" },
    ],
  },
  {
    id: "t21",
    title: "NBA East Showdown",
    sports: ["basketball"],
    odds: 6.1,
    price: 12,
    potentialPayout: 73,
    creator: { username: "EasternConf", winRate: 70, rating: 4.8 },
    legsCount: 3,
    isTrending: true,
    salesCount: 14,
    matchups: [
      { event: "Bucks vs 76ers", league: "NBA", startTime: "6:00 PM EST" },
      { event: "Celtics vs Nets", league: "NBA", startTime: "7:30 PM EST" },
      { event: "Knicks vs Hawks", league: "NBA", startTime: "9:00 PM EST" },
    ],
  },
  {
    id: "t22",
    title: "Friday Night Football",
    sports: ["football"],
    odds: 7.4,
    price: 15,
    potentialPayout: 111,
    creator: { username: "FridayNights", winRate: 68, rating: 4.6 },
    legsCount: 4,
    isTrending: true,
    salesCount: 16,
    matchups: [
      { event: "Chiefs vs Broncos", league: "NFL", startTime: "8:15 PM EST" },
      { event: "Raiders vs Chargers", league: "NFL", startTime: "8:15 PM EST" },
      { event: "Steelers vs Browns", league: "NFL", startTime: "8:15 PM EST" },
    ],
  },
  {
    id: "t23",
    title: "World Series Predictions",
    sports: ["baseball"],
    odds: 5.3,
    price: 10,
    potentialPayout: 53,
    creator: { username: "OctoberHero", winRate: 72, rating: 4.9 },
    legsCount: 2,
    isTrending: true,
    salesCount: 21,
    matchups: [
      { event: "Game 1: Home Team", league: "MLB", startTime: "8:03 PM EST" },
      { event: "Game 2: Away Team", league: "MLB", startTime: "8:03 PM EST" },
    ],
  },
  {
    id: "t24",
    title: "Premier League Weekend",
    sports: ["soccer"],
    odds: 8.1,
    price: 16,
    potentialPayout: 129,
    creator: { username: "EPLPro", winRate: 71, rating: 4.8 },
    legsCount: 4,
    isTrending: true,
    salesCount: 18,
    matchups: [
      { event: "Liverpool vs Manchester United", league: "EPL", startTime: "7:30 AM EST" },
      { event: "Arsenal vs Chelsea", league: "EPL", startTime: "10:00 AM EST" },
      { event: "Tottenham vs West Ham", league: "EPL", startTime: "12:30 PM EST" },
      { event: "Newcastle vs Brighton", league: "EPL", startTime: "3:00 PM EST" },
    ],
  },
  {
    id: "t25",
    title: "Elite Premier League Special",
    sports: ["football"],
    odds: 6.3,
    price: 10,
    potentialPayout: 63,
    creator: { username: "EliteTips", winRate: 67, rating: 4.7 },
    legsCount: 3,
    isTrending: false,
    salesCount: 22,
    matchups: [
      { event: "Southampton vs Brighton", league: "EPL", startTime: "2:30 PM EST" },
      { event: "Arsenal vs Chelsea", league: "EPL", startTime: "4:00 PM EST" },
      { event: "Liverpool vs Man City", league: "EPL", startTime: "6:30 PM EST" },
    ],
  },
  {
    id: "bm1",
    title: "BetMaster's NFL Special",
    sports: ["football"],
    odds: 4.2,
    price: 12,
    potentialPayout: 50,
    creator: { username: "BetMaster", winRate: 72, rating: 5.0 },
    legsCount: 3,
    isTrending: false,
    salesCount: 42,
    matchups: [
      { event: "Patriots vs Jets", league: "NFL", startTime: "1:00 PM EST" },
      { event: "Rams vs Cardinals", league: "NFL", startTime: "4:05 PM EST" },
      { event: "Saints vs Falcons", league: "NFL", startTime: "4:25 PM EST" },
    ],
  },
];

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
            <div>
              <p className="text-3xl font-bold text-foreground">10,000+</p>
              <p className="text-sm text-muted-foreground">Successful Slips</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-foreground">$250K+</p>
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
                      <AvatarFallback className="text-2xl bg-primary text-[rgba(24,24,27,0.8)]">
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
                      <span className="text-sm text-green-600 font-medium">{selectedSlip.creator.winRate}% win rate</span>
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
