import { useState } from "react";
import type { ArbitrageOpportunity, OddsFormat } from "@domain/types.ts";
import { OddsDisplay } from "./OddsDisplay.tsx";
import { StakeCalculator } from "./StakeCalculator.tsx";

interface ArbitrageCardProps {
  opportunity: ArbitrageOpportunity;
  totalStake: number;
  oddsFormat: OddsFormat;
}

const MARKET_TYPE_LABELS: Record<string, string> = {
  match_winner: "1X2",
  over_under: "Over/Under",
  btts: "BTTS",
  double_chance: "Double Chance",
  asian_handicap: "Asian Handicap",
};

export function ArbitrageCard({
  opportunity,
  totalStake,
  oddsFormat,
}: ArbitrageCardProps) {
  const [expanded, setExpanded] = useState(false);
  const {
    event,
    marketType,
    bestOdds,
    roiPercent,
    marginPercent,
    isArbitrage,
    impliedProbabilitySum,
  } = opportunity;

  const timeSinceDetected = Math.round(
    (Date.now() - opportunity.detectedAt) / 1000
  );

  const payoutPercent = (1 / impliedProbabilitySum) * 100;

  const borderClass = isArbitrage
    ? "border-l-emerald-500 border-l-2"
    : "border-l-gray-700 border-l-2";

  return (
    <div
      className={`border border-gray-800 rounded-lg bg-gray-900 overflow-hidden ${borderClass}`}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-3 py-2.5 text-left hover:bg-gray-800/50 transition-colors"
      >
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">
              {event.homeTeam} vs {event.awayTeam}
            </p>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {MARKET_TYPE_LABELS[marketType] ?? marketType}
              {event.league ? ` · ${event.league}` : ""}
            </p>
          </div>
          <div className="flex-shrink-0 ml-2 text-right">
            {isArbitrage ? (
              <span className="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-900 text-emerald-300">
                +{roiPercent.toFixed(2)}% ROI
              </span>
            ) : (
              <span className="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-amber-900/60 text-amber-400">
                {payoutPercent.toFixed(1)}% payout
              </span>
            )}
            <p className="text-[10px] text-gray-600 mt-0.5">
              {timeSinceDetected}s ago
            </p>
          </div>
        </div>

        {!expanded && (
          <div className="mt-2 flex gap-1">
            {bestOdds.map((o) => (
              <span
                key={o.outcomeIndex}
                className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400"
              >
                {o.outcomeName}: {o.odds.value.toFixed(2)}
              </span>
            ))}
          </div>
        )}
      </button>

      {expanded && (
        <div className="px-3 pb-3">
          <div className="flex items-center gap-3 text-[10px] text-gray-500 mb-2">
            <span>
              Implied Prob: {(impliedProbabilitySum * 100).toFixed(2)}%
            </span>
            <span>Payout: {payoutPercent.toFixed(2)}%</span>
            {isArbitrage && (
              <span className="text-emerald-400 font-semibold">
                ARB +{roiPercent.toFixed(2)}%
              </span>
            )}
          </div>

          <div className="space-y-0.5">
            {bestOdds.map((o) => (
              <OddsDisplay
                key={o.outcomeIndex}
                outcomeName={o.outcomeName}
                odds={o.odds}
                bookmakerSlug={o.bookmakerSlug}
                eventUrl={o.eventUrl}
                oddsFormat={oddsFormat}
              />
            ))}
          </div>

          {isArbitrage && (
            <StakeCalculator
              opportunity={opportunity}
              defaultStake={totalStake}
              oddsFormat={oddsFormat}
            />
          )}
        </div>
      )}
    </div>
  );
}
