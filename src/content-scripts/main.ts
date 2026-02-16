import { resolveAdapter } from "@adapters/registry.ts";
import { sendToBackground } from "@infrastructure/chrome/messaging.ts";
import { setupMutationObserver } from "./observer.ts";
import { DEFAULT_POLL_INTERVAL_MS } from "@shared/constants.ts";
import type { BookmakerAdapter } from "@adapters/base/BookmakerAdapter.ts";

function init(): void {
  const url = window.location.href;
  const adapter = resolveAdapter(url);
  if (!adapter) return;

  sendToBackground({
    type: "CONTENT_SCRIPT_READY",
    payload: {
      bookmakerSlug: adapter.info.slug,
      pageUrl: url,
    },
  });

  scrapeAndSend(adapter, url);

  const targets = adapter.getObservationTargets(document);
  if (targets.length > 0) {
    setupMutationObserver(targets, () => {
      scrapeAndSend(adapter, window.location.href);
    });
  }

  setInterval(() => {
    scrapeAndSend(adapter, window.location.href);
  }, DEFAULT_POLL_INTERVAL_MS);
}

function scrapeAndSend(adapter: BookmakerAdapter, url: string): void {
  if (!adapter.canScrape(document, url)) return;

  try {
    const markets = adapter.scrape(document, url);
    const eventInfo = adapter.extractEventInfo(document, url);
    const sport = adapter.detectSport(document, url);

    if (markets.length > 0 && eventInfo) {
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
    }
  } catch (error) {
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
