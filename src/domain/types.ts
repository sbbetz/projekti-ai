export const Sport = {
  Football: "football",
  Tennis: "tennis",
  Basketball: "basketball",
  IceHockey: "ice_hockey",
  Baseball: "baseball",
} as const;
export type Sport = (typeof Sport)[keyof typeof Sport];

export const MarketType = {
  MatchWinner: "match_winner",
  OverUnder: "over_under",
  BothTeamsToScore: "btts",
  DoubleChance: "double_chance",
  AsianHandicap: "asian_handicap",
} as const;
export type MarketType = (typeof MarketType)[keyof typeof MarketType];

export const OddsFormat = {
  Decimal: "decimal",
  American: "american",
  Fractional: "fractional",
} as const;
export type OddsFormat = (typeof OddsFormat)[keyof typeof OddsFormat];

export const BookmakerStatus = {
  Active: "active",
  Idle: "idle",
  Error: "error",
  Disconnected: "disconnected",
} as const;
export type BookmakerStatus = (typeof BookmakerStatus)[keyof typeof BookmakerStatus];

/** Always stored internally as decimal odds (e.g. 2.10) */
export interface DecimalOdds {
  readonly value: number;
}

export interface StakeDistribution {
  readonly stakes: ReadonlyArray<{
    readonly outcomeIndex: number;
    readonly outcomeName: string;
    readonly bookmakerSlug: string;
    readonly odds: DecimalOdds;
    readonly stake: number;
    readonly potentialPayout: number;
  }>;
  readonly totalStake: number;
  readonly guaranteedPayout: number;
  readonly profit: number;
  readonly roiPercent: number;
}

export interface BookmakerInfo {
  readonly slug: string;
  readonly displayName: string;
  readonly baseUrl: string;
}

export interface ScrapedOutcome {
  readonly name: string;
  readonly odds: DecimalOdds;
}

export interface ScrapedMarket {
  readonly id: string;
  readonly marketType: MarketType;
  readonly outcomes: ReadonlyArray<ScrapedOutcome>;
  readonly scrapedAt: number;
  readonly bookmakerSlug: string;
  readonly bookmakerEventUrl: string;
}

export interface SportEvent {
  readonly id: string;
  readonly sport: Sport;
  readonly homeTeam: string;
  readonly awayTeam: string;
  readonly startTime: number;
  readonly league?: string;
  readonly sourceEvents: ReadonlyArray<{
    bookmakerSlug: string;
    rawHomeTeam: string;
    rawAwayTeam: string;
    eventUrl: string;
  }>;
}

export interface MarketAcrossBookmakers {
  readonly event: SportEvent;
  readonly marketType: MarketType;
  readonly entriesByOutcome: ReadonlyMap<
    number,
    ReadonlyArray<{
      bookmakerSlug: string;
      odds: DecimalOdds;
      scrapedAt: number;
      eventUrl: string;
    }>
  >;
}

export interface ArbitrageOpportunity {
  readonly id: string;
  readonly event: SportEvent;
  readonly marketType: MarketType;
  readonly bestOdds: ReadonlyArray<{
    outcomeIndex: number;
    outcomeName: string;
    bookmakerSlug: string;
    odds: DecimalOdds;
    eventUrl: string;
  }>;
  readonly impliedProbabilitySum: number;
  readonly marginPercent: number;
  readonly isArbitrage: boolean;
  readonly roiPercent: number;
  readonly detectedAt: number;
  readonly stakeDistribution?: StakeDistribution;
}

export interface UserSettings {
  totalStake: number;
  currency: string;
  oddsFormat: OddsFormat;
  minRoiPercent: number;
  refreshIntervalMs: number;
  enableNotifications: boolean;
  enabledBookmakers: string[];
}

export const DEFAULT_SETTINGS: UserSettings = {
  totalStake: 100,
  currency: "EUR",
  oddsFormat: OddsFormat.Decimal,
  minRoiPercent: 0.5,
  refreshIntervalMs: 10_000,
  enableNotifications: true,
  enabledBookmakers: ["bet365", "pinnacle", "unibet", "williamhill", "veikkaus"],
};
