import memoizee from 'memoizee';
import * as fs from 'fs';

const ALLSPORTS_API_KEY = process.env.ALLSPORTS_API_KEY;
const BASE_URL = 'https://apiv2.allsportsapi.com/football';

interface Country {
  country_key: string;
  country_name: string;
  country_iso2: string | null;
  country_logo: string;
}

interface League {
  league_key: string;
  league_name: string;
  country_key: string;
  country_name: string;
  league_logo: string;
  country_logo: string;
}

interface Fixture {
  event_key: string;
  event_date: string;
  event_time: string;
  event_home_team: string;
  home_team_key: string;
  event_away_team: string;
  away_team_key: string;
  event_halftime_result: string;
  event_final_result: string;
  event_status: string;
  country_name: string;
  league_name: string;
  league_key: string;
  league_round: string;
  league_season: string;
  event_live: string;
  event_stadium: string;
  home_team_logo: string;
  away_team_logo: string;
  // Basketball uses different field names for logos
  event_home_team_logo?: string;
  event_away_team_logo?: string;
  event_country_key: string;
  league_logo: string;
  country_logo: string;
}

// Actual AllSportsAPI odds structure: array of bookmaker objects with flat key-value pairs
interface BookmakerOdds {
  match_id: number;
  odd_bookmakers: string;
  odd_1?: number | null;      // Home Win
  odd_x?: number | null;      // Draw
  odd_2?: number | null;      // Away Win
  odd_1x?: number | null;     // Double Chance: Home or Draw
  odd_12?: number | null;     // Double Chance: Home or Away
  odd_x2?: number | null;     // Double Chance: Draw or Away
  bts_yes?: number | null;    // Both Teams to Score: Yes
  bts_no?: number | null;     // Both Teams to Score: No
  [key: string]: number | string | null | undefined; // For o+X, u+X, ah+X patterns
}

interface OddsData {
  [matchId: string]: BookmakerOdds[];
}

// FullOdds structure: nested objects with market -> outcome -> bookmaker -> price
export type FullOddsRaw = Record<
  string, // matchId
  Record<
    string, // market name e.g. "Cards Over/Under 3.5"
    Record<
      string, // outcome label e.g. "Over"
      Record<string, string | number | null> // bookmaker => price
    >
  >
>;

async function fetchFromApi(endpoint: string, params: Record<string, string> = {}): Promise<any> {
  if (!ALLSPORTS_API_KEY) {
    throw new Error('ALLSPORTS_API_KEY is not configured');
  }

  const queryParams = new URLSearchParams({
    APIkey: ALLSPORTS_API_KEY,
    ...params,
  });

  const url = `${BASE_URL}/?${queryParams.toString()}`;
  
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }

    const data = await response.json();
    
    if (data.success !== 1) {
      throw new Error('API returned unsuccessful response');
    }

    return data.result;
  } catch (error) {
    console.error('AllSportsAPI error:', error);
    throw error;
  }
}

async function getCountriesRaw(): Promise<Country[]> {
  return fetchFromApi('', { met: 'Countries' });
}

async function getLeaguesRaw(countryId?: string): Promise<League[]> {
  const params: Record<string, string> = { met: 'Leagues' };
  if (countryId) {
    params.countryId = countryId;
  }
  return fetchFromApi('', params);
}

async function getFixturesRaw(from: string, to: string, leagueId?: string): Promise<Fixture[]> {
  const params: Record<string, string> = { 
    met: 'Fixtures',
    from,
    to,
    timezone: '+00:00'
  };
  if (leagueId) {
    params.leagueId = leagueId;
  }
  return fetchFromApi('', params);
}

async function getOddsRaw(matchId: string): Promise<OddsData> {
  return fetchFromApi('', { met: 'Odds', matchId });
}

async function getFullOddsRaw(matchId: string): Promise<FullOddsRaw> {
  return fetchFromApi('', { met: 'FullOdds', matchId });
}

export const getCountries = memoizee(getCountriesRaw, {
  maxAge: 24 * 60 * 60 * 1000,
  promise: true,
});

export const getLeagues = memoizee(getLeaguesRaw, {
  maxAge: 24 * 60 * 60 * 1000,
  promise: true,
});

export const getFixtures = memoizee(getFixturesRaw, {
  maxAge: 5 * 60 * 1000,
  promise: true,
});

export const getOdds = memoizee(getOddsRaw, {
  maxAge: 60 * 1000,
  promise: true,
});

export const getFullOdds = memoizee(getFullOddsRaw, {
  maxAge: 2 * 60 * 1000, // 2 minute cache (FullOdds is larger)
  promise: true,
});

function getDateRange(days: number = 7): { from: string; to: string } {
  const today = new Date();
  const future = new Date();
  future.setDate(future.getDate() + days);
  
  const formatDate = (d: Date) => d.toISOString().split('T')[0];
  
  return {
    from: formatDate(today),
    to: formatDate(future),
  };
}

export interface TransformedFixture {
  id: string;
  date: string;
  time: string;
  utcTimestamp: string;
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

export interface TransformedLeague {
  id: string;
  name: string;
  country: string;
  logo: string;
  countryLogo: string;
}

function getTeamAbbr(name: string): string {
  const words = name.split(' ');
  if (words.length === 1) {
    return name.substring(0, 3).toUpperCase();
  }
  return words.map(w => w[0]).join('').substring(0, 3).toUpperCase();
}

export function transformFixture(fixture: Fixture): TransformedFixture {
  const eventDate = new Date(`${fixture.event_date}T${fixture.event_time}:00Z`);
  
  // Handle both soccer (home_team_logo) and basketball (event_home_team_logo) field names
  const homeLogo = fixture.home_team_logo || fixture.event_home_team_logo || '';
  const awayLogo = fixture.away_team_logo || fixture.event_away_team_logo || '';
  
  return {
    id: String(fixture.event_key),
    date: eventDate.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    }),
    time: eventDate.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true,
      timeZone: 'UTC'
    }),
    utcTimestamp: eventDate.toISOString(),
    homeTeam: {
      name: fixture.event_home_team,
      logo: homeLogo,
      abbr: getTeamAbbr(fixture.event_home_team),
    },
    awayTeam: {
      name: fixture.event_away_team,
      logo: awayLogo,
      abbr: getTeamAbbr(fixture.event_away_team),
    },
    league: fixture.league_name,
    leagueLogo: fixture.league_logo || '',
    country: fixture.country_name,
    status: fixture.event_status,
    isLive: fixture.event_live === '1',
  };
}

export function transformLeague(league: League): TransformedLeague {
  return {
    id: league.league_key,
    name: league.league_name,
    country: league.country_name,
    logo: league.league_logo || '',
    countryLogo: league.country_logo || '',
  };
}

// Stable machine-readable keys for storage and auditing
export type MarketKey = 'h2h' | 'double_chance' | 'btts' | 'totals_goals' | 'asian_handicap' | 'spreads' | 'totals';
export type OutcomeKey = 'home' | 'draw' | 'away' | 'home_or_draw' | 'home_or_away' | 'draw_or_away' | 'yes' | 'no' | 'over' | 'under';
export type Side = 'home' | 'away';

export interface TransformedOutcome {
  label: string;           // UI display label
  odds: number;
  bookmaker: string;
  marketKey: MarketKey;    // Stable machine-readable key
  outcomeKey: OutcomeKey;  // Stable outcome identifier
  line?: number;           // For totals/handicaps (e.g., 2.5)
  side?: Side;             // For Asian Handicap (home/away)
}

