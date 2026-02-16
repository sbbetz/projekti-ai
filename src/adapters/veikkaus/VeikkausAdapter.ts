import type { BookmakerAdapter, ScrapedEvent } from "../base/BookmakerAdapter.ts";
import type {
  BookmakerInfo,
  ScrapedMarket,
  ScrapedOutcome,
  Sport,
  MarketType,
} from "@domain/types.ts";
import { MarketType as MT } from "@domain/types.ts";
import { parseSport } from "./VeikkausParser.ts";

const TAG = "[ArbScout:Veikkaus]";
function dbg(...args: unknown[]) { console.log(TAG, ...args); }

export class VeikkausAdapter implements BookmakerAdapter {
  readonly info: BookmakerInfo = {
    slug: "veikkaus",
    displayName: "Veikkaus",
    baseUrl: "https://www.veikkaus.fi",
  };

  readonly urlPatterns = ["https://www.veikkaus.fi/*"];

  canScrape(document: Document, url: string): boolean {
    const hasButtons = document.querySelectorAll('button[class*="outcomeButton"]').length > 0;
    // Always return true on betting pages — SPA may not have rendered content yet.
    // MutationObserver will retry when content appears.
    const isBettingPage = /pitkaveto|vedonlyonti|sport/i.test(url);
    dbg("canScrape — outcomeButtons:", hasButtons, "isBettingPage:", isBettingPage);
    return hasButtons || isBettingPage;
  }

  scrapeAll(document: Document, url: string): ScrapedEvent[] {
    const sport = parseSport(url);

    // === Strategy 1: Old UI — bet-selection-button ===
    const betButtons = document.querySelectorAll('button.bet-selection-button');
    if (betButtons.length > 0) {
      dbg("Old UI detected — bet-selection-buttons:", betButtons.length);
      return this.scrapeOldUI(document, url, betButtons, sport);
    }

    // === Strategy 2: New UI — outcomeButton ===
    let allButtons = document.querySelectorAll('button[class*="outcomeButton"]');
    if (allButtons.length > 0) {
      dbg("New UI detected — outcomeButtons:", allButtons.length);
      return this.scrapeNewUI(document, url, allButtons, sport);
    }

    // === Strategy 3: Broad match fallback ===
    const candidates: Element[] = [];
    for (const el of document.querySelectorAll('button, a, [role="button"], td')) {
      const text = el.textContent?.trim() ?? "";
      // Must be a pure odds value, not mixed with other content
      if (text.length < 8 && /^\d+[.,]\d{2}$/.test(text)) {
        candidates.push(el);
      }
    }
    if (candidates.length > 0) {
      dbg("Broad match candidates:", candidates.length);
      return this.scrapeOldUI(document, url, candidates as unknown as NodeListOf<Element>, sport);
    }

    dumpDomForDiscovery(document);
    return [];
  }

