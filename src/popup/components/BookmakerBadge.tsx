const BOOKMAKER_COLORS: Record<string, string> = {
  pinnacle: "bg-blue-900 text-blue-300",
  bet365: "bg-green-900 text-green-300",
  unibet: "bg-emerald-900 text-emerald-300",
  williamhill: "bg-indigo-900 text-indigo-300",
};

const BOOKMAKER_NAMES: Record<string, string> = {
  pinnacle: "Pinnacle",
  bet365: "Bet365",
  unibet: "Unibet",
  williamhill: "W. Hill",
};

interface BookmakerBadgeProps {
  slug: string;
}

export function BookmakerBadge({ slug }: BookmakerBadgeProps) {
  const colors = BOOKMAKER_COLORS[slug] ?? "bg-gray-800 text-gray-300";
  const name = BOOKMAKER_NAMES[slug] ?? slug;

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${colors}`}
    >
      {name}
    </span>
  );
}
