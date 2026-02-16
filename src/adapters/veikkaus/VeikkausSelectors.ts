export const VEIKKAUS_SELECTORS = {
  matchHeader:
    '[data-test-id="event-header"], .event-card__header, [class*="EventHeader"], [class*="match-header"]',
  homeTeam:
    '[data-test-id="home-team"], .event-card__team--home, [class*="HomeTeam"], [class*="home-team"]',
  awayTeam:
    '[data-test-id="away-team"], .event-card__team--away, [class*="AwayTeam"], [class*="away-team"]',
  startTime:
    '[data-test-id="event-time"], .event-card__time, [class*="EventTime"], time',
  marketContainer:
    '[data-test-id="market-group"], .market-group, [class*="MarketGroup"], [class*="market-container"]',
  marketTitle:
    '[data-test-id="market-name"], .market-group__title, [class*="MarketTitle"], [class*="market-name"]',
  oddsButton:
    '[data-test-id="outcome-button"], .outcome-button, [class*="OddsButton"], button[class*="outcome"]',
  oddsValue: '[data-test-id="odds-value"], .outcome-button__odds, span',
  outcomeName:
    '[data-test-id="outcome-label"], .outcome-button__label, [class*="OutcomeName"]',
  league:
    '[data-test-id="league-name"], .breadcrumb__item, [class*="LeagueName"], [class*="tournament"]',
};
