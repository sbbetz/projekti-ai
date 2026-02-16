import { useState } from "react";
import type { ArbitrageOpportunity, OddsFormat } from "@domain/types.ts";
import { calculateStakes } from "@domain/services/StakeCalculator.ts";
import { OddsDisplay } from "./OddsDisplay.tsx";

interface StakeCalculatorProps {
  opportunity: ArbitrageOpportunity;
  defaultStake: number;
  oddsFormat: OddsFormat;
}

export function StakeCalculator({
  opportunity,
  defaultStake,
  oddsFormat,
}: StakeCalculatorProps) {
  const [totalStake, setTotalStake] = useState(defaultStake);
  const distribution = calculateStakes(opportunity, totalStake);

  return (
    <div className="mt-2 pt-2 border-t border-gray-800">
      <div className="flex items-center gap-2 mb-2">
        <label className="text-xs text-gray-500">Total Stake:</label>
        <input
          type="number"
          min={1}
          step={10}
          value={totalStake}
          onChange={(e) => setTotalStake(Number(e.target.value) || 0)}
          className="w-24 px-2 py-1 text-sm bg-gray-800 border border-gray-700 rounded text-white font-mono focus:outline-none focus:border-emerald-500"
        />
      </div>

      <div className="space-y-0.5">
        {distribution.stakes.map((s) => (
          <OddsDisplay
            key={s.outcomeIndex}
            outcomeName={s.outcomeName}
            odds={s.odds}
            bookmakerSlug={s.bookmakerSlug}
            eventUrl={
              opportunity.bestOdds.find(
                (o) => o.outcomeIndex === s.outcomeIndex
              )?.eventUrl ?? ""
            }
            stake={s.stake}
            oddsFormat={oddsFormat}
          />
        ))}
      </div>

      <div className="mt-2 pt-2 border-t border-gray-800 grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-[10px] text-gray-500 uppercase">Payout</p>
          <p className="text-sm font-mono font-bold text-white">
            {distribution.guaranteedPayout.toFixed(2)}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-gray-500 uppercase">Profit</p>
          <p className="text-sm font-mono font-bold text-emerald-400">
            +{distribution.profit.toFixed(2)}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-gray-500 uppercase">ROI</p>
          <p className="text-sm font-mono font-bold text-emerald-400">
            {distribution.roiPercent.toFixed(2)}%
          </p>
        </div>
      </div>
    </div>
  );
}
