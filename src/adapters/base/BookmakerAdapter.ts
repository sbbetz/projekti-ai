import type { BookmakerInfo, ScrapedMarket, Sport } from "@domain/types.ts";

export interface BookmakerAdapter {
  readonly info: BookmakerInfo;
  readonly urlPatterns: ReadonlyArray<string>;

  /** Returns true if the current page contains scrapeable odds. */
  canScrape(document: Document, url: string): boolean;

  /** Extracts all markets and odds from the current page. Idempotent. */
  scrape(document: Document, url: string): ScrapedMarket[];

  /** Detects the sport from the current page context. */
  detectSport(document: Document, url: string): Sport | null;

  /** Extracts team names and event info from the page. */
  extractEventInfo(
    document: Document,
    url: string
  ): {
    homeTeam: string;
    awayTeam: string;
    startTime: number | null;
    league: string | null;
  } | null;

  /** Returns DOM nodes to observe for mutations (odds updates). */
  getObservationTargets(document: Document): Node[];
}
