import { describe, it, expect } from "vitest";
import {
  calculateStakes,
  calculateFromIndividualStake,
} from "../../src/domain/services/StakeCalculator.ts";
import { Sport, MarketType } from "../../src/domain/types.ts";
import type { ArbitrageOpportunity } from "../../src/domain/types.ts";

function createOpportunity(
  bestOdds: Array<{ outcomeIndex: number; odds: number; bookmaker: string }>
): ArbitrageOpportunity {
  const impliedProbabilitySum = bestOdds.reduce(
    (sum, o) => sum + 1 / o.odds,
    0
  );

  return {
    id: "test_arb",
    event: {
      id: "test_event",
      sport: Sport.Football,
      homeTeam: "Team A",
      awayTeam: "Team B",
      startTime: Date.now(),
      sourceEvents: [],
    },
    marketType: MarketType.MatchWinner,
    bestOdds: bestOdds.map((o) => ({
      outcomeIndex: o.outcomeIndex,
      outcomeName: o.outcomeIndex === 0 ? "Team A" : "Team B",
      bookmakerSlug: o.bookmaker,
      odds: { value: o.odds },
      eventUrl: "",
    })),
    impliedProbabilitySum,
    roiPercent: (1 / impliedProbabilitySum - 1) * 100,
    detectedAt: Date.now(),
  };
}

describe("StakeCalculator", () => {
  it("calculates equal payout across all outcomes", () => {
    const opp = createOpportunity([
      { outcomeIndex: 0, odds: 2.15, bookmaker: "pinnacle" },
      { outcomeIndex: 1, odds: 2.1, bookmaker: "bet365" },
    ]);

    const result = calculateStakes(opp, 100);

    // All potential payouts should be equal (guaranteed payout)
    const payouts = result.stakes.map((s) => s.potentialPayout);
    for (let i = 1; i < payouts.length; i++) {
      expect(payouts[i]).toBeCloseTo(payouts[0], 1);
    }
  });

  it("total stake matches input", () => {
    const opp = createOpportunity([
      { outcomeIndex: 0, odds: 2.15, bookmaker: "pinnacle" },
      { outcomeIndex: 1, odds: 2.1, bookmaker: "bet365" },
    ]);

    const result = calculateStakes(opp, 100);
    const sumStakes = result.stakes.reduce((sum, s) => sum + s.stake, 0);
    expect(sumStakes).toBeCloseTo(100, 0);
  });

  it("profit is positive for valid arb", () => {
    const opp = createOpportunity([
      { outcomeIndex: 0, odds: 2.15, bookmaker: "pinnacle" },
      { outcomeIndex: 1, odds: 2.1, bookmaker: "bet365" },
    ]);

    const result = calculateStakes(opp, 100);
    expect(result.profit).toBeGreaterThan(0);
    expect(result.guaranteedPayout).toBeGreaterThan(result.totalStake);
  });

  it("handles 3-way markets correctly", () => {
    const opp = createOpportunity([
      { outcomeIndex: 0, odds: 3.4, bookmaker: "pinnacle" },
      { outcomeIndex: 1, odds: 4.0, bookmaker: "unibet" },
      { outcomeIndex: 2, odds: 2.5, bookmaker: "williamhill" },
    ]);

    const result = calculateStakes(opp, 100);
    expect(result.stakes).toHaveLength(3);
    expect(result.profit).toBeGreaterThan(0);

    // All payouts should be equal
    const payouts = result.stakes.map((s) => s.potentialPayout);
    for (let i = 1; i < payouts.length; i++) {
      expect(payouts[i]).toBeCloseTo(payouts[0], 0);
    }
  });

  it("calculateFromIndividualStake derives correct total", () => {
    const opp = createOpportunity([
      { outcomeIndex: 0, odds: 2.15, bookmaker: "pinnacle" },
      { outcomeIndex: 1, odds: 2.1, bookmaker: "bet365" },
    ]);

    // Set stake on outcome 0 to 50
    const result = calculateFromIndividualStake(opp, 0, 50);

    // The stake on outcome 0 should be close to 50
    const outcome0Stake = result.stakes.find((s) => s.outcomeIndex === 0);
    expect(outcome0Stake?.stake).toBeCloseTo(50, 0);
    expect(result.profit).toBeGreaterThan(0);
  });

  it("throws for invalid outcome index", () => {
    const opp = createOpportunity([
      { outcomeIndex: 0, odds: 2.15, bookmaker: "pinnacle" },
      { outcomeIndex: 1, odds: 2.1, bookmaker: "bet365" },
    ]);

    expect(() => calculateFromIndividualStake(opp, 5, 50)).toThrow();
  });

  it("ROI matches expected percentage", () => {
    const opp = createOpportunity([
      { outcomeIndex: 0, odds: 2.15, bookmaker: "pinnacle" },
      { outcomeIndex: 1, odds: 2.1, bookmaker: "bet365" },
    ]);

    const result = calculateStakes(opp, 1000);
    // ROI% = (1 / impliedProbSum - 1) * 100
    const expectedRoi = (1 / opp.impliedProbabilitySum - 1) * 100;
    expect(result.roiPercent).toBeCloseTo(expectedRoi, 1);
  });
});
