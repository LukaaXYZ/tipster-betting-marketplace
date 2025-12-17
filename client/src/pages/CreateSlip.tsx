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
import { Plus, Trash2, ChevronUp, ChevronDown, ArrowLeft, Search, X, ShoppingCart, Loader2, ChevronRight } from "lucide-react";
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
    
    // Open mobile bet slip when adding a bet
    if (window.innerWidth < 768) {
      setIsMobileBetSlipOpen(true);
    }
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
    setShowConfirmDialog(false);
    setShowSuccessDialog(true);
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
    
    const cornerPatterns = ['corner', 'corners'];
    if (cornerPatterns.some(p => lowerName.includes(p))) return 'corners';
    
    const cardPatterns = ['card', 'cards', 'book', 'booking', 'red ', 'yellow', 'sent off', 'dismissal'];
    if (cardPatterns.some(p => lowerName.includes(p))) return 'cards';
    
    const goalPatterns = [
      'goal', 'goals', 'over', 'under', 'o u', 'total', 'score', 
      'ht ft', 'correct score', 'first half', 'second half', '1st half', '2nd half',
      'halftime', 'half time', 'exact', 'clean sheet', 'to score', 'scorer',
      'anytime', 'first goal', 'last goal', 'winning margin', 'goal line'
    ];
    if (goalPatterns.some(p => lowerName.includes(p))) return 'goals';
    
    const mainPatterns = [
      '1x2', 'fulltime', 'full time', 'match winner', 'match result', 
      'home draw away', 'home away', 'double chance', 'both team', 'btts',
      'draw no bet', 'dnb', 'handicap', 'asian handicap', 'ah ', 'eh ',
      'european handicap', 'win', 'result', 'moneyline', 'home or away',
      'to qualify', 'to win'
    ];
    if (mainPatterns.some(p => lowerName.includes(p))) return 'main';
    
    return 'other';
  };

  type MarketCategory = 'main' | 'goals' | 'corners' | 'cards' | 'other';
  type FormattedMarket = { 
    name: string; 
    options: Array<{ label: string; odds: number; selection: string; bookmaker: string }>;
    totalCount?: number;
  };

  const MAX_OUTCOMES = 60;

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
        options: allOptions.slice(0, MAX_OUTCOMES),
        totalCount: allOptions.length > MAX_OUTCOMES ? allOptions.length : undefined
      };

      result[category].push(formattedMarket);
    });

    return result;
  };

  const categorizedMarkets = getCategorizedMarkets(matchOdds);
  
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
    : allMarkets;

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      
      <main className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Sports & Leagues (Desktop only) */}
        <aside className="hidden md:block w-56 border-r bg-card overflow-y-auto">
          <div className="p-3">
            <h3 className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Top Sports</h3>
            
            <Accordion type="single" defaultValue="soccer" collapsible className="space-y-1">
              {/* Soccer with leagues dropdown */}
              <AccordionItem value="soccer" className="border-none">
                <AccordionTrigger className="py-2 px-2 hover:no-underline rounded-md hover-elevate [&[data-state=open]]:bg-accent">
                  <div className="flex items-center gap-2">
                    <GiSoccerBall className="h-4 w-4" />
                    <span className="font-medium text-sm">Soccer</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-0 pt-1">
                  {leaguesLoading ? (
                    <div className="space-y-1 pl-6">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-7 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-0.5 pl-6">
                      {leagues.map((league) => (
                        <button 
                          key={league.id}
                          className={`w-full text-left py-1.5 px-2 rounded-md text-sm hover-elevate active-elevate-2 ${selectedLeagueId === league.id.toString() ? 'bg-accent font-medium' : 'text-muted-foreground'}`}
                          onClick={() => {
                            setSelectedLeagueId(league.id.toString());
                            setSelectedFixture(null);
                          }}
                          data-testid={`button-league-${league.id}`}
                        >
                          {league.name}
                        </button>
                      ))}
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>

              {/* Tennis */}
              <AccordionItem value="tennis" className="border-none">
                <AccordionTrigger className="py-2 px-2 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-2">
                    <GiTennisBall className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm text-muted-foreground">Tennis</span>
                  </div>
                </AccordionTrigger>
              </AccordionItem>

              {/* Basketball */}
              <AccordionItem value="basketball" className="border-none">
                <AccordionTrigger className="py-2 px-2 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-2">
                    <GiBasketballBall className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm text-muted-foreground">Basketball</span>
                  </div>
                </AccordionTrigger>
              </AccordionItem>

              {/* Baseball */}
              <AccordionItem value="baseball" className="border-none">
                <AccordionTrigger className="py-2 px-2 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-2">
                    <GiBaseballBat className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm text-muted-foreground">Baseball</span>
                  </div>
                </AccordionTrigger>
              </AccordionItem>

              {/* American Football */}
              <AccordionItem value="american-football" className="border-none">
                <AccordionTrigger className="py-2 px-2 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-2">
                    <GiAmericanFootballBall className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm text-muted-foreground">American Football</span>
                  </div>
                </AccordionTrigger>
              </AccordionItem>

              {/* Ice Hockey */}
              <AccordionItem value="ice-hockey" className="border-none">
                <AccordionTrigger className="py-2 px-2 hover:no-underline rounded-md hover-elevate">
                  <div className="flex items-center gap-2">
                    <GiHockey className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm text-muted-foreground">Ice Hockey</span>
                  </div>
                </AccordionTrigger>
              </AccordionItem>
            </Accordion>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex overflow-hidden">
          <div className={`flex-1 overflow-y-auto transition-all duration-300 ${legs.length > 0 ? 'md:pr-4' : ''}`}>
            <div className="container mx-auto px-2 md:px-6 py-3 md:py-8">
              <div className="max-w-4xl mx-auto space-y-3 md:space-y-6">
                {/* Mobile League Selector */}
                <div className="md:hidden -mx-2">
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

                {/* League Card with Fixtures */}
                <Card>
                  <CardContent className="p-0">
                    {/* League Header */}
                    <div className="flex items-center justify-between p-3 md:p-4 border-b">
                      {selectedFixture && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleBackToList}
                          data-testid="button-back-to-list"
                          className="mr-2"
                        >
                          <ArrowLeft className="h-4 w-4 mr-1" />
                          <span className="text-sm">Back</span>
                        </Button>
                      )}
                      <h2 className="text-base md:text-xl font-semibold">{selectedLeague?.name || 'Select a League'}</h2>
                    </div>

                    {/* Detailed Match View (when fixture selected) */}
                    {selectedFixture ? (
                      <div className="p-4">
                        {/* Match Header */}
                        <div className="mb-6">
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

                            {/* Main Markets Tab */}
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
                                  </div>
                                </div>
                              ) : mainMarketsToShow.length > 0 ? (
                                mainMarketsToShow.map((market, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={[`item-${idx}`]}>
                                    <AccordionItem value={`item-${idx}`}>
                                      <AccordionTrigger className="text-base font-medium">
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
                                  No main markets available.
                                </div>
                              )}
                            </TabsContent>

                            {/* Goals Markets Tab */}
                            <TabsContent value="goals" className="mt-4 space-y-4">
                              {oddsLoading ? (
                                <Skeleton className="h-24 w-full" />
                              ) : categorizedMarkets.goals.length > 0 ? (
                                categorizedMarkets.goals.map((market, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={market.options.length <= 10 ? [`item-${market.name}`] : []}>
                                    {market.options.length > 20 ? (
                                      <MarketWithSearch market={market} fixture={selectedFixture} onSelect={handleOddsClick} testIdPrefix="goals" />
                                    ) : (
                                      <AccordionItem value={`item-${market.name}`}>
                                        <AccordionTrigger className="text-base font-medium">{market.name}</AccordionTrigger>
                                        <AccordionContent>
                                          <div className="grid gap-2">
                                            {market.options.map((option, optIdx) => (
                                              <Button key={optIdx} variant="outline" className="w-full justify-between h-auto py-3" onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}>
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
                                <div className="text-center py-4 text-muted-foreground text-sm">No goals markets available.</div>
                              )}
                            </TabsContent>

                            {/* Corners Tab */}
                            <TabsContent value="corners" className="mt-4 space-y-4">
                              {categorizedMarkets.corners.length > 0 ? (
                                categorizedMarkets.corners.map((market, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={[`item-${market.name}`]}>
                                    <AccordionItem value={`item-${market.name}`}>
                                      <AccordionTrigger className="text-base font-medium">{market.name}</AccordionTrigger>
                                      <AccordionContent>
                                        <div className="grid gap-2">
                                          {market.options.map((option, optIdx) => (
                                            <Button key={optIdx} variant="outline" className="w-full justify-between h-auto py-3" onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}>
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
                                <div className="text-center py-4 text-muted-foreground text-sm">No corner markets available.</div>
                              )}
                            </TabsContent>

                            {/* Cards Tab */}
                            <TabsContent value="cards" className="mt-4 space-y-4">
                              {categorizedMarkets.cards.length > 0 ? (
                                categorizedMarkets.cards.map((market, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={[`item-${market.name}`]}>
                                    <AccordionItem value={`item-${market.name}`}>
                                      <AccordionTrigger className="text-base font-medium">{market.name}</AccordionTrigger>
                                      <AccordionContent>
                                        <div className="grid gap-2">
                                          {market.options.map((option, optIdx) => (
                                            <Button key={optIdx} variant="outline" className="w-full justify-between h-auto py-3" onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}>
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
                                <div className="text-center py-4 text-muted-foreground text-sm">No card markets available.</div>
                              )}
                            </TabsContent>

                            {/* Other Tab */}
                            {categorizedMarkets.other.length > 0 && (
                              <TabsContent value="other" className="mt-4 space-y-4">
                                {categorizedMarkets.other.map((market, idx) => (
                                  <Accordion key={idx} type="multiple" defaultValue={market.options.length <= 10 ? [`item-${market.name}`] : []}>
                                    {market.options.length > 20 ? (
                                      <MarketWithSearch market={market} fixture={selectedFixture} onSelect={handleOddsClick} testIdPrefix="other" />
                                    ) : (
                                      <AccordionItem value={`item-${market.name}`}>
                                        <AccordionTrigger className="text-base font-medium">{market.name}</AccordionTrigger>
                                        <AccordionContent>
                                          <div className="grid gap-2">
                                            {market.options.map((option, optIdx) => (
                                              <Button key={optIdx} variant="outline" className="w-full justify-between h-auto py-3" onClick={() => handleOddsClick(selectedFixture, option.selection, option.odds, option.label)}>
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
                      /* Fixtures List View with inline 1x2 odds */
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
                            <div key={date} className="py-3 px-3 md:px-4">
                              <h3 className="text-xs font-medium text-muted-foreground mb-3">{date}</h3>
                              
                              <div className="space-y-3">
                                {dateFixtures.map((fixture) => (
                                  <FixtureRow 
                                    key={fixture.id} 
                                    fixture={fixture} 
                                    onOddsClick={handleOddsClick}
                                    onViewMore={() => handleFixtureClick(fixture)}
                                  />
                                ))}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
                
                <Footer />
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar - Bet Slip (Desktop only) */}
        {legs.length > 0 && (
          <aside className="hidden md:flex w-80 border-l bg-card flex-col h-full">
            <div className="border-b bg-card p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold">Bet Slip</h2>
                  <Badge variant="secondary" className="text-xs">{legs.length}</Badge>
                </div>
                <Button variant="ghost" size="icon" onClick={clearAllLegs} className="h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <div className="space-y-3">
                {legs.map((leg) => (
                  <Card key={leg.id}>
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between mb-2">
                        <span className="text-xs text-muted-foreground">{leg.event}</span>
                        <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => removeLeg(leg.id)}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{leg.selection}</span>
                        <span className="text-sm font-semibold">{leg.odds.toFixed(2)}</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <div className="border-t bg-card p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Combined Odds</span>
                <span className="text-lg font-bold">{calculateCombinedOdds().toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Price</span>
                <span className="text-lg font-bold">${price} USDC</span>
              </div>
              <Button className="w-full" size="lg" onClick={handleListSlip} disabled={legs.length === 0}>
                List Bet Slip
              </Button>
            </div>
          </aside>
        )}

        {/* Mobile Floating Bet Slip Button */}
        {legs.length > 0 && (
          <div className="md:hidden fixed bottom-4 right-4 z-50">
            <Button
              size="lg"
              className="rounded-full shadow-lg h-14 w-14"
              onClick={() => setIsMobileBetSlipOpen(true)}
            >
              <ShoppingCart className="h-5 w-5" />
              <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                {legs.length}
              </Badge>
            </Button>
          </div>
        )}

        {/* Mobile Bet Slip Sheet */}
        <Sheet open={isMobileBetSlipOpen} onOpenChange={setIsMobileBetSlipOpen}>
          <SheetContent side="bottom" className="h-[80vh]">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                Bet Slip <Badge variant="secondary">{legs.length}</Badge>
              </SheetTitle>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {legs.map((leg) => (
                <Card key={leg.id}>
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between mb-2">
                      <span className="text-xs text-muted-foreground">{leg.event}</span>
                      <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => removeLeg(leg.id)}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{leg.selection}</span>
                      <span className="text-sm font-semibold">{leg.odds.toFixed(2)}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Combined Odds</span>
                <span className="text-lg font-bold">{calculateCombinedOdds().toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Price</span>
                <span className="text-lg font-bold">${price} USDC</span>
              </div>
              <Button className="w-full" size="lg" onClick={handleListSlip}>List Bet Slip</Button>
            </div>
          </SheetContent>
        </Sheet>
      </main>

      {/* Confirm Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>List Your Bet Slip</DialogTitle>
            <DialogDescription>
              You're about to list your bet slip for ${price} USDC. Buyers will only pay if your predictions win.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              {legs.length} selection{legs.length > 1 ? 's' : ''} at combined odds of {calculateCombinedOdds().toFixed(2)}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>Cancel</Button>
            <Button onClick={confirmListSlip}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Success Dialog */}
      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bet Slip Listed!</DialogTitle>
            <DialogDescription>
              Your bet slip is now available in the marketplace. You'll earn when buyers purchase and your predictions win.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSuccessDialog(false)}>Create Another</Button>
            <Button onClick={goToMySlips}>View My Slips</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Fixture Row Component with inline 1x2 odds
function FixtureRow({ 
  fixture, 
  onOddsClick, 
  onViewMore 
}: { 
  fixture: ApiFixture; 
  onOddsClick: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  onViewMore: () => void;
}) {
  // Fetch 1x2 odds for this fixture
  const { data: oddsData } = useQuery<{ odds: { matchId: string; markets: { name: string; outcomes: { label: string; odds: number }[] }[] } }>({
    queryKey: ['basicOdds', fixture.id],
    queryFn: async () => {
      const res = await fetch(`/api/sports/odds/${fixture.id}`);
      if (!res.ok) return { odds: { matchId: fixture.id, markets: [] } };
      return res.json();
    },
    staleTime: 60000, // 1 minute
  });

  // Extract 1x2 odds (Match Result market)
  const matchResultMarket = oddsData?.odds?.markets?.find(m => 
    m.name.toLowerCase().includes('match result') || 
    m.name.toLowerCase().includes('match winner') ||
    m.name === 'Match Result' ||
    m.name === '1X2'
  );

  const homeOdds = matchResultMarket?.outcomes?.find(o => 
    o.label.toLowerCase().includes('home') || o.label === '1'
  );
  const drawOdds = matchResultMarket?.outcomes?.find(o => 
    o.label.toLowerCase().includes('draw') || o.label.toLowerCase() === 'x'
  );
  const awayOdds = matchResultMarket?.outcomes?.find(o => 
    o.label.toLowerCase().includes('away') || o.label === '2'
  );

  // Count total markets for "+N" button
  const totalMarkets = oddsData?.odds?.markets?.length || 0;

  return (
    <div className="flex items-center gap-2 md:gap-4" data-testid={`fixture-${fixture.id}`}>
      {/* Teams Column */}
      <div className="flex-1 min-w-0">
        <div className="text-xs text-muted-foreground mb-1">{fixture.time}</div>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Avatar className="h-5 w-5 shrink-0">
              <AvatarImage src={fixture.homeTeam.logo} alt={fixture.homeTeam.name} />
              <AvatarFallback className="text-[8px]">{fixture.homeTeam.abbr}</AvatarFallback>
            </Avatar>
            <span className="text-sm truncate">{fixture.homeTeam.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <Avatar className="h-5 w-5 shrink-0">
              <AvatarImage src={fixture.awayTeam.logo} alt={fixture.awayTeam.name} />
              <AvatarFallback className="text-[8px]">{fixture.awayTeam.abbr}</AvatarFallback>
            </Avatar>
            <span className="text-sm truncate">{fixture.awayTeam.name}</span>
          </div>
        </div>
      </div>

      {/* 1x2 Odds Column */}
      <div className="flex items-center gap-1">
        {matchResultMarket ? (
          <>
            <div className="text-center">
              <div className="text-[10px] text-muted-foreground mb-0.5">1x2</div>
              <div className="flex gap-1">
                {/* Home Button */}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-12 w-14 flex flex-col p-1"
                  onClick={() => homeOdds && onOddsClick(fixture, `${fixture.homeTeam.name} to win`, homeOdds.odds, fixture.homeTeam.abbr)}
                  disabled={!homeOdds}
                  data-testid={`button-odds-home-${fixture.id}`}
                >
                  <span className="text-[10px] text-muted-foreground">{fixture.homeTeam.abbr}</span>
                  <span className="text-sm font-semibold">{homeOdds?.odds?.toFixed(2) || '-'}</span>
                </Button>
                
                {/* Draw Button */}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-12 w-14 flex flex-col p-1"
                  onClick={() => drawOdds && onOddsClick(fixture, 'Draw', drawOdds.odds, 'Draw')}
                  disabled={!drawOdds}
                  data-testid={`button-odds-draw-${fixture.id}`}
                >
                  <span className="text-[10px] text-muted-foreground">Draw</span>
                  <span className="text-sm font-semibold">{drawOdds?.odds?.toFixed(2) || '-'}</span>
                </Button>
                
                {/* Away Button */}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-12 w-14 flex flex-col p-1"
                  onClick={() => awayOdds && onOddsClick(fixture, `${fixture.awayTeam.name} to win`, awayOdds.odds, fixture.awayTeam.abbr)}
                  disabled={!awayOdds}
                  data-testid={`button-odds-away-${fixture.id}`}
                >
                  <span className="text-[10px] text-muted-foreground">{fixture.awayTeam.abbr}</span>
                  <span className="text-sm font-semibold">{awayOdds?.odds?.toFixed(2) || '-'}</span>
                </Button>
              </div>
            </div>
            
            {/* More Markets Button */}
            {totalMarkets > 1 && (
              <Button
                variant="secondary"
                size="sm"
                className="h-12 w-10 flex flex-col p-1"
                onClick={onViewMore}
                data-testid={`button-more-odds-${fixture.id}`}
              >
                <span className="text-xs font-medium">+{totalMarkets - 1}</span>
              </Button>
            )}
          </>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={onViewMore}
            data-testid={`button-view-odds-${fixture.id}`}
          >
            View Odds
          </Button>
        )}
      </div>
    </div>
  );
}