export interface TransformedMarket {
  name: string;            // UI display name
  marketKey: MarketKey;    // Stable machine-readable key
  outcomes: TransformedOutcome[];
}

export interface TransformedOdds {
  matchId: string;
  markets: TransformedMarket[];
}

// Market definitions with stable keys
const MARKET_DEFINITIONS: {
  name: string;
  marketKey: MarketKey;
  outcomes: { apiKey: string; label: string; outcomeKey: OutcomeKey }[];
}[] = [
  {
    name: 'Match Result',
    marketKey: 'h2h',
    outcomes: [
      { apiKey: 'odd_1', label: 'Home Win', outcomeKey: 'home' },
      { apiKey: 'odd_x', label: 'Draw', outcomeKey: 'draw' },
      { apiKey: 'odd_2', label: 'Away Win', outcomeKey: 'away' },
    ],
  },
  {
    name: 'Double Chance',
    marketKey: 'double_chance',
    outcomes: [
      { apiKey: 'odd_1x', label: 'Home or Draw', outcomeKey: 'home_or_draw' },
      { apiKey: 'odd_12', label: 'Home or Away', outcomeKey: 'home_or_away' },
      { apiKey: 'odd_x2', label: 'Draw or Away', outcomeKey: 'draw_or_away' },
    ],
  },
  {
    name: 'Both Teams to Score',
    marketKey: 'btts',
    outcomes: [
      { apiKey: 'bts_yes', label: 'Yes', outcomeKey: 'yes' },
      { apiKey: 'bts_no', label: 'No', outcomeKey: 'no' },
    ],
  },
];

// Over/Under goal thresholds - sorted ascending
const GOAL_THRESHOLDS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5];

// Asian Handicap thresholds - sorted numerically from negative to positive
const AH_THRESHOLDS = [-4.5, -4, -3.5, -3, -2.5, -2, -1.5, -1, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5];

export function transformOdds(matchId: string, oddsData: OddsData | null | undefined): TransformedOdds {
  // Handle null, undefined, or empty odds data
  if (!oddsData || typeof oddsData !== 'object') {
    return { matchId, markets: [] };
  }

  const bookmakerArray = oddsData[matchId];
  if (!bookmakerArray || !Array.isArray(bookmakerArray) || bookmakerArray.length === 0) {
    return { matchId, markets: [] };
  }

  // Use first bookmaker with complete data
  const bookmakerData = bookmakerArray[0];
  const bookmakerName = bookmakerData.odd_bookmakers || 'Unknown';

  const markets: TransformedMarket[] = [];

  try {
    // Process predefined markets (h2h, double_chance, btts)
    for (const marketDef of MARKET_DEFINITIONS) {
      const outcomeList: TransformedOutcome[] = [];
      
      for (const { apiKey, label, outcomeKey } of marketDef.outcomes) {
        const oddsValue = bookmakerData[apiKey];
        if (oddsValue !== null && oddsValue !== undefined && typeof oddsValue === 'number') {
          outcomeList.push({
            label,
            odds: oddsValue,
            bookmaker: bookmakerName,
            marketKey: marketDef.marketKey,
            outcomeKey,
          });
        }
      }
      
      if (outcomeList.length > 0) {
        markets.push({
          name: marketDef.name,
          marketKey: marketDef.marketKey,
          outcomes: outcomeList,
        });
      }
    }

    // Process Over/Under Goals - sorted ascending by line, Over then Under within each line
    const overUnderOutcomes: TransformedOutcome[] = [];
    for (const threshold of GOAL_THRESHOLDS) {
      const overKey = `o+${threshold}`;
      const underKey = `u+${threshold}`;
      const overValue = bookmakerData[overKey];
      const underValue = bookmakerData[underKey];
      
      // Over first, then Under for each line
      if (overValue !== null && overValue !== undefined && typeof overValue === 'number') {
        overUnderOutcomes.push({
          label: `Over ${threshold}`,
          odds: overValue,
          bookmaker: bookmakerName,
          marketKey: 'totals_goals',
          outcomeKey: 'over',
          line: threshold,
        });
      }
      if (underValue !== null && underValue !== undefined && typeof underValue === 'number') {
        overUnderOutcomes.push({
          label: `Under ${threshold}`,
          odds: underValue,
          bookmaker: bookmakerName,
          marketKey: 'totals_goals',
          outcomeKey: 'under',
          line: threshold,
        });
      }
    }
    if (overUnderOutcomes.length > 0) {
      markets.push({
        name: 'Over/Under Goals',
        marketKey: 'totals_goals',
        outcomes: overUnderOutcomes,
      });
    }

    // Process Asian Handicap - sorted numerically, Home then Away within each line
    const ahOutcomes: TransformedOutcome[] = [];
    for (const threshold of AH_THRESHOLDS) {
      // Build API key based on threshold sign
      const apiKeyPrefix = threshold >= 0 ? `ah+${threshold}` : `ah${threshold}`;
      const homeKey = `${apiKeyPrefix}_1`;
      const awayKey = `${apiKeyPrefix}_2`;
      const homeValue = bookmakerData[homeKey];
      const awayValue = bookmakerData[awayKey];
      
      // Calculate opposite handicap for display (home -2 means away +2)
      const oppositeThreshold = -threshold;
      const formatLine = (n: number) => n >= 0 ? `+${n}` : `${n}`;
      
      // Home first, then Away for each line
      if (homeValue !== null && homeValue !== undefined && typeof homeValue === 'number') {
        ahOutcomes.push({
          label: `Home ${formatLine(threshold)}`,
          odds: homeValue,
          bookmaker: bookmakerName,
          marketKey: 'asian_handicap',
          outcomeKey: 'home',
          line: threshold,
          side: 'home',
        });
      }
      if (awayValue !== null && awayValue !== undefined && typeof awayValue === 'number') {
        ahOutcomes.push({
          label: `Away ${formatLine(oppositeThreshold)}`,
          odds: awayValue,
          bookmaker: bookmakerName,
          marketKey: 'asian_handicap',
          outcomeKey: 'away',
          line: threshold,
          side: 'away',
        });
      }
    }
    if (ahOutcomes.length > 0) {
      markets.push({
        name: 'Asian Handicap',
        marketKey: 'asian_handicap',
        outcomes: ahOutcomes,
      });
    }

  } catch (error) {
    console.error('Error transforming odds:', error);
    return { matchId, markets: [] };
  }

  return { matchId, markets };
}

// Helper to pick the first available bookmaker price
function pickFirstBookmakerPrice(bookmakerMap: Record<string, any>): { bookmaker: string; odds: number } | null {
  for (const [book, price] of Object.entries(bookmakerMap)) {
    const n = typeof price === 'string' ? parseFloat(price) : Number(price);
    if (Number.isFinite(n) && n > 0) {
      return { bookmaker: book, odds: n };
    }
  }
  return null;
}

