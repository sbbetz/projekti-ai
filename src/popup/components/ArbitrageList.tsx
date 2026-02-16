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

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2">
      <div className="flex items-center justify-between px-1 mb-1">
        <span className="text-xs font-medium text-gray-400">
          {opportunities.length} opportunit{opportunities.length === 1 ? "y" : "ies"}
        </span>
        <span className="text-[10px] text-gray-600">Sorted by ROI</span>
      </div>

      {opportunities.map((opp) => (
        <ArbitrageCard
          key={opp.id}
          opportunity={opp}
          totalStake={totalStake}
          oddsFormat={oddsFormat}
        />
      ))}
    </div>
  );
}
