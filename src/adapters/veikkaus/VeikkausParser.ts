import { MarketType, Sport } from "@domain/types.ts";

// Veikkaus uses Finnish market names
const MARKET_TYPE_MAP: Record<string, MarketType> = {
  // Finnish
  voittaja: MarketType.MatchWinner,
  lopputulos: MarketType.MatchWinner,
  "1x2": MarketType.MatchWinner,
  "yli/alle": MarketType.OverUnder,
  "yli / alle": MarketType.OverUnder,
  "molemmat joukkueet tekevät maalin": MarketType.BothTeamsToScore,
  tuplamahdollisuus: MarketType.DoubleChance,
  tasoitus: MarketType.AsianHandicap,
  // English fallbacks
  "match winner": MarketType.MatchWinner,
  "money line": MarketType.MatchWinner,
  moneyline: MarketType.MatchWinner,
  "match result": MarketType.MatchWinner,
  "over/under": MarketType.OverUnder,
  total: MarketType.OverUnder,
  totals: MarketType.OverUnder,
  "both teams to score": MarketType.BothTeamsToScore,
  btts: MarketType.BothTeamsToScore,
  "double chance": MarketType.DoubleChance,
  handicap: MarketType.AsianHandicap,
  spread: MarketType.AsianHandicap,
};

const SPORT_URL_MAP: Record<string, Sport> = {
  jalkapallo: Sport.Football,
  football: Sport.Football,
  soccer: Sport.Football,
  tennis: Sport.Tennis,
  koripallo: Sport.Basketball,
  basketball: Sport.Basketball,
  "jaa-kiekko": Sport.IceHockey,
  jaakiekko: Sport.IceHockey,
  hockey: Sport.IceHockey,
  "ice-hockey": Sport.IceHockey,
  pesapallo: Sport.Baseball,
  baseball: Sport.Baseball,
};

export function parseMarketType(title: string): MarketType | null {
  const normalized = title.toLowerCase().trim();
  for (const [key, type] of Object.entries(MARKET_TYPE_MAP)) {
    if (normalized.includes(key)) return type;
  }
  return null;
}

export function parseSport(url: string): Sport | null {
  const lower = url.toLowerCase();
  for (const [key, sport] of Object.entries(SPORT_URL_MAP)) {
    if (lower.includes(`/${key}/`) || lower.includes(`/${key}`)) {
      return sport;
    }
  }
  return null;
}
