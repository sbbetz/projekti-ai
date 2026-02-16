import type { DecimalOdds, OddsFormat } from "@domain/types.ts";
import { formatOdds } from "@domain/services/OddsConverter.ts";
import { BookmakerBadge } from "./BookmakerBadge.tsx";

interface OddsDisplayProps {
  outcomeName: string;
  odds: DecimalOdds;
  bookmakerSlug: string;
  eventUrl: string;
  stake?: number;
  oddsFormat: OddsFormat;
}

export function OddsDisplay({
  outcomeName,
  odds,
  bookmakerSlug,
  eventUrl,
  stake,
  oddsFormat,
}: OddsDisplayProps) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <div className="flex items-center gap-2 min-w-0">
        <BookmakerBadge slug={bookmakerSlug} />
        <a
          href={eventUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-gray-300 truncate hover:text-white transition-colors"
          title={`Open on ${bookmakerSlug}`}
        >
          {outcomeName}
        </a>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        <span className="text-sm font-mono font-bold text-white">
          {formatOdds(odds, oddsFormat)}
        </span>
        {stake !== undefined && (
          <span className="text-xs font-mono text-emerald-400 w-16 text-right">
            {stake.toFixed(2)}
          </span>
        )}
      </div>
    </div>
  );
}
