import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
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

// API Types
interface ApiLeague {
  id: string;
  name: string;
  country: string;
  logo: string;
  countryLogo: string;
}

interface ApiFixture {
  id: string;
  date: string;
  time: string;
  homeTeam: {
    name: string;
    logo: string;
    abbr: string;
  };
  awayTeam: {
    name: string;
    logo: string;
    abbr: string;
  };
  league: string;
  leagueLogo: string;
  country: string;
  status: string;
  isLive: boolean;
}

interface ApiOdds {
  matchId: string;
  markets: {
    name: string;
    outcomes: {
      label: string;
      odds: number;
      bookmaker: string;
    }[];
  }[];
}

interface BetLeg {
  id: string;
  sport: SportType;
  event: string;
  selection: string;
  odds: number;
}

// Component for markets with many outcomes (adds search functionality)
function MarketWithSearch({ 
  market, 
  onSelect, 
  fixture,
  testIdPrefix
}: { 
  market: { name: string; options: Array<{ label: string; odds: number; selection: string; bookmaker: string }>; totalCount?: number }; 
  onSelect: (fixture: any, selection: string, odds: number, label: string) => void;
  fixture: any;
  testIdPrefix: string;
}) {
  const [search, setSearch] = useState('');
  
  const filtered = market.options.filter(opt => 
    opt.label.toLowerCase().includes(search.toLowerCase())
  );
  
  const displayOptions = search ? filtered : filtered.slice(0, 20);
  
  return (
    <AccordionItem value={`item-${market.name}`}>
      <AccordionTrigger className="text-base font-medium" data-testid={`accordion-${testIdPrefix}-${market.name.toLowerCase().replace(/\s+/g, '-')}`}>
        {market.name} {market.totalCount && <span className="text-muted-foreground text-sm ml-2">({market.totalCount} options)</span>}
      </AccordionTrigger>
      <AccordionContent>
        {market.options.length > 20 && (
          <div className="mb-3">
            <Input
              placeholder="Search options..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
              data-testid={`input-search-${market.name.toLowerCase().replace(/\s+/g, '-')}`}
            />
          </div>
        )}
        <div className="grid gap-2 max-h-96 overflow-y-auto">
          {displayOptions.map((option, idx) => (
            <Button
              key={idx}
              variant="outline"
              className="w-full justify-between h-auto py-3"
              onClick={() => onSelect(fixture, option.selection, option.odds, option.label)}
              data-testid={`button-bet-${testIdPrefix}-${market.name.toLowerCase().replace(/\s+/g, '-')}-${idx}`}
            >
              <span className="font-medium">{option.label}</span>
              <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
            </Button>
          ))}
          {!search && filtered.length > 20 && (
            <p className="text-sm text-muted-foreground text-center py-2">
              Showing 20 of {filtered.length}. Type to search all.
            </p>
          )}
          {search && displayOptions.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-2">
              No matches found for "{search}"
            </p>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

export default function CreateSlip() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [title, setTitle] = useState("");
  const price = 10; // Fixed price in USDC
  const [insight, setInsight] = useState("");
  const [legs, setLegs] = useState<BetLeg[]>([]);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [isMobileBetSlipOpen, setIsMobileBetSlipOpen] = useState(false);
  
  // Mock user authentication check - replace with actual auth later
  const [isUserRegistered, setIsUserRegistered] = useState(true);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(null);
  const [selectedFixture, setSelectedFixture] = useState<ApiFixture | null>(null);
  const [betCategory, setBetCategory] = useState("main");
  const [showAllMarkets, setShowAllMarkets] = useState(false);

  // Fetch popular leagues from API
  const { data: leaguesData, isLoading: leaguesLoading } = useQuery<{ leagues: ApiLeague[] }>({
    queryKey: ['/api/sports/leagues/popular'],
  });

  // Fetch fixtures for selected league
  const { data: fixturesData, isLoading: fixturesLoading } = useQuery<{ fixtures: ApiFixture[] }>({
    queryKey: ['fixtures', selectedLeagueId],
    queryFn: async () => {
      const res = await fetch(`/api/sports/fixtures?leagueId=${selectedLeagueId}`);
      if (!res.ok) throw new Error('Failed to fetch fixtures');
      return res.json();
    },
    enabled: !!selectedLeagueId,
  });

  // Fetch odds for selected match (prefer FullOdds, fallback to basic Odds)
  // Default: ~20-30 popular markets. With showAllMarkets: all 200+ markets
  const { data: oddsData, isLoading: oddsLoading } = useQuery<{ odds: ApiOdds }>({
    queryKey: ['fullOdds', selectedFixture?.id, showAllMarkets],
    queryFn: async () => {
      const matchId = selectedFixture?.id;
      if (!matchId) return { odds: { matchId: "", markets: [] } };
      
      // Build URL with optional all=true parameter for all markets
      const url = showAllMarkets 
        ? `/api/sports/full-odds/${matchId}?all=true`
        : `/api/sports/full-odds/${matchId}`;
      
      // Try FullOdds first (curated popular markets by default, all if toggled)
      try {
        const fullRes = await fetch(url);
        if (fullRes.ok) {
          return fullRes.json();
        }
      } catch (e) {
        console.warn('FullOdds failed, falling back to basic odds');
      }
      
      // Fallback to basic Odds
      const basicRes = await fetch(`/api/sports/odds/${matchId}`);
      if (!basicRes.ok) throw new Error('Failed to fetch odds');
      return basicRes.json();
    },
    enabled: !!selectedFixture?.id,
  });

  // Set default league when leagues are loaded
  useEffect(() => {
    if (leaguesData?.leagues && leaguesData.leagues.length > 0 && !selectedLeagueId) {
      // Find Premier League (England) as default
      const premierLeague = leaguesData.leagues.find(l => 
        l.name === "Premier League" && l.country === "England"
      );
      setSelectedLeagueId(premierLeague?.id?.toString() || leaguesData.leagues[0].id.toString());
    }
  }, [leaguesData, selectedLeagueId]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const leagues = leaguesData?.leagues || [];
  const fixtures = fixturesData?.fixtures || [];
  const selectedLeague = leagues.find(l => l.id.toString() === selectedLeagueId);
  const matchOdds = oddsData?.odds;

  const handleOddsClick = (fixture: ApiFixture, selection: string, odds: number, customLabel?: string) => {
    const selectionText = customLabel || selection;

    const leg: BetLeg = {
      id: Date.now().toString(),
      sport: "soccer" as SportType,
      event: `${fixture.homeTeam.name} vs ${fixture.awayTeam.name}`,
      selection: selectionText,
      odds: odds,
    };

    setLegs([...legs, leg]);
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

  const handleFixtureClick = (fixture: ApiFixture) => {
    setSelectedFixture(fixture);
    setBetCategory("main");
  };

  const handleBackToList = () => {
    setSelectedFixture(null);
  };

  const handleListSlip = () => {
    setShowConfirmDialog(true);
  };

  const confirmListSlip = () => {
    // Logic to list the slip for sale
    setShowConfirmDialog(false);
    setShowSuccessDialog(true);
    // Reset the slip after listing
    setLegs([]);
  };

  const goToMySlips = () => {
    setShowSuccessDialog(false);
    setLocation('/profile?tab=created');
  };

  // Check if real odds data is available from the API
  const hasRealOdds = matchOdds?.markets && matchOdds.markets.length > 0;
  
  // Robust market classification with expanded patterns covering API variations
  const classifyMarket = (marketName: string): 'main' | 'goals' | 'corners' | 'cards' | 'other' => {
    const lowerName = marketName.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ');
    
    // Corners - specific patterns first
    const cornerPatterns = ['corner', 'corners'];
    if (cornerPatterns.some(p => lowerName.includes(p))) return 'corners';
    
    // Cards/Bookings - check before goals (because "booking points" has "points")
    const cardPatterns = ['card', 'cards', 'book', 'booking', 'red ', 'yellow', 'sent off', 'dismissal'];
    if (cardPatterns.some(p => lowerName.includes(p))) return 'cards';
    
    // Goals/Score-related
    const goalPatterns = [
      'goal', 'goals', 'over', 'under', 'o u', 'total', 'score', 
      'ht ft', 'correct score', 'first half', 'second half', '1st half', '2nd half',
      'halftime', 'half time', 'exact', 'clean sheet', 'to score', 'scorer',
      'anytime', 'first goal', 'last goal', 'winning margin', 'goal line'
    ];
    if (goalPatterns.some(p => lowerName.includes(p))) return 'goals';
    
    // Main betting markets
    const mainPatterns = [
      '1x2', 'fulltime', 'full time', 'match winner', 'match result', 
      'home draw away', 'home away', 'double chance', 'both team', 'btts',
      'draw no bet', 'dnb', 'handicap', 'asian handicap', 'ah ', 'eh ',
      'european handicap', 'win', 'result', 'moneyline', 'home or away',
      'to qualify', 'to win'
    ];
    if (mainPatterns.some(p => lowerName.includes(p))) return 'main';
    
    // If no category matches, put in "other" so it's still visible
    return 'other';
  };

  type MarketCategory = 'main' | 'goals' | 'corners' | 'cards' | 'other';
  type FormattedMarket = { 
    name: string; 
    options: Array<{ label: string; odds: number; selection: string; bookmaker: string }>;
    totalCount?: number; // Track total for showing "X of Y" when capped
  };

  // Safety cap for very large markets (e.g., Correct Score can have 100+ outcomes)
  const MAX_OUTCOMES = 60;

  // Transform and classify API odds into curated categories
  const getCategorizedMarkets = (odds?: ApiOdds): Record<MarketCategory, FormattedMarket[]> => {
    const result: Record<MarketCategory, FormattedMarket[]> = {
      main: [],
      goals: [],
      corners: [],
      cards: [],
      other: []
    };

    if (!odds?.markets || odds.markets.length === 0) {
      return result;
    }

    odds.markets.forEach(market => {
      const category = classifyMarket(market.name);
      const allOptions = market.outcomes.map(outcome => ({
        label: outcome.label,
        odds: outcome.odds,
        selection: `${outcome.label} (${market.name})`,
        bookmaker: outcome.bookmaker
      }));

      const formattedMarket: FormattedMarket = {
        name: market.name,
        options: allOptions.slice(0, MAX_OUTCOMES), // Cap at MAX_OUTCOMES
        totalCount: allOptions.length > MAX_OUTCOMES ? allOptions.length : undefined
      };

      result[category].push(formattedMarket);
    });

    return result;
  };

  // Get categorized markets (memoized via component re-render)
  const categorizedMarkets = getCategorizedMarkets(matchOdds);
  
  // If Main tab is empty but we have markets, show all markets in Main for better UX
  // This ensures users always see available odds prominently
  const allMarkets = matchOdds?.markets?.map(market => ({
    name: market.name,
    options: market.outcomes.map(outcome => ({
      label: outcome.label,
      odds: outcome.odds,
      selection: `${outcome.label} (${market.name})`,
      bookmaker: outcome.bookmaker
    }))
  })) || [];
  
  const mainMarketsToShow = categorizedMarkets.main.length > 0 
    ? categorizedMarkets.main 
    : allMarkets; // Fallback: show all markets in Main if no main-classified ones

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      
      <main className="flex-1 flex overflow-hidden">
        {/* Left Sidebar (Desktop only) */}
        <aside className="hidden md:block w-72 border-r bg-card p-4 space-y-4 overflow-y-auto">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground mb-3 px-3">Football Leagues</h3>
            
            {leaguesLoading ? (
              <div className="space-y-2 px-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-1">
                {leagues.map((league) => (
                  <button 
                    key={league.id}
                    className={`w-full text-left py-2 px-3 rounded-md text-sm hover-elevate active-elevate-2 flex items-center gap-3 ${selectedLeagueId === league.id.toString() ? 'bg-accent' : ''}`}
                    onClick={() => {
                      setSelectedLeagueId(league.id.toString());
                      setSelectedFixture(null);
                    }}
                    data-testid={`button-league-${league.id}`}
                  >
                    {league.logo && (
                      <img 
                        src={league.logo} 
                        alt={league.name} 
                        className="w-5 h-5 object-contain"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <div className="flex flex-col">
                      <span className="font-medium">{league.name}</span>
                      <span className="text-xs text-muted-foreground">{league.country}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          
          <div className="pt-4 border-t">
            <h3 className="text-sm font-semibold text-muted-foreground mb-3 px-3">Other Sports</h3>
            <Accordion type="multiple" className="space-y-1">
              {/* Tennis */}
              <AccordionItem value="tennis" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiTennisBall className="h-5 w-5 text-green-600" />
                    <span className="font-medium text-muted-foreground">Tennis</span>
                    <Badge variant="outline" className="text-xs">Coming Soon</Badge>
                  </div>
                </AccordionTrigger>
              </AccordionItem>

              {/* Basketball */}
              <AccordionItem value="basketball" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiBasketballBall className="h-5 w-5 text-orange-500" />
                    <span className="font-medium text-muted-foreground">Basketball</span>
                    <Badge variant="outline" className="text-xs">Coming Soon</Badge>
                  </div>
                </AccordionTrigger>
              </AccordionItem>

              {/* Baseball */}
              <AccordionItem value="baseball" className="border-none">
                <AccordionTrigger className="py-3 px-3 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-3">
                    <GiBaseballBat className="h-5 w-5 text-blue-500" />
                    <span className="font-medium text-muted-foreground">Baseball</span>
                    <Badge variant="outline" className="text-xs">Coming Soon</Badge>
                  </div>
                </AccordionTrigger>
              </AccordionItem>
            </Accordion>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex overflow-hidden">
          <div className={`flex-1 overflow-y-auto transition-all duration-300 ${legs.length > 0 ? 'md:pr-4' : ''}`}>
            <div className="container mx-auto px-2 md:px-4 py-3 md:py-8">
              <div className="max-w-7xl mx-auto space-y-3 md:space-y-6">
                {/* Mobile League Selector (only visible on mobile) */}
                <div className="md:hidden -mx-2">
                  <h3 className="text-xs font-semibold text-muted-foreground mb-2 px-2">Football Leagues</h3>
                  <div className="flex gap-1.5 overflow-x-auto pb-2 px-2 scrollbar-hide">
                    {leaguesLoading ? (
                      <>
                        {[1, 2, 3, 4].map((i) => (
                          <Skeleton key={i} className="h-7 w-24 flex-shrink-0" />
                        ))}
                      </>
                    ) : (
                      leagues.map((league) => (
                        <Badge
                          key={league.id}
                          variant={selectedLeagueId === league.id.toString() ? 'default' : 'secondary'}
                          className="flex-shrink-0 cursor-pointer px-2.5 py-1 text-xs"
                          onClick={() => {
                            setSelectedLeagueId(league.id.toString());
                            setSelectedFixture(null);
                          }}
                          data-testid={`badge-mobile-league-${league.id}`}
                        >
                          {league.name}
                        </Badge>
                      ))
                    )}
                  </div>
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
                  {/* League Header */}
                  <div 
                    className="flex items-center justify-between p-2 md:p-4 border-b"
                    data-testid="button-championship-header"
                  >
                    {selectedFixture && (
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
                    <h2 className="text-base md:text-xl font-semibold">{selectedLeague?.name || 'Select a League'}</h2>
                  </div>

                  {/* Detailed Match View */}
                  {selectedFixture ? (
                    <div className="p-4">
                      {/* Match Header */}
                      <div className="mb-6">
                        {/* Date and Time - Centered */}
                        <div className="flex flex-col items-center text-center mb-4">
                          <p className="text-sm text-muted-foreground">{selectedFixture.date} - {selectedFixture.time}</p>
                        </div>

                        <div className="grid grid-cols-[1fr_auto_1fr] gap-4 md:gap-8 items-center mb-4">
                          <div className="flex items-center gap-2 md:gap-4 justify-start">
                            <Avatar className="h-12 w-12 shrink-0">
                              <AvatarImage src={selectedFixture.homeTeam.logo} alt={selectedFixture.homeTeam.name} />
                              <AvatarFallback>{selectedFixture.homeTeam.abbr}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 text-left">
                              <h3 className="text-sm md:text-lg font-semibold leading-tight">{selectedFixture.homeTeam.name}</h3>
                            </div>
                          </div>
                          <div className="flex flex-col items-center gap-2 px-2 md:px-4">
                            <span className="text-2xl font-bold text-muted-foreground whitespace-nowrap">vs</span>
                          </div>
                          <div className="flex items-center gap-2 md:gap-4 justify-end">
                            <div className="min-w-0 text-right">
                              <h3 className="text-sm md:text-lg font-semibold leading-tight">{selectedFixture.awayTeam.name}</h3>
                            </div>
                            <Avatar className="h-12 w-12 shrink-0">
                              <AvatarImage src={selectedFixture.awayTeam.logo} alt={selectedFixture.awayTeam.name} />
                              <AvatarFallback>{selectedFixture.awayTeam.abbr}</AvatarFallback>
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

                        {/* Market count and Show All toggle */}
                        {hasRealOdds && (
                          <div className="flex items-center justify-between mb-4 px-1">
                            <span className="text-sm text-muted-foreground" data-testid="text-market-count">
                              Showing {matchOdds?.markets?.length || 0} markets
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setShowAllMarkets(!showAllMarkets)}
                              data-testid="button-toggle-all-markets"
                            >
                              {showAllMarkets ? 'Show Popular' : 'Show All Markets'}
                            </Button>
                          </div>
                        )}

                        {/* Tabs for bet categories */}
                        <Tabs value={betCategory} onValueChange={setBetCategory}>
                          <TabsList className="w-full justify-start overflow-x-auto flex-wrap h-auto gap-1">
                            <TabsTrigger value="main" data-testid="tab-main">Main</TabsTrigger>
                            <TabsTrigger value="goals" data-testid="tab-goals">Goals</TabsTrigger>
                            <TabsTrigger value="corners" data-testid="tab-corners">Corners</TabsTrigger>
                            <TabsTrigger value="cards" data-testid="tab-cards">Cards</TabsTrigger>
                            {categorizedMarkets.other.length > 0 && (
                              <TabsTrigger value="other" data-testid="tab-other">Other</TabsTrigger>
                            )}
                          </TabsList>

                          {/* Main Markets - curated primary betting options */}
                          <TabsContent value="main" className="mt-4 space-y-4">
                            {oddsLoading ? (
                              <div className="space-y-4">
                                {[1, 2, 3].map((i) => (
                                  <Skeleton key={i} className="h-24 w-full" />
                                ))}
                              </div>
                            ) : !hasRealOdds ? (
                              <div className="text-center py-8 space-y-3" data-testid="no-odds-message">
                                <div className="text-muted-foreground">
                                  <Loader2 className="h-8 w-8 mx-auto mb-3 opacity-50" />
                                  <p className="font-medium">Odds Not Available</p>
                                  <p className="text-sm mt-1">Live odds for this match are not yet published.</p>
                                  <p className="text-sm">Please check back closer to match time.</p>
                                </div>
                              </div>
                            ) : mainMarketsToShow.length > 0 ? (
                              mainMarketsToShow.map((market, idx) => (
                                <Accordion key={idx} type="multiple" defaultValue={[`item-${idx}`]}>
                                  <AccordionItem value={`item-${idx}`}>
                                    <AccordionTrigger className="text-base font-medium" data-testid={`accordion-${market.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                      {market.name}
                                    </AccordionTrigger>
                                    <AccordionContent>
                                      <div className="grid gap-2">
                                        {market.options.map((option, optIdx) => (
                                          <Button
                                            key={optIdx}
                                            variant="outline"
                                            className="w-full justify-between h-auto py-3"
                                            onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}
                                            data-testid={`button-bet-${market.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                          >
                                            <span className="font-medium">{option.label}</span>
                                            <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                          </Button>
                                        ))}
                                      </div>
                                    </AccordionContent>
                                  </AccordionItem>
                                </Accordion>
                              ))
                            ) : (
                              <div className="text-center py-4 text-muted-foreground text-sm">
                                No main markets available for this match.
                              </div>
                            )}
                          </TabsContent>

                          {/* Goals Markets - curated goal-related betting options */}
                          <TabsContent value="goals" className="mt-4 space-y-4">
                            {oddsLoading ? (
                              <div className="space-y-4">
                                <Skeleton className="h-24 w-full" />
                              </div>
                            ) : !hasRealOdds ? (
                              <div className="text-center py-8 text-muted-foreground">
                                <p className="text-sm">Goals markets will appear when odds are available.</p>
                              </div>
                            ) : categorizedMarkets.goals.length > 0 ? (
                              categorizedMarkets.goals.map((market, idx) => (
                                <Accordion 
                                  key={idx} 
                                  type="multiple" 
                                  defaultValue={market.options.length <= 10 ? [`item-${market.name}`] : []}
                                >
                                  {market.options.length > 20 ? (
                                    <MarketWithSearch
                                      market={market}
                                      fixture={selectedFixture}
                                      onSelect={handleOddsClick}
                                      testIdPrefix="goals"
                                    />
                                  ) : (
                                    <AccordionItem value={`item-${market.name}`}>
                                      <AccordionTrigger className="text-base font-medium" data-testid={`accordion-goals-${market.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                        {market.name}
                                      </AccordionTrigger>
                                      <AccordionContent>
                                        <div className="grid gap-2">
                                          {market.options.map((option, optIdx) => (
                                            <Button
                                              key={optIdx}
                                              variant="outline"
                                              className="w-full justify-between h-auto py-3"
                                              onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}
                                              data-testid={`button-bet-goals-${market.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                            >
                                              <span className="font-medium">{option.label}</span>
                                              <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                            </Button>
                                          ))}
                                        </div>
                                      </AccordionContent>
                                    </AccordionItem>
                                  )}
                                </Accordion>
                              ))
                            ) : (
                              <div className="text-center py-4 text-muted-foreground text-sm">
                                No goals markets available for this match.
                              </div>
                            )}
                          </TabsContent>

                          {/* Corners Markets - curated corner-related betting options */}
                          <TabsContent value="corners" className="mt-4 space-y-4">
                            {oddsLoading ? (
                              <div className="space-y-4">
                                <Skeleton className="h-24 w-full" />
                              </div>
                            ) : !hasRealOdds ? (
                              <div className="text-center py-8 text-muted-foreground">
                                <p className="text-sm">Corner markets will appear when odds are available.</p>
                              </div>
                            ) : categorizedMarkets.corners.length > 0 ? (
                              categorizedMarkets.corners.map((market, idx) => (
                                <Accordion key={idx} type="multiple" defaultValue={[`item-${idx}`]}>
                                  <AccordionItem value={`item-${idx}`}>
                                    <AccordionTrigger className="text-base font-medium" data-testid={`accordion-corners-${market.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                      {market.name}
                                    </AccordionTrigger>
                                    <AccordionContent>
                                      <div className="grid gap-2">
                                        {market.options.map((option, optIdx) => (
                                          <Button
                                            key={optIdx}
                                            variant="outline"
                                            className="w-full justify-between h-auto py-3"
                                            onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}
                                            data-testid={`button-bet-corners-${market.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                          >
                                            <span className="font-medium">{option.label}</span>
                                            <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                          </Button>
                                        ))}
                                      </div>
                                    </AccordionContent>
                                  </AccordionItem>
                                </Accordion>
                              ))
                            ) : (
                              <div className="text-center py-4 text-muted-foreground text-sm">
                                No corner markets available for this match.
                              </div>
                            )}
                          </TabsContent>

                          {/* Cards Markets - curated card-related betting options */}
                          <TabsContent value="cards" className="mt-4 space-y-4">
                            {oddsLoading ? (
                              <div className="space-y-4">
                                <Skeleton className="h-24 w-full" />
                              </div>
                            ) : !hasRealOdds ? (
                              <div className="text-center py-8 text-muted-foreground">
                                <p className="text-sm">Card markets will appear when odds are available.</p>
                              </div>
                            ) : categorizedMarkets.cards.length > 0 ? (
                              categorizedMarkets.cards.map((market, idx) => (
                                <Accordion key={idx} type="multiple" defaultValue={[`item-${idx}`]}>
                                  <AccordionItem value={`item-${idx}`}>
                                    <AccordionTrigger className="text-base font-medium" data-testid={`accordion-cards-${market.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                      {market.name}
                                    </AccordionTrigger>
                                    <AccordionContent>
                                      <div className="grid gap-2">
                                        {market.options.map((option, optIdx) => (
                                          <Button
                                            key={optIdx}
                                            variant="outline"
                                            className="w-full justify-between h-auto py-3"
                                            onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}
                                            data-testid={`button-bet-cards-${market.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                          >
                                            <span className="font-medium">{option.label}</span>
                                            <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                          </Button>
                                        ))}
                                      </div>
                                    </AccordionContent>
                                  </AccordionItem>
                                </Accordion>
                              ))
                            ) : (
                              <div className="text-center py-4 text-muted-foreground text-sm">
                                No card markets available for this match.
                              </div>
                            )}
                          </TabsContent>

                          {/* Other Markets - catch-all for uncategorized betting options */}
                          {categorizedMarkets.other.length > 0 && (
                            <TabsContent value="other" className="mt-4 space-y-4">
                              {categorizedMarkets.other.map((market, idx) => (
                                <Accordion 
                                  key={idx} 
                                  type="multiple" 
                                  defaultValue={market.options.length <= 10 ? [`item-${market.name}`] : []}
                                >
                                  {market.options.length > 20 ? (
                                    <MarketWithSearch
                                      market={market}
                                      fixture={selectedFixture}
                                      onSelect={handleOddsClick}
                                      testIdPrefix="other"
                                    />
                                  ) : (
                                    <AccordionItem value={`item-${market.name}`}>
                                      <AccordionTrigger className="text-base font-medium" data-testid={`accordion-other-${market.name.toLowerCase().replace(/\s+/g, '-')}`}>
                                        {market.name}
                                      </AccordionTrigger>
                                      <AccordionContent>
                                        <div className="grid gap-2">
                                          {market.options.map((option, optIdx) => (
                                            <Button
                                              key={optIdx}
                                              variant="outline"
                                              className="w-full justify-between h-auto py-3"
                                              onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}
                                              data-testid={`button-bet-other-${market.name.toLowerCase().replace(/\s+/g, '-')}-${optIdx}`}
                                            >
                                              <span className="font-medium">{option.label}</span>
                                              <span className="text-foreground font-semibold">{option.odds.toFixed(2)}</span>
                                            </Button>
                                          ))}
                                        </div>
                                      </AccordionContent>
                                    </AccordionItem>
                                  )}
                                </Accordion>
                              ))}
                            </TabsContent>
                          )}
                        </Tabs>
                      </div>
                    </div>
                  ) : (
                    /* Fixtures List View */
                    <div className="divide-y">
                      {fixturesLoading ? (
                        <div className="p-4 space-y-4">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <Skeleton key={i} className="h-20 w-full" />
                          ))}
                        </div>
                      ) : fixtures.length === 0 ? (
                        <div className="p-8 text-center text-muted-foreground">
                          <p>No upcoming fixtures found for this league.</p>
                          <p className="text-sm mt-2">Try selecting a different league.</p>
                        </div>
                      ) : (
                        /* Group fixtures by date */
                        Object.entries(
                          fixtures.reduce((acc, fixture) => {
                            if (!acc[fixture.date]) acc[fixture.date] = [];
                            acc[fixture.date].push(fixture);
                            return acc;
                          }, {} as Record<string, ApiFixture[]>)
                        ).map(([date, dateFixtures]) => (
                          <div key={date} className="space-y-2 md:space-y-3 p-2 md:p-4">
                            <h3 className="text-xs md:text-sm font-medium text-muted-foreground">{date}</h3>
                            
                            {dateFixtures.map((fixture) => (
                              <div 
                                key={fixture.id} 
                                className="pb-3"
                                data-testid={`fixture-${fixture.id}`}
                              >
                                <div className="flex items-start gap-2 md:gap-6">
                                  {/* Left side - Time and Teams */}
                                  <div className="flex-1 min-w-0 space-y-1 md:space-y-2">
                                    <div className="flex items-center gap-2 text-xs md:text-sm text-muted-foreground">
                                      <span>{fixture.time}</span>
                                    </div>
                                    
                                    {/* Home Team - Clickable */}
                                    <button
                                      onClick={() => handleFixtureClick(fixture)}
                                      className="flex items-center gap-1.5 md:gap-2 hover-elevate active-elevate-2 rounded-md p-1 -ml-1 w-full text-left"
                                      data-testid={`button-home-team-${fixture.id}`}
                                    >
                                      <Avatar className="h-5 w-5 md:h-6 md:w-6 shrink-0">
                                        <AvatarImage src={fixture.homeTeam.logo} alt={fixture.homeTeam.name} />
                                        <AvatarFallback className="text-[10px] md:text-xs">
                                          {fixture.homeTeam.abbr}
                                        </AvatarFallback>
                                      </Avatar>
                                      <span className="text-xs md:text-sm font-medium truncate">{fixture.homeTeam.name}</span>
                                    </button>
                                    
                                    {/* Away Team - Clickable */}
                                    <button
                                      onClick={() => handleFixtureClick(fixture)}
                                      className="flex items-center gap-1.5 md:gap-2 hover-elevate active-elevate-2 rounded-md p-1 -ml-1 w-full text-left"
                                      data-testid={`button-away-team-${fixture.id}`}
                                    >
                                      <Avatar className="h-5 w-5 md:h-6 md:w-6 shrink-0">
                                        <AvatarImage src={fixture.awayTeam.logo} alt={fixture.awayTeam.name} />
                                        <AvatarFallback className="text-[10px] md:text-xs">
                                          {fixture.awayTeam.abbr}
                                        </AvatarFallback>
                                      </Avatar>
                                      <span className="text-xs md:text-sm font-medium truncate">{fixture.awayTeam.name}</span>
                                    </button>
                                  </div>

                                  {/* Right side - Quick odds preview and view more button */}
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="text-xs md:text-sm"
                                      onClick={() => handleFixtureClick(fixture)}
                                      data-testid={`button-view-odds-${fixture.id}`}
                                    >
                                      View Odds
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ))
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
