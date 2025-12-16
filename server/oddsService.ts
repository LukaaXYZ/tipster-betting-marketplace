const BASE_URL = "https://api.the-odds-api.com/v4";

function getApiKey(): string {
  const key = process.env.THE_ODDS_API_KEY;
  if (!key) {
    console.error("[Odds API] THE_ODDS_API_KEY is not set!");
  }
  return key || "";
}

export interface OddsApiSport {
  key: string;
  group: string;
  title: string;
  description: string;
  active: boolean;
  has_outrights: boolean;
}

export interface OddsApiOutcome {
  name: string;
  price: number;
  point?: number; // For spreads/totals
}

export interface OddsApiMarket {
  key: string;
  last_update: string;
  outcomes: OddsApiOutcome[];
}

export interface OddsApiBookmaker {
  key: string;
  title: string;
  last_update: string;
  markets: OddsApiMarket[];
}

export interface OddsApiEvent {
  id: string;
  sport_key: string;
  sport_title: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: OddsApiBookmaker[];
}

// Transformed market structure for frontend
export interface TransformedMarket {
  key: string;
  name: string;
  outcomes: {
    name: string;
    label: string;
    price: number;
    point?: number;
  }[];
}

export interface TransformedGame {
  id: string;
  eventId: string;
  sportKey: string;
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
  homeOdds: number;
  drawOdds: number | null;
  awayOdds: number;
  additionalBets: number;
  commenceTime: string;
  markets: TransformedMarket[];
}

export interface TransformedChampionship {
  id: string;
  name: string;
  sport: string;
  games: TransformedGame[];
}

const sportKeyToType: Record<string, string> = {
  soccer_epl: "soccer",
  soccer_spain_la_liga: "soccer",
  soccer_germany_bundesliga: "soccer",
  soccer_italy_serie_a: "soccer",
  soccer_france_ligue_one: "soccer",
  soccer_uefa_champs_league: "soccer",
  soccer_uefa_europa_league: "soccer",
  basketball_nba: "basketball",
  basketball_euroleague: "basketball",
  basketball_ncaab: "basketball",
  americanfootball_nfl: "football",
  americanfootball_ncaaf: "football",
  icehockey_nhl: "hockey",
  baseball_mlb: "baseball",
  tennis_atp_aus_open: "tennis",
  tennis_wta_aus_open: "tennis",
  mma_mixed_martial_arts: "mma",
};

const sportKeyToName: Record<string, string> = {
  soccer_epl: "Premier League",
  soccer_spain_la_liga: "La Liga",
  soccer_germany_bundesliga: "Bundesliga",
  soccer_italy_serie_a: "Serie A",
  soccer_france_ligue_one: "Ligue 1",
  soccer_uefa_champs_league: "Champions League",
  soccer_uefa_europa_league: "Europa League",
  basketball_nba: "NBA",
  basketball_euroleague: "Euroleague",
  basketball_ncaab: "NCAA Basketball",
  americanfootball_nfl: "NFL",
  americanfootball_ncaaf: "NCAA Football",
  icehockey_nhl: "NHL",
  baseball_mlb: "MLB",
  tennis_atp_aus_open: "ATP Australian Open",
  tennis_wta_aus_open: "WTA Australian Open",
  mma_mixed_martial_arts: "MMA",
};

