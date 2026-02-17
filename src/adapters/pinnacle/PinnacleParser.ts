import { MarketType, Sport } from "@domain/types.ts";

const MARKET_TYPE_MAP: Record<string, MarketType> = {
  "money line": MarketType.MatchWinner,
  "moneyline": MarketType.MatchWinner,
  "match winner": MarketType.MatchWinner,
  "1x2": MarketType.MatchWinner,
  "match result": MarketType.MatchWinner,
  "full time result": MarketType.MatchWinner,
  "over/under": MarketType.OverUnder,
  "over-under": MarketType.OverUnder,
  "total": MarketType.OverUnder,
  "totals": MarketType.OverUnder,
  "over under": MarketType.OverUnder,
  "both teams to score": MarketType.BothTeamsToScore,
  "btts": MarketType.BothTeamsToScore,
  "double chance": MarketType.DoubleChance,
  "asian handicap": MarketType.AsianHandicap,
  "handicap": MarketType.AsianHandicap,
  "spread": MarketType.AsianHandicap,
};

const SPORT_URL_MAP: Record<string, Sport> = {
  football: Sport.Football,
  soccer: Sport.Football,
  tennis: Sport.Tennis,
  basketball: Sport.Basketball,
  hockey: Sport.IceHockey,
  "ice-hockey": Sport.IceHockey,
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
