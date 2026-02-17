import type { BookmakerAdapter, ScrapedEvent } from "../base/BookmakerAdapter.ts";
import type {
  BookmakerInfo,
  ScrapedMarket,
  ScrapedOutcome,
  Sport,
} from "@domain/types.ts";
import { PINNACLE_SELECTORS as SEL } from "./PinnacleSelectors.ts";
import { parseMarketType, parseSport } from "./PinnacleParser.ts";

const TAG = "[ArbScout:Pinnacle]";
function dbg(...args: unknown[]) { console.log(TAG, ...args); }

export class PinnacleAdapter implements BookmakerAdapter {
  readonly info: BookmakerInfo = {
    slug: "pinnacle",
    displayName: "Pinnacle",
    baseUrl: "https://www.pinnacle.com",
  };

  readonly urlPatterns = [
    "https://www.pinnacle.com/*",
    "https://www.pinnacle.bet/*",
  ];

  canScrape(document: Document, _url: string): boolean {
    const el = document.querySelector(SEL.matchHeader);
    return el !== null;
  }

  /**
   * Lobby page scraping — groups market containers by event row,
   * extracts team names per row, and returns per-event data.
   */
  scrapeAll(document: Document, url: string): ScrapedEvent[] {
    const events: ScrapedEvent[] = [];
    const sport = parseSport(url);

    // Find all market containers (moneyline, handicap, over-under)
    const containers = document.querySelectorAll(SEL.marketContainer);
    dbg("scrapeAll — total containers:", containers.length);

    // Group containers by their parent element (event row).
    // Skip containers with 0 buttons (column headers).
    const eventRows = new Map<Element, Element[]>();
    for (const container of containers) {
      if (container.querySelectorAll("button").length === 0) continue;
      const row = container.parentElement;
      if (!row) continue;
      if (!eventRows.has(row)) eventRows.set(row, []);
      eventRows.get(row)!.push(container);
    }

    dbg("scrapeAll — event rows with buttons:", eventRows.size);

    for (const [row, marketContainers] of eventRows) {
      // Team names are in sibling elements of the market containers within the row,
      // or in the row's parent element.
      const teamNames = extractTeamNamesFromRow(row, marketContainers);
      if (!teamNames) {
        dbg("  SKIP row — no team names found");
        continue;
      }

      const markets: ScrapedMarket[] = [];
      for (const container of marketContainers) {
        const dataTestId = container.getAttribute("data-test-id") ?? "";
        const marketType = parseMarketType(dataTestId);
        if (!marketType) continue;

        const outcomes = extractOutcomes(container);
        if (outcomes.length < 2) continue;

        markets.push({
          id: `pinnacle_${hashString(teamNames.home + teamNames.away + marketType)}`,
          marketType,
          outcomes,
          scrapedAt: Date.now(),
          bookmakerSlug: "pinnacle",
          bookmakerEventUrl: url,
        });
      }

      if (markets.length > 0) {
        events.push({
          eventInfo: {
            homeTeam: teamNames.home,
            awayTeam: teamNames.away,
            startTime: null,
            league: null,
          },
          sport,
          markets,
        });
      }
    }

    dbg("scrapeAll — events found:", events.length);
    if (events.length > 0) {
      dbg("  first event:", events[0].eventInfo.homeTeam, "vs", events[0].eventInfo.awayTeam,
        "markets:", events[0].markets.length);
    }
    return events;
  }

  // Legacy single-event methods (used as fallback for match pages)
  scrape(document: Document, url: string): ScrapedMarket[] {
    const markets: ScrapedMarket[] = [];
    const containers = document.querySelectorAll(SEL.marketContainer);

    for (const container of containers) {
      const dataTestId = container.getAttribute("data-test-id") ?? "";
      const marketType = parseMarketType(dataTestId);
      if (!marketType) continue;

      const outcomes = extractOutcomes(container);
      if (outcomes.length < 2) continue;

      markets.push({
        id: `pinnacle_${hashString(url + marketType)}`,
        marketType,
        outcomes,
        scrapedAt: Date.now(),
        bookmakerSlug: "pinnacle",
        bookmakerEventUrl: url,
      });
    }

    return markets;
  }

  detectSport(_document: Document, url: string): Sport | null {
    return parseSport(url);
  }

  extractEventInfo(document: Document, _url: string) {
    // On a match page, look for the main event header
    const header = document.querySelector('[data-test-id="Default-Layout"]');
    if (!header) return null;

    const teamNames = extractTeamNamesFromElement(header);
    if (!teamNames) return null;

    return {
      homeTeam: teamNames.home,
      awayTeam: teamNames.away,
      startTime: null,
      league: null,
    };
  }

  getObservationTargets(document: Document): Node[] {
    const main = document.querySelector("main") ?? document.body;
    return [main];
  }
}

/**
 * Extract team names from an event row.
 * The event row contains team info elements AND market container elements as children.
 * We look for text-bearing elements that are NOT inside market containers.
 */
