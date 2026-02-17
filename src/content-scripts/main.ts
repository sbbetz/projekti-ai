import { resolveAdapter } from "@adapters/registry.ts";
import { sendToBackground } from "@infrastructure/chrome/messaging.ts";
import { setupMutationObserver } from "./observer.ts";
import {
  INIT_DELAY_MIN_MS,
  INIT_DELAY_MAX_MS,
} from "@shared/constants.ts";
import type { BookmakerAdapter } from "@adapters/base/BookmakerAdapter.ts";
import type { ScrapedMarket } from "@domain/types.ts";

const TAG = "[ArbScout]";
function dbg(...args: unknown[]) { console.log(TAG, ...args); }

// Fingerprint of the last scrape result to avoid sending duplicate data
let lastScrapeHash = "";

function init(): void {
  const url = window.location.href;
  dbg("Content script loaded on:", url);

  const adapter = resolveAdapter(url);
  if (!adapter) {
    dbg("No adapter matched for URL");
    return;
  }

  dbg("Adapter matched:", adapter.info.slug);

  sendToBackground({
    type: "CONTENT_SCRIPT_READY",
    payload: {
      bookmakerSlug: adapter.info.slug,
      pageUrl: url,
    },
  });

  // Stealth: random delay before first scrape to avoid predictable init timing
  const initDelay = INIT_DELAY_MIN_MS + Math.random() * (INIT_DELAY_MAX_MS - INIT_DELAY_MIN_MS);
  dbg(`First scrape in ${Math.round(initDelay)}ms`);

  setTimeout(() => {
    dbg("--- Running first scrape ---");
    scrapeAndSend(adapter, window.location.href);

    // MutationObserver only — no fixed-interval polling
    const targets = adapter.getObservationTargets(document);
    dbg("Observation targets:", targets.length);
    if (targets.length > 0) {
      setupMutationObserver(targets, () => {
        scrapeAndSend(adapter, window.location.href);
      });
    }
  }, initDelay);
}

/**
 * Generates a lightweight hash of scraped market data.
 * Used to skip sending duplicate data when nothing changed.
 */
function hashMarkets(markets: ScrapedMarket[]): string {
  let h = 0;
  for (const m of markets) {
    for (const o of m.outcomes) {
      const v = Math.round(o.odds.value * 1000);
      h = ((h << 5) - h + v) | 0;
    }
  }
  return h.toString(36);
}

function scrapeAndSend(adapter: BookmakerAdapter, url: string): void {
  const canScrape = adapter.canScrape(document, url);
  dbg("canScrape():", canScrape);
  if (!canScrape) return;

  try {
    // Prefer scrapeAll for lobby/multi-event pages
    if (adapter.scrapeAll) {
      const events = adapter.scrapeAll(document, url);
      dbg("scrapeAll() returned:", events.length, "events");

      if (events.length > 0) {
        // Collect all markets for dedup hash
        const allMarkets = events.flatMap(e => e.markets);
        const hash = hashMarkets(allMarkets);
        if (hash === lastScrapeHash) {
          dbg("SKIP: odds unchanged (dedup hash match)");
          return;
        }
        lastScrapeHash = hash;

        // Send one message per event
        const timestamp = Date.now();
        for (const event of events) {
          sendToBackground({
            type: "ODDS_SCRAPED",
            payload: {
              bookmakerSlug: adapter.info.slug,
              markets: event.markets,
              eventInfo: { ...event.eventInfo, sport: event.sport },
              pageUrl: url,
              timestamp,
            },
          });
        }
        dbg("Sent", events.length, "ODDS_SCRAPED messages");
        return;
      }
      // If scrapeAll returned 0 events, fall through to legacy single-event flow
      dbg("scrapeAll returned 0 events, trying legacy flow");
    }

    // Legacy single-event flow
    const markets = adapter.scrape(document, url);
    dbg("scrape() returned:", markets.length, "markets");

    const eventInfo = adapter.extractEventInfo(document, url);
    dbg("extractEventInfo():", eventInfo ? `${eventInfo.homeTeam} vs ${eventInfo.awayTeam}` : "null");

    const sport = adapter.detectSport(document, url);

    if (markets.length === 0 || !eventInfo) {
      dbg("SKIP: markets empty or no event info");
      return;
    }

    const hash = hashMarkets(markets);
    if (hash === lastScrapeHash) {
      dbg("SKIP: odds unchanged (dedup hash match)");
      return;
    }
    lastScrapeHash = hash;

    dbg("Sending ODDS_SCRAPED with", markets.length, "markets");
    sendToBackground({
      type: "ODDS_SCRAPED",
      payload: {
        bookmakerSlug: adapter.info.slug,
        markets,
        eventInfo: { ...eventInfo, sport },
        pageUrl: url,
        timestamp: Date.now(),
      },
    });
  } catch (error) {
    dbg("SCRAPING ERROR:", error);
    sendToBackground({
      type: "SCRAPING_ERROR",
      payload: {
        bookmakerSlug: adapter.info.slug,
        error: String(error),
        pageUrl: url,
      },
    });
  }
}

init();