// Transform FullOdds API response into UI-friendly format
export function transformFullOdds(matchId: string, raw: FullOddsRaw | null | undefined): TransformedOdds {
  if (!raw || typeof raw !== 'object') {
    return { matchId, markets: [] };
  }

  const matchNode = raw[matchId];
  if (!matchNode || typeof matchNode !== 'object') {
    return { matchId, markets: [] };
  }

  // DEBUG: Write ALL market names and Asian-related markets to file
  const allMarketNames = Object.keys(matchNode);
  const debugOutput: string[] = [
    '=== ALL MARKET NAMES FROM API ===',
    `Total markets: ${allMarketNames.length}`,
    '',
    'All market names:',
    ...allMarketNames.map((name, i) => `${i + 1}. ${name}`),
    '',
    '=== ASIAN/TOTAL MARKETS DETAIL ==='
  ];
  
  const asianMarkets = Object.entries(matchNode).filter(([name]) => 
    name.toLowerCase().includes('asian') || 
    name.toLowerCase().includes('total') ||
    name.toLowerCase().includes('over') ||
    name.toLowerCase().includes('under')
  );
  
  asianMarkets.forEach(([name, outcomes]) => {
    debugOutput.push(`\nMarket: ${name}`);
    debugOutput.push(`Outcomes: ${Object.keys(outcomes as object).join(', ')}`);
    debugOutput.push(`Sample: ${JSON.stringify(Object.entries(outcomes as object).slice(0, 3), null, 2)}`);
  });
  
  debugOutput.push('\n================================');
  fs.writeFileSync('/tmp/market_debug.txt', debugOutput.join('\n'));

  const markets: TransformedMarket[] = [];

  for (const [marketName, outcomesObj] of Object.entries(matchNode)) {
    if (!outcomesObj || typeof outcomesObj !== 'object') continue;

    const outcomes: TransformedOutcome[] = [];

    for (const [outcomeLabel, bookmakerMap] of Object.entries(outcomesObj as Record<string, Record<string, any>>)) {
      if (!bookmakerMap || typeof bookmakerMap !== 'object') continue;

      const picked = pickFirstBookmakerPrice(bookmakerMap);
      if (!picked) continue;

      // Determine marketKey based on market name patterns
      let marketKey: MarketKey = 'h2h';
      const lowerName = marketName.toLowerCase();
      if (lowerName.includes('over') || lowerName.includes('under') || lowerName.includes('total') || lowerName.includes('goal line')) {
        marketKey = 'totals_goals';
      } else if (lowerName.includes('handicap')) {
        marketKey = 'asian_handicap';
      } else if (lowerName.includes('both team') || lowerName.includes('btts')) {
        marketKey = 'btts';
      } else if (lowerName.includes('double chance')) {
        marketKey = 'double_chance';
      }

      // Determine outcomeKey based on label patterns
      let outcomeKey: OutcomeKey = 'home';
      const lowerLabel = outcomeLabel.toLowerCase();
      if (lowerLabel === 'draw' || lowerLabel === 'x') {
        outcomeKey = 'draw';
      } else if (lowerLabel === 'away' || lowerLabel === '2') {
        outcomeKey = 'away';
      } else if (lowerLabel === 'yes') {
        outcomeKey = 'yes';
      } else if (lowerLabel === 'no') {
        outcomeKey = 'no';
      } else if (lowerLabel === 'over' || lowerLabel.startsWith('over')) {
        outcomeKey = 'over';
      } else if (lowerLabel === 'under' || lowerLabel.startsWith('under')) {
        outcomeKey = 'under';
      }

      outcomes.push({
        label: outcomeLabel,
        odds: picked.odds,
        bookmaker: picked.bookmaker,
        marketKey,
        outcomeKey,
      });
    }

    if (outcomes.length > 0) {
      // Determine market-level key
      let mKey: MarketKey = 'h2h';
      const lowerName = marketName.toLowerCase();
      let displayName = marketName;
      
      // Check for Draw No Bet (Asian Handicap 0)
      // Patterns: "Asian Handicap 0", "Handicap (0)", "AH 0", "Asian Handicap (0)", etc.
      const isDrawNoBet = /handicap.*\(?0\)?$|handicap.*\(0\)|^ah\s*0$/i.test(marketName.trim());
      
      // Check if this is a full-time Draw No Bet (not 1st/2nd half specific)
      const isFullTimeDrawNoBet = lowerName === 'draw no bet' || 
        (isDrawNoBet && !lowerName.includes('half') && !lowerName.includes('1st') && !lowerName.includes('2nd'));
      
      // Check if this is a half-specific Draw No Bet
      const isHalfDrawNoBet = lowerName.includes('draw no bet') && 
        (lowerName.includes('half') || lowerName.includes('1st') || lowerName.includes('2nd'));
      
      if (isFullTimeDrawNoBet) {
        // Rename to Draw No Bet and use h2h marketKey so it's not filtered as asian_handicap
        displayName = 'Draw No Bet';
        mKey = 'h2h';
      } else if (isHalfDrawNoBet) {
        // Keep half-specific Draw No Bet with descriptive name
        if (lowerName.includes('1st') || lowerName.includes('first')) {
          displayName = 'Draw No Bet (1st Half)';
        } else if (lowerName.includes('2nd') || lowerName.includes('second')) {
          displayName = 'Draw No Bet (2nd Half)';
        }
        mKey = 'h2h';
      } else if (isDrawNoBet) {
        // Other handicap 0 variants
        displayName = 'Draw No Bet';
        mKey = 'h2h';
      } else if (lowerName.includes('over') || lowerName.includes('under') || lowerName.includes('total') || lowerName.includes('goal line')) {
        mKey = 'totals_goals';
      } else if (lowerName.includes('handicap')) {
        mKey = 'asian_handicap';
      } else if (lowerName.includes('both team') || lowerName.includes('btts')) {
        mKey = 'btts';
      } else if (lowerName.includes('double chance')) {
        mKey = 'double_chance';
      }

      markets.push({
        name: displayName,
        marketKey: mKey,
        outcomes,
      });
    }
  }

  return { matchId, markets };
}

// Popular markets whitelist (curated for betslip marketplace)
const POPULAR_MARKETS = new Set([
  // Main markets
  'Match Winner',
  'Match Result',
  'Full Time Result',
  'Fulltime Result',
  '1X2',
  'Double Chance',
  'Draw No Bet',
  'Both Teams To Score',
  'Both Teams to Score',
  'BTTS',
  'Asian Total',
  'Asian Handicap',
  '1x2 & Total',
  'Result/Total Goals',
  'Match Result & Total',
  'Results/Both Teams To Score',
  '1x2 & Both Teams to Score',
  'Result & BTTS',
  'Total & Both Teams to Score',
  'Total & BTTS',
  'Goals & BTTS',
  'Over/Under & BTTS',
  '1st Half - Asian Total',
  'First Half Asian Total',
  '1st Half Asian Total',
  'Both Teams To Score - 1st Half',
  'Both Teams To Score - 2nd Half',
  '1st Half - Both Teams to Score',
  '2nd Half - Both Teams to Score',
  '1st/2nd Half Both Teams to Score',
  '1st Half Exact Goals Number',
  '1st Half - Exact Goals',
  '2nd Half Exact Goals Number',
  '2nd Half - Exact Goals',
  'Highest Scoring Half',
  'Clean Sheet - Home',
  'Clean Sheet - Away',
  'Home Team Exact Goals Number',
  'Away Team Exact Goals Number',
  'Winning Margin',
  'Home Odd/Even',
  'Away Odd/Even',
  'Home team will score in both halves',
  'Away team will score in both halves',
  'Odd/Even',
  'First Goal',
  '1st Goal',
  'Last Goal',
  'First Team to Score',
  
  // Goals markets
  'Over/Under 1.5',
  'Over/Under 2.5', 
  'Over/Under 3.5',
  'Goals Over/Under 1.5',
  'Goals Over/Under 2.5',
  'Goals Over/Under 3.5',
  'Total Goals Over/Under',
  'First Goal Scorer',
  'Anytime Goal Scorer',
  'Correct Score',
  'First Team To Score',
  'Last Team To Score',
  
  // Team totals (goals per team)
  'Home Total',
  'Away Total',
  'Home Team Total',
  'Away Team Total',
  'Total - Home',
  'Total - Away',
  'Home Goals Over/Under',
  'Away Goals Over/Under',
  'Home Team Goals',
  'Away Team Goals',
  'Home Team Exact Goals Number',
  'Away Team Exact Goals Number',
  
  // Handicap
  'Asian Handicap',
  'Asian Handicap -1.5',
  'Asian Handicap -0.5',
  'Asian Handicap +0.5',
  'Asian Handicap +1.5',
  'European Handicap',
  
  // Cards/Corners
  'Total Corners',
  'Corners Over/Under 9.5',
  'Corners Over/Under 10.5',
  'Cards Over/Under 3.5',
  'Total Cards Over/Under',
  'Match Corners',
  'Match Cards',
  
  // Half markets
  '1st Half Winner',
  'First Half Winner',
  'HT/FT Double',
  'Half Time/Full Time',
  'Halftime/Fulltime',
]);

