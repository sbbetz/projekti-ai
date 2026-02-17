import type {
  MarketAcrossBookmakers,
  MarketType,
  ScrapedMarket,
  SportEvent,
} from "@domain/types.ts";

interface StoredMarketEntry {
  bookmakerSlug: string;
  market: ScrapedMarket;
  event: SportEvent;
}

export interface SerializedAggregator {
  data: Array<{
    eventId: string;
    markets: Array<{ marketType: MarketType; entries: StoredMarketEntry[] }>;
  }>;
  events: Array<{ id: string; ev: SportEvent }>;
}

export class OddsAggregator {
  private data = new Map<string, Map<MarketType, StoredMarketEntry[]>>();
  private events = new Map<string, SportEvent>();

  getKnownEvents(): SportEvent[] {
    return Array.from(this.events.values());
  }

  upsertMarkets(
    bookmakerSlug: string,
    event: SportEvent,
    markets: ScrapedMarket[]
  ): void {
    this.events.set(event.id, event);

    if (!this.data.has(event.id)) {
      this.data.set(event.id, new Map());
    }
    const eventMarkets = this.data.get(event.id)!;

    for (const market of markets) {
      if (!eventMarkets.has(market.marketType)) {
        eventMarkets.set(market.marketType, []);
      }
      const entries = eventMarkets.get(market.marketType)!;

      const existingIdx = entries.findIndex(
        (e) => e.bookmakerSlug === bookmakerSlug
      );
      const newEntry: StoredMarketEntry = { bookmakerSlug, market, event };

      if (existingIdx >= 0) {
        entries[existingIdx] = newEntry;
      } else {
        entries.push(newEntry);
      }
    }
  }

  buildCrossBookmakerMarkets(minBookmakers = 1): MarketAcrossBookmakers[] {
    const result: MarketAcrossBookmakers[] = [];

    for (const [eventId, marketMap] of this.data) {
      const event = this.events.get(eventId);
      if (!event) continue;

      for (const [marketType, entries] of marketMap) {
        const uniqueBookmakers = new Set(entries.map((e) => e.bookmakerSlug));
        if (uniqueBookmakers.size < minBookmakers) continue;

        const entriesByOutcome = new Map<
          number,
          Array<{
            bookmakerSlug: string;
            odds: { value: number };
            scrapedAt: number;
            eventUrl: string;
          }>
        >();

        for (const entry of entries) {
          for (let i = 0; i < entry.market.outcomes.length; i++) {
            if (!entriesByOutcome.has(i)) {
              entriesByOutcome.set(i, []);
            }
            entriesByOutcome.get(i)!.push({
              bookmakerSlug: entry.bookmakerSlug,
              odds: entry.market.outcomes[i].odds,
              scrapedAt: entry.market.scrapedAt,
              eventUrl: entry.market.bookmakerEventUrl,
            });
          }
        }

        result.push({ event, marketType, entriesByOutcome });
      }
    }

    return result;
  }

  pruneStaleOdds(maxAgeMs: number): void {
    const now = Date.now();

    for (const [eventId, marketMap] of this.data) {
      for (const [marketType, entries] of marketMap) {
        const fresh = entries.filter(
          (e) => now - e.market.scrapedAt < maxAgeMs
        );
        if (fresh.length === 0) {
          marketMap.delete(marketType);
        } else {
          marketMap.set(marketType, fresh);
        }
      }

      if (marketMap.size === 0) {
        this.data.delete(eventId);
        this.events.delete(eventId);
      }
    }
  }

  /** Serialize state to a plain object for chrome.storage.session */
  serialize(): SerializedAggregator {
    const data: SerializedAggregator["data"] = [];
    for (const [eventId, marketMap] of this.data) {
      const markets: Array<{ marketType: MarketType; entries: StoredMarketEntry[] }> = [];
      for (const [marketType, entries] of marketMap) {
        markets.push({ marketType, entries });
      }
      data.push({ eventId, markets });
    }
    const events = Array.from(this.events.entries()).map(([id, ev]) => ({ id, ev }));
    return { data, events };
  }

  /** Restore state from a serialized snapshot */
  restore(snapshot: SerializedAggregator): void {
    this.data.clear();
    this.events.clear();
    for (const { id, ev } of snapshot.events) {
      this.events.set(id, ev);
    }
    for (const { eventId, markets } of snapshot.data) {
      const marketMap = new Map<MarketType, StoredMarketEntry[]>();
      for (const { marketType, entries } of markets) {
        marketMap.set(marketType, entries);
      }
      this.data.set(eventId, marketMap);
    }
  }

  removeBookmaker(bookmakerSlug: string): void {
    for (const [eventId, marketMap] of this.data) {
      for (const [marketType, entries] of marketMap) {
        const filtered = entries.filter(
          (e) => e.bookmakerSlug !== bookmakerSlug
        );
        if (filtered.length === 0) {
          marketMap.delete(marketType);
        } else {
          marketMap.set(marketType, filtered);
        }
      }

      if (marketMap.size === 0) {
        this.data.delete(eventId);
        this.events.delete(eventId);
      }
    }
  }
}