function getTeamAbbr(teamName: string): string {
  const words = teamName.split(" ");
  if (words.length === 1) {
    return teamName.substring(0, 3).toUpperCase();
  }
  if (words.length === 2) {
    return (words[0][0] + words[1].substring(0, 2)).toUpperCase();
  }
  return words.map(w => w[0]).join("").substring(0, 3).toUpperCase();
}

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  const dayName = date.toLocaleDateString("en-US", { weekday: "short" });
  const monthDay = date.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${dayName}, ${monthDay} ${time}`;
}

// Market key to display name mapping
const marketKeyToName: Record<string, string> = {
  h2h: "Match Result (1x2)",
  spreads: "Handicap",
  totals: "Total Goals",
  h2h_lay: "Lay Odds",
  outrights: "Outright Winner",
  btts: "Both Teams to Score",
  draw_no_bet: "Draw No Bet",
  double_chance: "Double Chance",
  alternate_spreads: "Alternative Handicap",
  alternate_totals: "Alternative Totals",
  player_points: "Player Points",
  player_rebounds: "Player Rebounds",
  player_assists: "Player Assists",
};

function getMarketDisplayName(marketKey: string): string {
  return marketKeyToName[marketKey] || marketKey.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

function transformMarkets(
  bookmaker: OddsApiBookmaker, 
  homeTeam: string, 
  awayTeam: string
): TransformedMarket[] {
  return bookmaker.markets.map(market => {
    const outcomes = market.outcomes.map(outcome => {
      let label = outcome.name;
      
      // Create better labels based on market type
      if (market.key === "totals") {
        label = outcome.name === "Over" 
          ? `Over ${outcome.point}` 
          : `Under ${outcome.point}`;
      } else if (market.key === "spreads") {
        const pointStr = outcome.point && outcome.point > 0 ? `+${outcome.point}` : `${outcome.point}`;
        label = `${outcome.name} (${pointStr})`;
      } else if (market.key === "h2h") {
        // Keep team names as-is for h2h
        label = outcome.name;
      }
      
      return {
        name: outcome.name,
        label,
        price: outcome.price,
        point: outcome.point,
      };
    });
    
    return {
      key: market.key,
      name: getMarketDisplayName(market.key),
      outcomes,
    };
  });
}

// Select the best bookmaker (one with the most markets)
function selectBestBookmaker(bookmakers: OddsApiBookmaker[]): OddsApiBookmaker {
  return bookmakers.reduce((best, current) => {
    const bestMarketCount = best.markets.length;
    const currentMarketCount = current.markets.length;
    return currentMarketCount > bestMarketCount ? current : best;
  }, bookmakers[0]);
}

// Merge markets from multiple bookmakers to get the best coverage
function mergeBookmakerMarkets(bookmakers: OddsApiBookmaker[], homeTeam: string, awayTeam: string): TransformedMarket[] {
  const marketMap = new Map<string, TransformedMarket>();
  
  for (const bookmaker of bookmakers) {
    for (const market of bookmaker.markets) {
      // Only add if we don't have this market yet, or if this one has more outcomes
      const existing = marketMap.get(market.key);
      if (!existing || market.outcomes.length > existing.outcomes.length) {
        const transformed = transformMarkets({ ...bookmaker, markets: [market] }, homeTeam, awayTeam);
        if (transformed.length > 0 && transformed[0].outcomes.length > 0) {
          marketMap.set(market.key, transformed[0]);
        }
      }
    }
  }
  
  return Array.from(marketMap.values());
}

function transformEvent(event: OddsApiEvent): TransformedGame | null {
  if (!event.bookmakers || event.bookmakers.length === 0) {
    return null;
  }

  // Select bookmaker with most markets for primary odds
  const bookmaker = selectBestBookmaker(event.bookmakers);
  const h2hMarket = bookmaker.markets.find(m => m.key === "h2h");
  
  if (!h2hMarket) {
    return null;
  }

  const homeOutcome = h2hMarket.outcomes.find(o => o.name === event.home_team);
  const awayOutcome = h2hMarket.outcomes.find(o => o.name === event.away_team);
  const drawOutcome = h2hMarket.outcomes.find(o => o.name === "Draw");

  if (!homeOutcome || !awayOutcome) {
    return null;
  }

  const sportType = sportKeyToType[event.sport_key] || "soccer";
  const hasDraw = sportType === "soccer";
  
  // Merge markets from all bookmakers for best coverage
  const markets = mergeBookmakerMarkets(event.bookmakers, event.home_team, event.away_team)
    .filter(m => m.outcomes && m.outcomes.length > 0); // Filter out empty markets

  return {
    id: event.id,
    eventId: event.id,
    sportKey: event.sport_key,
    date: formatDate(event.commence_time),
    time: formatTime(event.commence_time),
    homeTeam: {
      name: event.home_team,
      logo: "",
      abbr: getTeamAbbr(event.home_team),
    },
    awayTeam: {
      name: event.away_team,
      logo: "",
      abbr: getTeamAbbr(event.away_team),
    },
    homeOdds: homeOutcome.price,
    drawOdds: hasDraw && drawOutcome ? drawOutcome.price : null,
    awayOdds: awayOutcome.price,
    additionalBets: markets.length,
    commenceTime: event.commence_time,
    markets,
  };
}

let sportsCache: { data: OddsApiSport[]; timestamp: number } | null = null;
const eventsCache: Map<string, { data: OddsApiEvent[]; timestamp: number }> = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export async function getSports(): Promise<OddsApiSport[]> {
  if (sportsCache && Date.now() - sportsCache.timestamp < CACHE_DURATION) {
    return sportsCache.data;
  }

  try {
    const apiKey = getApiKey();
    const response = await fetch(`${BASE_URL}/sports?apiKey=${apiKey}`);
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    sportsCache = { data, timestamp: Date.now() };
    return data;
  } catch (error) {
    console.error("Error fetching sports:", error);
    return sportsCache?.data || [];
  }
}

export async function getOddsForSport(
  sportKey: string,
  regions: string = "eu",
  markets: string = "h2h"
): Promise<OddsApiEvent[]> {
  const cacheKey = `${sportKey}-${regions}-${markets}`;
  const cached = eventsCache.get(cacheKey);
  
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }

  try {
    const apiKey = getApiKey();
    const url = `${BASE_URL}/sports/${sportKey}/odds?apiKey=${apiKey}&regions=${regions}&markets=${markets}&oddsFormat=decimal`;
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const data = await response.json();
    eventsCache.set(cacheKey, { data, timestamp: Date.now() });
    
    if (process.env.NODE_ENV === 'development') {
      const remaining = response.headers.get("x-requests-remaining");
      const used = response.headers.get("x-requests-used");
      console.log(`[Odds API] Remaining: ${remaining}, Used: ${used}`);
    }
    
    return data;
  } catch (error) {
    console.error(`Error fetching odds for ${sportKey}:`, error);
    return cached?.data || [];
  }
}

export async function getUpcomingOdds(regions: string = "eu"): Promise<OddsApiEvent[]> {
  return getOddsForSport("upcoming", regions, "h2h");
}

// Default markets to fetch - covers most common bet types
const DEFAULT_MARKETS = "h2h,spreads,totals";

export async function getChampionships(sportKeys: string[] = []): Promise<TransformedChampionship[]> {
  const defaultSportKeys = [
    "soccer_epl",
    "soccer_spain_la_liga",
    "basketball_nba",
    "americanfootball_nfl",
    "icehockey_nhl",
  ];

  const keysToFetch = sportKeys.length > 0 ? sportKeys : defaultSportKeys;
  const championships: TransformedChampionship[] = [];

  for (const sportKey of keysToFetch) {
    try {
      // Fetch with multiple markets to get more betting options
      const events = await getOddsForSport(sportKey, "eu", DEFAULT_MARKETS);
      const games = events
        .map(transformEvent)
        .filter((g): g is TransformedGame => g !== null);

      if (games.length > 0) {
        championships.push({
          id: sportKey,
          name: sportKeyToName[sportKey] || sportKey,
          sport: sportKeyToType[sportKey] || "soccer",
          games,
        });
      }
    } catch (error) {
      console.error(`Error fetching ${sportKey}:`, error);
    }
  }

  return championships;
}

export async function getEventById(eventId: string): Promise<TransformedGame | null> {
  const cacheEntries = Array.from(eventsCache.values());
  for (const cached of cacheEntries) {
    const event = cached.data.find((e: OddsApiEvent) => e.id === eventId);
    if (event) {
      return transformEvent(event);
    }
  }
  return null;
}
