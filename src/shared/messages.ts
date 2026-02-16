import type {
  ArbitrageOpportunity,
  BookmakerStatus,
  ScrapedMarket,
  Sport,
  UserSettings,
} from "@domain/types.ts";

// Content Script -> Background
export interface OddsScrapedMessage {
  type: "ODDS_SCRAPED";
  payload: {
    bookmakerSlug: string;
    markets: ScrapedMarket[];
    eventInfo: {
      homeTeam: string;
      awayTeam: string;
      startTime: number | null;
      league: string | null;
      sport: Sport | null;
    };
    pageUrl: string;
    timestamp: number;
  };
}

export interface ContentScriptReadyMessage {
  type: "CONTENT_SCRIPT_READY";
  payload: {
    bookmakerSlug: string;
    pageUrl: string;
  };
}

export interface ScrapingErrorMessage {
  type: "SCRAPING_ERROR";
  payload: {
    bookmakerSlug: string;
    error: string;
    pageUrl: string;
  };
}

// Background -> Content Script
export interface RequestScrapeMessage {
  type: "REQUEST_SCRAPE";
}

export interface UpdateSettingsMessage {
  type: "UPDATE_SETTINGS";
  payload: UserSettings;
}

// Popup <-> Background
export interface GetArbitrageOpportunitiesMessage {
  type: "GET_ARBITRAGE_OPPORTUNITIES";
}

export interface ArbitrageOpportunitiesResponseMessage {
  type: "ARBITRAGE_OPPORTUNITIES_RESPONSE";
  payload: {
    opportunities: ArbitrageOpportunity[];
    activeBookmakers: Array<{
      slug: string;
      status: BookmakerStatus;
      tabId: number;
      lastScrapedAt: number | null;
    }>;
  };
}

export interface GetSettingsMessage {
  type: "GET_SETTINGS";
}

export interface SettingsResponseMessage {
  type: "SETTINGS_RESPONSE";
  payload: UserSettings;
}

export interface SaveSettingsMessage {
  type: "SAVE_SETTINGS";
  payload: UserSettings;
}

export interface CalculateStakesMessage {
  type: "CALCULATE_STAKES";
  payload: {
    opportunityId: string;
    totalStake: number;
  };
}

export type ExtensionMessage =
  | OddsScrapedMessage
  | ContentScriptReadyMessage
  | ScrapingErrorMessage
  | RequestScrapeMessage
  | UpdateSettingsMessage
  | GetArbitrageOpportunitiesMessage
  | ArbitrageOpportunitiesResponseMessage
  | GetSettingsMessage
  | SettingsResponseMessage
  | SaveSettingsMessage
  | CalculateStakesMessage;
