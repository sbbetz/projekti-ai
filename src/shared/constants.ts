export const POPUP_PORT_NAME = "popup";
export const STALE_ODDS_ALARM = "stale-odds-check";
export const STALE_ODDS_MAX_AGE_MS = 180_000; // 3 minutes

// Stealth: randomized debounce range for MutationObserver callbacks
export const MUTATION_DEBOUNCE_MIN_MS = 800;
export const MUTATION_DEBOUNCE_MAX_MS = 2500;

// Stealth: random delay before first scrape after page load
export const INIT_DELAY_MIN_MS = 2000;
export const INIT_DELAY_MAX_MS = 5000;
