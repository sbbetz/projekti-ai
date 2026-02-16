import type { BookmakerAdapter } from "../base/BookmakerAdapter.ts";
import type {
  BookmakerInfo,
  ScrapedMarket,
  ScrapedOutcome,
  Sport,
} from "@domain/types.ts";
import { WILLIAMHILL_SELECTORS as SEL } from "./WilliamHillSelectors.ts";
import { parseMarketType, parseSport } from "../pinnacle/PinnacleParser.ts";

export class WilliamHillAdapter implements BookmakerAdapter {
  readonly info: BookmakerInfo = {
    slug: "williamhill",
    displayName: "William Hill",
    baseUrl: "https://sports.williamhill.com",
  };

  readonly urlPatterns = ["https://sports.williamhill.com/*"];

  canScrape(document: Document, _url: string): boolean {
    return queryFirst(document, SEL.matchHeader) !== null;
  }

  scrape(document: Document, url: string): ScrapedMarket[] {
    const markets: ScrapedMarket[] = [];
    const containers = document.querySelectorAll(SEL.marketContainer);

    for (const container of containers) {
      const titleEl = queryFirst(container, SEL.marketTitle);
      if (!titleEl) continue;

      const marketType = parseMarketType(titleEl.textContent?.trim() ?? "");
      if (!marketType) continue;

      const outcomes = extractOutcomes(container);
      if (outcomes.length < 2) continue;

      markets.push({
        id: `williamhill_${hashString(url + marketType)}`,
        marketType,
        outcomes,
        scrapedAt: Date.now(),
        bookmakerSlug: "williamhill",
        bookmakerEventUrl: url,
      });
    }

    return markets;
  }

  detectSport(_document: Document, url: string): Sport | null {
    return parseSport(url);
  }

  extractEventInfo(document: Document, _url: string) {
    const home = queryFirst(document, SEL.homeTeam)?.textContent?.trim();
    const away = queryFirst(document, SEL.awayTeam)?.textContent?.trim();
    if (!home || !away) return null;

    const timeEl = queryFirst(document, SEL.startTime);
    const leagueEl = queryFirst(document, SEL.league);

    return {
      homeTeam: home,
      awayTeam: away,
      startTime: timeEl
        ? new Date(timeEl.textContent?.trim() ?? "").getTime() || null
        : null,
      league: leagueEl?.textContent?.trim() ?? null,
    };
  }

  getObservationTargets(document: Document): Node[] {
    const main = document.querySelector(".main-content") ?? document.body;
    return [main];
  }
}

function queryFirst(
  root: Document | Element,
  selectorGroup: string
): Element | null {
  for (const selector of selectorGroup.split(", ")) {
    const el = root.querySelector(selector.trim());
    if (el) return el;
  }
  return null;
}

function extractOutcomes(container: Element): ScrapedOutcome[] {
  const outcomes: ScrapedOutcome[] = [];
  const buttons = container.querySelectorAll(SEL.oddsButton);

  for (const btn of buttons) {
    const nameEl = queryFirst(btn, SEL.outcomeName);
    const oddsEl = queryFirst(btn, SEL.oddsValue);

    const name = nameEl?.textContent?.trim() ?? "";
    const oddsText = oddsEl?.textContent?.trim() ?? "";
    const oddsValue = parseFloat(oddsText);

    if (name && oddsValue > 1.0) {
      outcomes.push({ name, odds: { value: oddsValue } });
    }
  }

  return outcomes;
}

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}