// Filter to popular markets only
export function filterPopularMarkets(odds: TransformedOdds): TransformedOdds {
  return {
    ...odds,
    markets: odds.markets.filter(m => {
      // Check exact match first
      if (POPULAR_MARKETS.has(m.name)) return true;
      
      // Check partial matches for dynamic lines
      const lowerName = m.name.toLowerCase();
      
      // Always include Draw No Bet (case insensitive)
      if (lowerName === 'draw no bet') return true;
      
      // Keep common O/U lines (1.5, 2.5, 3.5)
      if (lowerName.includes('over/under') && lowerName.match(/\d+\.5/)) {
        return lowerName.includes('1.5') || 
               lowerName.includes('2.5') || 
               lowerName.includes('3.5');
      }
      
      // Keep common Asian Handicap lines
      if (lowerName.includes('asian handicap') && lowerName.match(/[+-]?\d+\.5/)) {
        return lowerName.includes('0.5') || 
               lowerName.includes('1.5') || 
               lowerName.includes('2.5');
      }
      
      // Keep corners O/U with common lines
      if (lowerName.includes('corner') && lowerName.match(/\d+\.5/)) {
        return lowerName.includes('9.5') || 
               lowerName.includes('10.5') ||
               lowerName.includes('8.5');
      }
      
      // Keep cards O/U with common lines
      if (lowerName.includes('card') && lowerName.match(/\d+\.5/)) {
        return lowerName.includes('3.5') || 
               lowerName.includes('4.5');
      }
      
      // Keep ALL card-related markets (booking, sending off, red card, etc.)
      if (lowerName.includes('card') || lowerName.includes('book') || 
          lowerName.includes('send') || lowerName.includes('red ') || 
          lowerName.includes('yellow') || lowerName.includes('dismissal')) {
        return true;
      }
      
      // Keep team total markets (Total - Home/Away X.X patterns, Home Total, Away Total)
      if ((lowerName.startsWith('total - home') || lowerName.startsWith('total - away')) ||
          ((lowerName.includes('home') || lowerName.includes('away')) &&
           (lowerName.includes('total') || lowerName.includes('exact goals')))) {
        return true;
      }
      
      // Keep 1x2 & Total / Result & Total combined markets
      if ((lowerName.includes('1x2') && lowerName.includes('total')) ||
          (lowerName.includes('result') && lowerName.includes('total'))) {
        return true;
      }
      
      // Keep Total & Both Teams to Score combined markets
      if ((lowerName.includes('total') || lowerName.includes('over') || lowerName.includes('under')) &&
          (lowerName.includes('btts') || lowerName.includes('both team'))) {
        return true;
      }
      
      // Keep First Half Asian Total markets
      if ((lowerName.includes('1st half') || lowerName.includes('first half') || lowerName.includes('half 1')) &&
          (lowerName.includes('asian') || lowerName.includes('total'))) {
        return true;
      }
      
      return false;
    })
  };
}

// Sort outcomes within markets for better UX
function sortMarketOutcomes(markets: TransformedMarket[]): TransformedMarket[] {
  return markets.map(market => {
    const lowerName = market.name.toLowerCase();
    let sortedOutcomes = [...market.outcomes];
    
    // Sort Correct Score by home goals, then away goals
    if (lowerName.includes('correct score')) {
      sortedOutcomes.sort((a, b) => {
        const parseScore = (label: string) => {
          const match = label.match(/(\d+)[:\-](\d+)/);
          return match ? [parseInt(match[1]), parseInt(match[2])] : [99, 99];
        };
        const [aHome, aAway] = parseScore(a.label);
        const [bHome, bAway] = parseScore(b.label);
        return aHome !== bHome ? aHome - bHome : aAway - bAway;
      });
    }
    
    // Sort Over/Under by line ascending, Over before Under
    if (lowerName.includes('over') && lowerName.includes('under')) {
      sortedOutcomes.sort((a, b) => {
        const getLine = (label: string) => {
          const match = label.match(/(\d+\.?\d*)/);
          return match ? parseFloat(match[1]) : 999;
        };
        const aLine = getLine(a.label);
        const bLine = getLine(b.label);
        if (aLine !== bLine) return aLine - bLine;
        // Over before Under within same line
        const aIsOver = a.label.toLowerCase().includes('over');
        const bIsOver = b.label.toLowerCase().includes('over');
        return aIsOver === bIsOver ? 0 : aIsOver ? -1 : 1;
      });
    }
    
    return { ...market, outcomes: sortedOutcomes };
  });
}

// Deduplicate markets by name, keeping the first occurrence with all unique outcomes
function deduplicateMarkets(markets: TransformedMarket[]): TransformedMarket[] {
  const marketMap = new Map<string, TransformedMarket>();
  
  for (const market of markets) {
    const existing = marketMap.get(market.name);
    if (existing) {
      // Merge outcomes, avoiding duplicates by label
      const existingLabels = new Set(existing.outcomes.map(o => o.label));
      for (const outcome of market.outcomes) {
        if (!existingLabels.has(outcome.label)) {
          existing.outcomes.push(outcome);
          existingLabels.add(outcome.label);
        }
      }
    } else {
      marketMap.set(market.name, { ...market, outcomes: [...market.outcomes] });
    }
  }
  
  return Array.from(marketMap.values());
}

