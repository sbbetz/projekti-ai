import type { BookmakerStatus } from "@domain/types.ts";

interface StatusIndicatorProps {
  bookmakers: Array<{
    slug: string;
    status: BookmakerStatus;
    tabId: number;
    lastScrapedAt: number | null;
  }>;
}

const STATUS_COLORS: Record<BookmakerStatus, string> = {
  active: "bg-emerald-400",
  idle: "bg-yellow-400",
  error: "bg-red-500",
  disconnected: "bg-gray-500",
};

const BOOKMAKER_NAMES: Record<string, string> = {
  pinnacle: "Pinnacle",
  bet365: "Bet365",
  unibet: "Unibet",
  williamhill: "William Hill",
  veikkaus: "Veikkaus",
  ibet: "iBet",
};

export function StatusIndicator({ bookmakers }: StatusIndicatorProps) {
  if (bookmakers.length === 0) {
    return (
      <div className="px-4 py-2 text-xs text-gray-500 border-b border-gray-800">
        No bookmaker tabs detected. Open a supported bookmaker site to start.
      </div>
    );
  }

  return (
    <div className="flex gap-2 px-4 py-2 border-b border-gray-800 flex-wrap">
      {bookmakers.map((bm) => (
        <div
          key={bm.tabId}
          className="flex items-center gap-1.5 text-xs text-gray-300"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${STATUS_COLORS[bm.status]}`} />
          <span>{BOOKMAKER_NAMES[bm.slug] ?? bm.slug}</span>
        </div>
      ))}
    </div>
  );
}