  private scrapeOldUI(
    document: Document, url: string,
    oddsButtons: NodeListOf<Element> | ArrayLike<Element>,
    sport: import("@domain/types.ts").Sport | null
  ): ScrapedEvent[] {
    const events: ScrapedEvent[] = [];

    // Group buttons by their market container (parent with "selection-buttons" class)
    const marketMap = new Map<Element, Element[]>();
    for (const btn of oddsButtons) {
      // Direct parent is usually div.selection-buttons
      const container = findAncestor(btn, "selection-button")
        ?? btn.parentElement;
      if (!container) continue;
      if (!marketMap.has(container)) marketMap.set(container, []);
      marketMap.get(container)!.push(btn);
    }
    dbg("Old UI — market containers:", marketMap.size,
      "sizes:", [...marketMap.values()].map(v => v.length));

    // For each market container, find the event row by walking up until we find
    // an ancestor whose text includes team-name-like content (not just odds)
    for (const [mc, btns] of marketMap) {
      // Extract odds from this market
      const outcomes: ScrapedOutcome[] = [];
      for (const btn of btns) {
        const text = btn.textContent?.trim() ?? "";
        const oddsText = text.replace(",", ".");
        const oddsValue = parseFloat(oddsText);
        if (!isNaN(oddsValue) && oddsValue > 1.0) {
          // Position-based labels for now
          const idx = outcomes.length;
          const posName = idx === 0 ? "1" : idx === 1 ? "X" : "2";
          outcomes.push({ name: posName, odds: { value: oddsValue } });
        }
      }
      if (outcomes.length < 2) continue;

      const marketType = inferMarketType(outcomes);
      if (!marketType) continue;

      // Walk up from market container to find the event row that includes team names
      const teamNames = findTeamNamesAbove(mc);

      // Debug first few
      if (events.length < 3) {
        dbg(`Old UI event — teams: ${teamNames?.home} vs ${teamNames?.away}`,
          "odds:", outcomes.map(o => `${o.name}@${o.odds.value}`));
      }

      if (!teamNames) continue;

      events.push({
        eventInfo: {
          homeTeam: teamNames.home,
          awayTeam: teamNames.away,
          startTime: null,
          league: null,
        },
        sport,
        markets: [{
          id: `veikkaus_${hashString(outcomes.map(o => o.name + o.odds.value).join("|"))}`,
          marketType,
          outcomes,
          scrapedAt: Date.now(),
          bookmakerSlug: "veikkaus",
          bookmakerEventUrl: url,
        }],
      });
    }

    dbg("Old UI — events:", events.length);
    if (events.length > 0) {
      dbg("  first:", events[0].eventInfo.homeTeam, "vs", events[0].eventInfo.awayTeam,
        "outcomes:", events[0].markets[0]?.outcomes.map(o => `${o.name}@${o.odds.value}`));
    }
    return events;
  }

  private scrapeNewUI(
    document: Document, url: string,
    allButtons: NodeListOf<Element>,
    sport: import("@domain/types.ts").Sport | null
  ): ScrapedEvent[] {
    const events: ScrapedEvent[] = [];

    // Group buttons by marketOutcomes (3 levels up)
    const marketMap = new Map<Element, Element[]>();
    for (const btn of allButtons) {
      const marketOutcomes = btn.parentElement?.parentElement?.parentElement;
      if (!marketOutcomes) continue;
      if (!marketMap.has(marketOutcomes)) marketMap.set(marketOutcomes, []);
      marketMap.get(marketOutcomes)!.push(btn);
    }

    // Group by event (bannerItem ancestor)
    const eventMap = new Map<Element, Element[]>();
    for (const mc of marketMap.keys()) {
      const eventEl = findAncestor(mc, "bannerItem")
        ?? mc.parentElement?.parentElement?.parentElement;
      if (!eventEl) continue;
      if (!eventMap.has(eventEl)) eventMap.set(eventEl, []);
      eventMap.get(eventEl)!.push(mc);
    }

    for (const [eventEl, marketContainers] of eventMap) {
      const markets: ScrapedMarket[] = [];
      for (const mc of marketContainers) {
        const btns = marketMap.get(mc) ?? [];
        const outcomes = extractOutcomes(btns);
        if (outcomes.length < 2) continue;
        const marketType = inferMarketType(outcomes);
        if (!marketType) continue;
        markets.push({
          id: `veikkaus_${hashString(outcomes.map(o => o.name + o.odds.value).join("|"))}`,
          marketType, outcomes,
          scrapedAt: Date.now(),
          bookmakerSlug: "veikkaus",
          bookmakerEventUrl: url,
        });
      }
      if (markets.length === 0) continue;

      const teamNames = extractTeamNamesFromEvent(eventEl, allButtons)
        ?? extractTeamNames(markets[0]);
      if (!teamNames) continue;

      events.push({
        eventInfo: {
          homeTeam: teamNames.home,
          awayTeam: teamNames.away,
          startTime: null,
          league: null,
        },
        sport,
        markets,
      });
    }

    dbg("New UI — events:", events.length);
    return events;
  }

