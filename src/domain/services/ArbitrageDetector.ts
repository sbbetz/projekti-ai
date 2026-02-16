import type {
  ArbitrageOpportunity,
  MarketAcrossBookmakers,
  SportEvent,
} from "../types.ts";

/**
 * Detects arbitrage in a single market across bookmakers.
 *
 * An arbitrage exists when:
 *   sum(1 / bestOdds_i) < 1.0
 *
 * ROI% = (1 / sum - 1) * 100
 */
export function detectArbitrage(
  market: MarketAcrossBookmakers
): ArbitrageOpportunity | null {
  const outcomeCount = market.entriesByOutcome.size;
  if (outcomeCount < 2 || outcomeCount > 3) return null;

  const bestOdds: ArbitrageOpportunity["bestOdds"][number][] = [];

  for (const [outcomeIndex, entries] of market.entriesByOutcome) {
    if (entries.length === 0) return null;

    let best = entries[0];
    for (let i = 1; i < entries.length; i++) {
      if (entries[i].odds.value > best.odds.value) {
        best = entries[i];
      }
    }

    bestOdds.push({
      outcomeIndex,
      outcomeName: getOutcomeName(outcomeIndex, outcomeCount, market.event),
      bookmakerSlug: best.bookmakerSlug,
      odds: best.odds,
      eventUrl: best.eventUrl,
    });
  }

  const impliedProbabilitySum = bestOdds.reduce(
    (sum, entry) => sum + 1 / entry.odds.value,
    0
  );

  if (impliedProbabilitySum >= 1.0) return null;

  const roiPercent = (1 / impliedProbabilitySum - 1) * 100;

  return {
    id: `arb_${market.event.id}_${market.marketType}_${Date.now()}`,
    event: market.event,
    marketType: market.marketType,
    bestOdds,
    impliedProbabilitySum,
    roiPercent,
    detectedAt: Date.now(),
  };
}

/**
 * Scans all aggregated markets and returns detected arbitrage opportunities
 * sorted by ROI descending.
 */
export function scanForArbitrage(
  markets: MarketAcrossBookmakers[]
): ArbitrageOpportunity[] {
  const opportunities: ArbitrageOpportunity[] = [];

  for (const market of markets) {
    const arb = detectArbitrage(market);
    if (arb !== null) {
      opportunities.push(arb);
    }
  }

  return opportunities.sort((a, b) => b.roiPercent - a.roiPercent);
}

function getOutcomeName(
  index: number,
  totalOutcomes: number,
  event: SportEvent
): string {
  if (totalOutcomes === 2) {
    return index === 0 ? event.homeTeam : event.awayTeam;
  }
  if (index === 0) return event.homeTeam;
  if (index === 1) return "Draw";
  return event.awayTeam;
}
