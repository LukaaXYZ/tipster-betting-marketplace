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

interface OddsData {
  [matchId: string]: {
    [marketName: string]: {
      [outcome: string]: {
        [bookmaker: string]: string;
      };
    };
  };
}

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

export interface TransformedOdds {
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

export function transformOdds(matchId: string, oddsData: OddsData | null | undefined): TransformedOdds {
  // Handle null, undefined, or empty odds data
  if (!oddsData || typeof oddsData !== 'object') {
    return { matchId, markets: [] };
  }

  const matchOdds = oddsData[matchId];
  if (!matchOdds || typeof matchOdds !== 'object') {
    return { matchId, markets: [] };
  }

  const markets: TransformedOdds['markets'] = [];

  try {
    for (const [marketName, outcomes] of Object.entries(matchOdds)) {
      if (!outcomes || typeof outcomes !== 'object') continue;

      const outcomeList: TransformedOdds['markets'][0]['outcomes'] = [];

      for (const [outcomeName, bookmakers] of Object.entries(outcomes)) {
        if (!bookmakers || typeof bookmakers !== 'object') continue;
        
        const bookmakerEntries = Object.entries(bookmakers as Record<string, string>);
        if (bookmakerEntries.length > 0) {
          const [bookmaker, oddsValue] = bookmakerEntries[0];
          const parsedOdds = parseFloat(oddsValue);
          if (!isNaN(parsedOdds)) {
            outcomeList.push({
              label: outcomeName,
              odds: parsedOdds,
              bookmaker,
            });
          }
        }
      }

      if (outcomeList.length > 0) {
        markets.push({
          name: marketName,
          outcomes: outcomeList,
        });
      }
    }
  } catch (error) {
    console.error('Error transforming odds:', error);
    return { matchId, markets: [] };
  }

  return { matchId, markets };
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