  // Legacy single-event flow (fallback)
  scrape(_document: Document, _url: string): ScrapedMarket[] {
    return [];
  }

  detectSport(_document: Document, url: string): Sport | null {
    return parseSport(url);
  }

  extractEventInfo(_document: Document, _url: string) {
    return null;
  }

  getObservationTargets(document: Document): Node[] {
    const main =
      document.querySelector('[id*="content"]') ??
      document.querySelector("main") ??
      document.body;
    return [main];
  }
}

/**
 * Extract outcomes from a list of Veikkaus outcome elements.
 * Handles multiple UI variants:
 *   New UI: <button class="outcomeButton"> → <span outcomeDescription>Label</span> + odds text
 *   Old UI: Unknown — tries heuristic extraction
 */
function extractOutcomes(buttons: Element[]): ScrapedOutcome[] {
  const outcomes: ScrapedOutcome[] = [];

  for (const btn of buttons) {
    // Strategy 1: New UI with outcomeDescription class
    let labelEl = btn.querySelector('[class*="outcomeDescription"], [class*="outcomeName"], [class*="label"]');
    let name = labelEl?.textContent?.trim() ?? "";

    const fullText = btn.textContent?.trim() ?? "";

    if (name) {
      // Get odds: full button text minus the label
      let oddsText = fullText.replace(name, "").trim();
      oddsText = oddsText.replace(",", ".");
      const oddsValue = parseFloat(oddsText);
      if (!isNaN(oddsValue) && oddsValue > 1.0) {
        outcomes.push({ name, odds: { value: oddsValue } });
        continue;
      }
    }

    // Strategy 2: Element has two child spans — first is label, second is odds
    const spans = btn.querySelectorAll("span");
    if (spans.length >= 2) {
      const first = spans[0].textContent?.trim() ?? "";
      const last = spans[spans.length - 1].textContent?.trim() ?? "";
      const oddsVal = parseFloat(last.replace(",", "."));
      if (first && !isNaN(oddsVal) && oddsVal > 1.0) {
        outcomes.push({ name: first, odds: { value: oddsVal } });
        continue;
      }
    }

    // Strategy 3: Single text like "Team Name1,92" — split on last number
    const match = fullText.match(/^(.+?)(\d+[.,]\d{2})$/);
    if (match) {
      const n = match[1].trim();
      const oddsVal = parseFloat(match[2].replace(",", "."));
      if (n && !isNaN(oddsVal) && oddsVal > 1.0) {
        outcomes.push({ name: n, odds: { value: oddsVal } });
        continue;
      }
    }

    // Strategy 4: Pure odds text (label might be in a sibling)
    let oddsOnly = fullText.replace(",", ".");
    const oddsNum = parseFloat(oddsOnly);
    if (!isNaN(oddsNum) && oddsNum > 1.0 && fullText.length < 8) {
      // Try to get label from a sibling or parent text
      const sibLabel = btn.previousElementSibling?.textContent?.trim()
        ?? btn.parentElement?.querySelector('[class*="name"], [class*="team"], [class*="label"]')?.textContent?.trim()
        ?? "";
      if (sibLabel) {
        outcomes.push({ name: sibLabel, odds: { value: oddsNum } });
        continue;
      }
      // Use position-based name (1, X, 2)
      const idx = outcomes.length;
      const posName = idx === 0 ? "1" : idx === 1 ? "X" : "2";
      outcomes.push({ name: posName, odds: { value: oddsNum } });
    }
  }

  return outcomes;
}

/**
 * Infer market type from outcome names.
 * 1X2: 3 outcomes where middle is Draw/X/Tasapeli
 * Over/Under: 2 outcomes with Yli/Alle or Over/Under
 * Otherwise: MatchWinner for 2 outcomes (head-to-head)
 */
