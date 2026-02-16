import { describe, it, expect } from "vitest";
import {
  detectArbitrage,
  scanForArbitrage,
} from "../../src/domain/services/ArbitrageDetector.ts";
import { Sport, MarketType } from "../../src/domain/types.ts";
import type { MarketAcrossBookmakers, SportEvent } from "../../src/domain/types.ts";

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
              odds: { value: 2.10 },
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
    expect(result!.roiPercent).toBeCloseTo(6.24, 0);
    expect(result!.impliedProbabilitySum).toBeLessThan(1.0);
  });

  it("returns null when no arbitrage exists", () => {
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
    expect(result).toBeNull();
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
    expect(result!.bestOdds).toHaveLength(3);
    expect(result!.roiPercent).toBeCloseTo(5.92, 0);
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

  it("returns empty array when no arbs in scanForArbitrage", () => {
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
    expect(results).toHaveLength(0);
  });

  it("sorts opportunities by ROI descending", () => {
    const event1 = createTestEvent({ id: "e1" });
    const event2 = createTestEvent({ id: "e2" });

    const market1: MarketAcrossBookmakers = {
      event: event1,
      marketType: MarketType.MatchWinner,
      entriesByOutcome: new Map([
        [
          0,
          [
            {
              bookmakerSlug: "a",
              odds: { value: 2.1 },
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
              odds: { value: 2.1 },
              scrapedAt: Date.now(),
              eventUrl: "",
            },
          ],
        ],
      ]),
    };

    const market2: MarketAcrossBookmakers = {
      event: event2,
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

    const results = scanForArbitrage([market1, market2]);
    expect(results.length).toBe(2);
    expect(results[0].roiPercent).toBeGreaterThan(results[1].roiPercent);
  });
});
