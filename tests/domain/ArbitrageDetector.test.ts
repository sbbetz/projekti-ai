import { describe, it, expect } from "vitest";
import {
  detectArbitrage,
  analyzeMarkets,
  scanForArbitrage,
} from "../../src/domain/services/ArbitrageDetector.ts";
import { Sport, MarketType } from "../../src/domain/types.ts";
import type {
  MarketAcrossBookmakers,
  SportEvent,
} from "../../src/domain/types.ts";

function createTestEvent(overrides?: Partial<SportEvent>): SportEvent {
  return {
    id: "test_event_1",
    sport: Sport.Football,
    homeTeam: "manchester united",
    awayTeam: "arsenal",
    startTime: Date.now() + 3600_000,
    sourceEvents: [],
    ...overrides,
  };
}

describe("ArbitrageDetector", () => {
  it("detects 2-way arbitrage when sum of implied probs < 1", () => {
    const market: MarketAcrossBookmakers = {
      event: createTestEvent(),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "pinnacle",
              odds: { value: 2.15 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "bet365",
              odds: { value: 2.1 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    // 1/2.15 + 1/2.10 = 0.4651 + 0.4762 = 0.9413
    const result = detectArbitrage(market);
    expect(result).not.toBeNull();
    expect(result!.isArbitrage).toBe(true);
    expect(result!.roiPercent).toBeCloseTo(6.24, 0);
    expect(result!.marginPercent).toBeLessThan(0);
    expect(result!.impliedProbabilitySum).toBeLessThan(1.0);
  });

  it("returns non-arb analysis when no arbitrage exists", () => {
    const market: MarketAcrossBookmakers = {
      event: createTestEvent(),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "pinnacle",
              odds: { value: 1.8 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "bet365",
              odds: { value: 1.9 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    // 1/1.8 + 1/1.9 = 0.5556 + 0.5263 = 1.0819 > 1.0
    const result = detectArbitrage(market);
    expect(result).not.toBeNull();
    expect(result!.isArbitrage).toBe(false);
    expect(result!.roiPercent).toBe(0);
    expect(result!.marginPercent).toBeCloseTo(8.19, 0);
    expect(result!.impliedProbabilitySum).toBeGreaterThan(1.0);
  });

  it("detects 3-way arbitrage (football 1X2)", () => {
    const event = createTestEvent();
    const market: MarketAcrossBookmakers = {
      event,
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "pinnacle",
              odds: { value: 3.4 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
            {
              bookmakerSlug: "bet365",
              odds: { value: 3.2 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "pinnacle",
              odds: { value: 3.8 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
            {
              bookmakerSlug: "unibet",
              odds: { value: 4.0 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          2,
          [
            {
              bookmakerSlug: "bet365",
              odds: { value: 2.4 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
            {
              bookmakerSlug: "williamhill",
              odds: { value: 2.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    // Best: 3.40 (pinnacle), 4.00 (unibet), 2.50 (williamhill)
    // 1/3.40 + 1/4.00 + 1/2.50 = 0.2941 + 0.25 + 0.40 = 0.9441
    const result = detectArbitrage(market);
    expect(result).not.toBeNull();
    expect(result!.isArbitrage).toBe(true);
    expect(result!.bestOdds).toHaveLength(3);
    expect(result!.roiPercent).toBeCloseTo(5.92, 0);
    expect(result!.marginPercent).toBeCloseTo(-5.59, 0);
    expect(result!.bestOdds[0].bookmakerSlug).toBe("pinnacle");
    expect(result!.bestOdds[1].bookmakerSlug).toBe("unibet");
    expect(result!.bestOdds[2].bookmakerSlug).toBe("williamhill");
  });

  it("selects best odds across multiple bookmakers per outcome", () => {
    const market: MarketAcrossBookmakers = {
      event: createTestEvent(),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "pinnacle",
              odds: { value: 2.0 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
            {
              bookmakerSlug: "bet365",
              odds: { value: 2.2 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "pinnacle",
              odds: { value: 2.1 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
            {
              bookmakerSlug: "unibet",
              odds: { value: 2.0 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    // Best: 2.20 (bet365), 2.10 (pinnacle)
    // 1/2.20 + 1/2.10 = 0.4545 + 0.4762 = 0.9307
    const result = detectArbitrage(market);
    expect(result).not.toBeNull();
    expect(result!.bestOdds[0].bookmakerSlug).toBe("bet365");
    expect(result!.bestOdds[1].bookmakerSlug).toBe("pinnacle");
  });

  it("analyzeMarkets returns all markets including non-arbs", () => {
    const market: MarketAcrossBookmakers = {
      event: createTestEvent(),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "a",
              odds: { value: 1.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "b",
              odds: { value: 1.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    const results = analyzeMarkets([market]);
    expect(results).toHaveLength(1);
    expect(results[0].isArbitrage).toBe(false);
    expect(results[0].marginPercent).toBeGreaterThan(0);
    expect(results[0].roiPercent).toBe(0);
  });

  it("scanForArbitrage backward compat returns all markets", () => {
    const market: MarketAcrossBookmakers = {
      event: createTestEvent(),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "a",
              odds: { value: 1.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "b",
              odds: { value: 1.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    const results = scanForArbitrage([market]);
    expect(results).toHaveLength(1);
  });

  it("sorts arbs first by ROI desc, then non-arbs by margin asc", () => {
    const arbMarket: MarketAcrossBookmakers = {
      event: createTestEvent({ id: "e1" }),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "a",
              odds: { value: 2.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "b",
              odds: { value: 2.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    const lowMarginMarket: MarketAcrossBookmakers = {
      event: createTestEvent({ id: "e2" }),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "a",
              odds: { value: 1.95 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "b",
              odds: { value: 1.95 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    const highMarginMarket: MarketAcrossBookmakers = {
      event: createTestEvent({ id: "e3" }),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "a",
              odds: { value: 1.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "b",
              odds: { value: 1.5 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    const results = analyzeMarkets([
      highMarginMarket,
      arbMarket,
      lowMarginMarket,
    ]);
    expect(results).toHaveLength(3);
    // Arb first
    expect(results[0].isArbitrage).toBe(true);
    // Then non-arbs sorted by margin ascending
    expect(results[1].isArbitrage).toBe(false);
    expect(results[2].isArbitrage).toBe(false);
    expect(results[1].marginPercent).toBeLessThan(results[2].marginPercent);
  });

  it("computes correct margin for non-arb market", () => {
    const market: MarketAcrossBookmakers = {
      event: createTestEvent(),
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "a",
              odds: { value: 1.9 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
        [
          1,
          [
            {
              bookmakerSlug: "b",
              odds: { value: 1.9 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    // 1/1.9 + 1/1.9 = 1.0526
    const result = detectArbitrage(market)!;
    expect(result.impliedProbabilitySum).toBeCloseTo(1.0526, 3);
    expect(result.marginPercent).toBeCloseTo(5.26, 1);
    expect(result.isArbitrage).toBe(false);
    expect(result.roiPercent).toBe(0);
  });
});