function inferMarketType(outcomes: ScrapedOutcome[]): MarketType | null {
  const names = outcomes.map(o => o.name.toLowerCase());

  if (outcomes.length === 3) {
    // Check if middle outcome is a draw
    const mid = names[1];
    if (mid === "x" || mid === "tasapeli" || mid === "draw" || mid.includes("tasapeli")) {
      return MT.MatchWinner;
    }
    // 3 outcomes = likely 1X2 even without explicit draw label
    return MT.MatchWinner;
  }

  if (outcomes.length === 2) {
    const joined = names.join(" ");
    if (/yli|alle|over|under/i.test(joined)) return MT.OverUnder;
    if (/kyllä|ei|yes|no/i.test(joined)) return MT.BothTeamsToScore;
    // Default 2-way: match winner (head-to-head)
    return MT.MatchWinner;
  }

  return null;
}

/**
 * Walk up from market container to find event row with team names.
 * The old Veikkaus UI has team names in a sibling or ancestor element,
 * not inside the odds container.
 */
function findTeamNamesAbove(
  marketContainer: Element
): { home: string; away: string } | null {
  const NON_TEAM = /^(\d+[.,]\d{2,}|\d{1,2}\.\d{1,2}\.\d{2,4}|\d{1,2}:\d{2}|[1X2]|1X|X2|12|yli|alle|over|under|kyllä|ei|yes|no|\d+|vs\.?|—|\/|pitkäveto|kerroin|tilastot|alikohteet|\+\d+|valitse|ma|ti|ke|to|pe|la|su|mon|tue|wed|thu|fri|sat|sun|tänään|huomenna|today|tomorrow)$/i;

  // Walk up through ancestors, checking each level for team names
  let cur = marketContainer.parentElement;
  for (let level = 0; level < 8 && cur; level++) {
    // Collect text from elements that are NOT inside a selection-buttons container
    const texts: string[] = [];
    collectNonOddsText(cur, texts, NON_TEAM);

    // Look for "Home - Away" pattern in collected texts
    for (const t of texts) {
      const m = t.match(/^(.{2,}?)\s*[-–—]\s*(.{2,})$/);
      if (m) return { home: m[1].trim(), away: m[2].trim() };
    }

    // If we found at least 2 team-name-like texts, use them
    const teamTexts = texts.filter(t =>
      t.length >= 2 && t.length < 40
      && /[a-zA-ZäöåÄÖÅ]/.test(t) // must contain letters
      && !NON_TEAM.test(t)
    );
    if (teamTexts.length >= 2) {
      return { home: teamTexts[0], away: teamTexts[1] };
    }

    cur = cur.parentElement;
  }

  return null;
}

/**
 * Collect text from an element tree, skipping odds button containers.
 */
function collectNonOddsText(el: Element, texts: string[], nonTeam: RegExp): void {
  const cls = el.className?.toString() ?? "";
  // Skip odds containers
  if (cls.includes("selection-button") || cls.includes("bet-selection")) return;

  // If leaf element with text, collect it
  if (el.children.length === 0) {
    const t = el.textContent?.trim() ?? "";
    if (t.length >= 2 && !nonTeam.test(t) && !/^\d+[.,]\d+$/.test(t)) {
      texts.push(t);
    }
    return;
  }

  // Recurse into children
  for (const child of el.children) {
    collectNonOddsText(child, texts, nonTeam);
  }
}

/**
 * Extract team names from the event container element (new UI).
 */