function extractTeamNamesFromRow(
  row: Element,
  marketContainers: Element[]
): { home: string; away: string } | null {
  const containerSet = new Set(marketContainers);

  // First strategy: look at direct children of the row that are NOT market containers.
  // These should be the team/event info sections.
  const candidates: string[] = [];

  for (const child of row.children) {
    if (containerSet.has(child)) continue;
    collectTeamNameCandidates(child, candidates);
  }

  // If we didn't find enough in the row itself, try the row's parent (event section)
  if (candidates.length < 2 && row.parentElement) {
    const parent = row.parentElement;
    for (const child of parent.children) {
      if (child === row) continue; // Skip the markets row itself
      collectTeamNameCandidates(child, candidates);
      if (candidates.length >= 2) break;
    }
  }

  if (candidates.length >= 2) {
    return { home: candidates[0], away: candidates[1] };
  }

  return null;
}

/**
 * Extract team names from a generic element (used for match page header).
 */
function extractTeamNamesFromElement(el: Element): { home: string; away: string } | null {
  const candidates: string[] = [];
  collectTeamNameCandidates(el, candidates);
  if (candidates.length >= 2) {
    return { home: candidates[0], away: candidates[1] };
  }
  return null;
}

/**
 * Walk an element tree and collect text that looks like team names.
 */
function collectTeamNameCandidates(el: Element, candidates: string[]): void {
  // Check leaf-ish elements (those with text content but few/no nested elements with text)
  const innerElements = el.querySelectorAll("span, a, div, p");

  if (innerElements.length === 0) {
    // Leaf element — check its text
    const text = cleanTeamText(el.textContent?.trim() ?? "");
    if (text && isLikelyTeamName(text)) {
      candidates.push(text);
    }
    return;
  }

  // Walk inner elements, prefer <a> and <span> elements with direct text
  for (const inner of innerElements) {
    // Skip if this element's text is the same as a parent we already processed
    // (avoid double-counting nested spans)
    if (inner.children.length > 0) continue;

    const text = cleanTeamText(inner.textContent?.trim() ?? "");
    if (text && isLikelyTeamName(text) && !candidates.includes(text)) {
      candidates.push(text);
    }
  }
}

const NON_TEAM_PATTERNS = [
  /^\d+$/, // Pure number (score, etc.)
  /^\d+[.,]\d+$/, // Decimal number (odds)
  /^[+-]?\d+([.,]\d+)?$/, // Signed number (handicap line)
  /^(1|X|2|1X2|12|1X|X2)$/, // Market labels
  /^(Odds?\s+(Decreased|Increased))/i,
  /^(Over|Under|Yli|Alle|O|U)\b/i,
  /^(Tasoitus|Handicap|Spread|Moneyline|Money\s*Line)/i,
  /^(Draw|Tasapeli)/i,
  /^\d+[':]/,  // Time like "42'"
  /^(Ensimmäinen|Toinen|puoliaika|erä|jakso)/i, // Finnish period names
  /^(1st|2nd|Half|Period|Quarter|Set)/i,
  /^\(.*\)$/, // Parenthetical like "(Ottelu)"
  /^(Live|LIVE|Suora|SUORA)$/i,
  /^(EUR|USD|\d+[.,]\d{2}\s*(EUR|USD))/, // Currency amounts
];

function isLikelyTeamName(text: string): boolean {
  if (text.length < 2 || text.length > 60) return false;
  // Must contain at least 2 consecutive letters
  if (!/[a-zA-ZÀ-ÿ]{2,}/.test(text)) return false;
  // Check against known non-team patterns
  for (const pattern of NON_TEAM_PATTERNS) {
    if (pattern.test(text)) return false;
  }
  return true;
}

function cleanTeamText(text: string): string {
  // Remove parenthetical annotations: "(Ottelu)", "(Match)", "(1st Half)"
  return text.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

/**
 * Extract outcomes from a market container.
 * Handles Pinnacle's button structure where buttons may have:
 * - Single span: just the odds value (moneyline)
 * - Two spans: label + odds value (handicap, over/under)
 * - Extra spans: accessibility text ("Odds Decreased") + odds value
 */
function extractOutcomes(container: Element): ScrapedOutcome[] {
  const outcomes: ScrapedOutcome[] = [];
  const buttons = container.querySelectorAll("button");

  for (const btn of buttons) {
    const spans = btn.querySelectorAll("span");
    if (spans.length === 0) continue;

    let name = "";
    let oddsValue = NaN;

    // Scan spans from last to first — odds value is typically the last span
    for (let i = spans.length - 1; i >= 0; i--) {
      const text = spans[i].textContent?.trim() ?? "";
      if (!text) continue;

      const num = parseFloat(text);
      if (!isNaN(num) && num > 1.0 && num < 1000 && isNaN(oddsValue)) {
        oddsValue = num;
      } else if (!name && text.length < 30 && !/^Odds\s/i.test(text)) {
        // Potential label (handicap line, outcome name)
        // Skip accessibility text like "Odds Decreased"
        name = text;
      }
    }

    // If no explicit name found, use positional index
    if (!name && !isNaN(oddsValue)) {
      const idx = outcomes.length;
      const labels = ["1", "X", "2"];
      name = labels[idx] ?? `Outcome ${idx + 1}`;
    }

    if (!isNaN(oddsValue) && oddsValue > 1.0) {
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
