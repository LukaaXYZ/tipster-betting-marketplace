import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import SportIcon, { SportType } from "@/components/SportIcon";
import { Plus, Trash2, ChevronUp, ChevronDown, ArrowLeft, Search, X, ShoppingCart, Loader2 } from "lucide-react";
import { GiSoccerBall, GiTennisBall, GiBasketballBall, GiBaseballBat, GiAmericanFootballBall, GiHockey } from "react-icons/gi";

interface BetLeg {
  id: string;
  sport: SportType;
  event: string;
  selection: string;
  odds: number;
}

interface Team {
  name: string;
  logo: string;
  abbr: string;
}

interface MarketOutcome {
  name: string;
  label: string;
  price: number;
  point?: number;
}

interface Market {
  key: string;
  name: string;
  outcomes: MarketOutcome[];
}

interface Game {
  id: string;
  date: string;
  time: string;
  homeTeam: Team;
  awayTeam: Team;
  homeOdds: number;
  drawOdds: number | null;
  awayOdds: number;
  additionalBets: number;
  markets?: Market[];
}

interface Championship {
  id: string;
  name: string;
  sport: SportType;
  games: Game[];
}

// Mock data for championships
const mockChampionships: Championship[] = [
  {
    id: "premier-league",
    name: "Premier League",
    sport: "soccer",
    games: [
      {
        id: "1",
        date: "November 1, 2025",
        time: "Sat, Nov 01 7:00 PM",
        homeTeam: { name: "Brighton & Hove Albion FC", logo: "https://crests.football-data.org/397.png", abbr: "BHA" },
        awayTeam: { name: "Leeds United", logo: "https://crests.football-data.org/341.png", abbr: "LEE" },
        homeOdds: 1.88,
        drawOdds: 3.80,
        awayOdds: 4.10,
        additionalBets: 5,
      },
      {
        id: "2",
        date: "November 1, 2025",
        time: "Sat, Nov 01 7:00 PM",
        homeTeam: { name: "Burnley FC", logo: "https://crests.football-data.org/328.png", abbr: "BUR" },
        awayTeam: { name: "Arsenal FC", logo: "https://crests.football-data.org/57.png", abbr: "ARS" },
        homeOdds: 11.00,
        drawOdds: 5.80,
        awayOdds: 1.29,
        additionalBets: 28,
      },
      {
        id: "3",
        date: "November 1, 2025",
        time: "Sat, Nov 01 7:00 PM",
        homeTeam: { name: "Crystal Palace FC", logo: "https://crests.football-data.org/354.png", abbr: "CRY" },
        awayTeam: { name: "Brentford FC", logo: "https://crests.football-data.org/402.png", abbr: "BRE" },
        homeOdds: 1.94,
        drawOdds: 3.75,
        awayOdds: 3.90,
        additionalBets: 111,
      },
      {
        id: "4",
        date: "November 1, 2025",
        time: "Sat, Nov 01 9:00 PM",
        homeTeam: { name: "Manchester United", logo: "https://crests.football-data.org/66.png", abbr: "MUN" },
        awayTeam: { name: "Chelsea FC", logo: "https://crests.football-data.org/61.png", abbr: "CHE" },
        homeOdds: 2.15,
        drawOdds: 3.45,
        awayOdds: 3.25,
        additionalBets: 7,
      },
      {
        id: "5",
        date: "November 2, 2025",
        time: "Sun, Nov 02 12:30 PM",
        homeTeam: { name: "Liverpool FC", logo: "https://crests.football-data.org/64.png", abbr: "LIV" },
        awayTeam: { name: "Manchester City", logo: "https://crests.football-data.org/65.png", abbr: "MCI" },
        homeOdds: 2.45,
        drawOdds: 3.60,
        awayOdds: 2.75,
        additionalBets: 132,
      },
      {
        id: "6",
        date: "November 2, 2025",
        time: "Sun, Nov 02 3:00 PM",
        homeTeam: { name: "Tottenham Hotspur", logo: "https://crests.football-data.org/73.png", abbr: "TOT" },
        awayTeam: { name: "Aston Villa", logo: "https://crests.football-data.org/58.png", abbr: "AVL" },
        homeOdds: 1.72,
        drawOdds: 3.85,
        awayOdds: 4.80,
        additionalBets: 105,
      },
      {
        id: "7",
        date: "November 2, 2025",
        time: "Sun, Nov 02 3:00 PM",
        homeTeam: { name: "Newcastle United", logo: "https://crests.football-data.org/67.png", abbr: "NEW" },
        awayTeam: { name: "West Ham United", logo: "https://crests.football-data.org/563.png", abbr: "WHU" },
        homeOdds: 1.95,
        drawOdds: 3.55,
        awayOdds: 3.95,
        additionalBets: 98,
      },
      {
        id: "8",
        date: "November 2, 2025",
        time: "Sun, Nov 02 5:30 PM",
        homeTeam: { name: "Everton FC", logo: "https://crests.football-data.org/62.png", abbr: "EVE" },
        awayTeam: { name: "Southampton FC", logo: "https://crests.football-data.org/340.png", abbr: "SOU" },
        homeOdds: 1.65,
        drawOdds: 3.95,
        awayOdds: 5.20,
        additionalBets: 92,
      },
      {
        id: "9",
        date: "November 3, 2025",
        time: "Mon, Nov 03 8:00 PM",
        homeTeam: { name: "Wolverhampton Wanderers", logo: "https://crests.football-data.org/76.png", abbr: "WOL" },
        awayTeam: { name: "Fulham FC", logo: "https://crests.football-data.org/63.png", abbr: "FUL" },
        homeOdds: 2.05,
        drawOdds: 3.50,
        awayOdds: 3.65,
        additionalBets: 89,
      },
      {
        id: "10",
        date: "November 3, 2025",
        time: "Mon, Nov 03 8:00 PM",
        homeTeam: { name: "Nottingham Forest", logo: "https://crests.football-data.org/351.png", abbr: "NOT" },
        awayTeam: { name: "Leicester City", logo: "https://crests.football-data.org/338.png", abbr: "LEI" },
        homeOdds: 2.20,
        drawOdds: 3.40,
        awayOdds: 3.30,
        additionalBets: 95,
      },
      {
        id: "11",
        date: "November 8, 2025",
        time: "Sat, Nov 08 12:30 PM",
        homeTeam: { name: "Arsenal FC", logo: "https://crests.football-data.org/57.png", abbr: "ARS" },
        awayTeam: { name: "Newcastle United", logo: "https://crests.football-data.org/67.png", abbr: "NEW" },
        homeOdds: 1.55,
        drawOdds: 4.10,
        awayOdds: 5.75,
        additionalBets: 115,
      },
      {
        id: "12",
        date: "November 8, 2025",
        time: "Sat, Nov 08 3:00 PM",
        homeTeam: { name: "Chelsea FC", logo: "https://crests.football-data.org/61.png", abbr: "CHE" },
        awayTeam: { name: "Liverpool FC", logo: "https://crests.football-data.org/64.png", abbr: "LIV" },
        homeOdds: 2.85,
        drawOdds: 3.50,
        awayOdds: 2.50,
        additionalBets: 128,
      },
      {
        id: "13",
        date: "November 8, 2025",
        time: "Sat, Nov 08 5:30 PM",
        homeTeam: { name: "Manchester City", logo: "https://crests.football-data.org/65.png", abbr: "MCI" },
        awayTeam: { name: "Tottenham Hotspur", logo: "https://crests.football-data.org/73.png", abbr: "TOT" },
        homeOdds: 1.45,
        drawOdds: 4.50,
        awayOdds: 6.50,
        additionalBets: 135,
      },
      {
        id: "14",
        date: "November 9, 2025",
        time: "Sun, Nov 09 2:00 PM",
        homeTeam: { name: "West Ham United", logo: "https://crests.football-data.org/563.png", abbr: "WHU" },
        awayTeam: { name: "Everton FC", logo: "https://crests.football-data.org/62.png", abbr: "EVE" },
        homeOdds: 2.10,
        drawOdds: 3.45,
        awayOdds: 3.50,
        additionalBets: 87,
      },
      {
        id: "15",
        date: "November 9, 2025",
        time: "Sun, Nov 09 4:30 PM",
        homeTeam: { name: "Brentford FC", logo: "https://crests.football-data.org/402.png", abbr: "BRE" },
        awayTeam: { name: "Brighton & Hove Albion FC", logo: "https://crests.football-data.org/397.png", abbr: "BHA" },
        homeOdds: 2.25,
        drawOdds: 3.55,
        awayOdds: 3.15,
        additionalBets: 102,
      },
    ],
  },
  {
    id: "la-liga",
    name: "La Liga",
    sport: "soccer",
    games: [
      {
        id: "pl-1",
        date: "November 2, 2025",
        time: "Sun, Nov 02 3:00 PM",
        homeTeam: { name: "Real Madrid", logo: "https://crests.football-data.org/86.png", abbr: "RMA" },
        awayTeam: { name: "Barcelona", logo: "https://crests.football-data.org/81.png", abbr: "BAR" },
        homeOdds: 2.10,
        drawOdds: 3.40,
        awayOdds: 3.50,
        additionalBets: 125,
      },
      {
        id: "pl-2",
        date: "November 2, 2025",
        time: "Sun, Nov 02 5:30 PM",
        homeTeam: { name: "Atlético Madrid", logo: "https://crests.football-data.org/78.png", abbr: "ATM" },
        awayTeam: { name: "Sevilla FC", logo: "https://crests.football-data.org/559.png", abbr: "SEV" },
        homeOdds: 1.85,
        drawOdds: 3.65,
        awayOdds: 4.20,
        additionalBets: 108,
      },
      {
        id: "pl-3",
        date: "November 3, 2025",
        time: "Mon, Nov 03 6:00 PM",
        homeTeam: { name: "Valencia CF", logo: "https://crests.football-data.org/94.png", abbr: "VAL" },
        awayTeam: { name: "Villarreal CF", logo: "https://crests.football-data.org/94.png", abbr: "VIL" },
        homeOdds: 2.30,
        drawOdds: 3.35,
        awayOdds: 3.10,
        additionalBets: 95,
      },
    ],
  },
  {
    id: "nba",
    name: "NBA",
    sport: "basketball",
    games: [
      {
        id: "nba-1",
        date: "November 1, 2025",
        time: "Sat, Nov 01 8:00 PM",
        homeTeam: { name: "Los Angeles Lakers", logo: "https://cdn.nba.com/logos/nba/1610612747/global/L/logo.svg", abbr: "LAL" },
        awayTeam: { name: "Golden State Warriors", logo: "https://cdn.nba.com/logos/nba/1610612744/global/L/logo.svg", abbr: "GSW" },
        homeOdds: 1.90,
        drawOdds: null,
        awayOdds: 1.95,
        additionalBets: 98,
      },
      {
        id: "nba-2",
        date: "November 1, 2025",
        time: "Sat, Nov 01 10:00 PM",
        homeTeam: { name: "Boston Celtics", logo: "https://cdn.nba.com/logos/nba/1610612738/global/L/logo.svg", abbr: "BOS" },
        awayTeam: { name: "Miami Heat", logo: "https://cdn.nba.com/logos/nba/1610612748/global/L/logo.svg", abbr: "MIA" },
        homeOdds: 1.75,
        drawOdds: null,
        awayOdds: 2.10,
        additionalBets: 105,
      },
    ],
  },
];