// Consolidate Team Total markets (Total - Home X, Total - Away X) into Home/Away Team Total
function consolidateTeamTotals(markets: TransformedMarket[]): TransformedMarket[] {
  const homeTotalOutcomes: TransformedOutcome[] = [];
  const awayTotalOutcomes: TransformedOutcome[] = [];
  const otherMarkets: TransformedMarket[] = [];
  
  for (const market of markets) {
    const lowerName = market.name.toLowerCase();
    
    // Match "Total - Home X" or "Total - Away X" patterns
    const isHomeTotal = lowerName.startsWith('total - home');
    const isAwayTotal = lowerName.startsWith('total - away');
    
    if (isHomeTotal || isAwayTotal) {
      // Extract line from market name (e.g., "Total - Home 3.5" -> 3.5)
      const lineMatch = market.name.match(/([\d.]+)$/);
      const line = lineMatch ? parseFloat(lineMatch[1]) : null;
      
      // Add outcomes with line info
      for (const outcome of market.outcomes) {
        // Normalize label to include line (e.g., "Over" -> "Over 3.5")
        let normalizedLabel = outcome.label;
        if (line !== null && !outcome.label.match(/[\d.]+/)) {
          normalizedLabel = `${outcome.label} ${line}`;
        }
        
        const targetArray = isHomeTotal ? homeTotalOutcomes : awayTotalOutcomes;
        targetArray.push({
          ...outcome,
          label: normalizedLabel,
          line: line ?? outcome.line,
        });
      }
    } else {
      otherMarkets.push(market);
    }
  }
  
  // Sort and add consolidated Home Team Total market
  if (homeTotalOutcomes.length > 0) {
    homeTotalOutcomes.sort((a, b) => {
      const aLine = a.line ?? 999;
      const bLine = b.line ?? 999;
      if (aLine !== bLine) return aLine - bLine;
      const aIsOver = a.label.toLowerCase().includes('over');
      const bIsOver = b.label.toLowerCase().includes('over');
      return aIsOver === bIsOver ? 0 : aIsOver ? -1 : 1;
    });
    
    otherMarkets.push({
      name: 'Home Team Total',
      marketKey: 'totals_goals',
      outcomes: homeTotalOutcomes,
    });
  }
  
  // Sort and add consolidated Away Team Total market
  if (awayTotalOutcomes.length > 0) {
    awayTotalOutcomes.sort((a, b) => {
      const aLine = a.line ?? 999;
      const bLine = b.line ?? 999;
      if (aLine !== bLine) return aLine - bLine;
      const aIsOver = a.label.toLowerCase().includes('over');
      const bIsOver = b.label.toLowerCase().includes('over');
      return aIsOver === bIsOver ? 0 : aIsOver ? -1 : 1;
    });
    
    otherMarkets.push({
      name: 'Away Team Total',
      marketKey: 'totals_goals',
      outcomes: awayTotalOutcomes,
    });
  }
  
  return otherMarkets;
}

// Consolidate Goals Over/Under markets into Asian Total
function consolidateAsianTotal(markets: TransformedMarket[]): TransformedMarket[] {
  const asianTotalOutcomes: TransformedOutcome[] = [];
  const otherMarkets: TransformedMarket[] = [];
  
  for (const market of markets) {
    const lowerName = market.name.toLowerCase();
    
    // Match "Goals Over/Under X.X" markets (each line is a separate market from API)
    // Examples: "Goals Over/Under 0.5", "Goals Over/Under 1.5", "Goals Over/Under 2.5"
    const isGoalsOverUnder = lowerName.startsWith('goals over/under') || 
                             (lowerName.includes('over/under') && lowerName.includes('goal'));
    
    // Skip half-specific markets
    const isFullTime = !lowerName.includes('half') && 
                      !lowerName.includes('1st') && 
                      !lowerName.includes('2nd');
    
    if (isGoalsOverUnder && isFullTime) {
      // Extract line from market name (e.g., "Goals Over/Under 2.5" -> 2.5)
      const lineMatch = market.name.match(/(\d+(?:\.\d+)?)/);
      const line = lineMatch ? parseFloat(lineMatch[1]) : null;
      
      // Each market has "Over" and "Under" outcomes
      for (const outcome of market.outcomes) {
        asianTotalOutcomes.push({
          ...outcome,
          label: line !== null ? `${outcome.label} ${line}` : outcome.label,
          line: line ?? outcome.line,
        });
      }
    } else {
      otherMarkets.push(market);
    }
  }
  
  // If we found Asian Total outcomes, create the consolidated market
  if (asianTotalOutcomes.length > 0) {
    // Sort by line ascending, then Over before Under for each line
    asianTotalOutcomes.sort((a, b) => {
      const aLine = a.line ?? 999;
      const bLine = b.line ?? 999;
      if (aLine !== bLine) return aLine - bLine;
      const aIsOver = a.label.toLowerCase().includes('over');
      const bIsOver = b.label.toLowerCase().includes('over');
      return aIsOver === bIsOver ? 0 : aIsOver ? -1 : 1;
    });
    
    otherMarkets.push({
      name: 'Asian Total',
      marketKey: 'totals_goals',
      outcomes: asianTotalOutcomes,
    });
  }
  
  return otherMarkets;
}

// Consolidate Asian Handicap markets into single market with all lines
function consolidateAsianHandicap(markets: TransformedMarket[]): TransformedMarket[] {
  const asianHandicapOutcomes: TransformedOutcome[] = [];
  const otherMarkets: TransformedMarket[] = [];
  
  for (const market of markets) {
    const lowerName = market.name.toLowerCase();
    
    // Match "Asian Handicap X.X" markets (each line is a separate market from API)
    // Examples: "Asian Handicap -0.25", "Asian Handicap +0.5", "Asian Handicap -1"
    const isAsianHandicap = lowerName.startsWith('asian handicap');
    
    // Skip half-specific and other variant markets
    const isFullTime = !lowerName.includes('first half') && 
                      !lowerName.includes('1st half') &&
                      !lowerName.includes('2nd half') &&
                      !lowerName.includes('corner') &&
                      !lowerName.includes('card');
    
    if (isAsianHandicap && isFullTime) {
      // Extract line from market name (e.g., "Asian Handicap -0.5" -> -0.5)
      const lineMatch = market.name.match(/([+-]?\d+(?:\.\d+)?)/);
      const line = lineMatch ? parseFloat(lineMatch[1]) : 0;
      
      // Each market has "Home" and "Away" outcomes
      for (const outcome of market.outcomes) {
        const isHome = outcome.label.toLowerCase() === 'home' || outcome.label === '1';
        const isAway = outcome.label.toLowerCase() === 'away' || outcome.label === '2';
        
        if (isHome) {
          // Home team gets the line as shown (e.g., -0.5 means home gives 0.5)
          asianHandicapOutcomes.push({
            ...outcome,
            label: `Home (${line >= 0 ? '+' + line : line})`,
            line: line,
            side: 'home' as Side,
            marketKey: 'asian_handicap',
            outcomeKey: 'home'
          });
        } else if (isAway) {
          // Away team gets the opposite line
          const awayLine = -line;
          asianHandicapOutcomes.push({
            ...outcome,
            label: `Away (${awayLine >= 0 ? '+' + awayLine : awayLine})`,
            line: awayLine,
            side: 'away' as Side,
            marketKey: 'asian_handicap',
            outcomeKey: 'away'
          });
        }
      }
    } else {
      otherMarkets.push(market);
    }
  }
  
  // If we found Asian Handicap outcomes, create the consolidated market
  if (asianHandicapOutcomes.length > 0) {
    // Sort by line value, home then away for each line
    asianHandicapOutcomes.sort((a, b) => {
      // First sort by absolute line value
      const aAbs = Math.abs(a.line ?? 0);
      const bAbs = Math.abs(b.line ?? 0);
      if (aAbs !== bAbs) return aAbs - bAbs;
      
      // Then by actual line (negative before positive)
      if (a.line !== b.line) return (a.line ?? 0) - (b.line ?? 0);
      
      // Finally, home before away
      return a.side === 'home' ? -1 : 1;
    });
    
    otherMarkets.push({
      name: 'Asian Handicap',
      marketKey: 'asian_handicap',
      outcomes: asianHandicapOutcomes
    });
  }
  
  return otherMarkets;
}

