import type { BookmakerAdapter } from "./base/BookmakerAdapter.ts";
import { PinnacleAdapter } from "./pinnacle/PinnacleAdapter.ts";
import { Bet365Adapter } from "./bet365/Bet365Adapter.ts";
import { UnibetAdapter } from "./unibet/UnibetAdapter.ts";
import { WilliamHillAdapter } from "./williamhill/WilliamHillAdapter.ts";

const ALL_ADAPTERS: BookmakerAdapter[] = [
  new PinnacleAdapter(),
  new Bet365Adapter(),
  new UnibetAdapter(),
  new WilliamHillAdapter(),
];

export function resolveAdapter(url: string): BookmakerAdapter | null {
  for (const adapter of ALL_ADAPTERS) {
    for (const pattern of adapter.urlPatterns) {
      if (matchUrlPattern(pattern, url)) {
        return adapter;
      }
    }
  }
  return null;
}

function matchUrlPattern(pattern: string, url: string): boolean {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`).test(url);
}