function extractTeamNamesFromEvent(
  eventEl: Element,
  _oddsButtons: ArrayLike<Element>
): { home: string; away: string } | null {
  const NON_TEAM = /^(\d+[.,]\d{2}|\d{1,2}\.\d{1,2}\.\d{2,4}|\d{1,2}:\d{2}|[1X2]|1X|X2|12|yli|alle|over|under|kyllä|ei|yes|no|\d+|vs\.?|—|-|\/|pitkäveto|kerroin|tilastot|alikohteet|\+\d+|ma|ti|ke|to|pe|la|su|mon|tue|wed|thu|fri|sat|sun|tänään|huomenna|today|tomorrow)$/i;

  const texts: string[] = [];
  collectNonOddsText(eventEl, texts, NON_TEAM);

  for (const t of texts) {
    const m = t.match(/^(.{2,}?)\s*[-–—]\s*(.{2,})$/);
    if (m) return { home: m[1].trim(), away: m[2].trim() };
  }

  if (texts.length >= 2) {
    return { home: texts[0], away: texts[1] };
  }

  return null;
}

/**
 * Extract team names from a market's outcomes (fallback).
 * For 1X2: outcome[0] = home, outcome[2] = away
 * For 2-way: outcome[0] = home, outcome[1] = away
 */
function extractTeamNames(
  market: ScrapedMarket
): { home: string; away: string } | null {
  const outcomes = market.outcomes;
  // Only use if names look like real team names (not "1", "X", "2")
  const hasRealNames = outcomes.some(o => o.name.length > 2 && !/^\d/.test(o.name));
  if (!hasRealNames) return null;

  if (outcomes.length === 3) {
    return { home: outcomes[0].name, away: outcomes[2].name };
  }
  if (outcomes.length === 2) {
    return { home: outcomes[0].name, away: outcomes[1].name };
  }
  return null;
}

/**
 * Walk up the DOM to find an ancestor whose class contains the given prefix.
 */
function findAncestor(el: Element, classPrefix: string): Element | null {
  let current = el.parentElement;
  for (let i = 0; i < 8 && current; i++) {
    const cls = current.className?.toString() ?? "";
    if (cls.includes(classPrefix)) return current;
    current = current.parentElement;
  }
  return null;
}

/**
 * Dump DOM structure when no known selectors match.
 * Uses console.warn for visibility. Traces ancestor chains for odds elements.
 */
