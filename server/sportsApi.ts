import memoizee from 'memoizee';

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
    timezone: 'UTC'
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
  
  return {
    id: fixture.event_key,
    date: eventDate.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    }),
    time: eventDate.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    }),
    homeTeam: {
      name: fixture.event_home_team,
      logo: fixture.home_team_logo || '',
      abbr: getTeamAbbr(fixture.event_home_team),
    },
    awayTeam: {
      name: fixture.event_away_team,
      logo: fixture.away_team_logo || '',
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
export type MarketKey = 'h2h' | 'double_chance' | 'btts' | 'totals_goals' | 'asian_handicap';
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
      if (lowerName.includes('over') || lowerName.includes('under') || lowerName.includes('total') || lowerName.includes('goal line')) {
        mKey = 'totals_goals';
      } else if (lowerName.includes('handicap')) {
        mKey = 'asian_handicap';
      } else if (lowerName.includes('both team') || lowerName.includes('btts')) {
        mKey = 'btts';
      } else if (lowerName.includes('double chance')) {
        mKey = 'double_chance';
      }

      markets.push({
        name: marketName,
        marketKey: mKey,
        outcomes,
      });
    }
  }

  return { matchId, markets };
}

// Get full odds with all markets
export async function getMatchFullOdds(matchId: string): Promise<TransformedOdds> {
  try {
    const raw = await getFullOdds(matchId);
    return transformFullOdds(matchId, raw);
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
