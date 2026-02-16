import type { DecimalOdds, OddsFormat } from "../types.ts";

export function toAmerican(decimal: DecimalOdds): number {
  if (decimal.value >= 2.0) {
    return Math.round((decimal.value - 1) * 100);
  }
  return Math.round(-100 / (decimal.value - 1));
}

export function fromAmerican(american: number): DecimalOdds {
  if (american > 0) {
    return { value: american / 100 + 1 };
  }
  return { value: 100 / Math.abs(american) + 1 };
}

export function toFractional(decimal: DecimalOdds): string {
  const value = decimal.value - 1;
  const { num, den } = approximateFraction(value);
  return `${num}/${den}`;
}

export function fromFractional(fractional: string): DecimalOdds {
  const [num, den] = fractional.split("/").map(Number);
  if (!num || !den || den === 0) {
    return { value: 1 };
  }
  return { value: num / den + 1 };
}

export function formatOdds(odds: DecimalOdds, format: OddsFormat): string {
  switch (format) {
    case "decimal":
      return odds.value.toFixed(2);
    case "american": {
      const am = toAmerican(odds);
      return am > 0 ? `+${am}` : `${am}`;
    }
    case "fractional":
      return toFractional(odds);
  }
}

function approximateFraction(value: number): { num: number; den: number } {
  let bestNum = Math.round(value);
  let bestDen = 1;
  let bestError = Math.abs(value - bestNum);

  for (let d = 1; d <= 100; d++) {
    const n = Math.round(value * d);
    const error = Math.abs(value - n / d);
    if (error < bestError) {
      bestNum = n;
      bestDen = d;
      bestError = error;
      if (error < 0.001) break;
    }
  }

  return { num: bestNum, den: bestDen };
}
