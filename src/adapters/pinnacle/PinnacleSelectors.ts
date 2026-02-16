export const PINNACLE_SELECTORS = {
  matchHeader: '[data-test-id="Event-Header"], .event-header, .matchup',
  homeTeam: '[data-test-id="team-name-home"], .team-name:first-child, .matchup-team:first-child',
  awayTeam: '[data-test-id="team-name-away"], .team-name:last-child, .matchup-team:last-child',
  startTime: '[data-test-id="event-start-time"], .event-time, time',
  marketContainer: '[data-test-id="Market"], .market, .market-group',
  marketTitle: '[data-test-id="market-title"], .market-title, .market-name',
  oddsButton: '[data-test-id="odd"], .market-btn, button[class*="odd"]',
  oddsValue: "span",
  outcomeName: '[data-test-id="outcome-name"], .outcome-name, .selection-name',
  league: '.league-name, .breadcrumb, [data-test-id="league"]',
};
