import { MarketType, Sport } from "@domain/types.ts";

const SPORT_URL_MAP: Record<string, Sport> = {
  football: Sport.Football,
  soccer: Sport.Football,
  tennis: Sport.Tennis,
  basketball: Sport.Basketball,
  "ice-hockey": Sport.IceHockey,
  hockey: Sport.IceHockey,
  baseball: Sport.Baseball,
};

export function parseSport(url: string): Sport | null {
  const lower = url.toLowerCase();
  for (const [key, sport] of Object.entries(SPORT_URL_MAP)) {
    if (lower.includes(`/${key}/`) || lower.includes(`/${key}`)) {
      return sport;
    }
  }
  return null;
}
