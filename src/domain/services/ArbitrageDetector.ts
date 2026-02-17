import type {
  ArbitrageOpportunity,
  MarketAcrossBookmakers,
  SportEvent,
} from "../types.ts";

/**
 * Analyzes a single market across bookmakers.
 *
 * For each outcome, selects the highest odds across all bookmakers,
 * then calculates:
 *   - impliedProbabilitySum = sum(1 / bestOdds_i)
 *   - marginPercent = (sum - 1) * 100  (negative = arbitrage)
 *   - isArbitrage = sum < 1.0
 *   - roiPercent = (1 / sum - 1) * 100  (when arb exists, else 0)
 *
 * Returns null only for invalid markets (not 2-3 outcomes, or empty entries).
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

  const isArbitrage = impliedProbabilitySum < 1.0;
  const marginPercent = (impliedProbabilitySum - 1) * 100;
  const roiPercent = isArbitrage ? (1 / impliedProbabilitySum - 1) * 100 : 0;

  return {
    id: `arb_${market.event.id}_${market.marketType}_${Date.now()}`,
    event: market.event,
    marketType: market.marketType,
    bestOdds,
    impliedProbabilitySum,
    marginPercent,
    isArbitrage,
    roiPercent,
    detectedAt: Date.now(),
  };
}

/**
 * Analyzes all aggregated markets and returns results sorted:
 * arbitrage opportunities first (by ROI desc), then non-arb markets
 * (by margin asc — closest to arbitrage first).
 */
export function analyzeMarkets(
  markets: MarketAcrossBookmakers[]
): ArbitrageOpportunity[] {
  const results: ArbitrageOpportunity[] = [];

  for (const market of markets) {
    const analysis = detectArbitrage(market);
    if (analysis !== null) {
      results.push(analysis);
    }
  }

  // Market type priority: 1X2 first, then others
  const typePriority: Record<string, number> = {
    match_winner: 0,
    over_under: 1,
    btts: 2,
    double_chance: 3,
    asian_handicap: 4,
  };
  const pri = (m: ArbitrageOpportunity) => typePriority[m.marketType] ?? 9;

  return results.sort((a, b) => {
    if (a.isArbitrage && !b.isArbitrage) return -1;
    if (!a.isArbitrage && b.isArbitrage) return 1;
    // Within same arb/non-arb group: market type priority first
    const tp = pri(a) - pri(b);
    if (tp !== 0) return tp;
    if (a.isArbitrage && b.isArbitrage) return b.roiPercent - a.roiPercent;
    return a.marginPercent - b.marginPercent;
  });
}

/**
 * @deprecated Use analyzeMarkets() instead.
 */
export function scanForArbitrage(
  markets: MarketAcrossBookmakers[]
): ArbitrageOpportunity[] {
  return analyzeMarkets(markets);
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
