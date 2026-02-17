import type { ArbitrageOpportunity, OddsFormat } from "@domain/types.ts";
import { ArbitrageCard } from "./ArbitrageCard.tsx";
import { EmptyState } from "./EmptyState.tsx";

interface ArbitrageListProps {
  opportunities: ArbitrageOpportunity[];
  totalStake: number;
  oddsFormat: OddsFormat;
}

export function ArbitrageList({
  opportunities,
  totalStake,
  oddsFormat,
}: ArbitrageListProps) {
  if (opportunities.length === 0) {
    return <EmptyState />;
  }

  const arbs = opportunities.filter((o) => o.isArbitrage);
  const nonArbs = opportunities.filter((o) => !o.isArbitrage);

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3">
      {arbs.length > 0 && (
        <div>
          <div className="flex items-center gap-2 px-1 mb-2">
            <span className="text-xs font-semibold text-emerald-400">
              Arbitrage Opportunities
            </span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-900 text-emerald-300">
              {arbs.length}
            </span>
            <span className="text-[10px] text-gray-600 ml-auto">
              Sorted by ROI
            </span>
          </div>
          <div className="space-y-2">
            {arbs.map((opp) => (
              <ArbitrageCard
                key={opp.id}
                opportunity={opp}
                totalStake={totalStake}
                oddsFormat={oddsFormat}
              />
            ))}
          </div>
        </div>
      )}

      {nonArbs.length > 0 && (
        <div>
          <div className="flex items-center gap-2 px-1 mb-2">
            <span className="text-xs font-semibold text-gray-400">
              Market Overview
            </span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-gray-800 text-gray-400">
              {nonArbs.length}
            </span>
            <span className="text-[10px] text-gray-600 ml-auto">
              Sorted by payout
            </span>
          </div>
          <div className="space-y-2">
            {nonArbs.map((opp) => (
              <ArbitrageCard
                key={opp.id}
                opportunity={opp}
                totalStake={totalStake}
                oddsFormat={oddsFormat}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