function dumpDomForDiscovery(document: Document): void {
  const w = (...args: unknown[]) => console.warn("[ArbScout:Veikkaus] DOM DUMP —", ...args);

  w("========== STARTING DOM DUMP ==========");
  w("Total elements:", document.querySelectorAll("*").length);
  w("Buttons:", document.querySelectorAll("button").length);
  w("Links:", document.querySelectorAll("a").length);
  w("Tables:", document.querySelectorAll("table").length);
  w("TDs:", document.querySelectorAll("td").length);

  // 1. Find ALL elements with odds-like text (broader search)
  const oddsEls: { el: Element; text: string; own: boolean }[] = [];
  for (const el of document.querySelectorAll("*")) {
    const text = el.textContent?.trim() ?? "";
    // Check if this element's OWN text (not children) contains odds
    const childTexts = Array.from(el.children).map(c => c.textContent ?? "").join("");
    const ownText = text.replace(childTexts, "").trim();

    if (ownText.length > 0 && ownText.length < 10 && /^[1-9]\d?[.,]\d{2}$/.test(ownText)) {
      oddsEls.push({ el, text: ownText, own: true });
    } else if (text.length < 10 && /^[1-9]\d?[.,]\d{2}$/.test(text) && el.children.length === 0) {
      oddsEls.push({ el, text, own: false });
    }
  }
  w("Elements with odds-like own text:", oddsEls.length);

  // 2. For first 5 odds elements, trace full ancestor chain
  for (const { el, text } of oddsEls.slice(0, 5)) {
    const chain: string[] = [];
    let cur: Element | null = el;
    for (let i = 0; i < 12 && cur; i++) {
      const tag = cur.tagName.toLowerCase();
      const cls = (cur.className?.toString() ?? "").slice(0, 80);
      const id = cur.id ? `#${cur.id}` : "";
      const role = cur.getAttribute("role") ?? "";
      const txt = (cur.textContent ?? "").slice(0, 50).replace(/\n/g, " ");
      chain.push(`${tag}${id}${role ? `[role=${role}]` : ""} class="${cls}" text="${txt}"`);
      cur = cur.parentElement;
    }
    w(`ODDS "${text}" ancestor chain:`, chain);
  }

  // 3. Buttons with odds-like content (any button containing a number)
  const btnsWithOdds: string[] = [];
  for (const btn of document.querySelectorAll("button")) {
    const text = btn.textContent?.trim() ?? "";
    if (/\d[.,]\d{2}/.test(text) && text.length < 60) {
      const cls = btn.className.toString().slice(0, 80);
      btnsWithOdds.push(`<button class="${cls}">${text.slice(0, 50)}`);
    }
  }
  w("Buttons with odds:", btnsWithOdds.length, btnsWithOdds.slice(0, 10));

  // 4. Clickable non-button elements with odds
  const clickableOdds: string[] = [];
  for (const el of document.querySelectorAll('a, [role="button"], [onclick], [tabindex]')) {
    const text = el.textContent?.trim() ?? "";
    if (/\d[.,]\d{2}/.test(text) && text.length < 60) {
      const tag = el.tagName.toLowerCase();
      const cls = (el.className?.toString() ?? "").slice(0, 80);
      clickableOdds.push(`<${tag} class="${cls}">${text.slice(0, 50)}`);
    }
  }
  w("Clickable elements with odds:", clickableOdds.length, clickableOdds.slice(0, 10));

  // 5. Table cells with odds
  const tdsWithOdds: string[] = [];
  for (const td of document.querySelectorAll("td, th")) {
    const text = td.textContent?.trim() ?? "";
    if (/^[1-9]\d?[.,]\d{2}$/.test(text)) {
      const cls = (td.className?.toString() ?? "").slice(0, 60);
      const trCls = (td.parentElement?.className?.toString() ?? "").slice(0, 60);
      tdsWithOdds.push(`<td class="${cls}">${text} | row class="${trCls}"`);
    }
  }
  w("Table cells with odds:", tdsWithOdds.length, tdsWithOdds.slice(0, 10));

  // 6. Data attributes
  const dataAttrs = new Map<string, number>();
  for (const el of document.querySelectorAll("*")) {
    for (const attr of el.attributes) {
      if (attr.name.startsWith("data-")) {
        dataAttrs.set(attr.name, (dataAttrs.get(attr.name) ?? 0) + 1);
      }
    }
    if (dataAttrs.size > 100) break; // Limit scan
  }
  const sorted = [...dataAttrs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
  w("Data attributes:", sorted.map(([k, v]) => `${k}(×${v})`));

  // 7. Class patterns related to betting
  const keywords = ["odds", "kerroin", "coefficient", "outcome", "market", "event", "match",
    "team", "joukkue", "bet", "row", "cell", "selection", "pick", "kohde", "peli", "rivi"];
  for (const kw of keywords) {
    const sel = `[class*="${kw}"]`;
    const count = document.querySelectorAll(sel).length;
    if (count > 0) {
      const samples = Array.from(document.querySelectorAll(sel)).slice(0, 3).map(el =>
        `<${el.tagName.toLowerCase()} class="${el.className.toString().slice(0, 80)}">${(el.textContent ?? "").slice(0, 40)}`
      );
      w(`"${kw}" in class: ${count} elements`, samples);
    }
  }

  // 8. Top-level page structure
  const body = document.body;
  if (body) {
    const topLevel = Array.from(body.children).slice(0, 10).map(el => {
      const tag = el.tagName.toLowerCase();
      const cls = (el.className?.toString() ?? "").slice(0, 60);
      const id = el.id ? `#${el.id}` : "";
      const childCount = el.children.length;
      return `<${tag}${id} class="${cls}" children=${childCount}>`;
    });
    w("Body children:", topLevel);
  }

  w("========== END DOM DUMP ==========");
}

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}