export default function CreateSlip() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [title, setTitle] = useState("");
  const price = 10; // Fixed price in Georgian Lari
  const [insight, setInsight] = useState("");
  const [legs, setLegs] = useState<BetLeg[]>([]);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [isMobileBetSlipOpen, setIsMobileBetSlipOpen] = useState(false);
  
  // Mock user authentication check - replace with actual auth later
  const [isUserRegistered, setIsUserRegistered] = useState(true);
  const [visibleGamesCount, setVisibleGamesCount] = useState<Record<string, number>>({});
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [betCategory, setBetCategory] = useState("main");
  const [selectedChampionshipId, setSelectedChampionshipId] = useState<string | null>(null);

  // Fetch live odds from API
  const { data: championshipsData, isLoading: isLoadingChampionships } = useQuery<{ championships: Championship[] }>({
    queryKey: ['/api/championships'],
  });

  // Use API data or fallback to mock data
  const championships = championshipsData?.championships?.length 
    ? championshipsData.championships 
    : mockChampionships;

  // Get selected championship (or first available)
  const selectedChampionship = selectedChampionshipId 
    ? championships.find(c => c.id === selectedChampionshipId) || championships[0]
    : championships[0];

  // Update selection when data loads
  useEffect(() => {
    if (championships.length > 0 && !selectedChampionshipId) {
      setSelectedChampionshipId(championships[0].id);
    }
  }, [championships, selectedChampionshipId]);

  const setSelectedChampionship = (championship: Championship) => {
    setSelectedChampionshipId(championship.id);
  };

  // Create bet slip mutation
  const createSlipMutation = useMutation({
    mutationFn: async (slipData: { title: string; description: string; legs: any[]; totalOdds: number; price: number }) => {
      const response = await apiRequest('POST', '/api/slips', slipData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/slips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/slips'] });
      setShowConfirmDialog(false);
      setShowSuccessDialog(true);
      setLegs([]);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create bet slip",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const getVisibleGamesCount = (championshipId: string): number => {
    return visibleGamesCount[championshipId] || 12;
  };

  const handleLoadMore = (championshipId: string, totalGames: number) => {
    setVisibleGamesCount({
      ...visibleGamesCount,
      [championshipId]: totalGames,
    });
  };

  const handleOddsClick = (game: Game, selection: string, odds: number, customLabel?: string) => {
    // Map selection to display text
    let selectionText = customLabel;
    if (!selectionText) {
      if (selection === 'home') {
        selectionText = `${game.homeTeam.name} to win`;
      } else if (selection === 'draw') {
        selectionText = 'Draw';
      } else if (selection === 'away') {
        selectionText = `${game.awayTeam.name} to win`;
      } else {
        // For dynamic selections from API (over, under, team names, etc.)
        selectionText = selection.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      }
    }

    const leg: BetLeg = {
      id: Date.now().toString(),
      sport: selectedChampionship.sport,
      event: `${game.homeTeam.name} vs ${game.awayTeam.name}`,
      selection: selectionText,
      odds: odds,
    };

    setLegs([...legs, leg]);
    // Removed toast notification for adding bets
  };

  const removeLeg = (id: string) => {
    setLegs(legs.filter(leg => leg.id !== id));
  };

  const clearAllLegs = () => {
    setLegs([]);
  };

  const calculateCombinedOdds = () => {
    if (legs.length === 0) return 0;
    return legs.reduce((acc, leg) => acc * leg.odds, 1);
  };

  const handleGameClick = (game: Game) => {
    setSelectedGame(game);
    setBetCategory("main");
  };

  const handleBackToList = () => {
    setSelectedGame(null);
  };

  const handleListSlip = () => {
    setShowConfirmDialog(true);
  };

  const confirmListSlip = () => {
    // Create the bet slip via API
    createSlipMutation.mutate({
      title: title || `${legs.length}-Leg Parlay`,
      description: insight,
      legs: legs.map(leg => ({
        id: leg.id,
        eventId: leg.id,
        sportKey: leg.sport,
        event: leg.event,
        selection: leg.selection,
        selectionLabel: leg.selection,
        odds: leg.odds,
        commenceTime: new Date().toISOString(),
      })),
      totalOdds: calculateCombinedOdds(),
      price: price,
    });
  };

  const goToMySlips = () => {
    setShowSuccessDialog(false);
    setLocation('/profile?tab=created');
  };

  // Generate bet types from API markets data
  const generateBetTypes = (game: Game) => {
    const markets = game.markets || [];
    
    // Transform API markets into bet type structure, filtering out empty outcomes
    const allBetTypes = markets
      .filter(market => market.outcomes && market.outcomes.length > 0)
      .map(market => ({
        name: market.name,
        key: market.key,
        options: market.outcomes.map((outcome) => ({
          label: outcome.label || outcome.name,
          odds: outcome.price,
          selection: outcome.name.toLowerCase().replace(/\s+/g, '_'),
          point: outcome.point,
        }))
      }));
    
    // Categorize markets
    const h2hMarkets = allBetTypes.filter(m => m.key === 'h2h' && m.options.length > 0);
    const totalsMarkets = allBetTypes.filter(m => 
      (m.key === 'totals' || m.key.includes('total')) && m.options.length > 0
    );
    const spreadsMarkets = allBetTypes.filter(m => 
      (m.key === 'spreads' || m.key.includes('spread') || m.key.includes('handicap')) && m.options.length > 0
    );
    const otherMarkets = allBetTypes.filter(m => 
      !['h2h', 'totals', 'spreads'].includes(m.key) && 
      !m.key.includes('total') && 
      !m.key.includes('spread') && 
      !m.key.includes('handicap') &&
      m.options.length > 0
    );
    
    // Create fallback h2h from basic odds if no h2h market
    const mainMarkets = h2hMarkets.length > 0 ? h2hMarkets : [{
      name: "Match Result (1x2)",
      key: "h2h",
      options: [
        { label: game.homeTeam.name, odds: game.homeOdds, selection: 'home' },
        ...(game.drawOdds ? [{ label: "Draw", odds: game.drawOdds, selection: 'draw' }] : []),
        { label: game.awayTeam.name, odds: game.awayOdds, selection: 'away' }
      ]
    }];
    
    return {
      main: mainMarkets,
      totals: totalsMarkets,
      spreads: spreadsMarkets,
      other: otherMarkets
    };
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      
      <main className="flex-1 flex overflow-hidden">
        {/* Left Sidebar (Desktop only) */}
        <aside className="hidden md:block w-72 border-r bg-card p-4 space-y-4 overflow-y-auto">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground mb-3 px-3">Top Sports</h3>
            
            <Accordion type="multiple" defaultValue={["soccer"]} className="space-y-1">
              {/* Soccer */}
              <AccordionItem value="soccer" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiSoccerBall className="h-5 w-5 text-purple-600" />
                    <span className="font-medium">Soccer</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-8">
                    <button 
                      className={`w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2 ${selectedChampionship.id === 'premier-league' ? 'bg-accent' : ''}`}
                      onClick={() => setSelectedChampionship(mockChampionships[0])}
                      data-testid="button-premier-league"
                    >
                      Premier League
                    </button>
                    <button 
                      className={`w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2 ${selectedChampionship.id === 'la-liga' ? 'bg-accent' : ''}`}
                      onClick={() => setSelectedChampionship(mockChampionships[1])}
                      data-testid="button-la-liga"
                    >
                      La Liga
                    </button>
                    <button 
                      className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" 
                      data-testid="button-champions-league"
                    >
                      Champions League
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Tennis */}
              <AccordionItem value="tennis" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiTennisBall className="h-5 w-5 text-green-600" />
                    <span className="font-medium">Tennis</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-8">
                    <button className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" data-testid="button-atp">
                      ATP Tour
                    </button>
                    <button className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" data-testid="button-wta">
                      WTA Tour
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Basketball */}
              <AccordionItem value="basketball" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiBasketballBall className="h-5 w-5 text-orange-500" />
                    <span className="font-medium">Basketball</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-8">
                    <button 
                      className={`w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2 ${selectedChampionship.id === 'nba' ? 'bg-accent' : ''}`}
                      onClick={() => setSelectedChampionship(mockChampionships[2])}
                      data-testid="button-nba"
                    >
                      NBA
                    </button>
                    <button 
                      className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" 
                      data-testid="button-euroleague"
                    >
                      EuroLeague
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Baseball */}
              <AccordionItem value="baseball" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiBaseballBat className="h-5 w-5 text-blue-500" />
                    <span className="font-medium">Baseball</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-8">
                    <button className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" data-testid="button-mlb">
                      MLB
                    </button>
                    <button className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" data-testid="button-npb">
                      NPB
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* American Football */}
              <AccordionItem value="football" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiAmericanFootballBall className="h-5 w-5 text-blue-600" />
                    <span className="font-medium">American Football</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-8">
                    <button className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" data-testid="button-nfl">
                      NFL
                    </button>
                    <button className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" data-testid="button-ncaaf">
                      NCAA Football
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Ice Hockey */}
              <AccordionItem value="hockey" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiHockey className="h-5 w-5 text-red-500" />
                    <span className="font-medium">Ice Hockey</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-8">
                    <button className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" data-testid="button-nhl">
                      NHL
                    </button>
                    <button className="w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2" data-testid="button-khl">
                      KHL
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex overflow-hidden">
          <div className={`flex-1 overflow-y-auto transition-all duration-300 ${legs.length > 0 ? 'md:pr-4' : ''}`}>
            <div className="container mx-auto px-2 md:px-4 py-3 md:py-8">
              <div className="max-w-7xl mx-auto space-y-3 md:space-y-6">
                {/* Mobile Sports Selector (only visible on mobile) */}
                <div className="md:hidden -mx-2">
                  <h3 className="text-xs font-semibold text-muted-foreground mb-2 px-2">Top Sports</h3>
                  <div className="flex gap-2 overflow-x-auto pb-2 px-2 scrollbar-hide">
                    {/* Soccer */}
                    <Button
                      size="sm"
                      variant={selectedChampionship.sport === 'soccer' ? 'default' : 'outline'}
                      className="flex-shrink-0 gap-1.5 text-xs"
                      onClick={() => setSelectedChampionship(mockChampionships[0])}
                      data-testid="button-mobile-soccer"
                    >
                      <GiSoccerBall className="h-3.5 w-3.5" />
                      Soccer
                    </Button>

                    {/* Basketball */}
                    <Button
                      size="sm"
                      variant={selectedChampionship.sport === 'basketball' ? 'default' : 'outline'}
                      className="flex-shrink-0 gap-1.5 text-xs"
                      onClick={() => setSelectedChampionship(mockChampionships[2])}
                      data-testid="button-mobile-basketball"
                    >
                      <GiBasketballBall className="h-3.5 w-3.5" />
                      Basketball
                    </Button>

                    {/* Tennis */}
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-shrink-0 gap-1.5 text-xs"
                      data-testid="button-mobile-tennis"
                    >
                      <GiTennisBall className="h-3.5 w-3.5" />
                      Tennis
                    </Button>

                    {/* Baseball */}
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-shrink-0 gap-1.5 text-xs"
                      data-testid="button-mobile-baseball"
                    >
                      <GiBaseballBat className="h-3.5 w-3.5" />
                      Baseball
                    </Button>

                    {/* American Football */}
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-shrink-0 gap-1.5 text-xs"
                      data-testid="button-mobile-football"
                    >
                      <GiAmericanFootballBall className="h-3.5 w-3.5" />
                      Football
                    </Button>

                    {/* Ice Hockey */}
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-shrink-0 gap-1.5 text-xs"
                      data-testid="button-mobile-hockey"
                    >
                      <GiHockey className="h-3.5 w-3.5" />
                      Hockey
                    </Button>
                  </div>

                  {/* League Selector for Soccer */}
                  {selectedChampionship.sport === 'soccer' && (
                    <div className="mt-2">
                      <div className="flex gap-1.5 overflow-x-auto pb-2 px-2 scrollbar-hide">
                        <Badge
                          variant={selectedChampionship.id === 'premier-league' ? 'default' : 'secondary'}
                          className="flex-shrink-0 cursor-pointer px-2.5 py-1 text-xs"
                          onClick={() => setSelectedChampionship(mockChampionships[0])}
                          data-testid="badge-mobile-premier-league"
                        >
                          Premier League
                        </Badge>
                        <Badge
                          variant={selectedChampionship.id === 'la-liga' ? 'default' : 'secondary'}
                          className="flex-shrink-0 cursor-pointer px-2.5 py-1 text-xs"
                          onClick={() => setSelectedChampionship(mockChampionships[1])}
                          data-testid="badge-mobile-la-liga"
                        >
                          La Liga
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="flex-shrink-0 cursor-pointer px-2.5 py-1 text-xs"
                          data-testid="badge-mobile-champions-league"
                        >
                          Champions League
                        </Badge>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <h1 className="text-xl md:text-3xl font-bold mb-1 md:mb-2">Create Bet Slip</h1>
                  <p className="text-xs md:text-base text-muted-foreground">
                    Share your betting predictions and earn from successful tips
                  </p>
                </div>

              {/* Championship & Games Selection */}
              <Card>
                <CardContent className="p-0">
                  {/* Championship Header */}
                  <div 
                    className="flex items-center justify-between p-2 md:p-4 border-b"
                    data-testid="button-championship-header"
                  >
                    {selectedGame && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleBackToList}
                        data-testid="button-back-to-list"
                        className="mr-2"
                      >
                        <ArrowLeft className="h-3 w-3 md:h-4 md:w-4 mr-1 md:mr-2" />
                        <span className="text-xs md:text-sm">Back</span>
                      </Button>
                    )}
                    <h2 className="text-base md:text-xl font-semibold">{selectedChampionship.name}</h2>
                  </div>

                  {/* Detailed Match View */}
                  {selectedGame ? (
                    <div className="p-4">
                      {/* Match Header */}
                      <div className="mb-6">
                        {/* Date and Time - Centered */}
                        <div className="flex flex-col items-center text-center mb-4">
                          <p className="text-sm text-muted-foreground">{selectedGame.time}</p>
                        </div>

                        <div className="grid grid-cols-[1fr_auto_1fr] gap-4 md:gap-8 items-center mb-4">
                          <div className="flex items-center gap-2 md:gap-4 justify-start">
                            <Avatar className="h-12 w-12 shrink-0">
                              <AvatarImage src={selectedGame.homeTeam.logo} alt={selectedGame.homeTeam.name} />
                              <AvatarFallback>{selectedGame.homeTeam.abbr}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 text-left">
                              <h3 className="text-sm md:text-lg font-semibold leading-tight">{selectedGame.homeTeam.name}</h3>
                            </div>
                          </div>
                          <div className="flex flex-col items-center gap-2 px-2 md:px-4">
                            <span className="text-2xl font-bold text-muted-foreground whitespace-nowrap">vs</span>
                          </div>
                          <div className="flex items-center gap-2 md:gap-4 justify-end">
                            <div className="min-w-0 text-right">
                              <h3 className="text-sm md:text-lg font-semibold leading-tight">{selectedGame.awayTeam.name}</h3>
                            </div>
                            <Avatar className="h-12 w-12 shrink-0">
                              <AvatarImage src={selectedGame.awayTeam.logo} alt={selectedGame.awayTeam.name} />
                              <AvatarFallback>{selectedGame.awayTeam.abbr}</AvatarFallback>
                            </Avatar>
                          </div>
                        </div>

                        {/* Search Bar */}
                        <div className="relative mb-4">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Search"
                            className="pl-10"
                            data-testid="input-search-bets"
                          />
                        </div>

                        {/* Dynamic tabs based on available markets */}
                        {(() => {
                          const betTypes = generateBetTypes(selectedGame);
                          const hasMain = betTypes.main.length > 0;
                          const hasTotals = betTypes.totals.length > 0;
                          const hasSpreads = betTypes.spreads.length > 0;
                          const hasOther = betTypes.other.length > 0;
                          
                          return (
                            <Tabs value={betCategory} onValueChange={setBetCategory}>
                              <TabsList className="w-full justify-start overflow-x-auto flex-wrap h-auto gap-1">
                                {hasMain && <TabsTrigger value="main" data-testid="tab-main">Match Result</TabsTrigger>}
                                {hasTotals && <TabsTrigger value="totals" data-testid="tab-totals">Totals</TabsTrigger>}
                                {hasSpreads && <TabsTrigger value="spreads" data-testid="tab-spreads">Handicap</TabsTrigger>}
                                {hasOther && <TabsTrigger value="other" data-testid="tab-other">Other</TabsTrigger>}
                              </TabsList>

                              <TabsContent value="main" className="mt-4 space-y-4">
                                {betTypes.main.map((betType, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={[`item-${idx}`]}>
                                    <AccordionItem value={`item-${idx}`}>
                                      <AccordionTrigger className="text-base font-medium" data-testid={`accordion-${betType.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                        {betType.name}
                                      </AccordionTrigger>
                                      <AccordionContent>
                                        <div className="grid gap-2">
                                          {betType.options.map((option, optIdx) => (
                                            <Button
                                              key={optIdx}
                                              variant="outline"
                                              className="w-full justify-between h-auto py-3"
                                              onClick={() => handleOddsClick(selectedGame, option.selection, option.odds, option.label)}
                                              data-testid={`button-bet-${betType.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                            >
                                              <span className="font-medium">{option.label}</span>
                                              <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                            </Button>
                                          ))}
                                        </div>
                                      </AccordionContent>
                                    </AccordionItem>
                                  </Accordion>
                                ))}
                              </TabsContent>

                              <TabsContent value="totals" className="mt-4 space-y-4">
                                {betTypes.totals.map((betType, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={[`item-${idx}`]}>
                                    <AccordionItem value={`item-${idx}`}>
                                      <AccordionTrigger className="text-base font-medium" data-testid={`accordion-totals-${betType.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                        {betType.name}
                                      </AccordionTrigger>
                                      <AccordionContent>
                                        <div className="grid gap-2">
                                          {betType.options.map((option, optIdx) => (
                                            <Button
                                              key={optIdx}
                                              variant="outline"
                                              className="w-full justify-between h-auto py-3"
                                              onClick={() => handleOddsClick(selectedGame, option.selection, option.odds, option.label)}
                                              data-testid={`button-bet-totals-${betType.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                            >
                                              <span className="font-medium">{option.label}</span>
                                              <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                            </Button>
                                          ))}
                                        </div>
                                      </AccordionContent>
                                    </AccordionItem>
                                  </Accordion>
                                ))}
                              </TabsContent>

                              <TabsContent value="spreads" className="mt-4 space-y-4">
                                {betTypes.spreads.map((betType, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={[`item-${idx}`]}>
                                    <AccordionItem value={`item-${idx}`}>
                                      <AccordionTrigger className="text-base font-medium" data-testid={`accordion-spreads-${betType.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                        {betType.name}
                                      </AccordionTrigger>
                                      <AccordionContent>
                                        <div className="grid gap-2">
                                          {betType.options.map((option, optIdx) => (
                                            <Button
                                              key={optIdx}
                                              variant="outline"
                                              className="w-full justify-between h-auto py-3"
                                              onClick={() => handleOddsClick(selectedGame, option.selection, option.odds, option.label)}
                                              data-testid={`button-bet-spreads-${betType.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                            >
                                              <span className="font-medium">{option.label}</span>
                                              <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                            </Button>
                                          ))}
                                        </div>
                                      </AccordionContent>
                                    </AccordionItem>
                                  </Accordion>
                                ))}
                              </TabsContent>

                              <TabsContent value="other" className="mt-4 space-y-4">
                                {betTypes.other.map((betType, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={[`item-${idx}`]}>
                                    <AccordionItem value={`item-${idx}`}>
                                      <AccordionTrigger className="text-base font-medium" data-testid={`accordion-other-${betType.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                        {betType.name}
                                      </AccordionTrigger>
                                      <AccordionContent>
                                        <div className="grid gap-2">
                                          {betType.options.map((option, optIdx) => (
                                            <Button
                                              key={optIdx}
                                              variant="outline"
                                              className="w-full justify-between h-auto py-3"
                                              onClick={() => handleOddsClick(selectedGame, option.selection, option.odds, option.label)}
                                              data-testid={`button-bet-other-${betType.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                            >
                                              <span className="font-medium">{option.label}</span>
                                              <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                            </Button>
                                          ))}
                                        </div>
                                      </AccordionContent>
                                    </AccordionItem>
                                  </Accordion>
                                ))}
                              </TabsContent>
                            </Tabs>
                          );
                        })()}
                      </div>
                    </div>
                  ) : (
                    /* Games List View */
                    <div className="divide-y">
                      {/* Group games by date */}
                      {Object.entries(
                        selectedChampionship.games
                          .slice(0, getVisibleGamesCount(selectedChampionship.id))
                          .reduce((acc, game) => {
                            if (!acc[game.date]) acc[game.date] = [];
                            acc[game.date].push(game);
                            return acc;
                          }, {} as Record<string, Game[]>)
                      ).map(([date, games]) => (
                        <div key={date} className="space-y-2 md:space-y-3 p-2 md:p-4">
                          <h3 className="text-xs md:text-sm font-medium text-muted-foreground">{date}</h3>
                          
                          {games.map((game) => (
                            <div 
                              key={game.id} 
                              className="pb-3"
                              data-testid={`game-${game.id}`}
                            >
                              <div className="flex items-start gap-2 md:gap-6">
                                {/* Left side - Time and Teams */}
                                <div className="flex-1 min-w-0 space-y-1 md:space-y-2">
                                  <div className="flex items-center gap-2 text-xs md:text-sm text-muted-foreground">
                                    <span className="hidden md:inline">{game.time}</span>
                                    <span className="md:hidden text-[10px]">{game.time.split(' ').slice(-2).join(' ')}</span>
                                  </div>
                                  
                                  {/* Home Team - Clickable */}
                                  <button
                                    onClick={() => handleGameClick(game)}
                                    className="flex items-center gap-1.5 md:gap-2 hover-elevate active-elevate-2 rounded-md p-1 -ml-1 w-full text-left"
                                    data-testid={`button-home-team-${game.id}`}
                                  >
                                    <Avatar className="h-5 w-5 md:h-6 md:w-6 shrink-0">
                                      <AvatarImage src={game.homeTeam.logo} alt={game.homeTeam.name} />
                                      <AvatarFallback className="text-[10px] md:text-xs">
                                        {game.homeTeam.abbr}
                                      </AvatarFallback>
                                    </Avatar>
                                    <span className="text-xs md:text-sm font-medium truncate">{game.homeTeam.name}</span>
                                  </button>
                                  
                                  {/* Away Team - Clickable */}
                                  <button
                                    onClick={() => handleGameClick(game)}
                                    className="flex items-center gap-1.5 md:gap-2 hover-elevate active-elevate-2 rounded-md p-1 -ml-1 w-full text-left"
                                    data-testid={`button-away-team-${game.id}`}
                                  >
                                    <Avatar className="h-5 w-5 md:h-6 md:w-6 shrink-0">
                                      <AvatarImage src={game.awayTeam.logo} alt={game.awayTeam.name} />
                                      <AvatarFallback className="text-[10px] md:text-xs">
                                        {game.awayTeam.abbr}
                                      </AvatarFallback>
                                    </Avatar>
                                    <span className="text-xs md:text-sm font-medium truncate">{game.awayTeam.name}</span>
                                  </button>
                                </div>

                                {/* Right side - Odds buttons with 1x2 label above Draw */}
                                <div className="flex items-center gap-0.5 md:gap-1 shrink-0">
                                  {/* Home Win */}
                                  <div className="flex flex-col gap-1 md:gap-2">
                                    <div className="h-3 md:h-4"></div>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="w-[58px] md:w-[150px] flex flex-col items-center gap-0.5 md:gap-1 h-auto py-1.5 md:py-2 px-0.5 md:px-2 shrink-0"
                                      onClick={() => handleOddsClick(game, 'home', game.homeOdds)}
                                      data-testid={`button-odds-home-${game.id}`}
                                    >
                                      <span className="text-[9px] md:text-xs text-muted-foreground truncate w-full text-center">{game.homeTeam.abbr}</span>
                                      <span className="text-xs md:text-sm font-semibold text-foreground">{game.homeOdds.toFixed(2)}</span>
                                    </Button>
                                  </div>

                                  {/* Draw (if applicable) with 1x2 label above */}
                                  {game.drawOdds && (
                                    <div className="flex flex-col items-center gap-1 md:gap-2">
                                      <div className="text-[9px] md:text-xs text-muted-foreground h-3 md:h-4 flex items-center">1x2</div>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-[58px] md:w-[150px] flex flex-col items-center gap-0.5 md:gap-1 h-auto py-1.5 md:py-2 px-0.5 md:px-2 shrink-0"
                                        onClick={() => handleOddsClick(game, 'draw', game.drawOdds!)}
                                        data-testid={`button-odds-draw-${game.id}`}
                                      >
                                        <span className="text-[9px] md:text-xs text-muted-foreground">Draw</span>
                                        <span className="text-xs md:text-sm font-semibold text-foreground">{game.drawOdds.toFixed(2)}</span>
                                      </Button>
                                    </div>
                                  )}

                                  {/* Away Win */}
                                  <div className="flex flex-col gap-1 md:gap-2">
                                    <div className="h-3 md:h-4"></div>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="w-[58px] md:w-[150px] flex flex-col items-center gap-0.5 md:gap-1 h-auto py-1.5 md:py-2 px-0.5 md:px-2 shrink-0"
                                      onClick={() => handleOddsClick(game, 'away', game.awayOdds)}
                                      data-testid={`button-odds-away-${game.id}`}
                                    >
                                      <span className="text-[9px] md:text-xs text-muted-foreground truncate w-full text-center">{game.awayTeam.abbr}</span>
                                      <span className="text-xs md:text-sm font-semibold text-foreground">{game.awayOdds.toFixed(2)}</span>
                                    </Button>
                                  </div>

                                  {/* Additional Bets Indicator - Clickable */}
                                  <Badge 
                                    variant="secondary" 
                                    className="cursor-pointer hover-elevate active-elevate-2 text-[11px] md:text-xs py-0.5 shrink-0 ml-0.5 mt-3 md:mt-4 w-[34px] md:w-[40px] flex items-center justify-center"
                                    onClick={() => handleGameClick(game)}
                                    data-testid={`badge-additional-bets-${game.id}`}
                                  >
                                    +{game.additionalBets}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ))}
                      
                      {/* Load More Button */}
                      {getVisibleGamesCount(selectedChampionship.id) < selectedChampionship.games.length && (
                        <div className="p-4 flex justify-center">
                          <Button
                            variant="outline"
                            onClick={() => handleLoadMore(selectedChampionship.id, selectedChampionship.games.length)}
                            data-testid="button-load-more"
                          >
                            Load More
                            <ChevronDown className="ml-2 h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
              
              {/* Footer - scrolls with middle content */}
              <Footer />
            </div>
          </div>
        </div>

        {/* Right Sidebar - Bet Slip (Desktop only) */}
          {legs.length > 0 && (
            <aside className="hidden md:flex w-96 border-l bg-card flex-col h-full">
              {/* Fixed Header */}
              <div className="border-b bg-card p-4">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold">Bet Slip</h2>
                    <Badge variant="secondary" className="text-xs">
                      {legs.length}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={clearAllLegs}
                    data-testid="button-close-bet-slip"
                    className="h-8 w-8"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Scrollable Bet Legs */}
              <div className="flex-1 overflow-y-auto p-4">
                <div className="space-y-3">
                  {Object.entries(
                    legs.reduce((acc, leg) => {
                      if (!acc[leg.event]) {
                        acc[leg.event] = [];
                      }
                      acc[leg.event].push(leg);
                      return acc;
                    }, {} as Record<string, BetLeg[]>)
                  ).map(([event, eventLegs]) => (
                    <Card key={event}>
                      <CardContent className="p-4">
                        {/* Match Info */}
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <span className="text-sm font-medium text-muted-foreground">{event}</span>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 -mt-1"
                            onClick={() => {
                              eventLegs.forEach(leg => removeLeg(leg.id));
                            }}
                            data-testid={`button-remove-match-${event}`}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>

                        {/* Selections */}
                        <div className="space-y-3">
                          {eventLegs.map((leg, index) => (
                            <div key={leg.id}>
                              {index > 0 && (
                                <div className="border-t border-dotted border-muted my-3"></div>
                              )}
                              <div className="space-y-1">
                                <div className="text-xs text-muted-foreground">
                                  {leg.selection.includes('to win') ? '1x2' : 
                                   leg.selection.includes('Draw No Bet') ? 'Draw No Bet' :
                                   leg.selection.includes('Double Chance') ? 'Double Chance' : 
                                   'Bet Type'}
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-semibold">{leg.selection}</span>
                                  <span className="text-sm font-semibold text-foreground">{leg.odds.toFixed(2)}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Fixed Footer */}
              <div className="border-t bg-card p-4 space-y-4">
                {/* Summary */}
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Combined Odds</span>
                      <Badge variant="secondary" className="text-sm">
                        {calculateCombinedOdds().toFixed(2)}x
                      </Badge>
                    </div>
                    
                    {/* Fixed Price Display */}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <span className="text-sm font-medium">Listing Price</span>
                      <span className="text-lg font-bold text-foreground">$10</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Action Button */}
                <Button 
                  className="w-full" 
                  size="lg" 
                  onClick={handleListSlip}
                  data-testid="button-list-slip"
                >
                  List Bet Slip for Sale
                </Button>
              </div>
            </aside>
          )}
        </div>
      </main>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent data-testid="dialog-confirm-listing">
          <DialogHeader>
            <DialogTitle>
              {isUserRegistered ? "Confirm Listing" : "Registration Required"}
            </DialogTitle>
            <DialogDescription>
              {isUserRegistered 
                ? "Are you sure you want to list this bet slip for sale?"
                : "You need to create an account to list bet slips for sale."}
            </DialogDescription>
          </DialogHeader>

          {isUserRegistered ? (
            // Registered user - show bet slip summary
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <h4 className="font-semibold text-sm">Your Bet Slip</h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {Object.entries(
                    legs.reduce((acc, leg) => {
                      if (!acc[leg.event]) {
                        acc[leg.event] = [];
                      }
                      acc[leg.event].push(leg);
                      return acc;
                    }, {} as Record<string, BetLeg[]>)
                  ).map(([event, eventLegs]) => (
                    <div key={event} className="text-sm border rounded-md p-3">
                      <div className="font-medium text-muted-foreground mb-2">{event}</div>
                      {eventLegs.map((leg) => (
                        <div key={leg.id} className="flex justify-between items-center">
                          <span>{leg.selection}</span>
                          <span className="text-foreground font-semibold">{leg.odds.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Combined Odds:</span>
                  <Badge variant="secondary" className="text-base">
                    {calculateCombinedOdds().toFixed(2)}x
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Listing Price:</span>
                  <span className="text-lg font-bold text-foreground">$10</span>
                </div>
              </div>
            </div>
          ) : (
            // Unregistered user - show registration prompt
            <div className="py-4 space-y-4">
              <p className="text-sm text-muted-foreground">
                Create a free account to start listing your bet slips and earn from successful predictions.
              </p>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  <span>Share your betting insights</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  <span>Earn from winning tips</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  <span>Build your reputation</span>
                </li>
              </ul>
            </div>
          )}

          <DialogFooter>
            {isUserRegistered ? (
              <>
                <Button 
                  variant="outline" 
                  onClick={() => setShowConfirmDialog(false)}
                  data-testid="button-cancel-listing"
                >
                  Cancel
                </Button>
                <Button 
                  onClick={confirmListSlip}
                  data-testid="button-confirm-listing"
                >
                  Confirm & List
                </Button>
              </>
            ) : (
              <Link href="/auth" className="w-full">
                <Button className="w-full" data-testid="button-sign-up">
                  Sign Up Free
                </Button>
              </Link>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Success Dialog */}
      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className="max-w-md" data-testid="dialog-success">
          <DialogHeader>
            <div className="flex flex-col items-center text-center">
              <div className="rounded-full bg-green-100 dark:bg-green-900/20 p-4 mb-4">
                <svg
                  className="h-12 w-12 text-green-600 dark:text-green-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <DialogTitle className="text-2xl mb-2">
                Bet Slip Listed!
              </DialogTitle>
              <DialogDescription className="text-base">
                Your bet slip has been successfully listed for sale. Start earning from your winning predictions!
              </DialogDescription>
            </div>
          </DialogHeader>
          <DialogFooter className="sm:justify-center mt-4">
            <Button 
              onClick={goToMySlips}
              className="w-full sm:w-auto"
              data-testid="button-go-to-my-slips"
            >
              Go to My Slips
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mobile Bet Slip Button (only visible on mobile) */}
      {legs.length > 0 && (
        <div className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
          <Button 
            size="lg"
            onClick={() => setIsMobileBetSlipOpen(true)}
            className="shadow-lg gap-2"
            data-testid="button-mobile-bet-slip"
          >
            <ShoppingCart className="h-5 w-5" />
            Bet Slip
            <Badge variant="secondary" className="ml-1">
              {legs.length}
            </Badge>
          </Button>
        </div>
      )}

      {/* Mobile Bet Slip Sheet */}
      <Sheet open={isMobileBetSlipOpen} onOpenChange={setIsMobileBetSlipOpen}>
        <SheetContent side="bottom" className="h-[85vh] p-0 flex flex-col">
          <SheetHeader className="border-b p-4 pr-14">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SheetTitle>Bet Slip</SheetTitle>
                <Badge variant="secondary" className="text-xs">
                  {legs.length}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  clearAllLegs();
                  setIsMobileBetSlipOpen(false);
                }}
                data-testid="button-mobile-delete-bet-slip"
                className="h-8 w-8"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </SheetHeader>

          {/* Scrollable Bet Legs */}
          <div className="flex-1 overflow-y-auto p-4">
            <div className="space-y-3">
              {Object.entries(
                legs.reduce((acc, leg) => {
                  if (!acc[leg.event]) {
                    acc[leg.event] = [];
                  }
                  acc[leg.event].push(leg);
                  return acc;
                }, {} as Record<string, BetLeg[]>)
              ).map(([event, eventLegs]) => (
                <Card key={event}>
                  <CardContent className="p-4">
                    {/* Match Info */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <span className="text-sm font-medium text-muted-foreground">{event}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 -mt-1"
                        onClick={() => {
                          eventLegs.forEach(leg => removeLeg(leg.id));
                        }}
                        data-testid={`button-mobile-remove-match-${event}`}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>

                    {/* Selections */}
                    <div className="space-y-3">
                      {eventLegs.map((leg, index) => (
                        <div key={leg.id}>
                          {index > 0 && (
                            <div className="border-t border-dotted border-muted my-3"></div>
                          )}
                          <div className="space-y-1">
                            <div className="text-xs text-muted-foreground">
                              {leg.selection.includes('to win') ? '1x2' : 
                               leg.selection.includes('Draw No Bet') ? 'Draw No Bet' :
                               leg.selection.includes('Double Chance') ? 'Double Chance' : 
                               'Bet Type'}
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold">{leg.selection}</span>
                              <span className="text-sm font-semibold text-foreground">{leg.odds.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Fixed Footer */}
          <div className="border-t bg-card p-4 space-y-4">
            {/* Summary */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Combined Odds</span>
                  <Badge variant="secondary" className="text-sm">
                    {calculateCombinedOdds().toFixed(2)}x
                  </Badge>
                </div>
                
                {/* Fixed Price Display */}
                <div className="flex items-center justify-between pt-2 border-t">
                  <span className="text-sm font-medium">Listing Price</span>
                  <span className="text-lg font-bold text-foreground">$10</span>
                </div>
              </CardContent>
            </Card>

            {/* Action Button */}
            <Button 
              className="w-full" 
              size="lg" 
              onClick={() => {
                setIsMobileBetSlipOpen(false);
                handleListSlip();
              }}
              data-testid="button-mobile-list-slip"
            >
              List Bet Slip for Sale
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
