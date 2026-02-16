export const BET365_SELECTORS = {
  matchHeader: '.rcl-ParticipantFixtureDetails, .cl-EnhancedDropDown, [class*="FixtureDetail"]',
  homeTeam: '.rcl-ParticipantFixtureDetails_TeamNames span:first-child, [class*="Team1"], [class*="HomeTeam"]',
  awayTeam: '.rcl-ParticipantFixtureDetails_TeamNames span:last-child, [class*="Team2"], [class*="AwayTeam"]',
  startTime: '.rcl-ParticipantFixtureDetails_BookCloses, [class*="HeaderTime"], [class*="EventTime"]',
  marketContainer: '.gl-MarketGroup, [class*="MarketGroup"], [class*="market-group"]',
  marketTitle: '.cm-MarketGroupButton_Text, [class*="MarketTitle"], [class*="market-title"]',
  oddsButton: '[class*="ParticipantOddsOnly"], [class*="OddsButton"], .sl-CouponParticipantOddsOnly',
  oddsValue: '[class*="Odds"], span',
  outcomeName: '[class*="ParticipantName"], [class*="SelectionName"]',
  league: '[class*="LeagueName"], .cl-EnhancedDropDown',
};