// Match profile types for smart line filtering
type MatchProfile = 'balanced' | 'clear_favorite' | 'heavy_favorite';

interface MatchContext {
  homeOdds?: number;
  awayOdds?: number;
}

// Determine match profile based on 1X2 odds ratio (Stake.com-like thresholds)
function getMatchProfile(context?: MatchContext): MatchProfile {
  if (!context?.homeOdds || !context?.awayOdds) return 'balanced';
  
  const favoriteOdds = Math.min(context.homeOdds, context.awayOdds);
  const underdogOdds = Math.max(context.homeOdds, context.awayOdds);
  const ratio = underdogOdds / favoriteOdds;
  
  // Stake.com-like thresholds for match profiles
  // Man City (1.17) vs West Ham (14.00) = ratio 11.97 = heavy_favorite
  if (ratio > 8) return 'heavy_favorite';
  if (ratio > 3) return 'clear_favorite';
  return 'balanced';
}

// Filter Asian lines to show only relevant ones (Stake.com style)
function getRelevantAsianLines(
  markets: TransformedMarket[],
  matchContext?: MatchContext
): TransformedMarket[] {
  const profile = getMatchProfile(matchContext);
  
  return markets.map(market => {
    const lowerName = market.name.toLowerCase();
    
    // Filter Asian Handicap lines (Stake.com-like selection using ranges)
    if (lowerName === 'asian handicap') {
      let minLine: number;
      let maxLine: number;
      
      if (profile === 'heavy_favorite') {
        // Like Man City vs West Ham - prefer bigger handicaps (1.0+)
        minLine = 1.0;
        maxLine = 4.0;
      } else if (profile === 'clear_favorite') {
        // Moderate favorite - show 0.5 to 2.5
        minLine = 0.5;
        maxLine = 2.5;
      } else {
        // Balanced match - show small handicaps (0 to 1.5)
        minLine = 0;
        maxLine = 1.5;
      }
      
      let filteredOutcomes = market.outcomes.filter(outcome => {
        const absLine = Math.abs(outcome.line || 0);
        return absLine >= minLine && absLine <= maxLine;
      });
      
      // FALLBACK: If we have too few outcomes (< 6 = less than 3 pairs), expand to show more
      if (filteredOutcomes.length < 6 && market.outcomes.length > 0) {
        // Sort all outcomes by absolute line value
        const allSorted = [...market.outcomes].sort((a, b) => 
          Math.abs(a.line || 0) - Math.abs(b.line || 0)
        );
        
        // For heavy favorites, prefer higher lines (take from end)
        // For others, prefer lower lines (take from beginning)
        if (profile === 'heavy_favorite') {
          filteredOutcomes = allSorted.slice(-10); // Last 10 (5 pairs max)
        } else {
          filteredOutcomes = allSorted.slice(0, 10); // First 10 (5 pairs max)
        }
      }
      
      return { ...market, outcomes: filteredOutcomes.slice(0, 10) };
    }
    
    // Filter Asian Total lines (Stake.com-like selection using ranges)
    if (lowerName === 'asian total' || lowerName.includes('total goals')) {
      let minLine: number;
      let maxLine: number;
      
      if (profile === 'heavy_favorite') {
        // Expect more goals - show 2.5 to 5.0
        minLine = 2.5;
        maxLine = 5.0;
      } else if (profile === 'clear_favorite') {
        // Moderate scoring - show 2.0 to 4.0
        minLine = 2.0;
        maxLine = 4.0;
      } else {
        // Normal scoring - show 1.5 to 3.5
        minLine = 1.5;
        maxLine = 3.5;
      }
      
      const filteredOutcomes = market.outcomes.filter(outcome => {
        const line = outcome.line || 0;
        return line >= minLine && line <= maxLine;
      });
      
      // Limit to max 8 outcomes (4 line pairs), fallback to first 8 if no matches
      const limited = filteredOutcomes.slice(0, 8);
      return { ...market, outcomes: limited.length > 0 ? limited : market.outcomes.slice(0, 8) };
    }
    
    return market; // Return other markets unchanged
  });
}

// Filter goalscorer markets like Stake.com (odds threshold, max players)
function filterGoalscorerMarkets(markets: TransformedMarket[]): TransformedMarket[] {
  return markets.map(market => {
    const lowerName = market.name.toLowerCase();
    
    // Only filter goalscorer markets
    if (!lowerName.includes('goal scorer') && !lowerName.includes('goalscorer')) {
      return market;
    }
    
    // Filter and limit goalscorer outcomes
    const filtered = market.outcomes
      .filter(outcome => {
        const odds = typeof outcome.odds === 'number' ? outcome.odds : parseFloat(String(outcome.odds));
        
        // Remove players with very high odds (unlikely scorers)
        if (odds > 25.00) return false;
        
        // For "Anytime Goal Scorer", be more selective
        if (lowerName.includes('anytime')) {
          return odds <= 20.00; // Only realistic scorers
        }
        
        // For "First Goal Scorer", allow slightly higher odds
        if (lowerName.includes('first')) {
          return odds <= 25.00;
        }
        
        return true;
      })
      .sort((a, b) => {
        // Sort by odds (favorites first)
        const oddsA = typeof a.odds === 'number' ? a.odds : parseFloat(String(a.odds));
        const oddsB = typeof b.odds === 'number' ? b.odds : parseFloat(String(b.odds));
        return oddsA - oddsB;
      })
      .slice(0, 30); // Max 30 players like Stake
    
    return {
      ...market,
      outcomes: filtered
    };
  });
}

// Get full odds with market filtering option
export async function getMatchFullOdds(
  matchId: string, 
  options?: { 
    allMarkets?: boolean;
    matchContext?: MatchContext;
  }
): Promise<TransformedOdds> {
  const allMarkets = options?.allMarkets ?? false;
  const matchContext = options?.matchContext;
  
  try {
    const raw = await getFullOdds(matchId);
    let transformed = transformFullOdds(matchId, raw);
    
    // Deduplicate markets (e.g., multiple "Draw No Bet" from different sources)
    transformed = { ...transformed, markets: deduplicateMarkets(transformed.markets) };
    
    // Consolidate Team Total markets (Total - Home X, Total - Away X) into Home/Away Team Total
    transformed = { ...transformed, markets: consolidateTeamTotals(transformed.markets) };
    
    // Consolidate Goals Over/Under markets into Asian Total
    transformed = { ...transformed, markets: consolidateAsianTotal(transformed.markets) };
    
    // Consolidate Asian Handicap markets into single Asian Handicap
    transformed = { ...transformed, markets: consolidateAsianHandicap(transformed.markets) };
    
    // Apply smart Asian line filtering (like Stake.com) unless showing all markets
    if (!allMarkets) {
      transformed = { ...transformed, markets: getRelevantAsianLines(transformed.markets, matchContext) };
    }
    
    // Filter goalscorer markets to match Stake (odds threshold, max 30 players)
    transformed = { ...transformed, markets: filterGoalscorerMarkets(transformed.markets) };
    
    // Sort outcomes within markets
    transformed = { ...transformed, markets: sortMarketOutcomes(transformed.markets) };
    
    // Return filtered popular markets by default, all if requested
    return allMarkets ? transformed : filterPopularMarkets(transformed);
  } catch (error) {
    console.error('Error fetching full odds for match', matchId, error);
    return { matchId, markets: [] };
  }
}

