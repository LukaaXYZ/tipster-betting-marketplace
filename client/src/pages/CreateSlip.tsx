import { useState, useEffect, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { BetLeg as SchemaBetLeg } from "@shared/schema";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { AuthModal } from "@/components/AuthModal";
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
import { Plus, Trash2, ChevronUp, ChevronDown, ArrowLeft, Search, X, ShoppingCart, Loader2, CheckCircle2, Send } from "lucide-react";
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
  utcTimestamp?: string;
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

function formatLocalDate(utcTimestamp?: string, fallbackDate?: string): string {
  if (utcTimestamp) {
    const date = new Date(utcTimestamp);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }
  return fallbackDate || '';
}

function formatLocalTime(utcTimestamp?: string, fallbackTime?: string): string {
  if (utcTimestamp) {
    const date = new Date(utcTimestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }
  return fallbackTime || '';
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
  fixtureId: string;
  event: string;
  selection: string;
  odds: number;
  market?: string;
  startTime?: string;
}

// Basketball league logo mapping (AllSportsAPI basketball doesn't return logos)
const BASKETBALL_LEAGUE_LOGOS: Record<string, string> = {
  'nba': 'https://upload.wikimedia.org/wikipedia/en/thumb/0/03/National_Basketball_Association_logo.svg/105px-National_Basketball_Association_logo.svg.png',
  'euroleague': 'https://brandcenter.euroleague.net/uploads/2/brand_center_web/492/99//2025-10-01-16-35-9728.jpg',
  'liga acb': 'https://images.seeklogo.com/logo-png/0/1/acb-logo-png_seeklogo-2398.png',
  'acb': 'https://images.seeklogo.com/logo-png/0/1/acb-logo-png_seeklogo-2398.png',
  'basketball champions league': 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/Basketball_Champions_League_Logo.svg/200px-Basketball_Champions_League_Logo.svg.png',
  'fiba europe cup': 'https://upload.wikimedia.org/wikipedia/en/thumb/7/78/FIBA_Europe_Cup_logo.svg/250px-FIBA_Europe_Cup_logo.svg.png',
};

function getBasketballLeagueLogo(leagueName: string): string | undefined {
  const normalizedName = leagueName.toLowerCase().trim();
  return BASKETBALL_LEAGUE_LOGOS[normalizedName];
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

// Type for market option
type MarketOption = { label: string; odds: number; selection: string; bookmaker: string };
type FormattedMarketType = { name: string; options: MarketOption[]; totalCount?: number };

// Stake.com-style row-based goalscorer display (left-to-right, then next row)
function GoalscorerDisplay({ 
  market, 
  fixture,
  onSelect,
  selectedLegs = []
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: any, selection: string, odds: number, label: string) => void;
  selectedLegs?: BetLeg[];
}) {
  const sortedOutcomes = useMemo(() => {
    const copy = [...market.options];
    copy.sort((a, b) => {
      const oddsA = parseFloat(String(a.odds));
      const oddsB = parseFloat(String(b.odds));
      if (isNaN(oddsA)) return 1;
      if (isNaN(oddsB)) return -1;
      return oddsA - oddsB;
    });
    return copy;
  }, [market.options]);
  
  const rows = useMemo(() => {
    const result: MarketOption[][] = [];
    for (let i = 0; i < sortedOutcomes.length; i += 3) {
      result.push(sortedOutcomes.slice(i, Math.min(i + 3, sortedOutcomes.length)));
    }
    return result;
  }, [sortedOutcomes]);
  
  return (
    <div className="space-y-2">
      {rows.map((row, rowIdx) => (
        <div key={rowIdx} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {row.map((outcome, idx) => {
            const isSelected = isOptionSelected(selectedLegs, fixture, outcome.label);
            return (
              <Button
                key={`${rowIdx}-${idx}-${outcome.label}`}
                variant="outline"
                className={`w-full ${getOddsButtonClasses(isSelected)}`}
                onClick={() => onSelect(fixture, outcome.selection || outcome.label, outcome.odds, outcome.label)}
                data-testid={`button-goalscorer-${rowIdx}-${idx}`}
              >
                <span className={`text-sm font-medium truncate mr-2 ${isSelected ? 'text-primary-foreground' : ''}`}>{outcome.label}</span>
                <span className={`text-sm font-bold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{parseFloat(String(outcome.odds)).toFixed(2)}</span>
              </Button>
            );
          })}
          {row.length < 3 && Array(3 - row.length).fill(0).map((_, i) => (
            <div key={`empty-${i}`} className="hidden md:block" />
          ))}
        </div>
      ))}
    </div>
  );
}

// Helper to check if market is a goalscorer market
function isGoalscorerMarket(marketName: string): boolean {
  const lower = marketName.toLowerCase();
  return lower.includes('anytime goal') || 
         lower.includes('first goal scorer') || 
         lower.includes('last goal scorer');
}

// Goals Market Type Detection
type GoalsMarketType = 
  | 'asian-total' // Asian Total (Over/Under with lines)
  | 'first-half-asian-total' // 1st Half Asian Total
  | 'total-goals' // Over/Under 
  | 'btts' // Both Teams to Score
  | 'btts-first-half' // 1st Half Both Teams to Score
  | 'btts-second-half' // 2nd Half Both Teams to Score
  | 'btts-halves' // 1st/2nd Half Both Teams to Score combined
  | 'first-half-exact-goals' // 1st Half Exact Goals (0, 1, 2, 3+)
  | 'second-half-exact-goals' // 2nd Half Exact Goals (0, 1, 2+)
  | 'highest-scoring-half' // Highest Scoring Half (1st Half, 2nd Half, Equal)
  | 'clean-sheet-home' // Home Team Clean Sheet (Yes/No)
  | 'clean-sheet-away' // Away Team Clean Sheet (Yes/No)
  | 'home-exact-goals' // Home Team Exact Goals (0, 1, 2, 3+)
  | 'away-exact-goals' // Away Team Exact Goals (0, 1, 2, 3+)
  | 'winning-margin' // Winning Margin (Home by 1/2/3+, Away by 1/2/3+, Draw)
  | 'home-odd-even' // Home Team Odd/Even
  | 'away-odd-even' // Away Team Odd/Even
  | 'home-score-both-halves' // Home Team to Score in Both Halves
  | 'away-score-both-halves' // Away Team to Score in Both Halves
  | 'first-goal' // First Goal / First Team to Score
  | 'last-goal' // Last Goal / Last Team to Score
  | 'exact-goals' // Exact total goals
  | 'odd-even' // Odd/Even goals
  | 'btts-over' // BTTS + Over 2.5
  | 'total-btts' // Total & Both Teams to Score (combined market)
  | 'first-half-goals' // First Half Over/Under
  | 'second-half-goals' // Second Half Over/Under
  | 'team-total' // Home/Away team totals
  | 'result-total' // 1x2 & Total (Match Result + Over/Under combined)
  | 'exact-team-goals' // Exact goals per team
  | 'correct-score' // Correct score
  | 'goals-both-halves' // Goals in both halves
  | 'race-to-goals' // Race to X goals
  | 'goal-bands' // Goal ranges
  | 'clean-sheet' // Clean sheet
  | 'goalscorer' // Any goalscorer market
  | 'generic'; // Fallback

function classifyGoalsMarket(marketName: string): GoalsMarketType {
  const lower = marketName.toLowerCase();
  
  // 1x2 & Total / Result & Total - combined match result + over/under (check early)
  if (/1x2\s*[&+]\s*total|result\s*[&\/]\s*total|match.*total\s*goals|total.*match\s*result/i.test(lower)) return 'result-total';
  // First Half Asian Total - must be checked before general asian-total
  if (/(1st|first)\s*half\s*-?\s*asian\s*total|asian\s*(total|over|under)\s*(1st|first)\s*half/i.test(lower)) return 'first-half-asian-total';
  // Asian Total must be checked before total-goals (more specific)
  if (/asian\s*total|asian\s*(over|under)|total\s*goals?\s*asian/i.test(lower)) return 'asian-total';
  if (isGoalscorerMarket(marketName)) return 'goalscorer';
  if (/correct\s*score/i.test(lower)) return 'correct-score';
  if (/clean\s*sheet/i.test(lower)) return 'clean-sheet';
  if (/race\s*to\s*\d/i.test(lower)) return 'race-to-goals';
  if (/goal\s*(band|range)|(\d+-\d+)\s*goals/i.test(lower)) return 'goal-bands';
  if (/goals?\s*(in\s*)?both\s*halv/i.test(lower)) return 'goals-both-halves';
  if (/both\s*teams?\s*.*over\s*2\.5|btts.*over|over.*btts/i.test(lower)) return 'btts-over';
  // Total & BTTS - combined Over/Under + Both Teams to Score (check before standalone btts)
  if (/total\s*[&+\/]\s*(both\s*teams?|btts)|(both\s*teams?|btts)\s*[&+\/]\s*total|goals?\s*[&+\/]\s*(both\s*teams?|btts)/i.test(lower)) return 'total-btts';
  // 1st/2nd Half Both Teams to Score combined (check before individual half BTTS)
  if (/(1st|first)\s*\/?\s*(2nd|second)\s*half.*(both\s*teams?|btts)|half.*(both\s*teams?).*half/i.test(lower)) return 'btts-halves';
  // 1st Half Both Teams to Score
  if (/(1st|first)\s*half.*(both\s*teams?|btts)|(both\s*teams?|btts).*(1st|first)\s*half/i.test(lower)) return 'btts-first-half';
  // 2nd Half Both Teams to Score
  if (/(2nd|second)\s*half.*(both\s*teams?|btts)|(both\s*teams?|btts).*(2nd|second)\s*half/i.test(lower)) return 'btts-second-half';
  if (/both\s*teams?\s*to\s*score|btts/i.test(lower)) return 'btts';
  // 1st Half Exact Goals
  if (/(1st|first)\s*half\s*exact\s*goals/i.test(lower)) return 'first-half-exact-goals';
  // 2nd Half Exact Goals
  if (/(2nd|second)\s*half\s*exact\s*goals/i.test(lower)) return 'second-half-exact-goals';
  // Highest Scoring Half
  if (/highest\s*scoring\s*half/i.test(lower)) return 'highest-scoring-half';
  // Clean Sheet - Home
  if (/clean\s*sheet.*home|home.*clean\s*sheet/i.test(lower)) return 'clean-sheet-home';
  // Clean Sheet - Away
  if (/clean\s*sheet.*away|away.*clean\s*sheet/i.test(lower)) return 'clean-sheet-away';
  // Home Team Exact Goals
  if (/home\s*team\s*exact\s*goals/i.test(lower)) return 'home-exact-goals';
  // Away Team Exact Goals
  if (/away\s*team\s*exact\s*goals/i.test(lower)) return 'away-exact-goals';
  // Winning Margin
  if (/winning\s*margin/i.test(lower)) return 'winning-margin';
  // Home Odd/Even
  if (/home\s*odd.*even/i.test(lower)) return 'home-odd-even';
  // Away Odd/Even
  if (/away\s*odd.*even/i.test(lower)) return 'away-odd-even';
  // Home Team to Score in Both Halves
  if (/home.*score.*both\s*halves|home\s*team.*score.*both/i.test(lower)) return 'home-score-both-halves';
  // Away Team to Score in Both Halves
  if (/away.*score.*both\s*halves|away\s*team.*score.*both/i.test(lower)) return 'away-score-both-halves';
  // First Goal / First Team to Score
  if (/first\s*(goal|team\s*to\s*score)|1st\s*goal/i.test(lower)) return 'first-goal';
  // Last Goal / Last Team to Score
  if (/last\s*(goal|team\s*to\s*score)/i.test(lower)) return 'last-goal';
  if (/odd\s*(\/|or)?\s*even|even\s*(\/|or)?\s*odd/i.test(lower)) return 'odd-even';
  if (/exact\s*goals?|total\s*goals?\s*exact|goals?\s*exact/i.test(lower)) return 'exact-goals';
  if (/(home|away)\s*(team)?\s*exact\s*goals?|exact\s*goals?\s*(home|away)/i.test(lower)) return 'exact-team-goals';
  // Team Total - only match exact "Home Team Total" or "Away Team Total", NOT half-specific or other variants
  // Must NOT contain "1st half", "2nd half", "(1st Half)", "(2nd Half)", "Cards", etc.
  if (/^(home|away)\s*team\s*total$/i.test(lower)) return 'team-total';
  if (/first\s*half\s*(goals?|over|under)|1st\s*half\s*(goals?|over|under)|half\s*1\s*(goals?|over|under)/i.test(lower)) return 'first-half-goals';
  if (/second\s*half\s*(goals?|over|under)|2nd\s*half\s*(goals?|over|under)|half\s*2\s*(goals?|over|under)/i.test(lower)) return 'second-half-goals';
  if (/(total\s*goals?|goals?\s*over|over\s*under|o\s*\/?\s*u)/i.test(lower)) return 'total-goals';
  
  return 'generic';
}

// Goals Market Display Names
function getGoalsMarketDisplayName(marketName: string, fixture?: ApiFixture): string {
  const type = classifyGoalsMarket(marketName);
  switch (type) {
    case 'asian-total': return 'Asian Total';
    case 'first-half-asian-total': return '1st Half - Asian Total';
    case 'total-goals': return 'Total Goals Over/Under';
    case 'btts': return 'Both Teams to Score';
    case 'btts-first-half': return '1st Half - Both Teams to Score';
    case 'btts-second-half': return '2nd Half - Both Teams to Score';
    case 'btts-halves': return '1st/2nd Half Both Teams to Score';
    case 'first-half-exact-goals': return '1st Half - Exact Goals';
    case 'second-half-exact-goals': return '2nd Half - Exact Goals';
    case 'highest-scoring-half': return 'Highest Scoring Half';
    case 'clean-sheet-home': return `${fixture?.homeTeam?.name || 'Home'} Clean Sheet`;
    case 'clean-sheet-away': return `${fixture?.awayTeam?.name || 'Away'} Clean Sheet`;
    case 'home-exact-goals': return `${fixture?.homeTeam?.name || 'Home'} Exact Goals`;
    case 'away-exact-goals': return `${fixture?.awayTeam?.name || 'Away'} Exact Goals`;
    case 'winning-margin': return 'Winning Margin';
    case 'home-odd-even': return `${fixture?.homeTeam?.name || 'Home'} Odd/Even`;
    case 'away-odd-even': return `${fixture?.awayTeam?.name || 'Away'} Odd/Even`;
    case 'home-score-both-halves': return `${fixture?.homeTeam?.name || 'Home'} to Score in Both Halves`;
    case 'away-score-both-halves': return `${fixture?.awayTeam?.name || 'Away'} to Score in Both Halves`;
    case 'first-goal': return '1st Goal';
    case 'last-goal': return 'Last Goal';
    case 'exact-goals': return 'Exact Goals';
    case 'odd-even': return 'Odd/Even Goals';
    case 'btts-over': return 'BTTS & Over 2.5';
    case 'total-btts': return 'Total & Both Teams to Score';
    case 'first-half-goals': return 'First Half Goals';
    case 'second-half-goals': return 'Second Half Goals';
    case 'team-total': return 'Team Total Goals';
    case 'result-total': return '1x2 & Total';
    case 'exact-team-goals': return 'Exact Team Goals';
    case 'correct-score': return 'Correct Score';
    case 'goals-both-halves': return 'Goals in Both Halves';
    case 'race-to-goals': return 'Race to X Goals';
    case 'goal-bands': return 'Goal Bands';
    case 'clean-sheet': return 'Clean Sheet';
    case 'goalscorer': return marketName;
    default: return marketName;
  }
}

// Team Total Card - Stake.com style individual team total with Table/All toggle
function TeamTotalCard({
  teamName,
  options,
  fixture,
  onSelect,
  testIdPrefix,
  viewMode = 'table',
  selectedLegs = []
}: {
  teamName: string;
  options: MarketOption[];
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  testIdPrefix: string;
  viewMode?: 'table' | 'all';
  selectedLegs?: BetLeg[];
}) {
  
  // Parse Over/Under options with line values
  const overOptions = options.filter(o => /over|o\s*\d/i.test(o.label));
  const underOptions = options.filter(o => /under|u\s*\d/i.test(o.label));
  
  const lineMap = new Map<string, { over?: MarketOption; under?: MarketOption }>();
  
  overOptions.forEach(opt => {
    const match = opt.label.match(/[\d.]+/);
    if (match) {
      const line = match[0];
      if (!lineMap.has(line)) lineMap.set(line, {});
      lineMap.get(line)!.over = opt;
    }
  });
  
  underOptions.forEach(opt => {
    const match = opt.label.match(/[\d.]+/);
    if (match) {
      const line = match[0];
      if (!lineMap.has(line)) lineMap.set(line, {});
      lineMap.get(line)!.under = opt;
    }
  });
  
  // Sort by line value - only show lines where BOTH Over AND Under are available (like Stake)
  // Also limit to reasonable range (up to 5 lines max, like Stake's style)
  const sortedLines = Array.from(lineMap.entries())
    .filter(([_, pair]) => pair.over && pair.under) // Only complete pairs
    .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
    .slice(0, 5); // Limit to 5 lines like Stake
  
  // Build flat list for "All" view (Over before Under for each line)
  const allOptions: MarketOption[] = [];
  sortedLines.forEach(([_, pair]) => {
    if (pair.over) allOptions.push(pair.over);
    if (pair.under) allOptions.push(pair.under);
  });
  
  return (
    <div>
        {viewMode === 'table' ? (
          <div className="space-y-2">
            {/* Column headers */}
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center text-xs text-muted-foreground font-medium py-1">Over</div>
              <div className="text-center text-xs text-muted-foreground font-medium py-1">Under</div>
            </div>
            {/* Line rows */}
            {sortedLines.map(([line, pair], idx) => {
              const isOverSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
              const isUnderSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
              return (
                <div key={line} className="grid grid-cols-2 gap-3">
                  {pair.over ? (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(isOverSelected)}
                      onClick={() => onSelect(fixture, pair.over!.selection, pair.over!.odds, pair.over!.label)}
                      data-testid={`button-${testIdPrefix}-over-${idx}`}
                    >
                      <span className={`font-medium ${isOverSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                      <span className={`font-semibold ${isOverSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over.odds.toFixed(2)}</span>
                    </Button>
                  ) : <div />}
                  {pair.under ? (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(isUnderSelected)}
                      onClick={() => onSelect(fixture, pair.under!.selection, pair.under!.odds, pair.under!.label)}
                      data-testid={`button-${testIdPrefix}-under-${idx}`}
                    >
                      <span className={`font-medium ${isUnderSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                      <span className={`font-semibold ${isUnderSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under.odds.toFixed(2)}</span>
                    </Button>
                  ) : <div />}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {allOptions.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-${testIdPrefix}-all-${idx}`}
                >
                  <span className={`font-medium text-sm truncate ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ml-1 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        )}
    </div>
  );
}

// Helper to check if a bet option is selected
function isOptionSelected(legs: BetLeg[], fixture: ApiFixture, selection: string): boolean {
  const eventName = `${fixture.homeTeam.name} vs ${fixture.awayTeam.name}`;
  return legs.some(leg => leg.event === eventName && leg.selection === selection);
}

// Get button classes based on selection state
function getOddsButtonClasses(isSelected: boolean): string {
  if (isSelected) {
    return "justify-between h-auto py-3 px-3 bg-primary hover:bg-primary/90 border-primary text-primary-foreground";
  }
  return "justify-between h-auto py-3 px-3 bg-muted hover:bg-muted/80 border-border";
}

// Goals Market Renderer - Stake.com style layouts for each market type
function GoalsMarketRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs = []
}: { 
  market: FormattedMarketType; 
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs?: BetLeg[];
}) {
  const [overUnderView, setOverUnderView] = useState<'table' | 'all'>('table');
  const [scoreSearch, setScoreSearch] = useState(''); // For correct-score search
  const marketType = classifyGoalsMarket(market.name);
  
  // For team-total, use actual team name + "Total" instead of generic "Team Total Goals"
  let displayName = getGoalsMarketDisplayName(market.name, fixture);
  if (marketType === 'team-total') {
    const isHomeTeamTotal = /home/i.test(market.name);
    const isAwayTeamTotal = /away/i.test(market.name);
    displayName = isHomeTeamTotal ? `${fixture.homeTeam.name} Total` : 
                  isAwayTeamTotal ? `${fixture.awayTeam.name} Total` : 
                  market.name;
  }
  const options = market.options;
  
  const renderContent = () => {
    switch (marketType) {
      case 'goalscorer':
        return <GoalscorerDisplay market={market} fixture={fixture} onSelect={onSelect} selectedLegs={selectedLegs} />;
      
      case 'asian-total':
        // Asian Total - Stake.com style two-column Over/Under with table/all toggle
        const atOverOptions = options.filter(o => /over|o\s*\d/i.test(o.label));
        const atUnderOptions = options.filter(o => /under|u\s*\d/i.test(o.label));
        
        const atLineMap = new Map<string, { over?: MarketOption; under?: MarketOption }>();
        
        atOverOptions.forEach(opt => {
          const match = opt.label.match(/[\d.]+/);
          if (match) {
            const line = match[0];
            if (!atLineMap.has(line)) atLineMap.set(line, {});
            atLineMap.get(line)!.over = opt;
          }
        });
        
        atUnderOptions.forEach(opt => {
          const match = opt.label.match(/[\d.]+/);
          if (match) {
            const line = match[0];
            if (!atLineMap.has(line)) atLineMap.set(line, {});
            atLineMap.get(line)!.under = opt;
          }
        });
        
        // Sort by line value, limit to max 4, and only show complete pairs
        const AT_MAX_LINE = 4;
        const atSortedLines = Array.from(atLineMap.entries())
          .filter(([line, pair]) => parseFloat(line) <= AT_MAX_LINE && pair.over && pair.under)
          .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]));
        
        // Build flat list for "All" view
        const atAllOptions: MarketOption[] = [];
        atSortedLines.forEach(([_, pair]) => {
          if (pair.over) atAllOptions.push(pair.over);
          if (pair.under) atAllOptions.push(pair.under);
        });
        
        if (overUnderView === 'all') {
          return (
            <div className="grid grid-cols-3 gap-2">
              {atAllOptions.map((opt, idx) => {
                const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                    data-testid={`button-goals-asian-total-all-${idx}`}
                  >
                    <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                    <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
          );
        }
        
        // Table view (default) - two-column Over/Under layout
        return (
          <div className="space-y-0">
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="text-sm text-muted-foreground text-center font-medium py-2">Over</div>
              <div className="text-sm text-muted-foreground text-center font-medium py-2">Under</div>
            </div>
            {atSortedLines.map(([line, pair], idx) => {
              const isOverSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
              const isUnderSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
              return (
                <div key={idx} className="grid grid-cols-2 gap-2 mb-1">
                  <Button
                    variant="outline"
                    className={getOddsButtonClasses(isOverSelected)}
                    onClick={() => pair.over && onSelect(fixture, pair.over.selection, pair.over.odds, pair.over.label)}
                    disabled={!pair.over}
                    data-testid={`button-goals-asian-total-over-${line}`}
                  >
                    <span className={`font-medium ${isOverSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                    <span className={`font-semibold ${isOverSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over?.odds.toFixed(2) || '-'}</span>
                  </Button>
                  <Button
                    variant="outline"
                    className={getOddsButtonClasses(isUnderSelected)}
                    onClick={() => pair.under && onSelect(fixture, pair.under.selection, pair.under.odds, pair.under.label)}
                    disabled={!pair.under}
                    data-testid={`button-goals-asian-total-under-${line}`}
                  >
                    <span className={`font-medium ${isUnderSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                    <span className={`font-semibold ${isUnderSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under?.odds.toFixed(2) || '-'}</span>
                  </Button>
                </div>
              );
            })}
          </div>
        );
        
      case 'first-half-asian-total':
        // 1st Half Asian Total - same layout as Asian Total but for first half
        const fhOverOptions = options.filter(o => /over|o\s*\d/i.test(o.label));
        const fhUnderOptions = options.filter(o => /under|u\s*\d/i.test(o.label));
        
        const fhLineMap = new Map<string, { over?: MarketOption; under?: MarketOption }>();
        
        fhOverOptions.forEach(opt => {
          const match = opt.label.match(/[\d.]+/);
          if (match) {
            const line = match[0];
            if (!fhLineMap.has(line)) fhLineMap.set(line, {});
            fhLineMap.get(line)!.over = opt;
          }
        });
        
        fhUnderOptions.forEach(opt => {
          const match = opt.label.match(/[\d.]+/);
          if (match) {
            const line = match[0];
            if (!fhLineMap.has(line)) fhLineMap.set(line, {});
            fhLineMap.get(line)!.under = opt;
          }
        });
        
        // Sort by line value, only show complete pairs (like Stake)
        const fhSortedLines = Array.from(fhLineMap.entries())
          .filter(([_, pair]) => pair.over && pair.under)
          .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]));
        
        // Build flat list for "All" view
        const fhAllOptions: MarketOption[] = [];
        fhSortedLines.forEach(([_, pair]) => {
          if (pair.over) fhAllOptions.push(pair.over);
          if (pair.under) fhAllOptions.push(pair.under);
        });
        
        if (overUnderView === 'all') {
          return (
            <div className="grid grid-cols-3 gap-2">
              {fhAllOptions.map((opt, idx) => {
                const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                    data-testid={`button-goals-fh-asian-total-all-${idx}`}
                  >
                    <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                    <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
          );
        }
        
        // Table view (default) - two-column Over/Under layout
        return (
          <div className="space-y-0">
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="text-sm text-muted-foreground text-center font-medium py-2">Over</div>
              <div className="text-sm text-muted-foreground text-center font-medium py-2">Under</div>
            </div>
            {fhSortedLines.map(([line, pair], idx) => {
              const isOverSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
              const isUnderSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
              return (
                <div key={idx} className="grid grid-cols-2 gap-2 mb-1">
                  <Button
                    variant="outline"
                    className={getOddsButtonClasses(isOverSelected)}
                    onClick={() => pair.over && onSelect(fixture, pair.over.selection, pair.over.odds, pair.over.label)}
                    disabled={!pair.over}
                    data-testid={`button-goals-fh-asian-total-over-${line}`}
                  >
                    <span className={`font-medium ${isOverSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                    <span className={`font-semibold ${isOverSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over?.odds.toFixed(2) || '-'}</span>
                  </Button>
                  <Button
                    variant="outline"
                    className={getOddsButtonClasses(isUnderSelected)}
                    onClick={() => pair.under && onSelect(fixture, pair.under.selection, pair.under.odds, pair.under.label)}
                    disabled={!pair.under}
                    data-testid={`button-goals-fh-asian-total-under-${line}`}
                  >
                    <span className={`font-medium ${isUnderSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                    <span className={`font-semibold ${isUnderSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under?.odds.toFixed(2) || '-'}</span>
                  </Button>
                </div>
              );
            })}
          </div>
        );
        
      case 'btts':
      case 'btts-over':
      case 'btts-first-half':
      case 'btts-second-half':
      case 'goals-both-halves':
        // Yes/No buttons - 2 columns
        return (
          <div className="grid grid-cols-2 gap-2">
            {options.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-goals-btts-${idx}`}
                >
                  <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'btts-halves':
        // 1st/2nd Half Both Teams to Score - 3-column grid (or 2x2 if 4 options)
        return (
          <div className="grid grid-cols-3 gap-2">
            {options.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-goals-btts-halves-${idx}`}
                >
                  <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'first-half-exact-goals':
        // 1st Half Exact Goals - Stake.com style: exactly 0, 1, 2, 3+ (4 options)
        const exactGoalsFiltered: { label: string; option: MarketOption }[] = [];
        
        // Find exact 0, 1, 2
        for (let i = 0; i <= 2; i++) {
          const exactOpt = options.find(o => 
            o.label === String(i) || 
            o.label.toLowerCase() === `exactly ${i}` ||
            new RegExp(`^${i}$`).test(o.label)
          );
          if (exactOpt) {
            exactGoalsFiltered.push({ label: String(i), option: exactOpt });
          }
        }
        
        // For 3+, first try to find "more 3" or "3+", otherwise use exact "3"
        const threePlusOpt = options.find(o => /more\s*3|3\s*\+|3\s*or\s*more/i.test(o.label));
        if (threePlusOpt) {
          exactGoalsFiltered.push({ label: '3+', option: threePlusOpt });
        } else {
          // Fall back to exact "3" and display as "3+"
          const exactThree = options.find(o => 
            o.label === '3' || 
            o.label.toLowerCase() === 'exactly 3' ||
            /^3$/.test(o.label)
          );
          if (exactThree) {
            exactGoalsFiltered.push({ label: '3+', option: exactThree });
          }
        }
        
        return (
          <div className="grid grid-cols-3 gap-2">
            {exactGoalsFiltered.map((item, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, item.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, item.option.selection, item.option.odds, item.label)}
                  data-testid={`button-goals-1h-exact-${idx}`}
                >
                  <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{item.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{item.option.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'second-half-exact-goals':
        // 2nd Half Exact Goals - Stake.com style: 0, 1, 2+ (3 options)
        const secondHalfExactFiltered: { label: string; option: MarketOption }[] = [];
        
        // Find exact 0, 1
        for (let i = 0; i <= 1; i++) {
          const exactOpt = options.find(o => 
            o.label === String(i) || 
            o.label.toLowerCase() === `exactly ${i}` ||
            new RegExp(`^${i}$`).test(o.label)
          );
          if (exactOpt) {
            secondHalfExactFiltered.push({ label: String(i), option: exactOpt });
          }
        }
        
        // For 2+, first try to find "more 2" or "2+", otherwise use exact "2"
        const twoPlusOpt = options.find(o => /more\s*2|2\s*\+|2\s*or\s*more/i.test(o.label));
        if (twoPlusOpt) {
          secondHalfExactFiltered.push({ label: '2+', option: twoPlusOpt });
        } else {
          const exactTwo = options.find(o => 
            o.label === '2' || 
            o.label.toLowerCase() === 'exactly 2' ||
            /^2$/.test(o.label)
          );
          if (exactTwo) {
            secondHalfExactFiltered.push({ label: '2+', option: exactTwo });
          }
        }
        
        return (
          <div className="grid grid-cols-3 gap-2">
            {secondHalfExactFiltered.map((item, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, item.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, item.option.selection, item.option.odds, item.label)}
                  data-testid={`button-goals-2h-exact-${idx}`}
                >
                  <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{item.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{item.option.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'highest-scoring-half':
        // Highest Scoring Half - 3-column grid (1st Half, 2nd Half, Equal)
        return (
          <div className="grid grid-cols-3 gap-2">
            {options.map((opt, idx) => {
              // Normalize labels: Draw -> Equal
              let displayLabel = opt.label;
              if (/^draw$/i.test(opt.label)) displayLabel = 'Equal';
              const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
              
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                  data-testid={`button-goals-hsh-${idx}`}
                >
                  <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{displayLabel}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'clean-sheet-home':
      case 'clean-sheet-away':
        // Clean Sheet - 2-column grid (Yes/No)
        return (
          <div className="grid grid-cols-2 gap-2">
            {options.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-goals-cleansheet-${idx}`}
                >
                  <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'home-exact-goals':
      case 'away-exact-goals':
        // Team Exact Goals - Stake.com style: 0, 1, 2, 3+ (4 options in grid)
        const teamExactFiltered: { label: string; option: MarketOption }[] = [];
        
        // Find exact 0, 1, 2
        for (let i = 0; i <= 2; i++) {
          const exactOpt = options.find(o => 
            o.label === String(i) || 
            o.label.toLowerCase() === `exactly ${i}` ||
            new RegExp(`^${i}$`).test(o.label)
          );
          if (exactOpt) {
            teamExactFiltered.push({ label: String(i), option: exactOpt });
          }
        }
        
        // For 3+, first try to find "more 2" or "3+", otherwise use exact "3"
        const teamThreePlusOpt = options.find(o => /more\s*2|3\s*\+|3\s*or\s*more/i.test(o.label));
        if (teamThreePlusOpt) {
          teamExactFiltered.push({ label: '3+', option: teamThreePlusOpt });
        } else {
          const exactThree = options.find(o => 
            o.label === '3' || 
            o.label.toLowerCase() === 'exactly 3' ||
            /^3$/.test(o.label)
          );
          if (exactThree) {
            teamExactFiltered.push({ label: '3+', option: exactThree });
          }
        }
        
        return (
          <div className="grid grid-cols-3 gap-2">
            {teamExactFiltered.map((item, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, item.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, item.option.selection, item.option.odds, item.label)}
                  data-testid={`button-goals-team-exact-${idx}`}
                >
                  <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{item.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{item.option.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'home-odd-even':
      case 'away-odd-even':
      case 'home-score-both-halves':
      case 'away-score-both-halves':
        // Team Odd/Even and Score in Both Halves - 2-column grid (Yes/No or Odd/Even)
        return (
          <div className="grid grid-cols-2 gap-2">
            {options.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-goals-team-market-${idx}`}
                >
                  <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'winning-margin':
        // Winning Margin - 3-column table (Home, Away, Draw)
        // API format: "1 by 1" = Home by 1, "2 by 1" = Away by 1, "Score Draw", "Draw"
        const homeMargins = options.filter(o => /^1\s*by/i.test(o.label));
        const awayMargins = options.filter(o => /^2\s*by/i.test(o.label));
        const drawOptions = options.filter(o => /draw/i.test(o.label));
        
        // Sort margins by number (1, 2, 3, 4+)
        const sortMargins = (opts: MarketOption[]) => {
          return [...opts].sort((a, b) => {
            const aMatch = a.label.match(/by\s*(\d+)/);
            const bMatch = b.label.match(/by\s*(\d+)/);
            const aNum = aMatch ? parseInt(aMatch[1]) : 99;
            const bNum = bMatch ? parseInt(bMatch[1]) : 99;
            return aNum - bNum;
          });
        };
        
        const sortedHomeMargins = sortMargins(homeMargins);
        const sortedAwayMargins = sortMargins(awayMargins);
        
        // Format label: "1 by 2" -> "by 2", "1 by 4+" -> "by 3+"
        const formatMarginLabel = (label: string) => {
          const match = label.match(/by\s*(\d+\+?)/i);
          return match ? `by ${match[1]}` : label;
        };
        
        const maxRows = Math.max(sortedHomeMargins.length, sortedAwayMargins.length, drawOptions.length > 0 ? 1 : 0);
        
        return (
          <div className="space-y-0">
            {/* Header */}
            <div className="grid grid-cols-3 gap-2 mb-2">
              <div className="text-sm text-muted-foreground text-center font-medium py-2">{fixture.homeTeam.name}</div>
              <div className="text-sm text-muted-foreground text-center font-medium py-2">{fixture.awayTeam.name}</div>
              <div className="text-sm text-muted-foreground text-center font-medium py-2">Draw</div>
            </div>
            {/* Rows */}
            {Array.from({ length: maxRows }).map((_, idx) => {
              const homeOpt = sortedHomeMargins[idx];
              const awayOpt = sortedAwayMargins[idx];
              const drawOpt = idx === 0 ? drawOptions[0] : undefined;
              const homeLabel = homeOpt ? `${fixture.homeTeam.name} ${formatMarginLabel(homeOpt.label)}` : '';
              const awayLabel = awayOpt ? `${fixture.awayTeam.name} ${formatMarginLabel(awayOpt.label)}` : '';
              const isHomeSelected = homeOpt ? isOptionSelected(selectedLegs, fixture, homeLabel) : false;
              const isAwaySelected = awayOpt ? isOptionSelected(selectedLegs, fixture, awayLabel) : false;
              const isDrawSelected = drawOpt ? isOptionSelected(selectedLegs, fixture, 'Draw') : false;
              
              return (
                <div key={idx} className="grid grid-cols-3 gap-2 mb-1">
                  {homeOpt ? (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(isHomeSelected)}
                      onClick={() => onSelect(fixture, homeOpt.selection, homeOpt.odds, homeLabel)}
                      data-testid={`button-wm-home-${idx}`}
                    >
                      <span className={`font-medium text-sm ${isHomeSelected ? 'text-primary-foreground' : ''}`}>{formatMarginLabel(homeOpt.label)}</span>
                      <span className={`font-semibold ${isHomeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOpt.odds.toFixed(2)}</span>
                    </Button>
                  ) : <div />}
                  {awayOpt ? (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(isAwaySelected)}
                      onClick={() => onSelect(fixture, awayOpt.selection, awayOpt.odds, awayLabel)}
                      data-testid={`button-wm-away-${idx}`}
                    >
                      <span className={`font-medium text-sm ${isAwaySelected ? 'text-primary-foreground' : ''}`}>{formatMarginLabel(awayOpt.label)}</span>
                      <span className={`font-semibold ${isAwaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOpt.odds.toFixed(2)}</span>
                    </Button>
                  ) : <div />}
                  {drawOpt ? (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(isDrawSelected)}
                      onClick={() => onSelect(fixture, drawOpt.selection, drawOpt.odds, 'Draw')}
                      data-testid={`button-wm-draw-${idx}`}
                    >
                      <span className={`font-medium text-sm ${isDrawSelected ? 'text-primary-foreground' : ''}`}>Draw</span>
                      <span className={`font-semibold ${isDrawSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{drawOpt.odds.toFixed(2)}</span>
                    </Button>
                  ) : <div />}
                </div>
              );
            })}
          </div>
        );
        
      case 'first-goal':
      case 'last-goal':
        // First/Last Goal - 3-column grid with team names (Home, None, Away)
        return (
          <div className="grid grid-cols-3 gap-2">
            {options.map((opt, idx) => {
              // Replace Home/Away with team names
              let displayLabel = opt.label;
              if (/^home$/i.test(opt.label)) displayLabel = fixture.homeTeam.name;
              else if (/^away$/i.test(opt.label)) displayLabel = fixture.awayTeam.name;
              else if (/^(no goal|none|draw|no one)$/i.test(opt.label)) displayLabel = 'None';
              const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
              
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                  data-testid={`button-goals-${marketType}-${idx}`}
                >
                  <span className={`font-medium text-sm truncate flex-1 text-left ${isSelected ? 'text-primary-foreground' : ''}`}>{displayLabel}</span>
                  <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'odd-even':
        // Odd/Even - 2 columns
        return (
          <div className="grid grid-cols-2 gap-2">
            {options.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-goals-oddeven-${idx}`}
                >
                  <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'exact-goals':
        // Grid of buttons (0, 1, 2, 3, 4, 5, 6+) - 3 columns
        return (
          <div className="grid grid-cols-3 gap-2">
            {options.map((opt, idx) => {
              // Transform labels like "more 6" to "6+"
              let egLabel = opt.label;
              const egMatch = egLabel.match(/more\s*(\d+)/i);
              if (egMatch) {
                egLabel = `${egMatch[1]}+`;
              }
              const isSelected = isOptionSelected(selectedLegs, fixture, egLabel);
              
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, egLabel)}
                  data-testid={`button-goals-exact-${idx}`}
                >
                  <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{egLabel}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'total-goals':
      case 'first-half-goals':
      case 'second-half-goals':
        // Two-column Over/Under layout with table/all toggle
        const overOptions = options.filter(o => /over|o\s*\d/i.test(o.label));
        const underOptions = options.filter(o => /under|u\s*\d/i.test(o.label));
        
        // Build line pairs
        const lineMap = new Map<string, { over?: MarketOption; under?: MarketOption }>();
        
        overOptions.forEach(opt => {
          const match = opt.label.match(/[\d.]+/);
          if (match) {
            const line = match[0];
            if (!lineMap.has(line)) lineMap.set(line, {});
            lineMap.get(line)!.over = opt;
          }
        });
        
        underOptions.forEach(opt => {
          const match = opt.label.match(/[\d.]+/);
          if (match) {
            const line = match[0];
            if (!lineMap.has(line)) lineMap.set(line, {});
            lineMap.get(line)!.under = opt;
          }
        });
        
        const sortedLines = Array.from(lineMap.entries())
          .filter(([_, pair]) => pair.over && pair.under)
          .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]));
        
        if (overUnderView === 'all') {
          // Flat 3-column grid
          const allOpts: MarketOption[] = [];
          sortedLines.forEach(([_, pair]) => {
            if (pair.over) allOpts.push(pair.over);
            if (pair.under) allOpts.push(pair.under);
          });
          
          return (
            <div className="grid grid-cols-3 gap-2">
              {allOpts.map((opt, idx) => {
                const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                    data-testid={`button-goals-ou-all-${idx}`}
                  >
                    <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                    <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
          );
        }
        
        // Table view - Over | Under columns
        return (
          <div className="space-y-0">
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="text-sm text-muted-foreground text-center font-medium py-2">Over</div>
              <div className="text-sm text-muted-foreground text-center font-medium py-2">Under</div>
            </div>
            {sortedLines.map(([line, pair], idx) => {
              const isOverSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
              const isUnderSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
              return (
                <div key={line} className="grid grid-cols-2 gap-2 mb-2">
                  {pair.over && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(isOverSelected)}
                      onClick={() => onSelect(fixture, pair.over!.selection, pair.over!.odds, pair.over!.label)}
                      data-testid={`button-goals-over-${idx}`}
                    >
                      <span className={`font-medium ${isOverSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                      <span className={`font-semibold ${isOverSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over.odds.toFixed(2)}</span>
                    </Button>
                  )}
                  {pair.under && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(isUnderSelected)}
                      onClick={() => onSelect(fixture, pair.under!.selection, pair.under!.odds, pair.under!.label)}
                      data-testid={`button-goals-under-${idx}`}
                    >
                      <span className={`font-medium ${isUnderSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                      <span className={`font-semibold ${isUnderSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under.odds.toFixed(2)}</span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        );
        
      case 'team-total':
        // Stake.com style - separate card for each team with Table/All toggle
        // API returns consolidated "Home Team Total" and "Away Team Total" markets
        const isHomeTeamTotal = /home/i.test(market.name);
        const isAwayTeamTotal = /away/i.test(market.name);
        const ttTeamName = isHomeTeamTotal ? fixture.homeTeam.name : 
                          isAwayTeamTotal ? fixture.awayTeam.name : 
                          market.name.replace(/total/i, '').trim();
        const ttTestPrefix = isHomeTeamTotal ? 'team-total-home' : 
                            isAwayTeamTotal ? 'team-total-away' : 'team-total';
        
        // Render single TeamTotalCard (each market is already for one team)
        // viewMode is controlled by GoalsMarketRenderer's overUnderView state
        return (
          <TeamTotalCard
            teamName={ttTeamName}
            options={options}
            fixture={fixture}
            onSelect={onSelect}
            testIdPrefix={ttTestPrefix}
            viewMode={overUnderView}
          />
        );
        
      case 'result-total':
        // 1x2 & Total - combined match result + over/under (Stake.com style 3-column grid)
        // Labels format: "Team A & Under 1.5", "Draw & Over 2.5", etc.
        return (
          <div className="grid grid-cols-3 gap-2">
            {options.map((opt, idx) => {
              // Replace Home/Away with team names in labels
              let resultTotalLabel = opt.label;
              resultTotalLabel = resultTotalLabel.replace(/\bhome\b/gi, fixture.homeTeam.name);
              resultTotalLabel = resultTotalLabel.replace(/\baway\b/gi, fixture.awayTeam.name);
              resultTotalLabel = resultTotalLabel.replace(/\b1\b/g, fixture.homeTeam.name);
              resultTotalLabel = resultTotalLabel.replace(/\b2\b/g, fixture.awayTeam.name);
              const isSelected = isOptionSelected(selectedLegs, fixture, resultTotalLabel);
              
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, resultTotalLabel)}
                  data-testid={`button-result-total-${idx}`}
                >
                  <span className={`font-medium text-sm truncate flex-1 text-left ${isSelected ? 'text-primary-foreground' : ''}`}>{resultTotalLabel}</span>
                  <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
      
      case 'total-btts':
        // Total & Both Teams to Score - Stake.com style 3-column grid
        // Labels format: "Over 2.5 & Yes", "Under 2.5 & No", etc.
        return (
          <div className="grid grid-cols-3 gap-2">
            {options.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-total-btts-${idx}`}
                >
                  <span className={`font-medium text-sm truncate flex-1 text-left ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'exact-team-goals':
        // Group by team (Home/Away)
        const etgHomeOptions = options.filter(o => 
          /home/i.test(o.label) || 
          o.label.toLowerCase().includes(fixture.homeTeam.name.toLowerCase())
        );
        const etgAwayOptions = options.filter(o => 
          /away/i.test(o.label) || 
          o.label.toLowerCase().includes(fixture.awayTeam.name.toLowerCase())
        );
        const etgOtherOptions = options.filter(o => 
          !etgHomeOptions.includes(o) && !etgAwayOptions.includes(o)
        );
        
        // If we can't distinguish teams, show generic grid
        if (etgHomeOptions.length === 0 && etgAwayOptions.length === 0) {
          return (
            <div className="grid grid-cols-3 gap-2">
              {options.map((opt, idx) => {
                const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  >
                    <span className={`font-medium text-sm truncate ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                    <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
          );
        }
        
        return (
          <div className="space-y-4">
            {etgHomeOptions.length > 0 && (
              <div>
                <div className="text-sm font-semibold mb-2 text-muted-foreground">{fixture.homeTeam.name}</div>
                <div className="grid grid-cols-3 gap-2">
                  {etgHomeOptions.map((opt, idx) => {
                    const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                    return (
                      <Button
                        key={idx}
                        variant="outline"
                        className={getOddsButtonClasses(isSelected)}
                        onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                        data-testid={`button-exact-team-goals-home-${idx}`}
                      >
                        <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label.replace(fixture.homeTeam.name, '').replace(/home/i, '').trim() || opt.label}</span>
                        <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
            {etgAwayOptions.length > 0 && (
              <div>
                <div className="text-sm font-semibold mb-2 text-muted-foreground">{fixture.awayTeam.name}</div>
                <div className="grid grid-cols-3 gap-2">
                  {etgAwayOptions.map((opt, idx) => {
                    const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                    return (
                      <Button
                        key={idx}
                        variant="outline"
                        className={getOddsButtonClasses(isSelected)}
                        onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                        data-testid={`button-exact-team-goals-away-${idx}`}
                      >
                        <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label.replace(fixture.awayTeam.name, '').replace(/away/i, '').trim() || opt.label}</span>
                        <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
            {etgOtherOptions.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {etgOtherOptions.map((opt, idx) => {
                  const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                  return (
                    <Button
                      key={idx}
                      variant="outline"
                      className={getOddsButtonClasses(isSelected)}
                      onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                    >
                      <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                      <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
        );
        
      case 'correct-score':
        // Grid with search for many outcomes (scoreSearch state is at top level)
        const filteredScores = scoreSearch 
          ? options.filter(o => o.label.toLowerCase().includes(scoreSearch.toLowerCase()))
          : options;
        const showScoreSearch = options.length > 12;
        const displayScores = showScoreSearch && !scoreSearch ? filteredScores.slice(0, 15) : filteredScores;
        
        return (
          <div className="space-y-3">
            {showScoreSearch && (
              <Input
                placeholder="Search scores..."
                value={scoreSearch}
                onChange={(e) => setScoreSearch(e.target.value)}
                className="mb-2"
                data-testid="input-correct-score-search"
              />
            )}
            <div className="grid grid-cols-3 gap-2">
              {displayScores.map((opt, idx) => {
                const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                    data-testid={`button-goals-score-${idx}`}
                  >
                    <span className={`font-medium text-sm ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                    <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
            {showScoreSearch && !scoreSearch && options.length > 15 && (
              <p className="text-sm text-muted-foreground text-center">
                Showing 15 of {options.length}. Type to search all.
              </p>
            )}
          </div>
        );
        
      case 'race-to-goals':
        // Three-way (Home/Neither/Away)
        return (
          <div className="grid grid-cols-3 gap-2">
            {options.map((opt, idx) => {
              let displayLabel = opt.label;
              displayLabel = displayLabel.replace(/home/gi, fixture.homeTeam.name);
              displayLabel = displayLabel.replace(/away/gi, fixture.awayTeam.name);
              const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                  data-testid={`button-goals-race-${idx}`}
                >
                  <span className={`font-medium text-sm truncate ${isSelected ? 'text-primary-foreground' : ''}`}>{displayLabel}</span>
                  <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'goal-bands':
        // Multiple range buttons
        return (
          <div className="grid grid-cols-2 gap-2">
            {options.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-goals-band-${idx}`}
                >
                  <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'clean-sheet':
        // Yes/No per team - group by team
        const cleanSheetHome = options.filter(o => /home/i.test(o.label) || o.label.includes(fixture.homeTeam.name));
        const cleanSheetAway = options.filter(o => /away/i.test(o.label) || o.label.includes(fixture.awayTeam.name));
        const cleanSheetOther = options.filter(o => !cleanSheetHome.includes(o) && !cleanSheetAway.includes(o));
        
        if (cleanSheetHome.length === 0 && cleanSheetAway.length === 0) {
          // Generic display
          return (
            <div className="grid grid-cols-2 gap-2">
              {options.map((opt, idx) => {
                const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  >
                    <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                    <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
          );
        }
        
        return (
          <div className="space-y-4">
            {cleanSheetHome.length > 0 && (
              <div>
                <div className="text-sm font-semibold mb-2 text-muted-foreground">{fixture.homeTeam.name} Clean Sheet</div>
                <div className="grid grid-cols-2 gap-2">
                  {cleanSheetHome.map((opt, idx) => {
                    const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                    return (
                      <Button
                        key={idx}
                        variant="outline"
                        className={getOddsButtonClasses(isSelected)}
                        onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                        data-testid={`button-goals-cleansheet-home-${idx}`}
                      >
                        <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{/yes/i.test(opt.label) ? 'Yes' : /no/i.test(opt.label) ? 'No' : opt.label}</span>
                        <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
            {cleanSheetAway.length > 0 && (
              <div>
                <div className="text-sm font-semibold mb-2 text-muted-foreground">{fixture.awayTeam.name} Clean Sheet</div>
                <div className="grid grid-cols-2 gap-2">
                  {cleanSheetAway.map((opt, idx) => {
                    const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                    return (
                      <Button
                        key={idx}
                        variant="outline"
                        className={getOddsButtonClasses(isSelected)}
                        onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                        data-testid={`button-goals-cleansheet-away-${idx}`}
                      >
                        <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{/yes/i.test(opt.label) ? 'Yes' : /no/i.test(opt.label) ? 'No' : opt.label}</span>
                        <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
            {cleanSheetOther.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {cleanSheetOther.map((opt, idx) => {
                  const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
                  return (
                    <Button
                      key={idx}
                      variant="outline"
                      className={getOddsButtonClasses(isSelected)}
                      onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                    >
                      <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                      <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
        );
        
      default:
        // Generic grid layout
        return (
          <div className="grid gap-2">
            {options.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={`w-full ${getOddsButtonClasses(isSelected)}`}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                >
                  <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
    }
  };
  
  const isOverUnderType = ['asian-total', 'first-half-asian-total', 'total-goals', 'first-half-goals', 'second-half-goals', 'team-total'].includes(marketType);
  
  return (
    <Accordion type="multiple" defaultValue={options.length <= 12 || marketType === 'team-total' ? [`goals-${market.name}`] : []}>
      <AccordionItem value={`goals-${market.name}`} className="border rounded-lg mb-3 px-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-4">
          <AccordionTrigger className="text-base font-semibold hover:no-underline py-0 [&>svg]:hidden justify-self-start">
            {displayName}
            {marketType === 'goalscorer' && (
              <span className="text-muted-foreground text-sm ml-2 font-normal">
                ({options.length} players)
              </span>
            )}
          </AccordionTrigger>
          {isOverUnderType ? (
            <div className="flex items-center gap-1 justify-self-center" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => setOverUnderView('table')}
                className={`text-sm px-2 py-1 rounded ${overUnderView === 'table' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                data-testid="button-goals-ou-table-view"
              >
                Table
              </button>
              <button
                onClick={() => setOverUnderView('all')}
                className={`text-sm px-2 py-1 rounded ${overUnderView === 'all' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                data-testid="button-goals-ou-all-view"
              >
                All
              </button>
            </div>
          ) : (
            <div />
          )}
          <div className="flex justify-end">
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200" />
          </div>
        </div>
        <AccordionContent className="pb-4">
          {renderContent()}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Market display name mapping - maps API names to display names (e.g., "Match Winner" -> "1X2")
const MARKET_DISPLAY_NAMES: { pattern: RegExp; displayName: string }[] = [
  { pattern: /^(1x2|match result|match winner|full\s*time\s*result)$/i, displayName: '1X2' },
  { pattern: /1x2/i, displayName: '1X2' },
  { pattern: /match\s*(result|winner)/i, displayName: '1X2' },
  { pattern: /draw\s*no\s*bet|dnb/i, displayName: 'Draw No Bet' },
  { pattern: /double\s*chance/i, displayName: 'Double Chance' },
  { pattern: /asian\s*total|asian\s*(over|under)|total\s*goals?\s*asian/i, displayName: 'Asian Total' },
  { pattern: /asian\s*handicap|ah\s*[+-]?\d/i, displayName: 'Asian Handicap' },
  { pattern: /results?\/both|1x2.*(both|btts)|(both|btts).*1x2|result.*(both|btts)|(both|btts).*result/i, displayName: '1X2 & Both Teams to Score' },
  { pattern: /^both\s*teams?\s*to\s*score$|^btts$/i, displayName: 'Both Teams to Score' },
  { pattern: /half\s*time.*full\s*time|ht.*ft|halftime.*fulltime/i, displayName: 'Halftime/Fulltime' },
  { pattern: /anytime\s*goal\s*scorer|anytime\s*scorer/i, displayName: 'Anytime Goal Scorer' },
];

function getMarketDisplayName(marketName: string): string {
  for (const { pattern, displayName } of MARKET_DISPLAY_NAMES) {
    if (pattern.test(marketName)) {
      return displayName;
    }
  }
  return marketName;
}

// Maps generic labels like "Home", "Away" to actual team names
function getDisplayLabel(label: string, fixture: ApiFixture): string {
  const lowerLabel = label.toLowerCase().trim();
  
  // Direct mappings for 1X2 markets
  if (lowerLabel === 'home' || lowerLabel === '1') {
    return fixture.homeTeam.name;
  }
  if (lowerLabel === 'away' || lowerLabel === '2') {
    return fixture.awayTeam.name;
  }
  if (lowerLabel === 'draw' || lowerLabel === 'x') {
    return 'Draw';
  }
  
  // Handle "Home or Draw", "Draw or Away", "Home or Away" for Double Chance
  if (/^home\s*(or|\/)\s*draw$/i.test(label)) {
    return `${fixture.homeTeam.name} or Draw`;
  }
  if (/^draw\s*(or|\/)\s*away$/i.test(label)) {
    return `Draw or ${fixture.awayTeam.name}`;
  }
  if (/^home\s*(or|\/)\s*away$/i.test(label)) {
    return `${fixture.homeTeam.name} or ${fixture.awayTeam.name}`;
  }
  
  // Handle Draw No Bet labels
  if (/^home$/i.test(label)) {
    return fixture.homeTeam.name;
  }
  if (/^away$/i.test(label)) {
    return fixture.awayTeam.name;
  }
  
  return label;
}

// Detect market layout type based on market name
function getMarketLayoutType(marketName: string): 'row-3' | 'row-2' | 'grid-3' | 'table-2-col' | 'grid' {
  const name = marketName.toLowerCase();
  
  // 1X2 & BTTS: 3x2 grid (6 options) - MUST CHECK BEFORE simple 1x2
  if (/results?\/both|1x2.*(both|btts)|(both|btts).*1x2|result.*(both|btts)|(both|btts).*result/i.test(marketName)) {
    return 'grid-3';
  }
  
  // 1x2, Double Chance: 3 buttons in a row
  if (/^1x2$|match\s*(result|winner)|double\s*chance/i.test(marketName)) {
    return 'row-3';
  }
  
  // Draw No Bet, Both Teams to Score: 2 buttons in a row
  if (/draw\s*no\s*bet|dnb|^both\s*teams?\s*to\s*score$|^btts$/i.test(marketName)) {
    return 'row-2';
  }
  
  // Asian Total, Asian Handicap: Two-column table layout
  if (/asian\s*total|asian\s*handicap|ah\s*[+-]?\d/i.test(marketName)) {
    return 'table-2-col';
  }
  
  // Anytime Goalscorer, Halftime/Fulltime: 3-column grid
  if (/anytime.*scorer|half\s*time.*full\s*time|ht.*ft|halftime.*fulltime/i.test(marketName)) {
    return 'grid-3';
  }
  
  return 'grid';
}

// Main Market Renderer Component - renders markets in Stake-like layouts
function MainMarketRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs = []
}: { 
  market: FormattedMarketType; 
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs?: BetLeg[];
}) {
  const layoutType = getMarketLayoutType(market.name);
  const [search, setSearch] = useState('');
  const [asianTotalView, setAsianTotalView] = useState<'table' | 'all'>('table');
  const [asianHandicapView, setAsianHandicapView] = useState<'table' | 'all'>('table');
  const [htftView, setHtftView] = useState<'select' | 'all'>('select');
  const [htSelection, setHtSelection] = useState<string>('Home');
  const [ftSelection, setFtSelection] = useState<string>('Home');
  
  // For Asian markets, try to pair Over/Under or Home/Away
  const renderAsianTable = () => {
    const options = market.options;
    
    // Check if it's Asian Total (Over/Under)
    const isAsianTotal = /asian\s*total|total.*asian/i.test(market.name);
    
    if (isAsianTotal) {
      // Group by line value (1.5, 2, 2.5, etc.)
      const overOptions = options.filter(o => /over|o\s*\d/i.test(o.label));
      const underOptions = options.filter(o => /under|u\s*\d/i.test(o.label));
      
      // Extract line values and pair them
      const lineMap = new Map<string, { over?: MarketOption; under?: MarketOption }>();
      
      overOptions.forEach(opt => {
        const match = opt.label.match(/[\d.]+/);
        if (match) {
          const line = match[0];
          if (!lineMap.has(line)) lineMap.set(line, {});
          lineMap.get(line)!.over = opt;
        }
      });
      
      underOptions.forEach(opt => {
        const match = opt.label.match(/[\d.]+/);
        if (match) {
          const line = match[0];
          if (!lineMap.has(line)) lineMap.set(line, {});
          lineMap.get(line)!.under = opt;
        }
      });
      
      // Sort by line value, limit to max 4, and only show complete pairs (like Stake)
      const MAX_LINE = 4;
      const sortedLines = Array.from(lineMap.entries())
        .filter(([line, pair]) => parseFloat(line) <= MAX_LINE && pair.over && pair.under)
        .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]));
      
      // Build flat list for "All" view
      const allOptions: MarketOption[] = [];
      sortedLines.forEach(([_, pair]) => {
        if (pair.over) allOptions.push(pair.over);
        if (pair.under) allOptions.push(pair.under);
      });
      
      if (asianTotalView === 'all') {
        // 3-column grid view (like Stake "All" view)
        return (
          <div className="grid grid-cols-3 gap-2">
            {allOptions.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-asian-total-all-${idx}`}
                >
                  <span className="font-medium text-sm">{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
      }
      
      // Table view (default) - two-column Over/Under layout
      return (
        <div className="space-y-0">
          {/* Header */}
          <div className="grid grid-cols-2 gap-2 mb-2">
            <div className="text-sm text-muted-foreground text-center font-medium py-2">Over</div>
            <div className="text-sm text-muted-foreground text-center font-medium py-2">Under</div>
          </div>
          {/* Rows */}
          {sortedLines.map(([line, pair], idx) => {
            const overSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
            const underSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
            return (
              <div key={idx} className="grid grid-cols-2 gap-2 mb-1">
                <Button
                  variant="outline"
                  className={getOddsButtonClasses(overSelected)}
                  onClick={() => pair.over && onSelect(fixture, pair.over.selection, pair.over.odds, pair.over.label)}
                  disabled={!pair.over}
                  data-testid={`button-asian-total-over-${line}`}
                >
                  <span className="font-medium">{line}</span>
                  <span className={`font-semibold ${overSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over?.odds.toFixed(2) || '-'}</span>
                </Button>
                <Button
                  variant="outline"
                  className={getOddsButtonClasses(underSelected)}
                  onClick={() => pair.under && onSelect(fixture, pair.under.selection, pair.under.odds, pair.under.label)}
                  disabled={!pair.under}
                  data-testid={`button-asian-total-under-${line}`}
                >
                  <span className="font-medium">{line}</span>
                  <span className={`font-semibold ${underSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under?.odds.toFixed(2) || '-'}</span>
                </Button>
              </div>
            );
          })}
        </div>
      );
    }
    
    // Asian Handicap - filter by Home/Away keyword, extract handicap from parentheses
    // Labels format: "Home (+0.5)", "Away (-0.5)", etc.
    const homeOptions = options.filter(o => o.label.toLowerCase().startsWith('home'));
    const awayOptions = options.filter(o => o.label.toLowerCase().startsWith('away'));
    
    // Extract handicap from label like "Home (+0.5)" -> "+0.5"
    const extractHandicap = (label: string): string => {
      const match = label.match(/\(([+-]?[\d.]+)\)/);
      return match ? match[1] : label;
    };
    
    // Sort options by handicap value (absolute value for cleaner display)
    const sortByHandicap = (opts: MarketOption[]) => {
      return [...opts].sort((a, b) => {
        const aHandicap = extractHandicap(a.label);
        const bHandicap = extractHandicap(b.label);
        const aVal = parseFloat(aHandicap) || 0;
        const bVal = parseFloat(bHandicap) || 0;
        return Math.abs(aVal) - Math.abs(bVal);
      });
    };
    
    const sortedHomeOptions = sortByHandicap(homeOptions);
    const sortedAwayOptions = sortByHandicap(awayOptions);
    
    // Format label for "All" view: replace Home/Away with team name
    const formatHandicapLabel = (opt: MarketOption): string => {
      const handicap = extractHandicap(opt.label);
      const isHome = opt.label.toLowerCase().startsWith('home');
      const teamName = isHome ? fixture.homeTeam.name : fixture.awayTeam.name;
      return `${teamName} (${handicap})`;
    };
    
    // If we can't split, just show in grid
    if (homeOptions.length === 0 && awayOptions.length === 0) {
      return (
        <div className="grid grid-cols-3 gap-2">
          {options.map((opt, idx) => {
            const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
            return (
              <Button
                key={idx}
                variant="outline"
                className={getOddsButtonClasses(isSelected)}
                onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
              >
                <span className="font-medium text-sm truncate flex-1 text-left">{opt.label}</span>
                <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
              </Button>
            );
          })}
        </div>
      );
    }
    
    // "All" view - 3-column grid with "Team Name (handicap)" format
    if (asianHandicapView === 'all') {
      const allOptions = [...options];
      return (
        <div className="grid grid-cols-3 gap-2">
          {allOptions.map((opt, idx) => {
            const displayLabel = formatHandicapLabel(opt);
            const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
            return (
              <Button
                key={idx}
                variant="outline"
                className={getOddsButtonClasses(isSelected)}
                onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                data-testid={`button-asian-handicap-all-${idx}`}
              >
                <span className="font-medium text-sm truncate flex-1 text-left">{displayLabel}</span>
                <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
              </Button>
            );
          })}
        </div>
      );
    }
    
    // Table view (default) - two columns with team names as headers
    const maxRows = Math.max(sortedHomeOptions.length, sortedAwayOptions.length);
    
    return (
      <div className="space-y-0">
        {/* Header with team names */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <div className="text-sm text-muted-foreground text-center font-medium py-2">{fixture.homeTeam.name}</div>
          <div className="text-sm text-muted-foreground text-center font-medium py-2">{fixture.awayTeam.name}</div>
        </div>
        {/* Show options side by side in rows */}
        {Array.from({ length: maxRows }).map((_, idx) => {
          const homeOpt = sortedHomeOptions[idx];
          const awayOpt = sortedAwayOptions[idx];
          const homeHandicap = homeOpt ? extractHandicap(homeOpt.label) : '';
          const awayHandicap = awayOpt ? extractHandicap(awayOpt.label) : '';
          const homeLabel = `${fixture.homeTeam.name} (${homeHandicap})`;
          const awayLabel = `${fixture.awayTeam.name} (${awayHandicap})`;
          const homeSelected = homeOpt ? isOptionSelected(selectedLegs, fixture, homeLabel) : false;
          const awaySelected = awayOpt ? isOptionSelected(selectedLegs, fixture, awayLabel) : false;
          
          return (
            <div key={idx} className="grid grid-cols-2 gap-2 mb-1">
              {homeOpt ? (
                <Button
                  variant="outline"
                  className={getOddsButtonClasses(homeSelected)}
                  onClick={() => onSelect(fixture, homeOpt.selection, homeOpt.odds, homeLabel)}
                  data-testid={`button-asian-handicap-home-${idx}`}
                >
                  <span className="font-medium">{homeHandicap}</span>
                  <span className={`font-semibold ${homeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOpt.odds.toFixed(2)}</span>
                </Button>
              ) : (
                <div />
              )}
              {awayOpt ? (
                <Button
                  variant="outline"
                  className={getOddsButtonClasses(awaySelected)}
                  onClick={() => onSelect(fixture, awayOpt.selection, awayOpt.odds, awayLabel)}
                  data-testid={`button-asian-handicap-away-${idx}`}
                >
                  <span className="font-medium">{awayHandicap}</span>
                  <span className={`font-semibold ${awaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOpt.odds.toFixed(2)}</span>
                </Button>
              ) : (
                <div />
              )}
            </div>
          );
        })}
      </div>
    );
  };
  
  // Render based on layout type
  const renderContent = () => {
    const options = market.options;
    
    switch (layoutType) {
      case 'row-3':
        // 3 buttons in a horizontal row (1x2, Double Chance)
        return (
          <div className="grid grid-cols-3 gap-2">
            {options.slice(0, 3).map((opt, idx) => {
              const displayLabel = getDisplayLabel(opt.label, fixture);
              const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                >
                  <span className="font-medium text-sm truncate flex-1 text-left">{displayLabel}</span>
                  <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'row-2':
        // 2 buttons in a horizontal row (Draw No Bet, BTTS)
        return (
          <div className="grid grid-cols-2 gap-2">
            {options.slice(0, 2).map((opt, idx) => {
              const displayLabel = getDisplayLabel(opt.label, fixture);
              const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                >
                  <span className="font-medium">{displayLabel}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
        
      case 'grid-3':
        // Check if this is a goalscorer market - use GoalscorerDisplay
        if (isGoalscorerMarket(market.name)) {
          return <GoalscorerDisplay market={market} fixture={fixture} onSelect={onSelect} selectedLegs={selectedLegs} />;
        }
        
        // Check if this is HT/FT market - use special Stake-like display
        if (/half\s*time.*full\s*time|ht.*ft|halftime.*fulltime/i.test(market.name)) {
          // Parse HT/FT outcomes - format is typically "Home/Home", "Home/Draw", "Draw/Away", etc.
          const htftOptions = ['Home', 'Draw', 'Away'];
          const teamLabels = {
            'Home': fixture.homeTeam.name,
            'Draw': 'Draw', 
            'Away': fixture.awayTeam.name
          };
          
          // Find the matching outcome for selected HT/FT combination
          const findOutcome = (ht: string, ft: string) => {
            return options.find(opt => {
              const label = opt.label.toLowerCase();
              const htKey = ht.toLowerCase();
              const ftKey = ft.toLowerCase();
              // Match patterns like "Home/Home", "Draw/Away", "1/2", "X/1", etc.
              return label === `${htKey}/${ftKey}` ||
                     label === `${htKey}/${ftKey}`.replace('home', '1').replace('away', '2').replace('draw', 'x') ||
                     (htKey === 'home' && ftKey === 'home' && (label.includes('home/home') || label === '1/1')) ||
                     (htKey === 'draw' && ftKey === 'draw' && (label.includes('draw/draw') || label === 'x/x')) ||
                     (htKey === 'away' && ftKey === 'away' && (label.includes('away/away') || label === '2/2')) ||
                     (htKey === 'home' && ftKey === 'draw' && (label.includes('home/draw') || label === '1/x')) ||
                     (htKey === 'home' && ftKey === 'away' && (label.includes('home/away') || label === '1/2')) ||
                     (htKey === 'draw' && ftKey === 'home' && (label.includes('draw/home') || label === 'x/1')) ||
                     (htKey === 'draw' && ftKey === 'away' && (label.includes('draw/away') || label === 'x/2')) ||
                     (htKey === 'away' && ftKey === 'home' && (label.includes('away/home') || label === '2/1')) ||
                     (htKey === 'away' && ftKey === 'draw' && (label.includes('away/draw') || label === '2/x'));
            });
          };
          
          const selectedOutcome = htSelection && ftSelection ? findOutcome(htSelection, ftSelection) : null;
          
          if (htftView === 'all') {
            // "All" view - 3x3 grid showing all combinations
            return (
              <div className="grid grid-cols-3 gap-2">
                {options.map((opt, idx) => {
                  // Format label to show team names
                  let displayLabel = opt.label;
                  displayLabel = displayLabel.replace(/home/gi, fixture.homeTeam.name);
                  displayLabel = displayLabel.replace(/away/gi, fixture.awayTeam.name);
                  displayLabel = displayLabel.replace(/^1\//i, `${fixture.homeTeam.name}/`);
                  displayLabel = displayLabel.replace(/\/1$/i, `/${fixture.homeTeam.name}`);
                  displayLabel = displayLabel.replace(/^2\//i, `${fixture.awayTeam.name}/`);
                  displayLabel = displayLabel.replace(/\/2$/i, `/${fixture.awayTeam.name}`);
                  displayLabel = displayLabel.replace(/^x\//i, 'Draw/');
                  displayLabel = displayLabel.replace(/\/x$/i, '/Draw');
                  const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
                  
                  return (
                    <Button
                      key={idx}
                      variant="outline"
                      className={getOddsButtonClasses(isSelected)}
                      onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                      data-testid={`button-htft-${idx}`}
                    >
                      <span className="font-medium text-sm truncate flex-1 text-left">{displayLabel}</span>
                      <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                    </Button>
                  );
                })}
              </div>
            );
          }
          
          // "Select" view - two dropdowns + result button
          return (
            <div className="grid grid-cols-3 gap-3">
              <Select value={htSelection} onValueChange={setHtSelection}>
                <SelectTrigger className="h-auto py-3 px-4" data-testid="select-htft-halftime">
                  <SelectValue placeholder={fixture.homeTeam.name} />
                </SelectTrigger>
                <SelectContent>
                  {htftOptions.map(opt => (
                    <SelectItem key={opt} value={opt} data-testid={`select-ht-${opt.toLowerCase()}`}>
                      {teamLabels[opt as keyof typeof teamLabels]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select value={ftSelection} onValueChange={setFtSelection}>
                <SelectTrigger className="h-auto py-3 px-4" data-testid="select-htft-fulltime">
                  <SelectValue placeholder={fixture.homeTeam.name} />
                </SelectTrigger>
                <SelectContent>
                  {htftOptions.map(opt => (
                    <SelectItem key={opt} value={opt} data-testid={`select-ft-${opt.toLowerCase()}`}>
                      {teamLabels[opt as keyof typeof teamLabels]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              {(() => {
                const displayLabel = selectedOutcome ? `${teamLabels[htSelection as keyof typeof teamLabels]}/${teamLabels[ftSelection as keyof typeof teamLabels]}` : '';
                const isSelected = selectedOutcome ? isOptionSelected(selectedLegs, fixture, displayLabel) : false;
                return (
                  <Button
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => {
                      if (selectedOutcome) {
                        onSelect(fixture, selectedOutcome.selection, selectedOutcome.odds, displayLabel);
                      }
                    }}
                    data-testid="button-htft-add"
                  >
                    {selectedOutcome ? (
                      <>
                        <span className={`font-medium text-sm truncate flex-1 text-left ${isSelected ? 'text-primary-foreground' : ''}`}>
                          {teamLabels[htSelection as keyof typeof teamLabels]?.substring(0, 3).toUpperCase()}/
                          {teamLabels[ftSelection as keyof typeof teamLabels]?.substring(0, 3).toUpperCase()}
                        </span>
                        <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{selectedOutcome.odds.toFixed(2)}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground text-sm">Select HT & FT</span>
                    )}
                  </Button>
                );
              })()}
            </div>
          );
        }
        
        // Check if this is 1X2 & BTTS market - format as "Team & Yes/No"
        if (/results?\/both|1x2.*(both|btts)|(both|btts).*1x2|result.*(both|btts)/i.test(market.name)) {
          // Transform labels: "Home/Yes" -> "TeamName & Yes", "Draw/No" -> "Draw & No"
          const formatBttsLabel = (label: string): string => {
            const parts = label.split('/');
            if (parts.length !== 2) return label;
            
            let resultPart = parts[0].trim();
            const bttsPart = parts[1].trim();
            
            // Replace Home/Away with team names
            if (/^home$/i.test(resultPart)) {
              resultPart = fixture.homeTeam.name;
            } else if (/^away$/i.test(resultPart)) {
              resultPart = fixture.awayTeam.name;
            }
            
            return `${resultPart} & ${bttsPart}`;
          };
          
          // Sort options: Home variants first, then Draw, then Away
          const sortedOptions = [...options].sort((a, b) => {
            const order = (label: string) => {
              if (/^home/i.test(label)) return 0;
              if (/^draw/i.test(label)) return 1;
              if (/^away/i.test(label)) return 2;
              return 3;
            };
            const orderDiff = order(a.label) - order(b.label);
            if (orderDiff !== 0) return orderDiff;
            // Within same result, Yes before No
            if (/yes$/i.test(a.label) && /no$/i.test(b.label)) return -1;
            if (/no$/i.test(a.label) && /yes$/i.test(b.label)) return 1;
            return 0;
          });
          
          return (
            <div className="grid grid-cols-3 gap-2">
              {sortedOptions.map((opt, idx) => {
                const displayLabel = formatBttsLabel(opt.label);
                const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                    data-testid={`button-1x2btts-${idx}`}
                  >
                    <span className="font-medium text-sm truncate flex-1 text-left">{displayLabel}</span>
                    <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
          );
        }
        
        // 3-column grid (default)
        const showSearch = options.length > 12;
        const filteredOptions = search 
          ? options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()))
          : options;
        const displayOptions = showSearch && !search ? filteredOptions.slice(0, 21) : filteredOptions;
        
        return (
          <div className="space-y-2">
            {showSearch && (
              <Input
                placeholder="Search options..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="mb-3"
              />
            )}
            <div className="grid grid-cols-3 gap-2">
              {displayOptions.map((opt, idx) => {
                const displayLabel = getDisplayLabel(opt.label, fixture);
                const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                  >
                    <span className="font-medium text-sm truncate flex-1 text-left">{displayLabel}</span>
                    <span className={`font-semibold ml-2 ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
            {showSearch && !search && options.length > 21 && (
              <p className="text-sm text-muted-foreground text-center py-2">
                Showing 21 of {options.length}. Type to search all.
              </p>
            )}
          </div>
        );
        
      case 'table-2-col':
        return renderAsianTable();
        
      default:
        // Default grid layout
        return (
          <div className="grid gap-2">
            {options.map((opt, idx) => {
              const displayLabel = getDisplayLabel(opt.label, fixture);
              const isSelected = isOptionSelected(selectedLegs, fixture, displayLabel);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={`w-full ${getOddsButtonClasses(isSelected)}`}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, displayLabel)}
                >
                  <span className="font-medium">{displayLabel}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        );
    }
  };
  
  const displayName = getMarketDisplayName(market.name);
  const isAsianTotal = /asian\s*total|total.*asian/i.test(market.name);
  const isAsianHandicap = /asian\s*handicap|ah\s*[+-]?\d/i.test(market.name) && !isAsianTotal;
  const isHtft = /half\s*time.*full\s*time|ht.*ft|halftime.*fulltime/i.test(market.name);
  
  return (
    <Accordion type="multiple" defaultValue={[`item-${market.name}`]}>
      <AccordionItem value={`item-${market.name}`} className="border rounded-lg mb-3 px-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-4">
          <AccordionTrigger className="text-base font-semibold hover:no-underline py-0 [&>svg]:hidden justify-self-start">
            {displayName}
          </AccordionTrigger>
          {isAsianTotal ? (
            <div className="flex items-center gap-1 justify-self-center" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => setAsianTotalView('table')}
                className={`text-sm px-2 py-1 rounded ${asianTotalView === 'table' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                data-testid="button-asian-total-table-view"
              >
                Table
              </button>
              <button
                onClick={() => setAsianTotalView('all')}
                className={`text-sm px-2 py-1 rounded ${asianTotalView === 'all' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                data-testid="button-asian-total-all-view"
              >
                All
              </button>
            </div>
          ) : isAsianHandicap ? (
            <div className="flex items-center gap-1 justify-self-center" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => setAsianHandicapView('table')}
                className={`text-sm px-2 py-1 rounded ${asianHandicapView === 'table' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                data-testid="button-asian-handicap-table-view"
              >
                Table
              </button>
              <button
                onClick={() => setAsianHandicapView('all')}
                className={`text-sm px-2 py-1 rounded ${asianHandicapView === 'all' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                data-testid="button-asian-handicap-all-view"
              >
                All
              </button>
            </div>
          ) : isHtft ? (
            <div className="flex items-center gap-1 justify-self-center" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => setHtftView('select')}
                className={`text-sm px-2 py-1 rounded ${htftView === 'select' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                data-testid="button-htft-select-view"
              >
                Select
              </button>
              <button
                onClick={() => setHtftView('all')}
                className={`text-sm px-2 py-1 rounded ${htftView === 'all' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                data-testid="button-htft-all-view"
              >
                All
              </button>
            </div>
          ) : (
            <div />
          )}
          <div className="flex justify-end">
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200" />
          </div>
        </div>
        <AccordionContent className="pb-4">
          {renderContent()}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Total Corners Renderer - displays Over/Under corners in a grid like Stake
// Takes an array of corner markets where each market name contains the line (e.g., "Corners Over Under 9.5")
function TotalCornersRenderer({ 
  markets, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  markets: FormattedMarketType[];
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Parse markets into Over/Under pairs grouped by line number
  // Market names are like "Corners Over Under 9.5" with outcomes "Over" and "Under"
  const parsedOptions = useMemo(() => {
    const pairs: { line: string; over?: MarketOption; under?: MarketOption }[] = [];
    const lineMap = new Map<string, { over?: MarketOption; under?: MarketOption }>();
    
    markets.forEach(market => {
      // Extract line from market name (e.g., "Corners Over Under 9.5" -> "9.5")
      const lineMatch = market.name.match(/([\d.]+)\s*$/);
      if (!lineMatch) return;
      
      const line = lineMatch[1];
      if (!lineMap.has(line)) lineMap.set(line, {});
      
      market.options.forEach((opt: MarketOption) => {
        const label = opt.label.toLowerCase().trim();
        if (label === 'over') {
          lineMap.get(line)!.over = { ...opt, label: `Over ${line}` };
        } else if (label === 'under') {
          lineMap.get(line)!.under = { ...opt, label: `Under ${line}` };
        }
      });
    });
    
    // Sort by line number and convert to array
    const sortedLines = Array.from(lineMap.keys()).sort((a, b) => parseFloat(a) - parseFloat(b));
    sortedLines.forEach(line => {
      const entry = lineMap.get(line)!;
      if (entry.over || entry.under) {
        pairs.push({ line, ...entry });
      }
    });
    
    return pairs;
  }, [markets]);

  if (parsedOptions.length === 0) {
    return (
      <div className="text-center py-4 text-muted-foreground text-sm">
        No total corners options available.
      </div>
    );
  }

  return (
    <Accordion type="multiple" defaultValue={["item-total-corners"]}>
      <AccordionItem value="item-total-corners" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Total Corners
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {parsedOptions.map((pair, idx) => {
              const overSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
              const underSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
              
              return (
                <div key={idx} className="contents">
                  {pair.over && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(overSelected)}
                      onClick={() => onSelect(fixture, pair.over!.selection, pair.over!.odds, pair.over!.label)}
                      data-testid={`button-corners-over-${pair.line}`}
                    >
                      <span className={`font-medium ${overSelected ? 'text-primary-foreground' : ''}`}>Over {pair.line}</span>
                      <span className={`font-semibold ${overSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over.odds.toFixed(2)}</span>
                    </Button>
                  )}
                  {pair.under && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(underSelected)}
                      onClick={() => onSelect(fixture, pair.under!.selection, pair.under!.odds, pair.under!.label)}
                      data-testid={`button-corners-under-${pair.line}`}
                    >
                      <span className={`font-medium ${underSelected ? 'text-primary-foreground' : ''}`}>Under {pair.line}</span>
                      <span className={`font-semibold ${underSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under.odds.toFixed(2)}</span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Total Cards Renderer - displays cards over/under in grid format
function TotalCardsRenderer({ 
  markets, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  markets: FormattedMarketType[];
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Parse markets into Over/Under pairs grouped by line number
  const parsedOptions = useMemo(() => {
    const pairs: { line: string; over?: MarketOption; under?: MarketOption }[] = [];
    const lineMap = new Map<string, { over?: MarketOption; under?: MarketOption }>();
    
    markets.forEach(market => {
      // Extract line from market name (e.g., "Cards Over/Under 3.5" -> "3.5")
      const lineMatch = market.name.match(/([\d.]+)\s*$/);
      if (!lineMatch) return;
      
      const line = lineMatch[1];
      if (!lineMap.has(line)) lineMap.set(line, {});
      
      market.options.forEach((opt: MarketOption) => {
        const label = opt.label.toLowerCase().trim();
        if (label === 'over') {
          lineMap.get(line)!.over = { ...opt, label: `Over ${line} Cards` };
        } else if (label === 'under') {
          lineMap.get(line)!.under = { ...opt, label: `Under ${line} Cards` };
        }
      });
    });
    
    // Sort by line number and convert to array
    const sortedLines = Array.from(lineMap.keys()).sort((a, b) => parseFloat(a) - parseFloat(b));
    sortedLines.forEach(line => {
      const entry = lineMap.get(line)!;
      if (entry.over || entry.under) {
        pairs.push({ line, ...entry });
      }
    });
    
    return pairs;
  }, [markets]);

  if (parsedOptions.length === 0) {
    return null;
  }

  return (
    <Accordion type="multiple" defaultValue={["item-total-cards"]}>
      <AccordionItem value="item-total-cards" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Total Cards
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {parsedOptions.map((pair, idx) => {
              const overSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
              const underSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
              
              return (
                <div key={idx} className="contents">
                  {pair.over && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(overSelected)}
                      onClick={() => onSelect(fixture, pair.over!.selection, pair.over!.odds, pair.over!.label)}
                      data-testid={`button-cards-over-${pair.line}`}
                    >
                      <span className={`font-medium ${overSelected ? 'text-primary-foreground' : ''}`}>Over {pair.line}</span>
                      <span className={`font-semibold ${overSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over.odds.toFixed(2)}</span>
                    </Button>
                  )}
                  {pair.under && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(underSelected)}
                      onClick={() => onSelect(fixture, pair.under!.selection, pair.under!.odds, pair.under!.label)}
                      data-testid={`button-cards-under-${pair.line}`}
                    >
                      <span className={`font-medium ${underSelected ? 'text-primary-foreground' : ''}`}>Under {pair.line}</span>
                      <span className={`font-semibold ${underSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under.odds.toFixed(2)}</span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Booking 1x2 Renderer - which team gets more bookings (cards)
function Booking1x2Renderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Find Home/Draw/Away options
  const homeOption = market.options.find(o => 
    o.label.toLowerCase().includes(fixture.homeTeam.name.toLowerCase()) ||
    o.label.toLowerCase() === 'home' || 
    o.label === '1'
  );
  const drawOption = market.options.find(o => 
    o.label.toLowerCase() === 'draw' || 
    o.label.toLowerCase() === 'x' ||
    o.label.toLowerCase() === 'tie'
  );
  const awayOption = market.options.find(o => 
    o.label.toLowerCase().includes(fixture.awayTeam.name.toLowerCase()) ||
    o.label.toLowerCase() === 'away' || 
    o.label === '2'
  );

  if (!homeOption && !drawOption && !awayOption) return null;

  const homeSelected = homeOption ? isOptionSelected(selectedLegs, fixture, `Booking 1x2: ${fixture.homeTeam.name}`) : false;
  const drawSelected = drawOption ? isOptionSelected(selectedLegs, fixture, 'Booking 1x2: Draw') : false;
  const awaySelected = awayOption ? isOptionSelected(selectedLegs, fixture, `Booking 1x2: ${fixture.awayTeam.name}`) : false;

  return (
    <Accordion type="multiple" defaultValue={["item-booking-1x2"]}>
      <AccordionItem value="item-booking-1x2" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Booking 1x2
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="space-y-2">
            {homeOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${homeSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, homeOption.selection, homeOption.odds, `Booking 1x2: ${fixture.homeTeam.name}`)}
                data-testid="button-booking-home"
              >
                <span className={`font-medium ${homeSelected ? 'text-primary-foreground' : ''}`}>{fixture.homeTeam.name}</span>
                <span className={`font-semibold ${homeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {drawOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${drawSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, drawOption.selection, drawOption.odds, 'Booking 1x2: Draw')}
                data-testid="button-booking-draw"
              >
                <span className={`font-medium ${drawSelected ? 'text-primary-foreground' : ''}`}>Draw</span>
                <span className={`font-semibold ${drawSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{drawOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {awayOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${awaySelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, awayOption.selection, awayOption.odds, `Booking 1x2: ${fixture.awayTeam.name}`)}
                data-testid="button-booking-away"
              >
                <span className={`font-medium ${awaySelected ? 'text-primary-foreground' : ''}`}>{fixture.awayTeam.name}</span>
                <span className={`font-semibold ${awaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOption.odds.toFixed(2)}</span>
              </Button>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Cards Handicap Renderer - displays Cards European Handicap markets (like Stake's booking race with handicap)
function CardsHandicapRenderer({ 
  markets, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  markets: FormattedMarketType[];
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Sort markets by handicap line
  const sortedMarkets = [...markets].sort((a, b) => {
    const getLine = (name: string) => {
      const match = name.match(/([+-]?\d+)/);
      return match ? parseInt(match[1]) : 0;
    };
    return getLine(a.name) - getLine(b.name);
  });

  return (
    <Accordion type="multiple" defaultValue={["item-cards-handicap"]}>
      <AccordionItem value="item-cards-handicap" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Cards Handicap
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="space-y-4">
            {sortedMarkets.map((market, mIdx) => {
              const lineMatch = market.name.match(/([+-]?\d+)/);
              const line = lineMatch ? lineMatch[1] : '';
              const displayLine = line.startsWith('-') ? line : `+${line}`;
              
              const homeOption = market.options.find(o => 
                o.label.toLowerCase() === 'home' || o.label === '1'
              );
              const drawOption = market.options.find(o => 
                o.label.toLowerCase() === 'draw' || o.label.toLowerCase() === 'x'
              );
              const awayOption = market.options.find(o => 
                o.label.toLowerCase() === 'away' || o.label === '2'
              );

              const homeLabel = `Cards Handicap (${displayLine}): ${fixture.homeTeam.name}`;
              const drawLabel = `Cards Handicap (${displayLine}): Draw`;
              const awayLabel = `Cards Handicap (${displayLine}): ${fixture.awayTeam.name}`;

              const homeSelected = homeOption ? isOptionSelected(selectedLegs, fixture, homeLabel) : false;
              const drawSelected = drawOption ? isOptionSelected(selectedLegs, fixture, drawLabel) : false;
              const awaySelected = awayOption ? isOptionSelected(selectedLegs, fixture, awayLabel) : false;

              return (
                <div key={mIdx} className="space-y-2">
                  <div className="text-sm font-medium text-muted-foreground">Handicap {displayLine}</div>
                  <div className="grid grid-cols-3 gap-2">
                    {homeOption && (
                      <Button
                        variant="outline"
                        className={`flex flex-col items-center justify-center h-auto py-2 ${homeSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                        onClick={() => onSelect(fixture, homeOption.selection, homeOption.odds, homeLabel)}
                        data-testid={`button-cards-handicap-home-${mIdx}`}
                      >
                        <span className={`text-xs ${homeSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{fixture.homeTeam.name.substring(0, 10)}</span>
                        <span className={`font-semibold ${homeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOption.odds.toFixed(2)}</span>
                      </Button>
                    )}
                    {drawOption && (
                      <Button
                        variant="outline"
                        className={`flex flex-col items-center justify-center h-auto py-2 ${drawSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                        onClick={() => onSelect(fixture, drawOption.selection, drawOption.odds, drawLabel)}
                        data-testid={`button-cards-handicap-draw-${mIdx}`}
                      >
                        <span className={`text-xs ${drawSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>Draw</span>
                        <span className={`font-semibold ${drawSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{drawOption.odds.toFixed(2)}</span>
                      </Button>
                    )}
                    {awayOption && (
                      <Button
                        variant="outline"
                        className={`flex flex-col items-center justify-center h-auto py-2 ${awaySelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                        onClick={() => onSelect(fixture, awayOption.selection, awayOption.odds, awayLabel)}
                        data-testid={`button-cards-handicap-away-${mIdx}`}
                      >
                        <span className={`text-xs ${awaySelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{fixture.awayTeam.name.substring(0, 10)}</span>
                        <span className={`font-semibold ${awaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOption.odds.toFixed(2)}</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// First Booking Renderer - which team gets the first yellow card (like Stake's "1st Booking")
function FirstBookingRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Find Home/None/Away options
  const homeOption = market.options.find(o => 
    o.label.toLowerCase().includes(fixture.homeTeam.name.toLowerCase()) ||
    o.label.toLowerCase() === 'home' || 
    o.label === '1'
  );
  const noneOption = market.options.find(o => 
    o.label.toLowerCase() === 'none' || 
    o.label.toLowerCase() === 'no booking' ||
    o.label.toLowerCase() === 'neither'
  );
  const awayOption = market.options.find(o => 
    o.label.toLowerCase().includes(fixture.awayTeam.name.toLowerCase()) ||
    o.label.toLowerCase() === 'away' || 
    o.label === '2'
  );

  if (!homeOption && !noneOption && !awayOption) return null;

  // Create display labels for bet slip
  const homeLabel = `1st Booking: ${fixture.homeTeam.name}`;
  const noneLabel = '1st Booking: None';
  const awayLabel = `1st Booking: ${fixture.awayTeam.name}`;

  const homeSelected = homeOption ? isOptionSelected(selectedLegs, fixture, homeLabel) : false;
  const noneSelected = noneOption ? isOptionSelected(selectedLegs, fixture, noneLabel) : false;
  const awaySelected = awayOption ? isOptionSelected(selectedLegs, fixture, awayLabel) : false;

  return (
    <Accordion type="multiple" defaultValue={["item-first-booking"]}>
      <AccordionItem value="item-first-booking" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          1st Booking
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="space-y-2">
            {homeOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${homeSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, homeOption.selection, homeOption.odds, homeLabel)}
                data-testid="button-first-booking-home"
              >
                <span className={`font-medium ${homeSelected ? 'text-primary-foreground' : ''}`}>{fixture.homeTeam.name}</span>
                <span className={`font-semibold ${homeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {noneOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${noneSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, noneOption.selection, noneOption.odds, noneLabel)}
                data-testid="button-first-booking-none"
              >
                <span className={`font-medium ${noneSelected ? 'text-primary-foreground' : ''}`}>None</span>
                <span className={`font-semibold ${noneSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{noneOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {awayOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${awaySelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, awayOption.selection, awayOption.odds, awayLabel)}
                data-testid="button-first-booking-away"
              >
                <span className={`font-medium ${awaySelected ? 'text-primary-foreground' : ''}`}>{fixture.awayTeam.name}</span>
                <span className={`font-semibold ${awaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOption.odds.toFixed(2)}</span>
              </Button>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Sending Off Renderer - Yes/No for red card
function SendingOffRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const yesOption = market.options.find(o => 
    o.label.toLowerCase() === 'yes' || o.label.toLowerCase() === 'over 0.5'
  );
  const noOption = market.options.find(o => 
    o.label.toLowerCase() === 'no' || o.label.toLowerCase() === 'under 0.5'
  );

  if (!yesOption && !noOption) return null;

  const yesSelected = yesOption ? isOptionSelected(selectedLegs, fixture, 'Sending Off: Yes') : false;
  const noSelected = noOption ? isOptionSelected(selectedLegs, fixture, 'Sending Off: No') : false;

  return (
    <Accordion type="multiple" defaultValue={["item-sending-off"]}>
      <AccordionItem value="item-sending-off" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Sending Off
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="space-y-2">
            {yesOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${yesSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, yesOption.selection, yesOption.odds, 'Sending Off: Yes')}
                data-testid="button-sendingoff-yes"
              >
                <span className={`font-medium ${yesSelected ? 'text-primary-foreground' : ''}`}>Yes</span>
                <span className={`font-semibold ${yesSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{yesOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {noOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${noSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, noOption.selection, noOption.odds, 'Sending Off: No')}
                data-testid="button-sendingoff-no"
              >
                <span className={`font-medium ${noSelected ? 'text-primary-foreground' : ''}`}>No</span>
                <span className={`font-semibold ${noSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{noOption.odds.toFixed(2)}</span>
              </Button>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Team Sending Off Renderer - Yes/No for each team getting a red card (like Stake's team-specific sending off)
function TeamSendingOffRenderer({ 
  homeMarket, 
  awayMarket,
  fixture, 
  onSelect,
  selectedLegs
}: { 
  homeMarket?: FormattedMarketType;
  awayMarket?: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const renderTeamSection = (market: FormattedMarketType, teamName: string, isHome: boolean) => {
    const yesOption = market.options.find(o => 
      o.label.toLowerCase() === 'yes' || o.label.toLowerCase() === 'over 0.5'
    );
    const noOption = market.options.find(o => 
      o.label.toLowerCase() === 'no' || o.label.toLowerCase() === 'under 0.5'
    );

    if (!yesOption && !noOption) return null;

    const prefix = isHome ? 'Home' : 'Away';
    const yesLabel = `${teamName} Sending Off: Yes`;
    const noLabel = `${teamName} Sending Off: No`;
    
    const yesSelected = yesOption ? isOptionSelected(selectedLegs, fixture, yesLabel) : false;
    const noSelected = noOption ? isOptionSelected(selectedLegs, fixture, noLabel) : false;

    return (
      <Accordion type="multiple" defaultValue={[`item-${prefix.toLowerCase()}-sending-off`]}>
        <AccordionItem value={`item-${prefix.toLowerCase()}-sending-off`} className="border rounded-lg mb-3 px-4">
          <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
            {teamName} Sending Off
          </AccordionTrigger>
          <AccordionContent className="pb-4">
            <div className="space-y-2">
              {yesOption && (
                <Button
                  variant="outline"
                  className={`w-full justify-between h-auto py-3 ${yesSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                  onClick={() => onSelect(fixture, yesOption.selection, yesOption.odds, yesLabel)}
                  data-testid={`button-${prefix.toLowerCase()}-sendingoff-yes`}
                >
                  <span className={`font-medium ${yesSelected ? 'text-primary-foreground' : ''}`}>Yes</span>
                  <span className={`font-semibold ${yesSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{yesOption.odds.toFixed(2)}</span>
                </Button>
              )}
              {noOption && (
                <Button
                  variant="outline"
                  className={`w-full justify-between h-auto py-3 ${noSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                  onClick={() => onSelect(fixture, noOption.selection, noOption.odds, noLabel)}
                  data-testid={`button-${prefix.toLowerCase()}-sendingoff-no`}
                >
                  <span className={`font-medium ${noSelected ? 'text-primary-foreground' : ''}`}>No</span>
                  <span className={`font-semibold ${noSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{noOption.odds.toFixed(2)}</span>
                </Button>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    );
  };

  return (
    <>
      {homeMarket && renderTeamSection(homeMarket, fixture.homeTeam.name, true)}
      {awayMarket && renderTeamSection(awayMarket, fixture.awayTeam.name, false)}
    </>
  );
}

// 1st Half - Total Bookings Renderer (Over/Under for first half)
function FirstHalfTotalBookingsRenderer({ 
  markets, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  markets: FormattedMarketType[];
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Parse markets into Over/Under pairs grouped by line number
  const parsedOptions = useMemo(() => {
    const pairs: { line: string; over?: MarketOption; under?: MarketOption }[] = [];
    const lineMap = new Map<string, { over?: MarketOption; under?: MarketOption }>();
    
    markets.forEach(market => {
      // Extract line from market name
      const lineMatch = market.name.match(/([\d.]+)\s*$/);
      if (!lineMatch) {
        // Try to extract from options
        market.options.forEach((opt: MarketOption) => {
          const optLineMatch = opt.label.match(/([\d.]+)/);
          if (optLineMatch) {
            const line = optLineMatch[1];
            if (!lineMap.has(line)) lineMap.set(line, {});
            const label = opt.label.toLowerCase().trim();
            if (label.includes('over')) {
              lineMap.get(line)!.over = { ...opt, label: `1H Over ${line}` };
            } else if (label.includes('under')) {
              lineMap.get(line)!.under = { ...opt, label: `1H Under ${line}` };
            }
          }
        });
        return;
      }
      
      const line = lineMatch[1];
      if (!lineMap.has(line)) lineMap.set(line, {});
      
      market.options.forEach((opt: MarketOption) => {
        const label = opt.label.toLowerCase().trim();
        if (label === 'over' || label.includes('over')) {
          lineMap.get(line)!.over = { ...opt, label: `1H Over ${line}` };
        } else if (label === 'under' || label.includes('under')) {
          lineMap.get(line)!.under = { ...opt, label: `1H Under ${line}` };
        }
      });
    });
    
    const sortedLines = Array.from(lineMap.keys()).sort((a, b) => parseFloat(a) - parseFloat(b));
    sortedLines.forEach(line => {
      const entry = lineMap.get(line)!;
      if (entry.over || entry.under) {
        pairs.push({ line, ...entry });
      }
    });
    
    return pairs;
  }, [markets]);

  if (parsedOptions.length === 0) return null;

  return (
    <Accordion type="multiple" defaultValue={["item-1h-total-bookings"]}>
      <AccordionItem value="item-1h-total-bookings" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          1st Half - Total Bookings
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {parsedOptions.map((pair, idx) => {
              const overSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
              const underSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
              
              return (
                <div key={idx} className="contents">
                  {pair.over && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(overSelected)}
                      onClick={() => onSelect(fixture, pair.over!.selection, pair.over!.odds, pair.over!.label)}
                      data-testid={`button-1h-bookings-over-${pair.line}`}
                    >
                      <span className={`font-medium ${overSelected ? 'text-primary-foreground' : ''}`}>Over {pair.line}</span>
                      <span className={`font-semibold ${overSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over.odds.toFixed(2)}</span>
                    </Button>
                  )}
                  {pair.under && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(underSelected)}
                      onClick={() => onSelect(fixture, pair.under!.selection, pair.under!.odds, pair.under!.label)}
                      data-testid={`button-1h-bookings-under-${pair.line}`}
                    >
                      <span className={`font-medium ${underSelected ? 'text-primary-foreground' : ''}`}>Under {pair.line}</span>
                      <span className={`font-semibold ${underSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under.odds.toFixed(2)}</span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// 1st Half - Sending Off Renderer (Yes/No)
function FirstHalfSendingOffRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const yesOption = market.options.find(o => 
    o.label.toLowerCase() === 'yes' || o.label.toLowerCase() === 'over 0.5'
  );
  const noOption = market.options.find(o => 
    o.label.toLowerCase() === 'no' || o.label.toLowerCase() === 'under 0.5'
  );

  if (!yesOption && !noOption) return null;

  const yesLabel = '1st Half Sending Off: Yes';
  const noLabel = '1st Half Sending Off: No';
  const yesSelected = yesOption ? isOptionSelected(selectedLegs, fixture, yesLabel) : false;
  const noSelected = noOption ? isOptionSelected(selectedLegs, fixture, noLabel) : false;

  return (
    <Accordion type="multiple" defaultValue={["item-1h-sending-off"]}>
      <AccordionItem value="item-1h-sending-off" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          1st Half - Sending Off
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="space-y-2">
            {yesOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${yesSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, yesOption.selection, yesOption.odds, yesLabel)}
                data-testid="button-1h-sendingoff-yes"
              >
                <span className={`font-medium ${yesSelected ? 'text-primary-foreground' : ''}`}>Yes</span>
                <span className={`font-semibold ${yesSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{yesOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {noOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${noSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, noOption.selection, noOption.odds, noLabel)}
                data-testid="button-1h-sendingoff-no"
              >
                <span className={`font-medium ${noSelected ? 'text-primary-foreground' : ''}`}>No</span>
                <span className={`font-semibold ${noSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{noOption.odds.toFixed(2)}</span>
              </Button>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// 1st Half - 1st Booking Renderer (Home/None/Away)
function FirstHalfFirstBookingRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const homeOption = market.options.find(o => 
    o.label.toLowerCase().includes(fixture.homeTeam.name.toLowerCase()) ||
    o.label.toLowerCase() === 'home' || 
    o.label === '1'
  );
  const noneOption = market.options.find(o => 
    o.label.toLowerCase() === 'none' || 
    o.label.toLowerCase() === 'no booking' ||
    o.label.toLowerCase() === 'neither'
  );
  const awayOption = market.options.find(o => 
    o.label.toLowerCase().includes(fixture.awayTeam.name.toLowerCase()) ||
    o.label.toLowerCase() === 'away' || 
    o.label === '2'
  );

  if (!homeOption && !noneOption && !awayOption) return null;

  const homeLabel = `1st Half 1st Booking: ${fixture.homeTeam.name}`;
  const noneLabel = '1st Half 1st Booking: None';
  const awayLabel = `1st Half 1st Booking: ${fixture.awayTeam.name}`;

  const homeSelected = homeOption ? isOptionSelected(selectedLegs, fixture, homeLabel) : false;
  const noneSelected = noneOption ? isOptionSelected(selectedLegs, fixture, noneLabel) : false;
  const awaySelected = awayOption ? isOptionSelected(selectedLegs, fixture, awayLabel) : false;

  return (
    <Accordion type="multiple" defaultValue={["item-1h-first-booking"]}>
      <AccordionItem value="item-1h-first-booking" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          1st Half - 1st Booking
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="space-y-2">
            {homeOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${homeSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, homeOption.selection, homeOption.odds, homeLabel)}
                data-testid="button-1h-first-booking-home"
              >
                <span className={`font-medium ${homeSelected ? 'text-primary-foreground' : ''}`}>{fixture.homeTeam.name}</span>
                <span className={`font-semibold ${homeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {noneOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${noneSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, noneOption.selection, noneOption.odds, noneLabel)}
                data-testid="button-1h-first-booking-none"
              >
                <span className={`font-medium ${noneSelected ? 'text-primary-foreground' : ''}`}>None</span>
                <span className={`font-semibold ${noneSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{noneOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {awayOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-3 ${awaySelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, awayOption.selection, awayOption.odds, awayLabel)}
                data-testid="button-1h-first-booking-away"
              >
                <span className={`font-medium ${awaySelected ? 'text-primary-foreground' : ''}`}>{fixture.awayTeam.name}</span>
                <span className={`font-semibold ${awaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOption.odds.toFixed(2)}</span>
              </Button>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// 1st Half - Team Sending Off Renderer (team-specific 1st half red card Yes/No)
function FirstHalfTeamSendingOffRenderer({ 
  homeMarket, 
  awayMarket,
  fixture, 
  onSelect,
  selectedLegs
}: { 
  homeMarket: FormattedMarketType | undefined;
  awayMarket: FormattedMarketType | undefined;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const renderTeamSection = (market: FormattedMarketType, teamName: string, isHome: boolean) => {
    const yesOption = market.options.find(o => 
      o.label.toLowerCase() === 'yes' || o.label.toLowerCase() === 'over 0.5'
    );
    const noOption = market.options.find(o => 
      o.label.toLowerCase() === 'no' || o.label.toLowerCase() === 'under 0.5'
    );

    if (!yesOption && !noOption) return null;

    const prefix = isHome ? 'Home' : 'Away';
    const yesLabel = `1st Half ${teamName} Sending Off: Yes`;
    const noLabel = `1st Half ${teamName} Sending Off: No`;
    const yesSelected = yesOption ? isOptionSelected(selectedLegs, fixture, yesLabel) : false;
    const noSelected = noOption ? isOptionSelected(selectedLegs, fixture, noLabel) : false;

    return (
      <Accordion type="multiple" defaultValue={[`item-1h-${prefix.toLowerCase()}-sendingoff`]}>
        <AccordionItem value={`item-1h-${prefix.toLowerCase()}-sendingoff`} className="border rounded-lg mb-3 px-4">
          <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
            1st Half - {teamName} Sending Off
          </AccordionTrigger>
          <AccordionContent className="pb-4">
            <div className="space-y-2">
              {yesOption && (
                <Button
                  variant="outline"
                  className={`w-full justify-between h-auto py-3 ${yesSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                  onClick={() => onSelect(fixture, yesOption.selection, yesOption.odds, yesLabel)}
                  data-testid={`button-1h-${prefix.toLowerCase()}-sendingoff-yes`}
                >
                  <span className={`font-medium ${yesSelected ? 'text-primary-foreground' : ''}`}>Yes</span>
                  <span className={`font-semibold ${yesSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{yesOption.odds.toFixed(2)}</span>
                </Button>
              )}
              {noOption && (
                <Button
                  variant="outline"
                  className={`w-full justify-between h-auto py-3 ${noSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                  onClick={() => onSelect(fixture, noOption.selection, noOption.odds, noLabel)}
                  data-testid={`button-1h-${prefix.toLowerCase()}-sendingoff-no`}
                >
                  <span className={`font-medium ${noSelected ? 'text-primary-foreground' : ''}`}>No</span>
                  <span className={`font-semibold ${noSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{noOption.odds.toFixed(2)}</span>
                </Button>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    );
  };

  return (
    <>
      {homeMarket && renderTeamSection(homeMarket, fixture.homeTeam.name, true)}
      {awayMarket && renderTeamSection(awayMarket, fixture.awayTeam.name, false)}
    </>
  );
}

// Basketball Winner (Incl. Overtime) Renderer - Stake.com style
function BasketballWinnerRenderer({
  market,
  fixture,
  onSelect,
  selectedLegs
}: {
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const homeOption = market.options.find(o => /home/i.test(o.label));
  const awayOption = market.options.find(o => /away/i.test(o.label));

  if (!homeOption && !awayOption) return null;

  const homeLabel = `Winner: ${fixture.homeTeam.name}`;
  const awayLabel = `Winner: ${fixture.awayTeam.name}`;
  const homeSelected = homeOption ? isOptionSelected(selectedLegs, fixture, homeLabel) : false;
  const awaySelected = awayOption ? isOptionSelected(selectedLegs, fixture, awayLabel) : false;

  return (
    <Accordion type="multiple" defaultValue={["item-basketball-winner"]}>
      <AccordionItem value="item-basketball-winner" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Winner (Incl. Overtime)
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 gap-2">
            {homeOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-4 px-4 ${homeSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, homeOption.selection, homeOption.odds, homeLabel)}
                data-testid="button-basketball-winner-home"
              >
                <span className={`font-medium text-sm truncate mr-2 ${homeSelected ? 'text-primary-foreground' : ''}`}>{fixture.homeTeam.name}</span>
                <span className={`font-semibold ${homeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOption.odds.toFixed(2)}</span>
              </Button>
            )}
            {awayOption && (
              <Button
                variant="outline"
                className={`w-full justify-between h-auto py-4 px-4 ${awaySelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                onClick={() => onSelect(fixture, awayOption.selection, awayOption.odds, awayLabel)}
                data-testid="button-basketball-winner-away"
              >
                <span className={`font-medium text-sm truncate mr-2 ${awaySelected ? 'text-primary-foreground' : ''}`}>{fixture.awayTeam.name}</span>
                <span className={`font-semibold ${awaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOption.odds.toFixed(2)}</span>
              </Button>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Basketball Handicap (Incl. Overtime) Renderer - Stake.com table style
function BasketballHandicapRenderer({
  market,
  fixture,
  onSelect,
  selectedLegs
}: {
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const [viewMode, setViewMode] = useState<'table' | 'all'>('table');

  // Parse handicap options into home/away pairs by line
  const lineMap = useMemo(() => {
    const map = new Map<number, { home?: MarketOption; away?: MarketOption }>();
    
    market.options.forEach(opt => {
      const isHome = /home/i.test(opt.label);
      const isAway = /away/i.test(opt.label);
      const lineMatch = opt.label.match(/([+-]?\d+(?:\.5)?)/);
      
      if (lineMatch) {
        const line = parseFloat(lineMatch[1]);
        if (!map.has(line)) {
          map.set(line, {});
        }
        const entry = map.get(line)!;
        if (isHome) {
          entry.home = opt;
        } else if (isAway) {
          entry.away = opt;
        }
      }
    });

    return map;
  }, [market.options]);

  // Sort lines - negative lines first (home favorites), then positive
  const sortedLines = useMemo(() => {
    return Array.from(lineMap.keys()).sort((a, b) => a - b);
  }, [lineMap]);

  // Separate home lines (negative) and away lines (positive)
  const homeLines = sortedLines.filter(line => line <= 0);
  const awayLines = sortedLines.filter(line => line > 0);

  if (sortedLines.length === 0) return null;

  const formatLine = (line: number) => (line >= 0 ? `+${line}` : `${line}`);

  return (
    <Accordion type="multiple" defaultValue={["item-basketball-handicap"]}>
      <AccordionItem value="item-basketball-handicap" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          <div className="flex items-center justify-between w-full pr-2">
            <span>Handicap (Incl. Overtime)</span>
            <div className="flex items-center gap-2 text-sm" onClick={(e) => e.stopPropagation()}>
              <button
                className={`px-2 py-1 rounded ${viewMode === 'table' ? 'text-foreground' : 'text-muted-foreground'}`}
                onClick={() => setViewMode('table')}
              >
                Table
              </button>
              <button
                className={`px-2 py-1 rounded ${viewMode === 'all' ? 'text-foreground' : 'text-muted-foreground'}`}
                onClick={() => setViewMode('all')}
              >
                All
              </button>
            </div>
          </div>
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          {viewMode === 'table' ? (
            <div className="grid grid-cols-2 gap-4">
              {/* Home Team Column */}
              <div className="space-y-2">
                <div className="text-center text-sm font-medium text-muted-foreground pb-2">
                  {fixture.homeTeam.name}
                </div>
                {homeLines.map(line => {
                  const entry = lineMap.get(line);
                  if (!entry?.home) return null;
                  const label = `Handicap: ${fixture.homeTeam.name} ${formatLine(line)}`;
                  const isSelected = isOptionSelected(selectedLegs, fixture, label);
                  return (
                    <Button
                      key={line}
                      variant="outline"
                      className={`w-full justify-between h-auto py-3 ${isSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                      onClick={() => onSelect(fixture, entry.home!.selection, entry.home!.odds, label)}
                      data-testid={`button-handicap-home-${line}`}
                    >
                      <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{formatLine(line)}</span>
                      <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{entry.home.odds.toFixed(2)}</span>
                    </Button>
                  );
                })}
              </div>
              {/* Away Team Column */}
              <div className="space-y-2">
                <div className="text-center text-sm font-medium text-muted-foreground pb-2">
                  {fixture.awayTeam.name}
                </div>
                {awayLines.map(line => {
                  const entry = lineMap.get(line);
                  if (!entry?.away) return null;
                  const awayLine = -line; // Display opposite line for away
                  const label = `Handicap: ${fixture.awayTeam.name} ${formatLine(awayLine)}`;
                  const isSelected = isOptionSelected(selectedLegs, fixture, label);
                  return (
                    <Button
                      key={line}
                      variant="outline"
                      className={`w-full justify-between h-auto py-3 ${isSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                      onClick={() => onSelect(fixture, entry.away!.selection, entry.away!.odds, label)}
                      data-testid={`button-handicap-away-${line}`}
                    >
                      <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{formatLine(awayLine)}</span>
                      <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{entry.away.odds.toFixed(2)}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {market.options.map((opt, idx) => {
                const lineMatch = opt.label.match(/([+-]?\d+(?:\.5)?)/);
                const line = lineMatch ? lineMatch[1] : '';
                const isHome = /home/i.test(opt.label);
                const teamName = isHome ? fixture.homeTeam.name : fixture.awayTeam.name;
                const label = `Handicap: ${teamName} ${line}`;
                const isSelected = isOptionSelected(selectedLegs, fixture, label);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, label)}
                    data-testid={`button-handicap-all-${idx}`}
                  >
                    <span className="font-medium text-sm">{teamName.split(' ').pop()} {line}</span>
                    <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Basketball Total Points Renderer - Over/Under totals
function BasketballTotalsRenderer({
  market,
  fixture,
  onSelect,
  selectedLegs
}: {
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const [viewMode, setViewMode] = useState<'table' | 'all'>('table');

  // Parse over/under options into pairs by line
  const lineMap = useMemo(() => {
    const map = new Map<number, { over?: MarketOption; under?: MarketOption }>();
    
    market.options.forEach(opt => {
      const isOver = /over/i.test(opt.label);
      const isUnder = /under/i.test(opt.label);
      const lineMatch = opt.label.match(/(\d+(?:\.5)?)/);
      
      if (lineMatch) {
        const line = parseFloat(lineMatch[1]);
        if (!map.has(line)) {
          map.set(line, {});
        }
        const entry = map.get(line)!;
        if (isOver) {
          entry.over = opt;
        } else if (isUnder) {
          entry.under = opt;
        }
      }
    });

    return map;
  }, [market.options]);

  // Sort lines by value
  const sortedLines = useMemo(() => {
    return Array.from(lineMap.keys()).sort((a, b) => a - b);
  }, [lineMap]);

  if (sortedLines.length === 0) return null;

  return (
    <Accordion type="multiple" defaultValue={["item-basketball-totals"]}>
      <AccordionItem value="item-basketball-totals" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          <div className="flex items-center justify-between w-full pr-2">
            <span>Total Points (Incl. Overtime)</span>
            <div className="flex items-center gap-2 text-sm" onClick={(e) => e.stopPropagation()}>
              <button
                className={`px-2 py-1 rounded ${viewMode === 'table' ? 'text-foreground' : 'text-muted-foreground'}`}
                onClick={() => setViewMode('table')}
              >
                Table
              </button>
              <button
                className={`px-2 py-1 rounded ${viewMode === 'all' ? 'text-foreground' : 'text-muted-foreground'}`}
                onClick={() => setViewMode('all')}
              >
                All
              </button>
            </div>
          </div>
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          {viewMode === 'table' ? (
            <div className="grid grid-cols-2 gap-4">
              {/* Over Column */}
              <div className="space-y-2">
                <div className="text-center text-sm font-medium text-muted-foreground pb-2">
                  Over
                </div>
                {sortedLines.map(line => {
                  const entry = lineMap.get(line);
                  if (!entry?.over) return null;
                  const label = `Total Points: Over ${line}`;
                  const isSelected = isOptionSelected(selectedLegs, fixture, label);
                  return (
                    <Button
                      key={`over-${line}`}
                      variant="outline"
                      className={`w-full justify-between h-auto py-3 ${isSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                      onClick={() => onSelect(fixture, entry.over!.selection, entry.over!.odds, label)}
                      data-testid={`button-totals-over-${line}`}
                    >
                      <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                      <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{entry.over.odds.toFixed(2)}</span>
                    </Button>
                  );
                })}
              </div>
              {/* Under Column */}
              <div className="space-y-2">
                <div className="text-center text-sm font-medium text-muted-foreground pb-2">
                  Under
                </div>
                {sortedLines.map(line => {
                  const entry = lineMap.get(line);
                  if (!entry?.under) return null;
                  const label = `Total Points: Under ${line}`;
                  const isSelected = isOptionSelected(selectedLegs, fixture, label);
                  return (
                    <Button
                      key={`under-${line}`}
                      variant="outline"
                      className={`w-full justify-between h-auto py-3 ${isSelected ? 'bg-primary text-primary-foreground border-primary' : ''}`}
                      onClick={() => onSelect(fixture, entry.under!.selection, entry.under!.odds, label)}
                      data-testid={`button-totals-under-${line}`}
                    >
                      <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{line}</span>
                      <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{entry.under.odds.toFixed(2)}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {market.options.map((opt, idx) => {
                const lineMatch = opt.label.match(/(\d+(?:\.5)?)/);
                const line = lineMatch ? lineMatch[1] : '';
                const isOver = /over/i.test(opt.label);
                const label = `Total Points: ${isOver ? 'Over' : 'Under'} ${line}`;
                const isSelected = isOptionSelected(selectedLegs, fixture, label);
                return (
                  <Button
                    key={idx}
                    variant="outline"
                    className={getOddsButtonClasses(isSelected)}
                    onClick={() => onSelect(fixture, opt.selection, opt.odds, label)}
                    data-testid={`button-totals-all-${idx}`}
                  >
                    <span className="font-medium text-sm">{isOver ? 'O' : 'U'} {line}</span>
                    <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                  </Button>
                );
              })}
            </div>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Team Corners Renderer - displays Home/Away team corner over/under in separate sections
function TeamCornersRenderer({ 
  homeMarkets,
  awayMarkets,
  fixture, 
  onSelect,
  selectedLegs
}: { 
  homeMarkets: FormattedMarketType[];
  awayMarkets: FormattedMarketType[];
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Parse markets into line pairs
  const parseMarkets = (markets: FormattedMarketType[], prefix: string) => {
    const pairs: { line: string; over?: { odds: number; selection: string; label: string }; under?: { odds: number; selection: string; label: string } }[] = [];
    
    markets.forEach(m => {
      const lineMatch = m.name.match(/[\d.]+$/);
      const line = lineMatch ? lineMatch[0] : '';
      
      if (!line) return;
      
      let pair = pairs.find(p => p.line === line);
      if (!pair) {
        pair = { line };
        pairs.push(pair);
      }
      
      m.options.forEach(opt => {
        if (opt.label.toLowerCase() === 'over') {
          pair!.over = { odds: opt.odds, selection: opt.selection, label: `${prefix} Over ${line}` };
        } else if (opt.label.toLowerCase() === 'under') {
          pair!.under = { odds: opt.odds, selection: opt.selection, label: `${prefix} Under ${line}` };
        }
      });
    });
    
    return pairs.sort((a, b) => parseFloat(a.line) - parseFloat(b.line));
  };

  const homeLinePairs = useMemo(() => parseMarkets(homeMarkets, 'Home'), [homeMarkets]);
  const awayLinePairs = useMemo(() => parseMarkets(awayMarkets, 'Away'), [awayMarkets]);

  const renderSection = (
    title: string, 
    linePairs: typeof homeLinePairs, 
    testIdPrefix: string
  ) => {
    if (linePairs.length === 0) return null;
    
    return (
      <Accordion type="multiple" defaultValue={[`item-${testIdPrefix}-corners`]}>
        <AccordionItem value={`item-${testIdPrefix}-corners`} className="border rounded-lg mb-3 px-4">
          <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
            {title}
          </AccordionTrigger>
          <AccordionContent className="pb-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {linePairs.map((pair) => {
                const overSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
                const underSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
                
                return (
                  <div key={pair.line} className="contents">
                    {pair.over && (
                      <Button
                        variant="outline"
                        className={getOddsButtonClasses(overSelected)}
                        onClick={() => onSelect(fixture, pair.over!.selection, pair.over!.odds, pair.over!.label)}
                        data-testid={`button-${testIdPrefix}-corners-over-${pair.line}`}
                      >
                        <span className={`font-medium ${overSelected ? 'text-primary-foreground' : ''}`}>Over {pair.line}</span>
                        <span className={`font-semibold ${overSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over.odds.toFixed(2)}</span>
                      </Button>
                    )}
                    {pair.under && (
                      <Button
                        variant="outline"
                        className={getOddsButtonClasses(underSelected)}
                        onClick={() => onSelect(fixture, pair.under!.selection, pair.under!.odds, pair.under!.label)}
                        data-testid={`button-${testIdPrefix}-corners-under-${pair.line}`}
                      >
                        <span className={`font-medium ${underSelected ? 'text-primary-foreground' : ''}`}>Under {pair.line}</span>
                        <span className={`font-semibold ${underSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under.odds.toFixed(2)}</span>
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    );
  };

  if (homeLinePairs.length === 0 && awayLinePairs.length === 0) return null;

  // Get team names from fixture
  const homeTeam = fixture.homeTeam?.name || 'Home Team';
  const awayTeam = fixture.awayTeam?.name || 'Away Team';

  return (
    <>
      {renderSection(`${homeTeam} Total Corners`, homeLinePairs, 'home')}
      {renderSection(`${awayTeam} Total Corners`, awayLinePairs, 'away')}
    </>
  );
}

// 1st Half Total Corners Renderer - displays first half corner over/under in grid
function FirstHalfCornersRenderer({ 
  markets, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  markets: FormattedMarketType[];
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Parse markets and create Over/Under pairs grouped by line
  const linePairs = useMemo(() => {
    const pairs: { line: string; over?: { odds: number; selection: string; label: string }; under?: { odds: number; selection: string; label: string } }[] = [];
    
    markets.forEach(m => {
      // Extract line from market name (e.g., "Total Corners (1st Half) 5" -> "5")
      const lineMatch = m.name.match(/[\d.]+$/);
      const line = lineMatch ? lineMatch[0] : '';
      
      if (!line) return;
      
      let pair = pairs.find(p => p.line === line);
      if (!pair) {
        pair = { line };
        pairs.push(pair);
      }
      
      m.options.forEach(opt => {
        if (opt.label.toLowerCase() === 'over') {
          pair!.over = { odds: opt.odds, selection: opt.selection, label: `Over ${line}` };
        } else if (opt.label.toLowerCase() === 'under') {
          pair!.under = { odds: opt.odds, selection: opt.selection, label: `Under ${line}` };
        }
      });
    });
    
    // Sort by line number
    return pairs.sort((a, b) => parseFloat(a.line) - parseFloat(b.line));
  }, [markets]);

  if (linePairs.length === 0) return null;

  return (
    <Accordion type="multiple" defaultValue={["item-1st-half-corners"]}>
      <AccordionItem value="item-1st-half-corners" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          1st Half - Total Corners
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {linePairs.map((pair) => {
              const overSelected = pair.over ? isOptionSelected(selectedLegs, fixture, pair.over.label) : false;
              const underSelected = pair.under ? isOptionSelected(selectedLegs, fixture, pair.under.label) : false;
              
              return (
                <div key={pair.line} className="contents">
                  {pair.over && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(overSelected)}
                      onClick={() => onSelect(fixture, pair.over!.selection, pair.over!.odds, pair.over!.label)}
                      data-testid={`button-1st-half-corners-over-${pair.line}`}
                    >
                      <span className={`font-medium ${overSelected ? 'text-primary-foreground' : ''}`}>Over {pair.line}</span>
                      <span className={`font-semibold ${overSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.over.odds.toFixed(2)}</span>
                    </Button>
                  )}
                  {pair.under && (
                    <Button
                      variant="outline"
                      className={getOddsButtonClasses(underSelected)}
                      onClick={() => onSelect(fixture, pair.under!.selection, pair.under!.odds, pair.under!.label)}
                      data-testid={`button-1st-half-corners-under-${pair.line}`}
                    >
                      <span className={`font-medium ${underSelected ? 'text-primary-foreground' : ''}`}>Under {pair.line}</span>
                      <span className={`font-semibold ${underSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{pair.under.odds.toFixed(2)}</span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Corner Range Renderer - displays corner range bets in a grid like Stake (e.g., "0-8", "9-11", "12+")
function CornerRangeRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Sort options by range start value for consistent display
  const sortedOptions = useMemo(() => {
    return [...market.options].sort((a, b) => {
      // Extract first number from range (e.g., "0-8" -> 0, "12+" -> 12)
      const aMatch = a.label.match(/^(\d+)/);
      const bMatch = b.label.match(/^(\d+)/);
      const aNum = aMatch ? parseInt(aMatch[1]) : 999;
      const bNum = bMatch ? parseInt(bMatch[1]) : 999;
      return aNum - bNum;
    });
  }, [market.options]);

  if (sortedOptions.length === 0) {
    return null;
  }

  return (
    <Accordion type="multiple" defaultValue={["item-corner-range"]}>
      <AccordionItem value="item-corner-range" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Corner Range
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {sortedOptions.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-corner-range-${idx}`}
                >
                  <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// First Corner Renderer - displays which team will take the first corner (Home, None, Away)
function FirstCornerRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Order options: Home first, None middle, Away last
  const orderedOptions = useMemo(() => {
    const homeTeamName = fixture.homeTeam.name;
    const awayTeamName = fixture.awayTeam.name;
    
    const home = market.options.find(o => 
      o.label.toLowerCase().includes('home') || 
      o.label.toLowerCase() === homeTeamName.toLowerCase() ||
      o.label.toLowerCase().includes(homeTeamName.split(' ')[0].toLowerCase())
    );
    const away = market.options.find(o => 
      o.label.toLowerCase().includes('away') || 
      o.label.toLowerCase() === awayTeamName.toLowerCase() ||
      o.label.toLowerCase().includes(awayTeamName.split(' ')[0].toLowerCase())
    );
    const none = market.options.find(o => 
      o.label.toLowerCase() === 'none' || 
      o.label.toLowerCase() === 'no corner' ||
      o.label.toLowerCase() === 'draw'
    );
    
    // Return in order: home, none, away (filter out undefined)
    return [
      home ? { ...home, displayLabel: homeTeamName } : null,
      none ? { ...none, displayLabel: 'None' } : null,
      away ? { ...away, displayLabel: awayTeamName } : null
    ].filter(Boolean) as (typeof market.options[0] & { displayLabel: string })[];
  }, [market.options, fixture]);

  if (orderedOptions.length === 0) {
    return null;
  }

  return (
    <Accordion type="multiple" defaultValue={["item-first-corner"]}>
      <AccordionItem value="item-first-corner" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          1st Corner
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {orderedOptions.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-first-corner-${idx}`}
                >
                  <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.displayLabel}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Corner 1x2 Renderer - who gets more corners (Home/Draw/Away)
function Corner1x2Renderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const homeTeamName = fixture.homeTeam.name;
  const awayTeamName = fixture.awayTeam.name;
  
  // Order: Home, Draw, Away
  const orderedOptions = useMemo(() => {
    const home = market.options.find(o => o.label.toLowerCase() === 'home' || o.label.toLowerCase().includes(homeTeamName.toLowerCase()));
    const draw = market.options.find(o => o.label.toLowerCase() === 'draw');
    const away = market.options.find(o => o.label.toLowerCase() === 'away' || o.label.toLowerCase().includes(awayTeamName.toLowerCase()));
    
    return [
      home ? { ...home, displayLabel: homeTeamName } : null,
      draw ? { ...draw, displayLabel: 'Draw' } : null,
      away ? { ...away, displayLabel: awayTeamName } : null
    ].filter(Boolean) as (typeof market.options[0] & { displayLabel: string })[];
  }, [market.options, homeTeamName, awayTeamName]);

  if (orderedOptions.length === 0) return null;

  return (
    <Accordion type="multiple" defaultValue={["item-corner-1x2"]}>
      <AccordionItem value="item-corner-1x2" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Corner 1x2
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {orderedOptions.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-corner-1x2-${idx}`}
                >
                  <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.displayLabel}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Corner Handicap Renderer - handicap betting on corners
function CornerHandicapRenderer({ 
  markets, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  markets: FormattedMarketType[];
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  const homeTeamName = fixture.homeTeam.name;
  const awayTeamName = fixture.awayTeam.name;
  
  // Parse handicap lines and organize options
  const handicapOptions = useMemo(() => {
    const options: { label: string; displayLabel: string; odds: number; selection: string }[] = [];
    
    markets.forEach(m => {
      // Extract handicap value from market name (e.g., "Corners Asian Handicap -2.5" -> "-2.5")
      const handicapMatch = m.name.match(/[-+]?\d+\.?\d*/);
      const handicap = handicapMatch ? handicapMatch[0] : '';
      
      m.options.forEach(opt => {
        const isHome = opt.label.toLowerCase() === 'home';
        const isAway = opt.label.toLowerCase() === 'away';
        
        if (isHome) {
          options.push({
            label: opt.label,
            displayLabel: `${homeTeamName} (${handicap})`,
            odds: opt.odds,
            selection: opt.selection
          });
        } else if (isAway) {
          // Away gets opposite handicap sign
          const awayHandicap = handicap.startsWith('-') ? handicap.replace('-', '+') : handicap.replace('+', '-');
          options.push({
            label: opt.label,
            displayLabel: `${awayTeamName} (${awayHandicap})`,
            odds: opt.odds,
            selection: opt.selection
          });
        }
      });
    });
    
    return options;
  }, [markets, homeTeamName, awayTeamName]);

  if (handicapOptions.length === 0) return null;

  return (
    <Accordion type="multiple" defaultValue={["item-corner-handicap"]}>
      <AccordionItem value="item-corner-handicap" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Corner Handicap
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {handicapOptions.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-corner-handicap-${idx}`}
                >
                  <span className={`font-medium text-xs ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.displayLabel}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Odd/Even Corners Renderer
function OddEvenCornersRenderer({ 
  market, 
  fixture, 
  onSelect,
  selectedLegs
}: { 
  market: FormattedMarketType;
  fixture: ApiFixture;
  onSelect: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  selectedLegs: BetLeg[];
}) {
  // Order: Odd first, Even second
  const orderedOptions = useMemo(() => {
    const odd = market.options.find(o => o.label.toLowerCase() === 'odd');
    const even = market.options.find(o => o.label.toLowerCase() === 'even');
    return [odd, even].filter(Boolean) as typeof market.options;
  }, [market.options]);

  if (orderedOptions.length === 0) return null;

  return (
    <Accordion type="multiple" defaultValue={["item-odd-even-corners"]}>
      <AccordionItem value="item-odd-even-corners" className="border rounded-lg mb-3 px-4">
        <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
          Odd/Even Corners
        </AccordionTrigger>
        <AccordionContent className="pb-4">
          <div className="grid grid-cols-2 gap-2">
            {orderedOptions.map((opt, idx) => {
              const isSelected = isOptionSelected(selectedLegs, fixture, opt.label);
              return (
                <Button
                  key={idx}
                  variant="outline"
                  className={getOddsButtonClasses(isSelected)}
                  onClick={() => onSelect(fixture, opt.selection, opt.odds, opt.label)}
                  data-testid={`button-odd-even-corners-${idx}`}
                >
                  <span className={`font-medium ${isSelected ? 'text-primary-foreground' : ''}`}>{opt.label}</span>
                  <span className={`font-semibold ${isSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{opt.odds.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export default function CreateSlip() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const [title, setTitle] = useState("");
  const price = 10; // Fixed price in USDC
  const [insight, setInsight] = useState("");
  const [legs, setLegs] = useState<BetLeg[]>([]);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [isMobileBetSlipOpen, setIsMobileBetSlipOpen] = useState(false);
  const [betslipPulse, setBetslipPulse] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(null);
  const [selectedFixture, setSelectedFixture] = useState<ApiFixture | null>(null);
  const [betCategory, setBetCategory] = useState("main");
  const [selectedSport, setSelectedSport] = useState<'soccer' | 'tennis' | 'basketball' | 'hockey'>('soccer');
  const [showAllMarkets, setShowAllMarkets] = useState(false);
  
  // Mutation to create bet slip
  const createBetSlipMutation = useMutation({
    mutationFn: async (data: { 
      userId: string; 
      title: string; 
      legs: BetLeg[]; 
      combinedOdds: number; 
      price: number; 
      isPublic: boolean 
    }) => {
      const response = await apiRequest('POST', '/api/betslips', data);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/betslips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/betslips/public'] });
      setShowConfirmDialog(false);
      setShowSuccessDialog(true);
      setLegs([]);
      setTitle("");
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to save bet slip",
        description: error.message,
        variant: "destructive",
      });
      setIsSaving(false);
    },
  });

  // Fetch popular leagues from API
  const { data: leaguesData, isLoading: leaguesLoading } = useQuery<{ leagues: ApiLeague[] }>({
    queryKey: ['/api/sports/leagues/popular'],
  });

  // Fetch basketball leagues from API
  const { data: basketballLeaguesData, isLoading: basketballLeaguesLoading } = useQuery<{ leagues: ApiLeague[] }>({
    queryKey: ['/api/basketball/leagues'],
  });

  // Check if current league is basketball (used for routing to correct API)
  const isBasketballLeagueSelected = selectedLeagueId ? 
    (basketballLeaguesData?.leagues || []).some(l => l.id.toString() === selectedLeagueId) : false;

  // Fetch fixtures for selected league (supports both soccer and basketball)
  const { data: fixturesData, isLoading: fixturesLoading } = useQuery<{ fixtures: ApiFixture[] }>({
    queryKey: ['fixtures', selectedLeagueId, isBasketballLeagueSelected],
    queryFn: async () => {
      const endpoint = isBasketballLeagueSelected 
        ? `/api/basketball/fixtures?leagueId=${selectedLeagueId}`
        : `/api/sports/fixtures?leagueId=${selectedLeagueId}`;
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error('Failed to fetch fixtures');
      return res.json();
    },
    enabled: !!selectedLeagueId,
  });

  // Fetch odds for selected match with smart line filtering (supports soccer and basketball)
  const { data: oddsData, isLoading: oddsLoading } = useQuery<{ odds: ApiOdds }>({
    queryKey: ['fullOdds', selectedFixture?.id, showAllMarkets, isBasketballLeagueSelected],
    queryFn: async () => {
      const matchId = selectedFixture?.id;
      if (!matchId) return { odds: { matchId: "", markets: [] } };
      
      // Basketball uses simpler odds fetching (no smart line filtering needed)
      if (isBasketballLeagueSelected) {
        const res = await fetch(`/api/basketball/odds/${matchId}`);
        if (!res.ok) throw new Error('Failed to fetch basketball odds');
        return res.json();
      }
      
      // Soccer: First, get basic odds to understand match profile for smart line filtering
      let matchContext: { homeOdds?: number; awayOdds?: number } = {};
      try {
        const basicRes = await fetch(`/api/sports/odds/${matchId}`);
        if (basicRes.ok) {
          const basicData = await basicRes.json();
          const h2h = basicData.odds?.markets?.find((m: { name: string; outcomes?: MarketOption[]; options?: MarketOption[] }) => 
            m.name.toLowerCase().includes('match') || 
            m.name.toLowerCase().includes('1x2') ||
            m.name.toLowerCase() === 'match winner'
          );
          if (h2h) {
            // API uses 'outcomes' not 'options'
            const outcomes = h2h.outcomes || h2h.options || [];
            const home = outcomes.find((o: MarketOption) => 
              o.label?.toLowerCase().includes('home') || o.label === '1'
            );
            const away = outcomes.find((o: MarketOption) => 
              o.label?.toLowerCase().includes('away') || o.label === '2'
            );
            matchContext = {
              homeOdds: home?.odds,
              awayOdds: away?.odds
            };
          }
        }
      } catch (e) {
        console.warn('Could not get match context for smart filtering');
      }
      
      // Now get full odds with match context for smart Asian line filtering
      const url = showAllMarkets 
        ? `/api/sports/full-odds/${matchId}?all=true`
        : `/api/sports/full-odds/${matchId}`;
      
      try {
        const fullRes = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ matchContext })
        });
        if (fullRes.ok) {
          return fullRes.json();
        }
      } catch (e) {
        console.warn('FullOdds POST failed, trying GET');
      }
      
      // Fallback to GET without context
      try {
        const fullRes = await fetch(url);
        if (fullRes.ok) {
          return fullRes.json();
        }
      } catch (e) {
        console.warn('FullOdds GET failed, falling back to basic odds');
      }
      
      const basicRes = await fetch(`/api/sports/odds/${matchId}`);
      if (!basicRes.ok) throw new Error('Failed to fetch odds');
      return basicRes.json();
    },
    enabled: !!selectedFixture?.id,
  });

  // Set default league when leagues are loaded
  useEffect(() => {
    if (leaguesData?.leagues && leaguesData.leagues.length > 0 && !selectedLeagueId) {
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
  const basketballLeagues = basketballLeaguesData?.leagues || [];
  const fixtures = fixturesData?.fixtures || [];
  
  const selectedLeague = leagues.find(l => l.id.toString() === selectedLeagueId) || 
                         basketballLeagues.find(l => l.id.toString() === selectedLeagueId);
  const matchOdds = oddsData?.odds;

  const handleOddsClick = (fixture: ApiFixture, selection: string, odds: number, customLabel?: string) => {
    const selectionText = customLabel || selection;
    const eventName = `${fixture.homeTeam.name} vs ${fixture.awayTeam.name}`;
    
    // Check if this bet is already in the betslip
    const existingLegIndex = legs.findIndex(
      leg => leg.event === eventName && leg.selection === selectionText
    );
    
    if (existingLegIndex !== -1) {
      // Remove the bet (toggle off)
      setLegs(legs.filter((_, idx) => idx !== existingLegIndex));
    } else {
      // Add the bet (toggle on)
      const leg: BetLeg = {
        id: Date.now().toString(),
        fixtureId: String(fixture.id),
        event: eventName,
        selection: selectionText,
        odds: odds,
        market: selection,
        startTime: `${formatLocalDate(fixture.utcTimestamp, fixture.date)} ${formatLocalTime(fixture.utcTimestamp, fixture.time)}`,
      };

      setLegs([...legs, leg]);
      
      // Trigger pulse animation on mobile betslip button
      if (window.innerWidth < 768) {
        setBetslipPulse(true);
        setTimeout(() => setBetslipPulse(false), 600);
      }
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
    if (!isAuthenticated) {
      toast({
        title: "Sign in required",
        description: "Please sign in to save your bet slip",
        variant: "destructive",
      });
      window.location.href = "/api/login";
      return;
    }
    setShowConfirmDialog(true);
  };

  const confirmListSlip = () => {
    if (!user?.id) {
      toast({
        title: "Sign in required",
        description: "Please sign in to save your bet slip",
        variant: "destructive",
      });
      return;
    }
    
    setIsSaving(true);
    
    // Convert combinedOdds to integer (multiply by 100 to preserve decimals)
    const combinedOddsInt = Math.round(calculateCombinedOdds() * 100);
    
    createBetSlipMutation.mutate({
      userId: user.id,
      title: title || `${legs.length} Leg Parlay`,
      legs: legs,
      combinedOdds: combinedOddsInt,
      price: price,
      isPublic: true,
    });
  };

  const goToMySlips = () => {
    setShowSuccessDialog(false);
    setLocation('/dashboard?tab=created');
  };

  const hasRealOdds = matchOdds?.markets && matchOdds.markets.length > 0;
  
  // Define the specific markets to show under "Main" tab (like Stake does)
  const MAIN_MARKET_PATTERNS = [
    // 1x2 (Match Result)
    { pattern: /^(1x2|match result|match winner|full\s*time\s*result)$/i, name: '1X2' },
    { pattern: /1x2/i, name: '1X2' },
    { pattern: /match\s*(result|winner)/i, name: '1X2' },
    // Draw No Bet (only full-time, not half-specific)
    { pattern: /^draw\s*no\s*bet$/i, name: 'Draw No Bet' },
    // Double Chance
    { pattern: /double\s*chance/i, name: 'Double Chance' },
    // Asian Total (Over/Under with .25, .75 lines)
    { pattern: /asian\s*total|asian\s*(over|under)|total\s*goals?\s*asian/i, name: 'Asian Total' },
    // Asian Handicap (only full-time consolidated, not half-specific)
    { pattern: /^asian\s*handicap$/i, name: 'Asian Handicap' },
    // Both Teams to Score (only full-time, not half-specific)
    { pattern: /^both\s*teams?\s*to\s*score$|^btts$/i, name: 'Both Teams to Score' },
    // 1X2 & Both Teams to Score (combo) - matches "Results/Both Teams To Score"
    { pattern: /results?\/both|1x2.*(both|btts)|(both|btts).*1x2|result.*(both|btts)|(both|btts).*result/i, name: '1X2 & Both Teams to Score' },
    // Halftime/Fulltime
    { pattern: /half\s*time.*full\s*time|ht.*ft|halftime.*fulltime/i, name: 'Halftime/Fulltime' },
    // Anytime Goal Scorer
    { pattern: /anytime\s*goal\s*scorer|anytime\s*scorer/i, name: 'Anytime Goal Scorer' },
  ];

  const isMainMarket = (marketName: string): boolean => {
    return MAIN_MARKET_PATTERNS.some(({ pattern }) => pattern.test(marketName));
  };

  const classifyMarket = (marketName: string): 'main' | 'goals' | 'corners' | 'cards' | 'other' => {
    const lowerName = marketName.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ');
    
    // Check if it's one of the specific main markets (includes goalscorer)
    if (isMainMarket(marketName)) return 'main';
    
    const cornerPatterns = ['corner', 'corners'];
    if (cornerPatterns.some(p => lowerName.includes(p))) return 'corners';
    
    const cardPatterns = ['card', 'cards', 'book', 'booking', 'red ', 'yellow', 'sent off', 'dismissal'];
    if (cardPatterns.some(p => lowerName.includes(p))) return 'cards';
    
    const goalPatterns = [
      'goal', 'goals', 'over', 'under', 'o u', 'total', 'score', 'scoring',
      'ht ft', 'correct score', 'first half', 'second half', '1st half', '2nd half',
      'halftime', 'half time', 'exact', 'clean sheet', 'to score', 'scorer',
      'anytime', 'first goal', 'last goal', 'winning margin', 'goal line',
      'highest', 'margin', 'odd', 'even'
    ];
    if (goalPatterns.some(p => lowerName.includes(p))) return 'goals';
    
    // Legacy main patterns for fallback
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

    // Track seen market names to prevent duplicates from different bookmakers
    const seenMarkets: Record<MarketCategory, Set<string>> = {
      main: new Set(),
      goals: new Set(),
      corners: new Set(),
      cards: new Set(),
      other: new Set()
    };

    odds.markets.forEach(market => {
      const category = classifyMarket(market.name);
      const normalizedName = market.name.toLowerCase().trim();
      
      // Skip if we've already seen this market name in this category
      if (seenMarkets[category].has(normalizedName)) {
        return;
      }
      seenMarkets[category].add(normalizedName);
      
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
      
      // Duplicate Asian Total to goals tab (first market in Goals)
      // Only duplicate if not already in goals category, and clone to avoid shared references
      if (category !== 'goals' && /asian\s*total|asian\s*(over|under)|total\s*goals?\s*asian/i.test(market.name)) {
        if (!seenMarkets.goals.has(normalizedName)) {
          seenMarkets.goals.add(normalizedName);
          result.goals.push({ ...formattedMarket, options: [...formattedMarket.options] });
        }
      }
      
      // Duplicate Both Teams to Score to goals tab
      if (category !== 'goals' && /both\s*teams?\s*to\s*score|^btts$/i.test(market.name)) {
        if (!seenMarkets.goals.has(normalizedName)) {
          seenMarkets.goals.add(normalizedName);
          result.goals.push({ ...formattedMarket, options: [...formattedMarket.options] });
        }
      }
    });

    return result;
  };

  const categorizedMarkets = getCategorizedMarkets(matchOdds);
  
  // Define the order of main markets (like Stake display order)
  const MAIN_MARKET_ORDER = [
    '1X2',
    'Draw No Bet',
    'Double Chance',
    'Asian Total',
    'Asian Handicap',
    'Both Teams to Score',
    '1X2 & Both Teams to Score',
    'Halftime/Fulltime',
    'Anytime Goal Scorer',
  ];
  
  // Get the display name order priority
  const getMarketOrderPriority = (marketName: string): number => {
    const displayName = getMarketDisplayName(marketName);
    const index = MAIN_MARKET_ORDER.indexOf(displayName);
    return index === -1 ? 999 : index;
  };
  
  // Filter main markets to only show the specific markets we want (like Stake)
  // Only display markets if they have odds data available, then sort by priority
  const mainMarketsToShow = categorizedMarkets.main
    .filter(market => isMainMarket(market.name) && market.options.length > 0)
    .sort((a, b) => getMarketOrderPriority(a.name) - getMarketOrderPriority(b.name));

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header />
      
      {/* Auth Gate Overlay */}
      {!isAuthenticated && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm" style={{ top: '64px' }}>
          <Card className="w-full max-w-md mx-4">
            <CardHeader className="text-center space-y-2 pb-4">
              <h2 className="text-2xl font-bold">Sign In Required</h2>
              <p className="text-muted-foreground">
                Create an account or sign in to access the bet slip builder and start earning from your predictions.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <AuthModal
                defaultTab="login"
                trigger={
                  <Button className="w-full" size="lg" data-testid="button-auth-gate-signin">
                    Sign In / Sign Up
                  </Button>
                }
              />
              <p className="text-xs text-center text-muted-foreground">
                Join our community of tipsters and share your betting expertise
              </p>
            </CardContent>
          </Card>
        </div>
      )}
      
      <main className={`flex-1 flex overflow-hidden ${!isAuthenticated ? 'blur-sm pointer-events-none select-none' : ''}`}>
        {/* Left Sidebar (Desktop only) - w-[255px] per dimensions */}
        <aside className="hidden md:block w-[255px] border-r bg-card p-3 space-y-4 overflow-y-auto">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground mb-3 px-3">Top Sports</h3>
            
            <Accordion type="multiple" defaultValue={["soccer"]} className="space-y-1">
              {/* Soccer - h-[48px], p-[12px], text-[16px] */}
              <AccordionItem value="soccer" className="border-none">
                <AccordionTrigger className="flex flex-1 items-center justify-between font-medium h-[48px] px-3 hover:no-underline rounded-md hover-elevate text-[16px]">
                  <div className="flex items-center gap-3">
                    <GiSoccerBall className="h-5 w-5 text-purple-600" />
                    <span className="font-medium">Soccer</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  {leaguesLoading ? (
                    <div className="space-y-1 pl-4">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-[36px] w-[199px]" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-1 pl-4">
                      {/* League items: w-[199px], h-[36px], py-[8px] px-[12px], text-[14px] */}
                      {leagues.map((league) => (
                        <button 
                          key={league.id}
                          className={`w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 flex items-center gap-2 ${selectedLeagueId === league.id.toString() ? 'bg-accent' : ''}`}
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
                              className="w-4 h-4 object-contain"
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                            />
                          )}
                          {league.name}
                        </button>
                      ))}
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>

              {/* Tennis - h-[48px], p-[12px], text-[16px] */}
              <AccordionItem value="tennis" className="border-none">
                <AccordionTrigger className="flex flex-1 items-center justify-between font-medium h-[48px] px-3 hover:no-underline rounded-md hover-elevate text-[16px]">
                  <div className="flex items-center gap-3">
                    <GiTennisBall className="h-5 w-5 text-green-600" />
                    <span className="font-medium">Tennis</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-4">
                    <button className="w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 text-muted-foreground" data-testid="button-atp">
                      ATP Tour
                    </button>
                    <button className="w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 text-muted-foreground" data-testid="button-wta">
                      WTA Tour
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Basketball - h-[48px], p-[12px], text-[16px] */}
              <AccordionItem value="basketball" className="border-none">
                <AccordionTrigger className="flex flex-1 items-center justify-between font-medium h-[48px] px-3 hover:no-underline rounded-md hover-elevate text-[16px]">
                  <div className="flex items-center gap-3">
                    <GiBasketballBall className="h-5 w-5 text-orange-500" />
                    <span className="font-medium">Basketball</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  {basketballLeaguesLoading ? (
                    <div className="space-y-1 pl-4">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-[36px] w-[199px]" />
                      ))}
                    </div>
                  ) : basketballLeagues.length > 0 ? (
                    <div className="space-y-1 pl-4">
                      {basketballLeagues.map((league) => {
                        const logoUrl = league.logo || getBasketballLeagueLogo(league.name);
                        return (
                          <button 
                            key={league.id}
                            className={`w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 flex items-center gap-2 ${selectedLeagueId === league.id.toString() ? 'bg-accent' : ''}`}
                            onClick={() => {
                              setSelectedLeagueId(league.id.toString());
                              setSelectedFixture(null);
                            }}
                            data-testid={`button-basketball-league-${league.id}`}
                          >
                            {logoUrl ? (
                              <img 
                                src={logoUrl} 
                                alt={league.name} 
                                className="w-4 h-4 object-contain"
                                onError={(e) => { 
                                  e.currentTarget.style.display = 'none';
                                  const fallback = e.currentTarget.nextElementSibling;
                                  if (fallback) (fallback as HTMLElement).style.display = 'block';
                                }}
                              />
                            ) : null}
                            <GiBasketballBall 
                              className="w-4 h-4 text-orange-500" 
                              style={{ display: logoUrl ? 'none' : 'block' }}
                            />
                            {league.name}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-1 pl-4">
                      <p className="text-sm text-muted-foreground py-2">No leagues available</p>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>

              {/* Baseball - h-[48px], p-[12px], text-[16px] */}
              <AccordionItem value="baseball" className="border-none">
                <AccordionTrigger className="flex flex-1 items-center justify-between font-medium h-[48px] px-3 hover:no-underline rounded-md hover-elevate text-[16px]">
                  <div className="flex items-center gap-3">
                    <GiBaseballBat className="h-5 w-5 text-blue-500" />
                    <span className="font-medium">Baseball</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-4">
                    <button className="w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 text-muted-foreground" data-testid="button-mlb">
                      MLB
                    </button>
                    <button className="w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 text-muted-foreground" data-testid="button-npb">
                      NPB
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* American Football - h-[48px], p-[12px], text-[16px] */}
              <AccordionItem value="football" className="border-none">
                <AccordionTrigger className="flex flex-1 items-center justify-between font-medium h-[48px] px-3 hover:no-underline rounded-md hover-elevate text-[16px]">
                  <div className="flex items-center gap-3">
                    <GiAmericanFootballBall className="h-5 w-5 text-blue-600" />
                    <span className="font-medium">American Football</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-4">
                    <button className="w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 text-muted-foreground" data-testid="button-nfl">
                      NFL
                    </button>
                    <button className="w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 text-muted-foreground" data-testid="button-ncaaf">
                      NCAA Football
                    </button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Ice Hockey - h-[48px], p-[12px], text-[16px] */}
              <AccordionItem value="hockey" className="border-none">
                <AccordionTrigger className="flex flex-1 items-center justify-between font-medium h-[48px] px-3 hover:no-underline rounded-md hover-elevate text-[16px]">
                  <div className="flex items-center gap-3">
                    <GiHockey className="h-5 w-5 text-slate-600" />
                    <span className="font-medium">Ice Hockey</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-3 pb-0">
                  <div className="space-y-1 pl-4">
                    <button className="w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 text-muted-foreground" data-testid="button-nhl">
                      NHL
                    </button>
                    <button className="w-[199px] text-left h-[36px] py-2 px-3 rounded-md text-[14px] hover-elevate active-elevate-2 text-muted-foreground" data-testid="button-khl">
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
                {/* Mobile Sport & League Selector */}
                <div className="md:hidden -mx-2">
                  <div className="flex gap-1.5 overflow-x-auto pb-2 px-2 scrollbar-hide">
                    <Button
                      size="sm"
                      variant={selectedSport === 'soccer' ? 'default' : 'outline'}
                      className={`flex-shrink-0 gap-1.5 text-xs ${selectedSport !== 'soccer' ? 'opacity-60' : ''}`}
                      onClick={() => {
                        setSelectedSport('soccer');
                        // Auto-select first soccer league if available
                        const firstSoccerLeague = leagues[0];
                        if (firstSoccerLeague) {
                          setSelectedLeagueId(firstSoccerLeague.id.toString());
                        } else {
                          setSelectedLeagueId(null);
                        }
                        setSelectedFixture(null);
                      }}
                      data-testid="button-mobile-soccer"
                    >
                      <GiSoccerBall className="h-3.5 w-3.5" />
                      Soccer
                    </Button>
                    <Button
                      size="sm"
                      variant={selectedSport === 'tennis' ? 'default' : 'outline'}
                      className={`flex-shrink-0 gap-1.5 text-xs ${selectedSport !== 'tennis' ? 'opacity-60' : ''}`}
                      onClick={() => {
                        setSelectedSport('tennis');
                        setSelectedLeagueId(null);
                        setSelectedFixture(null);
                      }}
                      data-testid="button-mobile-tennis"
                    >
                      <GiTennisBall className="h-3.5 w-3.5" />
                      Tennis
                    </Button>
                    <Button
                      size="sm"
                      variant={selectedSport === 'basketball' ? 'default' : 'outline'}
                      className={`flex-shrink-0 gap-1.5 text-xs ${selectedSport !== 'basketball' ? 'opacity-60' : ''}`}
                      onClick={() => {
                        setSelectedSport('basketball');
                        // Auto-select first basketball league if available
                        const firstBasketballLeague = basketballLeagues[0];
                        if (firstBasketballLeague) {
                          setSelectedLeagueId(firstBasketballLeague.id.toString());
                        } else {
                          setSelectedLeagueId(null);
                        }
                        setSelectedFixture(null);
                      }}
                      data-testid="button-mobile-basketball"
                    >
                      <GiBasketballBall className="h-3.5 w-3.5" />
                      Basketball
                    </Button>
                    <Button
                      size="sm"
                      variant={selectedSport === 'hockey' ? 'default' : 'outline'}
                      className={`flex-shrink-0 gap-1.5 text-xs ${selectedSport !== 'hockey' ? 'opacity-60' : ''}`}
                      onClick={() => {
                        setSelectedSport('hockey');
                        setSelectedLeagueId(null);
                        setSelectedFixture(null);
                      }}
                      data-testid="button-mobile-hockey"
                    >
                      <GiHockey className="h-3.5 w-3.5" />
                      Hockey
                    </Button>
                  </div>

                  {/* League Selector - shows leagues based on selected sport */}
                  <div className="mt-2">
                    <div className="flex gap-1.5 overflow-x-auto pb-2 px-2 scrollbar-hide">
                      {selectedSport === 'soccer' && (
                        leaguesLoading ? (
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
                        )
                      )}
                      {selectedSport === 'basketball' && (
                        basketballLeaguesLoading ? (
                          <>
                            {[1, 2, 3, 4].map((i) => (
                              <Skeleton key={i} className="h-7 w-24 flex-shrink-0" />
                            ))}
                          </>
                        ) : basketballLeagues.length > 0 ? (
                          basketballLeagues.map((league) => (
                            <Badge
                              key={league.id}
                              variant={selectedLeagueId === league.id.toString() ? 'default' : 'secondary'}
                              className="flex-shrink-0 cursor-pointer px-2.5 py-1 text-xs"
                              onClick={() => {
                                setSelectedLeagueId(league.id.toString());
                                setSelectedFixture(null);
                              }}
                              data-testid={`badge-mobile-basketball-league-${league.id}`}
                            >
                              {league.name}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground px-2">No leagues available</span>
                        )
                      )}
                      {selectedSport === 'tennis' && (
                        <span className="text-xs text-muted-foreground px-2">Coming soon</span>
                      )}
                      {selectedSport === 'hockey' && (
                        <span className="text-xs text-muted-foreground px-2">Coming soon</span>
                      )}
                    </div>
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
                    {/* Championship Header */}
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


                          {/* Tabs for bet categories */}
                          <Tabs value={betCategory} onValueChange={setBetCategory}>
                            <TabsList className="w-full justify-start overflow-x-auto flex-wrap h-auto gap-1">
                              {isBasketballLeagueSelected ? (
                                <>
                                  <TabsTrigger value="main" data-testid="tab-main">Main</TabsTrigger>
                                  <TabsTrigger value="points" data-testid="tab-points">Points</TabsTrigger>
                                </>
                              ) : (
                                <>
                                  <TabsTrigger value="main" data-testid="tab-main">Main</TabsTrigger>
                                  <TabsTrigger value="goals" data-testid="tab-goals">Goals</TabsTrigger>
                                  <TabsTrigger value="corners" data-testid="tab-corners">Corners</TabsTrigger>
                                  <TabsTrigger value="cards" data-testid="tab-cards">Cards</TabsTrigger>
                                  {categorizedMarkets.other.length > 0 && (
                                    <TabsTrigger value="other" data-testid="tab-other">Other</TabsTrigger>
                                  )}
                                </>
                              )}
                            </TabsList>

                            {/* Basketball Main Tab */}
                            {isBasketballLeagueSelected && (
                              <TabsContent value="main" className="mt-4 space-y-2">
                                {oddsLoading ? (
                                  <div className="space-y-4">
                                    {[1, 2, 3].map((i) => (
                                      <Skeleton key={i} className="h-24 w-full" />
                                    ))}
                                  </div>
                                ) : (() => {
                                  const rawMarkets = oddsData?.odds?.markets || [];
                                  // Transform outcomes to options format for basketball markets
                                  const transformMarket = (m: { name: string; outcomes: { label: string; odds: number; bookmaker: string }[] }): FormattedMarketType => ({
                                    name: m.name,
                                    options: m.outcomes.map(o => ({ ...o, selection: `${m.name}: ${o.label}` }))
                                  });
                                  
                                  const winnerRaw = rawMarkets.find(m => /winner/i.test(m.name));
                                  const spreadRaw = rawMarkets.find(m => /spread|handicap/i.test(m.name));
                                  const winnerMarket = winnerRaw ? transformMarket(winnerRaw) : null;
                                  const spreadMarket = spreadRaw ? transformMarket(spreadRaw) : null;
                                  
                                  if (!winnerMarket && !spreadMarket) {
                                    return (
                                      <div className="text-center py-8 space-y-3" data-testid="no-odds-message">
                                        <div className="text-muted-foreground">
                                          <Loader2 className="h-8 w-8 mx-auto mb-3 opacity-50" />
                                          <p className="font-medium">Odds Not Available</p>
                                          <p className="text-sm mt-1">Live odds for this match are not yet published.</p>
                                        </div>
                                      </div>
                                    );
                                  }
                                  
                                  return (
                                    <>
                                      {winnerMarket && (
                                        <BasketballWinnerRenderer
                                          market={winnerMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {spreadMarket && (
                                        <BasketballHandicapRenderer
                                          market={spreadMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                    </>
                                  );
                                })()}
                              </TabsContent>
                            )}

                            {/* Basketball Points Tab */}
                            {isBasketballLeagueSelected && (
                              <TabsContent value="points" className="mt-4 space-y-2">
                                {oddsLoading ? (
                                  <div className="space-y-4">
                                    {[1, 2, 3].map((i) => (
                                      <Skeleton key={i} className="h-24 w-full" />
                                    ))}
                                  </div>
                                ) : (() => {
                                  const rawMarkets = oddsData?.odds?.markets || [];
                                  // Transform outcomes to options format
                                  const transformMarket = (m: { name: string; outcomes: { label: string; odds: number; bookmaker: string }[] }): FormattedMarketType => ({
                                    name: m.name,
                                    options: m.outcomes.map(o => ({ ...o, selection: `${m.name}: ${o.label}` }))
                                  });
                                  
                                  const totalsRaw = rawMarkets.find(m => /total.*point/i.test(m.name));
                                  const totalsMarket = totalsRaw ? transformMarket(totalsRaw) : null;
                                  
                                  if (!totalsMarket) {
                                    return (
                                      <div className="text-center py-8 space-y-3" data-testid="no-points-message">
                                        <div className="text-muted-foreground">
                                          <p className="font-medium">No Points Markets Available</p>
                                          <p className="text-sm mt-1">Total points markets are not yet published for this match.</p>
                                        </div>
                                      </div>
                                    );
                                  }
                                  
                                  return (
                                    <BasketballTotalsRenderer
                                      market={totalsMarket}
                                      fixture={selectedFixture}
                                      onSelect={handleOddsClick}
                                      selectedLegs={legs}
                                    />
                                  );
                                })()}
                              </TabsContent>
                            )}

                            {/* Soccer Main Markets Tab - Stake-like layout */}
                            {!isBasketballLeagueSelected && (
                            <TabsContent value="main" className="mt-4 space-y-2">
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
                                <>
                                  {mainMarketsToShow.map((market, idx) => (
                                    <MainMarketRenderer
                                      key={idx}
                                      market={market}
                                      fixture={selectedFixture}
                                      onSelect={handleOddsClick}
                                      selectedLegs={legs}
                                    />
                                  ))}
                                </>
                              ) : (
                                <div className="text-center py-4 text-muted-foreground text-sm">
                                  No main markets available.
                                </div>
                              )}
                            </TabsContent>
                            )}

                            {/* Goals Markets Tab - Stake.com style layouts */}
                            <TabsContent value="goals" className="mt-4 space-y-0">
                              {oddsLoading ? (
                                <div className="space-y-4">
                                  {[1, 2, 3].map((i) => (
                                    <Skeleton key={i} className="h-24 w-full" />
                                  ))}
                                </div>
                              ) : categorizedMarkets.goals.length > 0 ? (
                                // Sort goals markets by priority (popular markets first)
                                // Deduplicate by market type to prevent showing same market type twice
                                (() => {
                                  const ALLOWED_GOALS_MARKETS = [
                                    'asian-total',
                                    'team-total',
                                    'result-total',
                                    'total-btts',
                                    'btts',
                                    'btts-first-half',
                                    'btts-second-half',
                                    'first-half-exact-goals',
                                    'second-half-exact-goals',
                                    'highest-scoring-half',
                                    'clean-sheet-home',
                                    'clean-sheet-away',
                                    'home-exact-goals',
                                    'away-exact-goals',
                                    'winning-margin',
                                    'odd-even',
                                    'home-odd-even',
                                    'away-odd-even',
                                    'home-score-both-halves',
                                    'away-score-both-halves',
                                  ];
                                  const seenTypes = new Set<string>();
                                  // For team-total, track home and away separately
                                  let hasHomeTeamTotal = false;
                                  let hasAwayTeamTotal = false;
                                  return [...categorizedMarkets.goals]
                                    .filter((market) => {
                                      const marketType = classifyGoalsMarket(market.name);
                                      if (!ALLOWED_GOALS_MARKETS.includes(marketType)) return false;
                                      // Special handling for team-total: allow one for each team
                                      if (marketType === 'team-total') {
                                        const isHome = /home/i.test(market.name);
                                        const isAway = /away/i.test(market.name);
                                        if (isHome) {
                                          if (hasHomeTeamTotal) return false;
                                          hasHomeTeamTotal = true;
                                          return true;
                                        }
                                        if (isAway) {
                                          if (hasAwayTeamTotal) return false;
                                          hasAwayTeamTotal = true;
                                          return true;
                                        }
                                        // If market name doesn't specify home/away, skip duplicates
                                        if (seenTypes.has('team-total-generic')) return false;
                                        seenTypes.add('team-total-generic');
                                        return true;
                                      }
                                      // Deduplicate by market type
                                      if (seenTypes.has(marketType)) return false;
                                      seenTypes.add(marketType);
                                      return true;
                                    });
                                })()
                                  .sort((a, b) => {
                                    const GOALS_MARKET_ORDER = [
                                      'asian-total',
                                      'team-total', // Right after Asian Total per Stake.com
                                      'result-total', // 1x2 & Total comes after team totals
                                      'total-btts', // Total & Both Teams to Score after 1x2 & Total
                                      'btts', // Both Teams to Score right after Total & BTTS
                                      'btts-first-half', // 1st Half - Both Teams to Score
                                      'btts-second-half', // 2nd Half - Both Teams to Score
                                      'first-half-exact-goals', // 1st Half - Exact Goals
                                      'second-half-exact-goals', // 2nd Half - Exact Goals
                                      'highest-scoring-half', // Highest Scoring Half
                                      'clean-sheet-home', // Home Team Clean Sheet
                                      'clean-sheet-away', // Away Team Clean Sheet
                                      'home-exact-goals', // Home Team Exact Goals
                                      'away-exact-goals', // Away Team Exact Goals
                                      'winning-margin', // Winning Margin
                                      'odd-even', // Odd/Even
                                      'home-odd-even', // Home Team Odd/Even
                                      'away-odd-even', // Away Team Odd/Even
                                      'home-score-both-halves', // Home to Score in Both Halves
                                      'away-score-both-halves', // Away to Score in Both Halves
                                    ];
                                    const aType = classifyGoalsMarket(a.name);
                                    const bType = classifyGoalsMarket(b.name);
                                    const aIdx = GOALS_MARKET_ORDER.indexOf(aType);
                                    const bIdx = GOALS_MARKET_ORDER.indexOf(bType);
                                    return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
                                  })
                                  .map((market) => (
                                    <GoalsMarketRenderer
                                      key={market.name}
                                      market={market}
                                      fixture={selectedFixture}
                                      onSelect={handleOddsClick}
                                      selectedLegs={legs}
                                    />
                                  ))
                              ) : (
                                <div className="text-center py-4 text-muted-foreground text-sm">No goals markets available.</div>
                              )}
                            </TabsContent>

                            {/* Corners Tab */}
                            <TabsContent value="corners" className="mt-4 space-y-4">
                              {categorizedMarkets.corners.length > 0 ? (
                                (() => {
                                  // Find Total Corners markets (e.g., "Corners Over Under 9.5")
                                  const totalCornersMarkets = categorizedMarkets.corners.filter(m => 
                                    /corners\s*(over\s*under|o\s*u)\s*[\d.]+/i.test(m.name)
                                  );
                                  
                                  // Find Corner Range market (options like "0-8", "9-11", "12+")
                                  const cornerRangeMarket = categorizedMarkets.corners.find(m => 
                                    /corner.*range/i.test(m.name) || 
                                    (m.name.toLowerCase().includes('corner') && 
                                     m.options.some(o => /^\d+-\d+$|^\d+\+$/.test(o.label.trim())))
                                  );
                                  
                                  // Find 1st Corner market (which team takes first corner)
                                  const firstCornerMarket = categorizedMarkets.corners.find(m => 
                                    /1st\s*corner|first\s*corner/i.test(m.name) &&
                                    !/over|under|total/i.test(m.name)
                                  );
                                  
                                  // Find Corner 1x2 market (who gets more corners - Home/Draw/Away)
                                  const corner1x2Market = categorizedMarkets.corners.find(m => 
                                    /corner.*1x2|corner.*match.*bet|corner.*winner/i.test(m.name) ||
                                    (m.name.toLowerCase().includes('corner') && 
                                     m.options.some(o => o.label.toLowerCase() === 'draw'))
                                  );
                                  
                                  // Find Corner Handicap markets
                                  const cornerHandicapMarkets = categorizedMarkets.corners.filter(m => 
                                    /corner.*handicap|corner.*asian/i.test(m.name)
                                  );
                                  
                                  // Find Odd/Even Corners market
                                  const oddEvenCornersMarket = categorizedMarkets.corners.find(m => 
                                    /corner.*odd.*even|odd.*even.*corner/i.test(m.name) ||
                                    (m.name.toLowerCase().includes('corner') && 
                                     m.options.some(o => o.label.toLowerCase() === 'odd') &&
                                     m.options.some(o => o.label.toLowerCase() === 'even'))
                                  );
                                  
                                  // Find 1st Half Total Corners markets
                                  const firstHalfCornersMarkets = categorizedMarkets.corners.filter(m => 
                                    /total\s*corners.*1st\s*half|1st\s*half.*corners/i.test(m.name)
                                  );
                                  
                                  // Find Home/Away Corners markets
                                  const homeCornersMarkets = categorizedMarkets.corners.filter(m => 
                                    /home\s*corners\s*over\s*[/]?\s*under/i.test(m.name)
                                  );
                                  const awayCornersMarkets = categorizedMarkets.corners.filter(m => 
                                    /away\s*corners\s*over\s*[/]?\s*under/i.test(m.name)
                                  );
                                  
                                  const hasContent = totalCornersMarkets.length > 0 || cornerRangeMarket || 
                                    firstCornerMarket || corner1x2Market || cornerHandicapMarkets.length > 0 || 
                                    oddEvenCornersMarket || firstHalfCornersMarkets.length > 0 ||
                                    homeCornersMarkets.length > 0 || awayCornersMarkets.length > 0;
                                  
                                  if (!hasContent) {
                                    return (
                                      <div className="text-center py-4 text-muted-foreground text-sm">
                                        No corner markets available.
                                      </div>
                                    );
                                  }
                                  
                                  return (
                                    <>
                                      {corner1x2Market && (
                                        <Corner1x2Renderer
                                          market={corner1x2Market}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {totalCornersMarkets.length > 0 && (
                                        <TotalCornersRenderer
                                          markets={totalCornersMarkets}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {cornerHandicapMarkets.length > 0 && (
                                        <CornerHandicapRenderer
                                          markets={cornerHandicapMarkets}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {oddEvenCornersMarket && (
                                        <OddEvenCornersRenderer
                                          market={oddEvenCornersMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {firstHalfCornersMarkets.length > 0 && (
                                        <FirstHalfCornersRenderer
                                          markets={firstHalfCornersMarkets}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {(homeCornersMarkets.length > 0 || awayCornersMarkets.length > 0) && (
                                        <TeamCornersRenderer
                                          homeMarkets={homeCornersMarkets}
                                          awayMarkets={awayCornersMarkets}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {firstCornerMarket && (
                                        <FirstCornerRenderer
                                          market={firstCornerMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {cornerRangeMarket && (
                                        <CornerRangeRenderer
                                          market={cornerRangeMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                    </>
                                  );
                                })()
                              ) : (
                                <div className="text-center py-4 text-muted-foreground text-sm">No corner markets available.</div>
                              )}
                            </TabsContent>

                            {/* Cards Tab */}
                            <TabsContent value="cards" className="mt-4 space-y-4">
                              {categorizedMarkets.cards.length > 0 ? (
                                (() => {
                                  const usedMarketNames = new Set<string>();
                                  const homeTeamLower = selectedFixture.homeTeam.name.toLowerCase();
                                  const awayTeamLower = selectedFixture.awayTeam.name.toLowerCase();
                                  
                                  // === FULL MATCH MARKETS ===
                                  
                                  // Find Total Bookings/Cards markets (over/under lines) - exclude 1st/2nd half
                                  const totalBookingsMarkets = categorizedMarkets.cards.filter(m => {
                                    if (/(1st|2nd|first|second)\s*half/i.test(m.name)) return false;
                                    if (/cards?\s*(over[\/\s]*under|o\s*u)\s*[\d.]+|total\s*cards?|total\s*booking/i.test(m.name)) {
                                      usedMarketNames.add(m.name);
                                      return true;
                                    }
                                    return false;
                                  });
                                  
                                  // Find 1st Booking market (first yellow card - Home/None/Away) - exclude 1st/2nd half
                                  const firstBookingMarket = categorizedMarkets.cards.find(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    if (/(1st|2nd|first|second)\s*half/i.test(m.name)) return false;
                                    const isFirstBooking = /(1st|first)\s*(book|card)/i.test(m.name) &&
                                      !/(send|red|dismissal)/i.test(m.name) &&
                                      m.options.some(o => /^(none|no\s*book|neither)$/i.test(o.label.toLowerCase().trim()));
                                    if (isFirstBooking) usedMarketNames.add(m.name);
                                    return isFirstBooking;
                                  });
                                  
                                  // Find Booking 1x2 market (which team gets more cards) - includes Cards European Handicap
                                  const booking1x2Markets = categorizedMarkets.cards.filter(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    if (/(1st|2nd|first|second)\s*half/i.test(m.name)) return false;
                                    const isBooking1x2 = /booking.*1x2|card.*1x2|card.*match.*bet|booking.*match|cards?\s*(race|winner)|cards?\s*european\s*handicap/i.test(m.name) ||
                                      (m.name.toLowerCase().includes('card') && 
                                       m.options.some(o => o.label.toLowerCase() === 'draw') &&
                                       !m.name.toLowerCase().includes('over') && 
                                       !m.name.toLowerCase().includes('under'));
                                    if (isBooking1x2) usedMarketNames.add(m.name);
                                    return isBooking1x2;
                                  });
                                  
                                  // Find Team-specific Sending Off markets FIRST (more specific) - exclude 1st/2nd half
                                  const homeSendingOffMarket = categorizedMarkets.cards.find(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    if (/(1st|2nd|first|second)\s*half/i.test(m.name)) return false;
                                    const isSendingOff = /send.*(off|ing)|red\s*card|dismissal/i.test(m.name);
                                    const isHomeTeam = m.name.toLowerCase().includes(homeTeamLower) || 
                                      (m.name.toLowerCase().includes('home') && !m.name.toLowerCase().includes(awayTeamLower));
                                    if (isSendingOff && isHomeTeam) {
                                      usedMarketNames.add(m.name);
                                      return true;
                                    }
                                    return false;
                                  });
                                  
                                  const awaySendingOffMarket = categorizedMarkets.cards.find(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    if (/(1st|2nd|first|second)\s*half/i.test(m.name)) return false;
                                    const isSendingOff = /send.*(off|ing)|red\s*card|dismissal/i.test(m.name);
                                    const isAwayTeam = m.name.toLowerCase().includes(awayTeamLower) || 
                                      (m.name.toLowerCase().includes('away') && !m.name.toLowerCase().includes(homeTeamLower));
                                    if (isSendingOff && isAwayTeam) {
                                      usedMarketNames.add(m.name);
                                      return true;
                                    }
                                    return false;
                                  });
                                  
                                  // Find generic Sending Off/Red Card market (for overall match) - exclude 1st/2nd half
                                  const sendingOffMarket = categorizedMarkets.cards.find(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    if (/(1st|2nd|first|second)\s*half/i.test(m.name)) return false;
                                    const isGenericSendingOff = /send.*(off|ing)|red\s*card|dismissal|straight\s*red/i.test(m.name) &&
                                      !m.name.toLowerCase().includes(homeTeamLower) &&
                                      !m.name.toLowerCase().includes(awayTeamLower) &&
                                      !m.name.toLowerCase().includes('home') &&
                                      !m.name.toLowerCase().includes('away');
                                    if (isGenericSendingOff) usedMarketNames.add(m.name);
                                    return isGenericSendingOff;
                                  });
                                  
                                  // === 1ST HALF MARKETS ===
                                  
                                  // Find 1st Half - Total Bookings (over/under)
                                  const firstHalfTotalBookingsMarkets = categorizedMarkets.cards.filter(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    if (/(1st|first)\s*half/i.test(m.name) && /total\s*book|book.*total|cards?\s*(over|under)/i.test(m.name)) {
                                      usedMarketNames.add(m.name);
                                      return true;
                                    }
                                    return false;
                                  });
                                  
                                  // Find 1st Half - Sending Off (Yes/No)
                                  const firstHalfSendingOffMarket = categorizedMarkets.cards.find(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    const isFirstHalfSendingOff = /(1st|first)\s*half/i.test(m.name) && 
                                      /send.*(off|ing)|red\s*card|dismissal/i.test(m.name) &&
                                      !m.name.toLowerCase().includes(homeTeamLower) &&
                                      !m.name.toLowerCase().includes(awayTeamLower);
                                    if (isFirstHalfSendingOff) usedMarketNames.add(m.name);
                                    return isFirstHalfSendingOff;
                                  });
                                  
                                  // Find 1st Half - 1st Booking (Home/None/Away)
                                  const firstHalfFirstBookingMarket = categorizedMarkets.cards.find(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    const isFirstHalfFirstBooking = /(1st|first)\s*half/i.test(m.name) && 
                                      /(1st|first)\s*(book|card)/i.test(m.name) &&
                                      !/(send|red|dismissal)/i.test(m.name) &&
                                      m.options.some(o => /^(none|no\s*book|neither)$/i.test(o.label.toLowerCase().trim()));
                                    if (isFirstHalfFirstBooking) usedMarketNames.add(m.name);
                                    return isFirstHalfFirstBooking;
                                  });
                                  
                                  // Find 1st Half - Home Team Sending Off (Yes/No)
                                  const firstHalfHomeSendingOffMarket = categorizedMarkets.cards.find(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    const isFirstHalf = /(1st|first)\s*half/i.test(m.name);
                                    const isSendingOff = /send.*(off|ing)|red\s*card|dismissal/i.test(m.name);
                                    const isHomeTeam = m.name.toLowerCase().includes(homeTeamLower) || 
                                      (m.name.toLowerCase().includes('home') && !m.name.toLowerCase().includes(awayTeamLower));
                                    if (isFirstHalf && isSendingOff && isHomeTeam) {
                                      usedMarketNames.add(m.name);
                                      return true;
                                    }
                                    return false;
                                  });
                                  
                                  // Find 1st Half - Away Team Sending Off (Yes/No)
                                  const firstHalfAwaySendingOffMarket = categorizedMarkets.cards.find(m => {
                                    if (usedMarketNames.has(m.name)) return false;
                                    const isFirstHalf = /(1st|first)\s*half/i.test(m.name);
                                    const isSendingOff = /send.*(off|ing)|red\s*card|dismissal/i.test(m.name);
                                    const isAwayTeam = m.name.toLowerCase().includes(awayTeamLower) || 
                                      (m.name.toLowerCase().includes('away') && !m.name.toLowerCase().includes(homeTeamLower));
                                    if (isFirstHalf && isSendingOff && isAwayTeam) {
                                      usedMarketNames.add(m.name);
                                      return true;
                                    }
                                    return false;
                                  });
                                  
                                  const hasTeamSendingOff = homeSendingOffMarket || awaySendingOffMarket;
                                  const hasFirstHalfTeamSendingOff = firstHalfHomeSendingOffMarket || firstHalfAwaySendingOffMarket;
                                  const hasFirstHalfContent = firstHalfTotalBookingsMarkets.length > 0 || firstHalfSendingOffMarket || firstHalfFirstBookingMarket || hasFirstHalfTeamSendingOff;
                                  const hasContent = totalBookingsMarkets.length > 0 || firstBookingMarket || booking1x2Markets.length > 0 || sendingOffMarket || hasTeamSendingOff || hasFirstHalfContent;
                                  
                                  if (!hasContent) {
                                    return (
                                      <div className="text-center py-4 text-muted-foreground text-sm">
                                        No card markets available for this match.
                                      </div>
                                    );
                                  }
                                  
                                  return (
                                    <>
                                      {/* Full Match Markets */}
                                      {firstBookingMarket && (
                                        <FirstBookingRenderer
                                          market={firstBookingMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {totalBookingsMarkets.length > 0 && (
                                        <TotalCardsRenderer
                                          markets={totalBookingsMarkets}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {booking1x2Markets.length > 0 && (
                                        <CardsHandicapRenderer
                                          markets={booking1x2Markets}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {sendingOffMarket && (
                                        <SendingOffRenderer
                                          market={sendingOffMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {hasTeamSendingOff && (
                                        <TeamSendingOffRenderer
                                          homeMarket={homeSendingOffMarket}
                                          awayMarket={awaySendingOffMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      
                                      {/* 1st Half Markets */}
                                      {firstHalfTotalBookingsMarkets.length > 0 && (
                                        <FirstHalfTotalBookingsRenderer
                                          markets={firstHalfTotalBookingsMarkets}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {firstHalfSendingOffMarket && (
                                        <FirstHalfSendingOffRenderer
                                          market={firstHalfSendingOffMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {firstHalfFirstBookingMarket && (
                                        <FirstHalfFirstBookingRenderer
                                          market={firstHalfFirstBookingMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                      {hasFirstHalfTeamSendingOff && (
                                        <FirstHalfTeamSendingOffRenderer
                                          homeMarket={firstHalfHomeSendingOffMarket}
                                          awayMarket={firstHalfAwaySendingOffMarket}
                                          fixture={selectedFixture}
                                          onSelect={handleOddsClick}
                                          selectedLegs={legs}
                                        />
                                      )}
                                    </>
                                  );
                                })()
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
                      /* Games List View */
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
                          /* Group games by date (in user's local timezone) */
                          Object.entries(
                            fixtures.reduce((acc, fixture) => {
                              const localDate = formatLocalDate(fixture.utcTimestamp, fixture.date);
                              if (!acc[localDate]) acc[localDate] = [];
                              acc[localDate].push(fixture);
                              return acc;
                            }, {} as Record<string, ApiFixture[]>)
                          ).map(([date, dateFixtures]) => (
                            <div key={date} className="space-y-2 md:space-y-3 p-2 md:p-4">
                              <h3 className="text-xs md:text-sm font-medium text-muted-foreground">{date}</h3>
                              
                              {dateFixtures.map((fixture) => (
                                isBasketballLeagueSelected ? (
                                  <BasketballFixtureRow 
                                    key={fixture.id} 
                                    fixture={fixture} 
                                    onOddsClick={handleOddsClick}
                                    onViewMore={() => handleFixtureClick(fixture)}
                                    selectedLegs={legs}
                                  />
                                ) : (
                                  <FixtureRow 
                                    key={fixture.id} 
                                    fixture={fixture} 
                                    onOddsClick={handleOddsClick}
                                    onViewMore={() => handleFixtureClick(fixture)}
                                    selectedLegs={legs}
                                  />
                                )
                              ))}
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
          <aside className="hidden md:flex w-96 border-l bg-card flex-col h-full">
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
              className={`rounded-full shadow-lg px-4 h-14 transition-all duration-300 ${betslipPulse ? 'scale-125 ring-4 ring-primary/50' : ''}`}
              onClick={() => setIsMobileBetSlipOpen(true)}
              data-testid="button-mobile-betslip"
            >
              <span className="font-semibold">Bet Slip</span>
              <Badge className={`absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs transition-all duration-300 ${betslipPulse ? 'scale-125' : ''}`}>
                {legs.length}
              </Badge>
            </Button>
          </div>
        )}

        {/* Mobile Bet Slip Sheet */}
        <Sheet open={isMobileBetSlipOpen} onOpenChange={setIsMobileBetSlipOpen}>
          <SheetContent side="bottom" className="h-[80vh] flex flex-col">
            <SheetHeader className="flex-shrink-0">
              <SheetTitle className="flex items-center gap-2">
                Bet Slip <Badge variant="secondary">{legs.length}</Badge>
              </SheetTitle>
            </SheetHeader>
            <div className="flex-1 min-h-0 overflow-y-auto py-4 space-y-3">
              {legs.map((leg) => (
                <Card key={leg.id}>
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between mb-2">
                      <span className="text-xs text-muted-foreground">{leg.event}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeLeg(leg.id)}>
                        <X className="h-4 w-4" />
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
            <div className="flex-shrink-0 border-t pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Combined Odds</span>
                <span className="text-lg font-bold">{calculateCombinedOdds().toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Price</span>
                <span className="text-lg font-bold">${price} USDC</span>
              </div>
              <Button className="w-full" size="lg" onClick={handleListSlip}>List Bet Slip</Button>
              <Button 
                variant="outline" 
                className="w-full" 
                onClick={() => { clearAllLegs(); setIsMobileBetSlipOpen(false); }}
                data-testid="button-mobile-clear-bottom"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Clear All
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </main>

      {/* Confirm Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              List Your Bet Slip
            </DialogTitle>
            <DialogDescription>
              Your slip will be available for purchase in the marketplace.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* Selections Summary */}
            <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Your Selections</p>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {legs.map((leg, index) => (
                  <div key={leg.id} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs text-muted-foreground">{index + 1}.</span>
                      <span className="truncate">{leg.selection}</span>
                    </div>
                    <Badge variant="secondary" className="ml-2 shrink-0">{leg.odds.toFixed(2)}</Badge>
                  </div>
                ))}
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border bg-card p-3 text-center">
                <p className="text-xs text-muted-foreground mb-1">Combined Odds</p>
                <p className="text-lg font-bold text-primary">{calculateCombinedOdds().toFixed(2)}</p>
              </div>
              <div className="rounded-lg border bg-card p-3 text-center">
                <p className="text-xs text-muted-foreground mb-1">Listing Price</p>
                <p className="text-lg font-bold">${price} <span className="text-sm font-normal text-muted-foreground">USDC</span></p>
              </div>
            </div>

            {/* Info Note */}
            <p className="text-xs text-muted-foreground text-center">
              Buyers only pay if your predictions win
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)} disabled={createBetSlipMutation.isPending}>
              Cancel
            </Button>
            <Button onClick={confirmListSlip} disabled={createBetSlipMutation.isPending}>
              {createBetSlipMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Listing...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  List for ${price}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Success Dialog */}
      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className="sm:max-w-sm">
          <div className="flex flex-col items-center text-center py-6">
            <div className="h-16 w-16 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
              <CheckCircle2 className="h-10 w-10 text-green-500" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Bet Slip Listed!</h2>
            <p className="text-sm text-muted-foreground">
              Your bet slip is now live in the marketplace.
            </p>
          </div>

          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={() => setShowSuccessDialog(false)}>
              Create Another
            </Button>
            <Button onClick={goToMySlips}>View My Slips</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Fixture Row Component - matches original design with clickable teams
// Dimensions from spec: Team rows: max-w-[483px], h-[32px], p-[4px], text-[16px]
// Odds buttons: w-[150px], h-[58px], p-[8px], text-[12px]
function FixtureRow({ 
  fixture, 
  onOddsClick, 
  onViewMore,
  selectedLegs = []
}: { 
  fixture: ApiFixture; 
  onOddsClick: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  onViewMore: () => void;
  selectedLegs?: BetLeg[];
}) {
  // Fetch 1x2 odds for this fixture
  const { data: oddsData } = useQuery<{ odds: { matchId: string; markets: { name: string; outcomes: { label: string; odds: number }[] }[] } }>({
    queryKey: ['basicOdds', fixture.id],
    queryFn: async () => {
      const res = await fetch(`/api/sports/odds/${fixture.id}`);
      if (!res.ok) return { odds: { matchId: fixture.id, markets: [] } };
      return res.json();
    },
    staleTime: 60000,
  });

  // Extract 1x2 odds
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

  const totalMarkets = oddsData?.odds?.markets?.length || 0;

  // Check if each bet is selected
  const isHomeSelected = isOptionSelected(selectedLegs, fixture, fixture.homeTeam.abbr);
  const isDrawSelected = isOptionSelected(selectedLegs, fixture, 'Draw');
  const isAwaySelected = isOptionSelected(selectedLegs, fixture, fixture.awayTeam.abbr);

  // Helper to get button classes for fixture row
  const getFixtureButtonClasses = (isSelected: boolean) => {
    const base = "w-[58px] md:w-[150px] flex flex-col items-center justify-center gap-0.5 md:gap-1 h-auto md:h-[58px] py-1.5 md:py-2 px-0.5 md:px-2 shrink-0 whitespace-nowrap font-medium";
    if (isSelected) {
      return `${base} bg-primary hover:bg-primary/90 border-primary`;
    }
    return base;
  };

  return (
    <div 
      className="pb-3"
      data-testid={`game-${fixture.id}`}
    >
      <div className="flex items-start justify-between gap-2 md:gap-6">
        {/* Left side - Time and Teams (Clickable as one button) */}
        <button
          onClick={onViewMore}
          className="flex-1 min-w-0 space-y-1 md:space-y-2 hover-elevate active-elevate-2 rounded-md p-1 -ml-1 text-left"
          data-testid={`button-teams-${fixture.id}`}
        >
          <div className="flex items-center gap-2 text-xs md:text-sm text-muted-foreground">
            <span className="hidden md:inline">{formatLocalTime(fixture.utcTimestamp, fixture.time)}</span>
            <span className="md:hidden text-[10px]">{formatLocalTime(fixture.utcTimestamp, fixture.time)}</span>
          </div>
          
          {/* Home Team */}
          <div className="flex items-center gap-1.5 md:gap-2 h-[32px]">
            <Avatar className="h-5 w-5 md:h-6 md:w-6 shrink-0">
              <AvatarImage src={fixture.homeTeam.logo} alt={fixture.homeTeam.name} />
              <AvatarFallback className="text-[10px] md:text-xs">
                {fixture.homeTeam.abbr}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm md:text-[16px] font-medium truncate">{fixture.homeTeam.name}</span>
          </div>
          
          {/* Away Team */}
          <div className="flex items-center gap-1.5 md:gap-2 h-[32px]">
            <Avatar className="h-5 w-5 md:h-6 md:w-6 shrink-0">
              <AvatarImage src={fixture.awayTeam.logo} alt={fixture.awayTeam.name} />
              <AvatarFallback className="text-[10px] md:text-xs">
                {fixture.awayTeam.abbr}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm md:text-[16px] font-medium truncate">{fixture.awayTeam.name}</span>
          </div>
        </button>

        {/* Right side - Odds buttons: w-[150px], h-[58px], p-[8px], text-[12px] */}
        <div className="flex items-center gap-0.5 md:gap-1 shrink-0">
          {/* Home Win */}
          <div className="flex flex-col gap-1 md:gap-2">
            <div className="h-3 md:h-4"></div>
            <Button
              variant="outline"
              size="sm"
              className={getFixtureButtonClasses(isHomeSelected)}
              onClick={() => homeOdds && onOddsClick(fixture, `${fixture.homeTeam.name} to win`, homeOdds.odds, fixture.homeTeam.abbr)}
              disabled={!homeOdds}
              data-testid={`button-odds-home-${fixture.id}`}
            >
              <span className={`text-[9px] md:text-[12px] truncate w-full text-center ${isHomeSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{fixture.homeTeam.abbr}</span>
              <span className={`text-sm md:text-base font-semibold ${isHomeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOdds?.odds?.toFixed(2) || '-'}</span>
            </Button>
          </div>

          {/* Draw with 1x2 label above */}
          <div className="flex flex-col gap-1 md:gap-2">
            <span className="text-[10px] md:text-xs text-muted-foreground text-center">1x2</span>
            <Button
              variant="outline"
              size="sm"
              className={getFixtureButtonClasses(isDrawSelected)}
              onClick={() => drawOdds && onOddsClick(fixture, 'Draw', drawOdds.odds, 'Draw')}
              disabled={!drawOdds}
              data-testid={`button-odds-draw-${fixture.id}`}
            >
              <span className={`text-[9px] md:text-[12px] ${isDrawSelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>Draw</span>
              <span className={`text-sm md:text-base font-semibold ${isDrawSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{drawOdds?.odds?.toFixed(2) || '-'}</span>
            </Button>
          </div>

          {/* Away Win */}
          <div className="flex flex-col gap-1 md:gap-2">
            <div className="h-3 md:h-4"></div>
            <Button
              variant="outline"
              size="sm"
              className={getFixtureButtonClasses(isAwaySelected)}
              onClick={() => awayOdds && onOddsClick(fixture, `${fixture.awayTeam.name} to win`, awayOdds.odds, fixture.awayTeam.abbr)}
              disabled={!awayOdds}
              data-testid={`button-odds-away-${fixture.id}`}
            >
              <span className={`text-[9px] md:text-[12px] truncate w-full text-center ${isAwaySelected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{fixture.awayTeam.abbr}</span>
              <span className={`text-sm md:text-base font-semibold ${isAwaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOdds?.odds?.toFixed(2) || '-'}</span>
            </Button>
          </div>

          {/* Additional Bets Indicator - Clickable */}
          {totalMarkets > 1 && (
            <Badge 
              variant="default" 
              className="cursor-pointer hover-elevate active-elevate-2 text-[10px] md:text-xs py-1 shrink-0 ml-1 mt-3 md:mt-4 px-2 flex items-center justify-center whitespace-nowrap"
              onClick={onViewMore}
              data-testid={`badge-additional-bets-${fixture.id}`}
            >
              view all
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
}

// Basketball Fixture Row Component - Stake.com style with Winner (Incl. Overtime)
function BasketballFixtureRow({ 
  fixture, 
  onOddsClick, 
  onViewMore,
  selectedLegs = []
}: { 
  fixture: ApiFixture; 
  onOddsClick: (fixture: ApiFixture, selection: string, odds: number, label: string) => void;
  onViewMore: () => void;
  selectedLegs?: BetLeg[];
}) {
  // Fetch basketball odds for this fixture
  const { data: oddsData } = useQuery<{ odds: { matchId: string; markets: { name: string; outcomes: { label: string; odds: number }[] }[] } }>({
    queryKey: ['basketballOdds', fixture.id],
    queryFn: async () => {
      const res = await fetch(`/api/basketball/odds/${fixture.id}`);
      if (!res.ok) return { odds: { matchId: fixture.id, markets: [] } };
      return res.json();
    },
    staleTime: 60000,
  });

  // Extract Winner market
  const winnerMarket = oddsData?.odds?.markets?.find(m => 
    /winner/i.test(m.name)
  );

  const homeOdds = winnerMarket?.outcomes?.find(o => /home/i.test(o.label));
  const awayOdds = winnerMarket?.outcomes?.find(o => /away/i.test(o.label));

  const totalMarkets = oddsData?.odds?.markets?.length || 0;

  // Check if each bet is selected
  const homeLabel = `Winner: ${fixture.homeTeam.name}`;
  const awayLabel = `Winner: ${fixture.awayTeam.name}`;
  const isHomeSelected = isOptionSelected(selectedLegs, fixture, homeLabel);
  const isAwaySelected = isOptionSelected(selectedLegs, fixture, awayLabel);

  // Helper to get button classes for basketball fixture row
  const getBasketballButtonClasses = (isSelected: boolean) => {
    const base = "flex-1 min-w-[100px] md:min-w-[150px] flex flex-col items-start justify-center gap-0.5 h-auto py-2 px-3 font-medium";
    if (isSelected) {
      return `${base} bg-primary hover:bg-primary/90 border-primary`;
    }
    return base;
  };

  return (
    <div 
      className="pb-4"
      data-testid={`basketball-game-${fixture.id}`}
    >
      <div className="flex items-start justify-between gap-2 md:gap-4">
        {/* Left side - Time and Teams (Clickable as one button) */}
        <button
          onClick={onViewMore}
          className="flex-shrink-0 w-[140px] md:w-[200px] space-y-1 md:space-y-2 hover-elevate active-elevate-2 rounded-md p-1 -ml-1 text-left"
          data-testid={`button-teams-${fixture.id}`}
        >
          <div className="flex items-center gap-2 text-xs md:text-sm text-muted-foreground">
            <span className="hidden md:inline">{formatLocalDate(fixture.utcTimestamp, fixture.date)} {formatLocalTime(fixture.utcTimestamp, fixture.time)}</span>
            <span className="md:hidden text-[10px]">{formatLocalTime(fixture.utcTimestamp, fixture.time)}</span>
          </div>
          
          {/* Home Team */}
          <div className="flex items-center gap-1.5 md:gap-2">
            <Avatar className="h-5 w-5 md:h-6 md:w-6 shrink-0">
              <AvatarImage src={fixture.homeTeam.logo} alt={fixture.homeTeam.name} />
              <AvatarFallback className="text-[10px] md:text-xs">
                {fixture.homeTeam.abbr}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm md:text-base font-medium truncate">{fixture.homeTeam.name}</span>
          </div>
          
          {/* Away Team */}
          <div className="flex items-center gap-1.5 md:gap-2">
            <Avatar className="h-5 w-5 md:h-6 md:w-6 shrink-0">
              <AvatarImage src={fixture.awayTeam.logo} alt={fixture.awayTeam.name} />
              <AvatarFallback className="text-[10px] md:text-xs">
                {fixture.awayTeam.abbr}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm md:text-base font-medium truncate">{fixture.awayTeam.name}</span>
          </div>
        </button>

        {/* Right side - Winner odds with label */}
        <div className="flex-1 flex flex-col items-end">
          {/* Winner (Incl. Overtime) label */}
          <div className="text-[10px] md:text-xs text-muted-foreground mb-1 md:mb-2">
            Winner (Incl. Overtime)
          </div>
          
          <div className="flex items-center gap-1 md:gap-2">
            {/* Home Win */}
            <Button
              variant="outline"
              size="sm"
              className={getBasketballButtonClasses(isHomeSelected)}
              onClick={() => homeOdds && onOddsClick(fixture, `${fixture.homeTeam.name} to win`, homeOdds.odds, homeLabel)}
              disabled={!homeOdds}
              data-testid={`button-basketball-home-${fixture.id}`}
            >
              <span className={`text-[10px] md:text-xs truncate w-full ${isHomeSelected ? 'text-primary-foreground' : ''}`}>{fixture.homeTeam.name}</span>
              <span className={`text-sm md:text-base font-semibold ${isHomeSelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{homeOdds?.odds?.toFixed(2) || '-'}</span>
            </Button>

            {/* Away Win */}
            <Button
              variant="outline"
              size="sm"
              className={getBasketballButtonClasses(isAwaySelected)}
              onClick={() => awayOdds && onOddsClick(fixture, `${fixture.awayTeam.name} to win`, awayOdds.odds, awayLabel)}
              disabled={!awayOdds}
              data-testid={`button-basketball-away-${fixture.id}`}
            >
              <span className={`text-[10px] md:text-xs truncate w-full ${isAwaySelected ? 'text-primary-foreground' : ''}`}>{fixture.awayTeam.name}</span>
              <span className={`text-sm md:text-base font-semibold ${isAwaySelected ? 'text-primary-foreground' : 'text-black dark:text-primary'}`}>{awayOdds?.odds?.toFixed(2) || '-'}</span>
            </Button>

            {/* Additional Markets Badge */}
            {totalMarkets > 1 && (
              <Badge 
                variant="secondary" 
                className="cursor-pointer hover-elevate active-elevate-2 text-[10px] md:text-xs py-2 px-2 shrink-0 flex items-center justify-center whitespace-nowrap"
                onClick={onViewMore}
                data-testid={`badge-basketball-markets-${fixture.id}`}
              >
                +{totalMarkets}
              </Badge>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
