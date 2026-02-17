export const PINNACLE_SELECTORS = {
  // Any of these present = page has scrapeable content
  matchHeader: '[data-test-id="moneyline"], [data-test-id="Default-Layout"]',
  // Market type containers (repeating per event on lobby, or single on match page)
  marketContainer:
    '[data-test-id="moneyline"], [data-test-id="over-under"], [data-test-id="handicap"]',
  // Fallback selectors — will be refined after DOM inspection
  marketTitle: "[data-test-id]",
  homeTeam: "span:first-child, [class*=\"team\"]:first-child",
  awayTeam: "span:last-child, [class*=\"team\"]:last-child",
  startTime: "time, [class*=\"time\"], [class*=\"date\"]",
  oddsButton: "button",
  oddsValue: "span",
  outcomeName: "span",
  league: "[class*=\"league\"], [class*=\"breadcrumb\"], nav span",
};
