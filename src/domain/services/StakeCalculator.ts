import type { ArbitrageOpportunity, StakeDistribution } from "../types.ts";

/**
 * Calculates optimal stake distribution for an arbitrage opportunity.
 *
 * Each stake is proportional to the inverse of its odds, ensuring
 * the payout is identical regardless of which outcome wins.
 *
 *   stake_i = totalStake * (1/odds_i) / sum(1/odds_j)
 *   guaranteedPayout = totalStake / impliedProbabilitySum
 */
export function calculateStakes(
  opportunity: ArbitrageOpportunity,
  totalStake: number
): StakeDistribution {
  const { bestOdds, impliedProbabilitySum } = opportunity;

  const ratios = bestOdds.map((entry) => 1 / entry.odds.value);
  const ratioSum = ratios.reduce((sum, r) => sum + r, 0);

  const stakes = bestOdds.map((entry, i) => {
    const stake = totalStake * (ratios[i] / ratioSum);
    const potentialPayout = stake * entry.odds.value;

    return {
      outcomeIndex: entry.outcomeIndex,
      outcomeName: entry.outcomeName,
      bookmakerSlug: entry.bookmakerSlug,
      odds: entry.odds,
      stake: roundCurrency(stake),
      potentialPayout: roundCurrency(potentialPayout),
    };
  });

  const guaranteedPayout = roundCurrency(totalStake / impliedProbabilitySum);
  const profit = roundCurrency(guaranteedPayout - totalStake);
  const roiPercent = round2(opportunity.roiPercent);

  return {
    stakes,
    totalStake,
    guaranteedPayout,
    profit,
    roiPercent,
  };
}

/**
 * Given a stake on one specific outcome, derives the total stake
 * and computes the full distribution.
 */
export function calculateFromIndividualStake(
  opportunity: ArbitrageOpportunity,
  outcomeIndex: number,
  individualStake: number
): StakeDistribution {
  const entry = opportunity.bestOdds.find(
    (e) => e.outcomeIndex === outcomeIndex
  );
  if (!entry) throw new Error(`Outcome index ${outcomeIndex} not found`);

  const ratios = opportunity.bestOdds.map((e) => 1 / e.odds.value);
  const ratioSum = ratios.reduce((sum, r) => sum + r, 0);
  const targetRatio =
    1 / entry.odds.value;

  const totalStake = individualStake / (targetRatio / ratioSum);

  return calculateStakes(opportunity, totalStake);
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