export async function getUpcomingFixtures(leagueId?: string, days: number = 7): Promise<TransformedFixture[]> {
  const { from, to } = getDateRange(days);
  const fixtures = await getFixtures(from, to, leagueId);
  
  if (!fixtures || !Array.isArray(fixtures)) {
    return [];
  }

  return fixtures
    .filter((f: Fixture) => f.event_status !== 'Finished')
    .map(transformFixture)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

export async function getMatchOdds(matchId: string): Promise<TransformedOdds> {
  try {
    const oddsData = await getOdds(matchId);
    return transformOdds(matchId, oddsData);
  } catch (error) {
    console.error('Error fetching odds for match', matchId, error);
    return { matchId, markets: [] };
  }
}

export async function getPopularLeagues(): Promise<TransformedLeague[]> {
  const leagues = await getLeagues();
  
  if (!leagues || !Array.isArray(leagues)) {
    return [];
  }

  // Exact league definitions with name and country for precise matching
  const allowedLeagues = [
    { name: 'UEFA Champions League', country: 'eurocups' },
    { name: 'Premier League', country: 'England' },
    { name: 'La Liga', country: 'Spain' },
    { name: 'Serie A', country: 'Italy' },
    { name: 'Bundesliga', country: 'Germany' },
    { name: 'Ligue 1', country: 'France' },
    { name: 'MLS', country: 'USA' },
    { name: 'Bundesliga', country: 'Austria' },
  ];

  return leagues
    .filter((l: League) => 
      allowedLeagues.some(allowed => 
        l.league_name.toLowerCase() === allowed.name.toLowerCase() &&
        l.country_name.toLowerCase() === allowed.country.toLowerCase()
      )
    )
    .map(transformLeague);
}

export async function getAllLeagues(): Promise<TransformedLeague[]> {
  const leagues = await getLeagues();
  
  if (!leagues || !Array.isArray(leagues)) {
    return [];
  }

  return leagues.map(transformLeague);
}

// ==================== BASKETBALL API ====================
const BASKETBALL_BASE_URL = 'https://apiv2.allsportsapi.com/basketball';

async function fetchFromBasketballApi(endpoint: string, params: Record<string, string> = {}): Promise<any> {
  if (!ALLSPORTS_API_KEY) {
    throw new Error('ALLSPORTS_API_KEY is not configured');
  }

  const queryParams = new URLSearchParams({
    APIkey: ALLSPORTS_API_KEY,
    ...params,
  });

  const url = `${BASKETBALL_BASE_URL}/?${queryParams.toString()}`;
  
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Basketball API request failed: ${response.status}`);
    }

    const data = await response.json();
    
    if (data.success !== 1) {
      throw new Error('Basketball API returned unsuccessful response');
    }

    return data.result;
  } catch (error) {
    console.error('AllSportsAPI Basketball error:', error);
    throw error;
  }
}

async function getBasketballLeaguesRaw(): Promise<League[]> {
  return fetchFromBasketballApi('', { met: 'Leagues' });
}

async function getBasketballFixturesRaw(from: string, to: string, leagueId?: string): Promise<Fixture[]> {
  const params: Record<string, string> = { 
    met: 'Fixtures',
    from,
    to,
    timezone: 'UTC'
  };
  if (leagueId) {
    params.leagueId = leagueId;
  }
  return fetchFromBasketballApi('', params);
}

async function getBasketballOddsRaw(matchId: string): Promise<OddsData> {
  return fetchFromBasketballApi('', { met: 'Odds', matchId });
}

export const getBasketballLeagues = memoizee(getBasketballLeaguesRaw, {
  maxAge: 24 * 60 * 60 * 1000,
  promise: true,
});

export const getBasketballFixtures = memoizee(getBasketballFixturesRaw, {
  maxAge: 5 * 60 * 1000,
  promise: true,
});

export const getBasketballOdds = memoizee(getBasketballOddsRaw, {
  maxAge: 60 * 1000,
  promise: true,
});

// Top basketball leagues
export async function getTopBasketballLeagues(): Promise<TransformedLeague[]> {
  const leagues = await getBasketballLeagues();
  
  if (!leagues || !Array.isArray(leagues)) {
    return [];
  }

  // Top basketball leagues - exact matches only (curated list)
  const allowedLeagueNames = [
    'nba',
    'euroleague', 
    'liga acb',
    'acb',
    'basketball champions league',
    'fiba europe cup',
  ];

  return leagues
    .filter((l: League) => {
      const leagueName = l.league_name.toLowerCase().trim();
      return allowedLeagueNames.includes(leagueName);
    })
    .map(transformLeague);
}

// Get basketball fixtures with odds for a league
export async function getBasketballFixturesWithOdds(leagueId?: string): Promise<{ fixtures: TransformedFixture[], odds: Record<string, TransformedOdds> }> {
  const { from, to } = getDateRange(14);
  const fixtures = await getBasketballFixtures(from, to, leagueId);
  
  if (!fixtures || !Array.isArray(fixtures)) {
    return { fixtures: [], odds: {} };
  }

  // Filter upcoming fixtures and transform
  const now = new Date();
  const upcomingFixtures = fixtures
    .filter((f: Fixture) => {
      const matchDate = new Date(`${f.event_date}T${f.event_time || '00:00'}:00Z`);
      return matchDate > now;
    })
    .slice(0, 50)
    .map(transformFixture);

  // Fetch odds for each fixture
  const oddsMap: Record<string, TransformedOdds> = {};
  
  for (const fixture of upcomingFixtures.slice(0, 20)) {
    try {
      const oddsData = await getBasketballOdds(fixture.id);
      if (oddsData && Object.keys(oddsData).length > 0) {
        oddsMap[fixture.id] = transformBasketballOdds(fixture.id, oddsData);
      }
    } catch (error) {
      // Skip fixtures without odds
    }
  }

  return { fixtures: upcomingFixtures, odds: oddsMap };
}

// Basketball-specific odds transformer
// Basketball markets: Winner (Moneyline), Point Spread (Handicap), Totals (Over/Under)
// Dynamically parses all available markets from bookmaker data keys
export function transformBasketballOdds(matchId: string, oddsData: OddsData | null | undefined): TransformedOdds {
  if (!oddsData || typeof oddsData !== 'object') {
    return { matchId, markets: [] };
  }

  const bookmakerArray = oddsData[matchId];
  if (!bookmakerArray || !Array.isArray(bookmakerArray) || bookmakerArray.length === 0) {
    return { matchId, markets: [] };
  }

  const bookmakerData = bookmakerArray[0];
  const bookmakerName = bookmakerData.odd_bookmakers || 'Unknown';
  const markets: TransformedMarket[] = [];

  // Winner/Moneyline (no draw in basketball)
  const home = bookmakerData['odd_1'];
  const away = bookmakerData['odd_2'];
  if (home || away) {
    const outcomes: TransformedOutcome[] = [];
    if (home && typeof home === 'number') {
      outcomes.push({ label: 'Home', odds: home, bookmaker: bookmakerName, marketKey: 'h2h', outcomeKey: 'home' });
    }
    if (away && typeof away === 'number') {
      outcomes.push({ label: 'Away', odds: away, bookmaker: bookmakerName, marketKey: 'h2h', outcomeKey: 'away' });
    }
    if (outcomes.length > 0) {
      markets.push({ name: 'Winner', marketKey: 'h2h', outcomes });
    }
  }

  // Dynamically parse Point Spread/Handicap from all keys matching ah patterns
  // Matches: ah+5.5_1, ah-7_2, ah+10_1, etc.
  const spreadRegex = /^ah([+-]?\d+(?:\.5)?)_(1|2)$/;
  const spreadMap = new Map<number, { home?: number; away?: number }>();
  
  for (const key of Object.keys(bookmakerData)) {
    const match = key.match(spreadRegex);
    if (match) {
      const line = parseFloat(match[1]);
      const side = match[2]; // 1 = home, 2 = away
      const odds = bookmakerData[key];
      
      if (typeof odds === 'number') {
        if (!spreadMap.has(line)) {
          spreadMap.set(line, {});
        }
        const entry = spreadMap.get(line)!;
        if (side === '1') {
          entry.home = odds;
        } else {
          entry.away = odds;
        }
      }
    }
  }
  
  // Convert spread map to outcomes, sorted by line
  const spreadOutcomes: TransformedOutcome[] = [];
  const sortedLines = Array.from(spreadMap.keys()).sort((a, b) => a - b);
  
  for (const line of sortedLines) {
    const entry = spreadMap.get(line)!;
    const formatLine = (n: number) => n >= 0 ? `+${n}` : `${n}`;
    
    if (entry.home !== undefined) {
      spreadOutcomes.push({
        label: `Home ${formatLine(line)}`,
        odds: entry.home,
        bookmaker: bookmakerName,
        marketKey: 'spreads',
        outcomeKey: 'home',
        line
      });
    }
    if (entry.away !== undefined) {
      spreadOutcomes.push({
        label: `Away ${formatLine(-line)}`,
        odds: entry.away,
        bookmaker: bookmakerName,
        marketKey: 'spreads',
        outcomeKey: 'away',
        line: -line
      });
    }
  }
  
  if (spreadOutcomes.length > 0) {
    markets.push({ name: 'Point Spread', marketKey: 'spreads', outcomes: spreadOutcomes });
  }

  // Dynamically parse Totals (Over/Under) from all keys matching o+/u+ patterns
  // Matches: o+212.5, u+205, o+220.5, etc.
  const overRegex = /^o\+(\d+(?:\.5)?)$/;
  const underRegex = /^u\+(\d+(?:\.5)?)$/;
  const totalMap = new Map<number, { over?: number; under?: number }>();
  
  for (const key of Object.keys(bookmakerData)) {
    let match = key.match(overRegex);
    if (match) {
      const line = parseFloat(match[1]);
      const odds = bookmakerData[key];
      if (typeof odds === 'number') {
        if (!totalMap.has(line)) {
          totalMap.set(line, {});
        }
        totalMap.get(line)!.over = odds;
      }
    }
    
    match = key.match(underRegex);
    if (match) {
      const line = parseFloat(match[1]);
      const odds = bookmakerData[key];
      if (typeof odds === 'number') {
        if (!totalMap.has(line)) {
          totalMap.set(line, {});
        }
        totalMap.get(line)!.under = odds;
      }
    }
  }
  
  // Convert total map to outcomes, sorted by line
  const totalOutcomes: TransformedOutcome[] = [];
  const sortedTotals = Array.from(totalMap.keys()).sort((a, b) => a - b);
  
  for (const line of sortedTotals) {
    const entry = totalMap.get(line)!;
    
    if (entry.over !== undefined) {
      totalOutcomes.push({
        label: `Over ${line}`,
        odds: entry.over,
        bookmaker: bookmakerName,
        marketKey: 'totals',
        outcomeKey: 'over',
        line
      });
    }
    if (entry.under !== undefined) {
      totalOutcomes.push({
        label: `Under ${line}`,
        odds: entry.under,
        bookmaker: bookmakerName,
        marketKey: 'totals',
        outcomeKey: 'under',
        line
      });
    }
  }
  
  if (totalOutcomes.length > 0) {
    markets.push({ name: 'Total Points', marketKey: 'totals', outcomes: totalOutcomes });
  }

  return { matchId, markets };
}

// Get fixture status by ID - used for checking live/finished state
export interface FixtureStatus {
  fixtureId: string;
  status: 'upcoming' | 'live' | 'finished';
  eventStatus: string;
  finalResult?: string;
  isLive: boolean;
}

// Fetch fixture by ID to check its status
async function getFixtureByIdRaw(fixtureId: string): Promise<Fixture | null> {
  try {
    const result = await fetchFromApi('', { 
      met: 'Fixtures',
      matchId: fixtureId
    });
    
    if (result && Array.isArray(result) && result.length > 0) {
      return result[0];
    }
    return null;
  } catch (error) {
    console.error(`Error fetching fixture ${fixtureId}:`, error);
    return null;
  }
}

export const getFixtureById = memoizee(getFixtureByIdRaw, {
  maxAge: 60 * 1000, // 1 minute cache for status checks
  promise: true,
});

// Determine fixture status from API response
export function determineFixtureStatus(fixture: Fixture): FixtureStatus {
  const eventStatus = fixture.event_status || '';
  const isLive = fixture.event_live === '1';
  
  // Common finished statuses from AllSportsAPI
  const finishedStatuses = ['Finished', 'FT', 'AET', 'PEN', 'Cancelled', 'Postponed', 'Abandoned', 'After Pen.', 'After Extra Time'];
  const liveStatuses = ['1H', '2H', 'HT', 'ET', 'Break', 'P', 'Live'];
  
  let status: 'upcoming' | 'live' | 'finished' = 'upcoming';
  
  if (finishedStatuses.some(s => eventStatus.toLowerCase().includes(s.toLowerCase()))) {
    status = 'finished';
  } else if (isLive || liveStatuses.some(s => eventStatus.toLowerCase().includes(s.toLowerCase()))) {
    status = 'live';
  } else if (eventStatus === '' || eventStatus === '-') {
    // Check if match date/time has passed
    const matchDateTime = new Date(`${fixture.event_date}T${fixture.event_time}:00Z`);
    const now = new Date();
    if (matchDateTime <= now) {
      // Match should have started, treat as live until we get proper status
      status = 'live';
    }
  }
  
  return {
    fixtureId: String(fixture.event_key),
    status,
    eventStatus,
    finalResult: fixture.event_final_result || undefined,
    isLive: status === 'live',
  };
}

// Get status for multiple fixtures (used for bet slip status checking)
export async function getFixturesStatus(fixtureIds: string[]): Promise<FixtureStatus[]> {
  const results: FixtureStatus[] = [];
  
  // Filter out undefined/empty fixture IDs
  const validFixtureIds = fixtureIds.filter(id => id && id.trim() !== '');
  
  for (const fixtureId of validFixtureIds) {
    try {
      const fixture = await getFixtureById(fixtureId);
      if (fixture) {
        results.push(determineFixtureStatus(fixture));
      } else {
        // If we can't fetch the fixture, return 'unknown' - NOT 'finished'
        // This prevents premature deactivation due to API issues
        results.push({
          fixtureId,
          status: 'upcoming', // Treat as upcoming when unknown to be safe
          eventStatus: 'Unknown',
          isLive: false,
        });
      }
    } catch (error) {
      console.error(`Error fetching fixture ${fixtureId}:`, error);
      // On error, treat as upcoming to be safe (don't deactivate prematurely)
      results.push({
        fixtureId,
        status: 'upcoming',
        eventStatus: 'Error',
        isLive: false,
      });
    }
  }
  
  return results;
}
