import {
  onMessageFromContentScript,
  onPopupConnect,
  broadcastToPopup,
} from "@infrastructure/chrome/messaging.ts";
import { OddsAggregator } from "./OddsAggregator.ts";
import type { SerializedAggregator } from "./OddsAggregator.ts";
import { analyzeMarkets } from "@domain/services/ArbitrageDetector.ts";
import { calculateStakes } from "@domain/services/StakeCalculator.ts";
import { matchEvent } from "@domain/services/EventMatcher.ts";
import { loadSettings, saveSettings } from "@infrastructure/chrome/storage.ts";
import { STALE_ODDS_ALARM, STALE_ODDS_MAX_AGE_MS } from "@shared/constants.ts";
import type {
  ExtensionMessage,
  OddsScrapedMessage,
} from "@shared/messages.ts";
import { BookmakerStatus } from "@domain/types.ts";
import type { ArbitrageOpportunity } from "@domain/types.ts";

const STORAGE_KEY = "arbscout_aggregator";
const aggregator = new OddsAggregator();
let currentOpportunities: ArbitrageOpportunity[] = [];

/** Save aggregator state to session storage (survives worker restarts) */
function persistState(): void {
  const snapshot = aggregator.serialize();
  chrome.storage.session.set({ [STORAGE_KEY]: snapshot }).catch(() => {});
}

/** Restore aggregator state from session storage on worker startup */
async function restoreState(): Promise<void> {
  try {
    const result = await chrome.storage.session.get(STORAGE_KEY);
    const snapshot = result[STORAGE_KEY] as SerializedAggregator | undefined;
    if (snapshot?.data?.length) {
      aggregator.restore(snapshot);
      refreshArbitrage();
      console.log("[ArbScout] Restored", snapshot.events.length, "events from session storage");
    }
  } catch { /* first run or no data */ }
}

restoreState();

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
  console.log(`[ArbScout:worker] crossMarkets: ${crossMarkets.length}`,
    crossMarkets.slice(0, 5).map(m =>
      `${m.event.homeTeam} vs ${m.event.awayTeam} (${m.marketType}) bookmakers:[${[...m.entriesByOutcome.values()].flatMap(e => e.map(x => x.bookmakerSlug)).filter((v, i, a) => a.indexOf(v) === i).join(",")}]`
    ));
  const analyses = analyzeMarkets(crossMarkets);

  // Auto-attach stake distribution for arbitrage opportunities
  currentOpportunities = analyses.map((a) => {
    if (a.isArbitrage && !a.stakeDistribution) {
      return { ...a, stakeDistribution: calculateStakes(a, 100) };
    }
    return a;
  });

  console.log(`[ArbScout:worker] opportunities: ${currentOpportunities.length}`,
    `arbs: ${currentOpportunities.filter(o => o.isArbitrage).length}`);

  broadcastToPopup(buildResponse());
}

function handleOddsScraped(
  tabId: number,
  message: OddsScrapedMessage
): void {
  const { bookmakerSlug, markets, eventInfo, pageUrl, timestamp } =
    message.payload;

  console.log(`[ArbScout:worker] ODDS_SCRAPED from ${bookmakerSlug}:`,
    `"${eventInfo.homeTeam}" vs "${eventInfo.awayTeam}"`,
    `markets:${markets.length}`,
    markets.map(m => `${m.marketType}[${m.outcomes.map(o => `${o.name}@${o.odds.value}`).join(",")}]`).join(" | "));

  const entry = activeBookmakers.get(tabId);
  if (entry) {
    entry.status = BookmakerStatus.Active;
    entry.lastScrapedAt = timestamp;
  }

  const knownEvents = aggregator.getKnownEvents();
  const sportEvent = matchEvent(
    {
      ...eventInfo,
      bookmakerSlug,
      eventUrl: pageUrl,
    },
    knownEvents
  );

  console.log(`[ArbScout:worker] matchEvent → id=${sportEvent.id}`,
    `"${sportEvent.homeTeam}" vs "${sportEvent.awayTeam}"`,
    `sources:[${sportEvent.sourceEvents.map(s => s.bookmakerSlug).join(",")}]`);

  aggregator.upsertMarkets(bookmakerSlug, sportEvent, markets);
  persistState();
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
    persistState();
    refreshArbitrage();
  }
});

// Periodic staleness check
chrome.alarms.create(STALE_ODDS_ALARM, { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === STALE_ODDS_ALARM) {
    aggregator.pruneStaleOdds(STALE_ODDS_MAX_AGE_MS);
    persistState();
    refreshArbitrage();
  }
});
