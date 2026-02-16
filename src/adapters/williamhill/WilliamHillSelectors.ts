export const WILLIAMHILL_SELECTORS = {
  matchHeader: '.event-header, .sp-o-market, [class*="EventHeader"]',
  homeTeam: '.sp-o-market__title span:first-child, [class*="HomeTeam"], .team-home',
  awayTeam: '.sp-o-market__title span:last-child, [class*="AwayTeam"], .team-away',
  startTime: '.sp-o-market__clock, [class*="EventTime"], time',
  marketContainer: '.sp-o-market, .market-content, [class*="MarketGroup"]',
  marketTitle: '.sp-o-market__title, .market-header, [class*="MarketName"]',
  oddsButton: '.sp-o-market__selection, .bet-button, [class*="OddsButton"]',
  oddsValue: '.sp-o-market__selection__odds, .odds, [class*="PriceValue"]',
  outcomeName: '.sp-o-market__selection__name, .selection-name, [class*="SelectionName"]',
  league: '.sp-o-breadcrumb, .breadcrumb, [class*="Competition"]',
};
