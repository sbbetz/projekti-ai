export function EmptyState() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="w-16 h-16 rounded-full bg-gray-800 flex items-center justify-center mb-4">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-gray-500"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      </div>
      <p className="text-sm font-medium text-gray-300 mb-1">
        No arbitrage opportunities found
      </p>
      <p className="text-xs text-gray-500 max-w-[280px]">
        Open the same match on multiple bookmaker sites. ArbScout will
        automatically compare odds and detect arbitrage.
      </p>
      <div className="mt-4 text-xs text-gray-600">
        <p className="font-medium mb-1">Supported bookmakers:</p>
        <p>Pinnacle, Bet365, Unibet, William Hill</p>
      </div>
    </div>
  );
}
