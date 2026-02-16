import {
  onMessageFromContentScript,
  onPopupConnect,
  broadcastToPopup,
} from "@infrastructure/chrome/messaging.ts";
import { OddsAggregator } from "./OddsAggregator.ts";
import { scanForArbitrage } from "@domain/services/ArbitrageDetector.ts";
import { matchEvent } from "@domain/services/EventMatcher.ts";
import { loadSettings, saveSettings } from "@infrastructure/chrome/storage.ts";
import { STALE_ODDS_ALARM, STALE_ODDS_MAX_AGE_MS } from "@shared/constants.ts";
import type {
  ExtensionMessage,
  OddsScrapedMessage,
} from "@shared/messages.ts";
import { BookmakerStatus } from "@domain/types.ts";
import type { ArbitrageOpportunity } from "@domain/types.ts";

const aggregator = new OddsAggregator();
let currentOpportunities: ArbitrageOpportunity[] = [];

const activeBookmakers = new Map<
  number,
  { slug: string; status: BookmakerStatus; lastScrapedAt: number | null }
>();

function buildResponse() {
  return {
    type: "ARBITRAGE_OPPORTUNITIES_RESPONSE" as const,
    payload: {
      opportunities: currentOpportunities,
      activeBookmakers: Array.from(activeBookmakers.entries()).map(
        ([tabId, info]) => ({ ...info, tabId })
      ),
    },
  };
}

function refreshArbitrage(): void {
  const crossMarkets = aggregator.buildCrossBookmakerMarkets();
  currentOpportunities = scanForArbitrage(crossMarkets);
  broadcastToPopup(buildResponse());
}

function handleOddsScraped(
  tabId: number,
  message: OddsScrapedMessage
): void {
  const { bookmakerSlug, markets, eventInfo, pageUrl, timestamp } =
    message.payload;

  const entry = activeBookmakers.get(tabId);
  if (entry) {
    entry.status = BookmakerStatus.Active;
    entry.lastScrapedAt = timestamp;
  }

  const sportEvent = matchEvent(
    {
      ...eventInfo,
      bookmakerSlug,
      eventUrl: pageUrl,
    },
    aggregator.getKnownEvents()
  );

  aggregator.upsertMarkets(bookmakerSlug, sportEvent, markets);
  refreshArbitrage();
}

// Listen for content script messages
onMessageFromContentScript((message, sender) => {
  const tabId = sender.tab?.id;
  if (!tabId) return;

  switch (message.type) {
    case "CONTENT_SCRIPT_READY":
      activeBookmakers.set(tabId, {
        slug: message.payload.bookmakerSlug,
        status: BookmakerStatus.Active,
        lastScrapedAt: null,
      });
      break;

    case "ODDS_SCRAPED":
      handleOddsScraped(tabId, message);
      break;

    case "SCRAPING_ERROR": {
      const entry = activeBookmakers.get(tabId);
      if (entry) entry.status = BookmakerStatus.Error;
      break;
    }
  }
});

// Handle popup connections
onPopupConnect((port) => {
  port.postMessage(buildResponse());

  port.onMessage.addListener(async (msg: ExtensionMessage) => {
    switch (msg.type) {
      case "GET_ARBITRAGE_OPPORTUNITIES":
        port.postMessage(buildResponse());
        break;

      case "GET_SETTINGS": {
        const settings = await loadSettings();
        port.postMessage({ type: "SETTINGS_RESPONSE", payload: settings });
        break;
      }

      case "SAVE_SETTINGS":
        await saveSettings(msg.payload);
        break;
    }
  });
});

// Clean up when tabs close
chrome.tabs.onRemoved.addListener((tabId) => {
  const entry = activeBookmakers.get(tabId);
  if (entry) {
    activeBookmakers.delete(tabId);
    aggregator.removeBookmaker(entry.slug);
    refreshArbitrage();
  }
});

// Periodic staleness check
chrome.alarms.create(STALE_ODDS_ALARM, { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === STALE_ODDS_ALARM) {
    aggregator.pruneStaleOdds(STALE_ODDS_MAX_AGE_MS);
    refreshArbitrage();
  }
});
