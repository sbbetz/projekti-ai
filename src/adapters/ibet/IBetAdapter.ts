import type { BookmakerAdapter, ScrapedEvent } from "../base/BookmakerAdapter.ts";
import type {
  BookmakerInfo,
  ScrapedMarket,
  ScrapedOutcome,
  Sport,
} from "@domain/types.ts";
import { MarketType as MT } from "@domain/types.ts";
import { parseSport } from "./IBetParser.ts";

const TAG = "[ArbScout:iBet]";
function dbg(...args: unknown[]) { console.log(TAG, ...args); }

export class IBetAdapter implements BookmakerAdapter {
  readonly info: BookmakerInfo = {
    slug: "ibet",
    displayName: "iBet",
    baseUrl: "https://www.ibet.com",
  };

  readonly urlPatterns = [
    "https://www.ibet.com/*",
    "https://*.ibetplayground.net/*",
  ];

  canScrape(document: Document, url: string): boolean {
    // The actual sportsbook content lives inside the ibetplayground.net iframe.
    // The ibet.com parent page is just a shell — skip it to avoid noisy DOM dumps.
    if (/ibetplayground\.net/i.test(url)) {
      dbg("canScrape — iframe url:", url.slice(0, 80), "→ true");
      return true;
    }
    // On ibet.com parent, only scrape if OBG elements exist directly (unlikely)
    if (/sportsbook/i.test(url)) {
      const hasOBG = document.querySelector(
        'obg-event-row-container, obg-sportsbook-card-container, span.obg-numeric-change-container-odds-value'
      ) !== null;
      dbg("canScrape — parent url:", url.slice(0, 80), "hasOBG:", hasOBG);
      return hasOBG;
    }
    return false;
  }

  scrapeAll(document: Document, url: string): ScrapedEvent[] {
    const sport = parseSport(url);
    const ODDS_RE = /^\d+[.,]\d{2}$/;

    // === Strategy 1: OBG web components (iBet's sportsbook widget) ===
    const obgEvents = this.scrapeOBG(document, url, sport);
    if (obgEvents.length > 0) return obgEvents;

    // === Strategy 2: Common betting site selectors ===
    const selectors = [
      'button[class*="odds"]',
      'button[class*="outcome"]',
      'button[class*="selection"]',
      '[class*="odds-button"]',
      '[class*="price"]',
      '[data-testid*="odds"]',
      '[data-testid*="outcome"]',
    ];

    for (const sel of selectors) {
      const all = document.querySelectorAll(sel);
      const oddsOnly = Array.from(all).filter(el => {
        const t = el.textContent?.trim() ?? "";
        return ODDS_RE.test(t);
      });
      if (oddsOnly.length >= 3) {
        dbg("Found odds buttons with selector:", sel, "count:", oddsOnly.length);
        return this.scrapeGeneric(document, url, oddsOnly, sport);
      }
    }

    // === Strategy 3: Leaf elements with pure odds text ===
    const candidates: Element[] = [];
    for (const el of document.querySelectorAll('button, a, [role="button"], span, div')) {
      const text = el.textContent?.trim() ?? "";
      if (text.length < 8 && ODDS_RE.test(text) && el.children.length === 0) {
        candidates.push(el);
      }
    }
    if (candidates.length >= 3) {
      dbg("Found odds candidates:", candidates.length);
      return this.scrapeGeneric(document, url, candidates, sport);
    }

    // No selectors matched — dump DOM for discovery
    dumpDomForDiscovery(document);
    return [];
  }

  /**
   * OBG-specific scraping: uses the web component structure directly.
   * Desktop layout: each event card has multiple market sections (1X2, O/U, etc.)
   * Mobile layout: simpler, usually one market section per card.
   */
  private scrapeOBG(document: Document, url: string, sport: Sport | null): ScrapedEvent[] {
    // Find all odds elements using OBG-specific class
    const oddsEls = Array.from(
      document.querySelectorAll('span.obg-numeric-change-container-odds-value')
    ).filter(el => {
      const t = el.textContent?.trim() ?? "";
      return /^\d+[.,]\d{2}$/.test(t);
    });

    if (oddsEls.length === 0) {
      dbg("OBG: no obg-numeric-change-container-odds-value elements found");
      return [];
    }
    dbg("OBG: found", oddsEls.length, "odds elements");

    // Find event containers: obg-event-row-container, obg-sportsbook-card, or similar
    const eventContainerTags = [
      'obg-event-row-container',
      'obg-sportsbook-card-container',
      'obg-sportsbook-card',
    ];
    let eventContainers: Element[] = [];
    for (const tag of eventContainerTags) {
      eventContainers = Array.from(document.querySelectorAll(tag));
      if (eventContainers.length > 0) {
        dbg("OBG: using event container tag:", tag, "count:", eventContainers.length);
        break;
      }
    }

    // Fallback: find event containers by walking up from odds elements
    if (eventContainers.length === 0) {
      const containerSet = new Set<Element>();
      for (const el of oddsEls) {
        const container = findOBGEventContainer(el);
        if (container) containerSet.add(container);
      }
      eventContainers = Array.from(containerSet);
      dbg("OBG: found event containers via walk-up:", eventContainers.length);
    }

    if (eventContainers.length === 0) return [];

    const events: ScrapedEvent[] = [];

    for (const ec of eventContainers) {
      // Find odds within this event container
      const containerOdds = oddsEls.filter(el => ec.contains(el));
      if (containerOdds.length < 2) continue;

      // Group odds by their nearest market section within the event
      // OBG uses <section> elements or obg-selections-group to separate markets
      const marketGroups = groupOddsByMarketSection(containerOdds, ec);

      dbg("OBG event: odds:", containerOdds.length,
        "groups:", marketGroups.map(g => g.length));

      // Extract team names from INSIDE the event container (desktop layout)
      // Team names are in the event row but outside the odds sections
      const teamNames = findTeamNamesInside(ec);

      if (!teamNames) {
        if (events.length < 3) dbg("OBG: skipping event — no team names");
        continue;
      }

      const markets: ScrapedMarket[] = [];
      for (const group of marketGroups) {
        const outcomes: ScrapedOutcome[] = [];
        for (const el of group) {
          const text = el.textContent?.trim() ?? "";
          const val = parseFloat(text.replace(",", "."));
          if (!isNaN(val) && val > 1.0) {
            const idx = outcomes.length;
            const posName = group.length === 3
              ? (idx === 0 ? "1" : idx === 1 ? "X" : "2")
              : (idx === 0 ? "1" : "2");
            outcomes.push({ name: posName, odds: { value: val } });
          }
        }
        if (outcomes.length < 2) continue;

        // 3 outcomes = 1X2, 2 outcomes = O/U or head-to-head
        const marketType = outcomes.length === 3 ? MT.MatchWinner : MT.OverUnder;

        markets.push({
          id: `ibet_${hashString(teamNames.home + teamNames.away + outcomes.map(o => o.odds.value).join(","))}`,
          marketType,
          outcomes,
          scrapedAt: Date.now(),
          bookmakerSlug: "ibet",
          bookmakerEventUrl: url,
        });
      }

      if (markets.length === 0) continue;

      if (events.length < 3) {
        dbg(`OBG event: ${teamNames.home} vs ${teamNames.away}`,
          markets.map(m => `${m.marketType}[${m.outcomes.length}]`).join(", "));
      }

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

    dbg("OBG: total events:", events.length);
    return events;
  }

  private scrapeGeneric(
    _document: Document, url: string,
    rawOddsElements: Element[],
    sport: Sport | null
  ): ScrapedEvent[] {
    const oddsElements = Array.from(rawOddsElements);
    const events: ScrapedEvent[] = [];

    // Debug: ancestor chain for first element
    const first = oddsElements[0];
    if (first) {
      const chain: string[] = [];
      let c: Element | null = first;
      for (let i = 0; i < 12 && c; i++) {
        const tag = c.tagName.toLowerCase();
        const cls = (c.className?.toString() ?? "").slice(0, 60);
        let oddsCount = 0;
        for (const b of oddsElements) {
          if (c.contains(b)) oddsCount++;
        }
        chain.push(`${tag}.${cls.split(" ")[0] || "?"} [odds:${oddsCount}]`);
        c = c.parentElement;
      }
      dbg("Generic: ancestor chain:", chain);
    }

    // Group by market container: walk up from each element to find
    // the smallest ancestor containing 2-4 odds elements.
    // If no container found in range 2-4, try section boundaries.
    const marketMap = new Map<Element, Element[]>();
    for (const el of oddsElements) {
      let container: Element | null = null;
      let cur = el.parentElement;
      for (let level = 0; level < 8 && cur; level++) {
        let count = 0;
        for (const b of oddsElements) {
          if (cur.contains(b)) count++;
        }
        if (count >= 2 && count <= 4) {
          container = cur;
          break;
        }
        // For 5-10 odds: check if this is a section/obg boundary
        if (count >= 5 && count <= 10) {
          const tag = cur.tagName.toLowerCase();
          if (tag === 'section' || tag.startsWith('obg-')) {
            // Don't group — try children of this element as separate markets
            break;
          }
        }
        if (count > 10) break;
        cur = cur.parentElement;
      }
      if (!container) container = el.parentElement;
      if (!container) continue;
      if (!marketMap.has(container)) marketMap.set(container, []);
      marketMap.get(container)!.push(el);
    }
    dbg("Generic: market containers:", marketMap.size,
      "sizes:", [...marketMap.values()].map(v => v.length));

    for (const [mc, btns] of marketMap) {
      const outcomes: ScrapedOutcome[] = [];
      for (const btn of btns) {
        const text = btn.textContent?.trim() ?? "";
        const oddsValue = parseFloat(text.replace(",", "."));
        if (!isNaN(oddsValue) && oddsValue > 1.0) {
          const idx = outcomes.length;
          const posName = btns.length === 3
            ? (idx === 0 ? "1" : idx === 1 ? "X" : "2")
            : (idx === 0 ? "1" : "2");
          outcomes.push({ name: posName, odds: { value: oddsValue } });
        }
      }
      if (outcomes.length < 2) continue;

      const marketType = outcomes.length === 3 ? MT.MatchWinner : MT.MatchWinner;
      const teamNames = findTeamNamesAbove(mc);

      if (events.length < 3) {
        dbg(`Generic event: ${teamNames?.home} vs ${teamNames?.away}`,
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
          id: `ibet_${hashString(outcomes.map(o => o.name + o.odds.value).join("|"))}`,
          marketType,
          outcomes,
          scrapedAt: Date.now(),
          bookmakerSlug: "ibet",
          bookmakerEventUrl: url,
        }],
      });
    }

    dbg("Generic: events:", events.length);
    return events;
  }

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
      document.querySelector('[id*="app"]') ??
      document.querySelector("main") ??
      document.body;
    return [main];
  }
}

/**
 * Walk up from an odds element to find the nearest OBG event container.
 * Looks for custom element tags like obg-event-row-container, obg-sportsbook-card, etc.
 * Falls back to an ancestor that "looks like" an event row (contains team text + odds).
 */
function findOBGEventContainer(el: Element): Element | null {
  let cur = el.parentElement;
  for (let i = 0; i < 15 && cur; i++) {
    const tag = cur.tagName.toLowerCase();
    // OBG web component boundaries
    if (tag === 'obg-event-row-container' || tag === 'obg-sportsbook-card-container'
      || tag === 'obg-sportsbook-card' || tag === 'obg-event-row') {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

/**
 * Group odds elements by their nearest market section within an event container.
 * OBG desktop layout may have multiple market columns (1X2, O/U) per event,
 * each wrapped in a <section> or obg-selections-group element.
 * If no section boundaries exist, fall back to finding groups of 2-4 siblings.
 */
function groupOddsByMarketSection(oddsEls: Element[], eventContainer: Element): Element[][] {
  // Strategy 1: Group by nearest <section> or obg-selections-group ancestor
  const sectionMap = new Map<Element, Element[]>();
  for (const el of oddsEls) {
    const section = findNearestSection(el, eventContainer);
    if (!sectionMap.has(section)) sectionMap.set(section, []);
    sectionMap.get(section)!.push(el);
  }

  // If sections produce reasonable groups (2-4 per group), use them
  const groups = Array.from(sectionMap.values());
  const allReasonable = groups.every(g => g.length >= 2 && g.length <= 4);
  if (allReasonable && groups.length > 0) {
    return groups;
  }

  // Strategy 2: Walk up from each odds element to find the smallest
  // ancestor within eventContainer that contains 2-4 odds
  const containerMap = new Map<Element, Element[]>();
  for (const el of oddsEls) {
    let container: Element | null = null;
    let cur = el.parentElement;
    for (let level = 0; level < 8 && cur && cur !== eventContainer; level++) {
      let count = 0;
      for (const b of oddsEls) {
        if (cur.contains(b)) count++;
      }
      if (count >= 2 && count <= 4) {
        container = cur;
        break;
      }
      if (count > 6) break;
      cur = cur.parentElement;
    }
    if (!container) {
      // If all odds are in the event container with no sub-grouping,
      // treat them as one group (e.g., mobile layout with just 1X2)
      container = eventContainer;
    }
    if (!containerMap.has(container)) containerMap.set(container, []);
    containerMap.get(container)!.push(el);
  }

  return Array.from(containerMap.values()).filter(g => g.length >= 2);
}

/**
 * Find the nearest section-like ancestor between an element and the event container.
 */
function findNearestSection(el: Element, boundary: Element): Element {
  let cur = el.parentElement;
  while (cur && cur !== boundary) {
    const tag = cur.tagName.toLowerCase();
    if (tag === 'section' || tag.includes('selections-group')
      || tag.includes('market-group') || tag.startsWith('obg-selections')) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return boundary;
}

const NON_TEAM = /^(\d+[.,]\d{2,}|\d{1,2}\.\d{1,2}\.\d{2,4}|\d{1,2}:\d{2}|[1X2]|1X|X2|12|yli|alle|over|under|kyllä|ei|yes|no|\d+|vs\.?|—|\/|kerroin|tilastot|\+\d+|ma|ti|ke|to|pe|la|su|mon|tue|wed|thu|fri|sat|sun|draw|more|less|total|handicap|goals?|ottelun tulos|maaleja yhteens[äa]|molemmat .* maalin|tuplachance|double chance|match result|total goals|both teams to score|btts|asian handicap|correct score|half.?time|full.?time|1st half|2nd half|ensimm[äa]inen|toinen|puoliaika|lopputulos)$/i;

/**
 * Search INSIDE an event container for team names (desktop OBG layout).
 * Uses TreeWalker to find text nodes, then skips only those whose
 * parent chain hits an actual odds/selection element — not broad "market" classes.
 */
function findTeamNamesInside(
  eventContainer: Element
): { home: string; away: string } | null {
  const doc = eventContainer.ownerDocument;
  const texts: string[] = [];

  const walker = doc.createTreeWalker(eventContainer, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.textContent?.trim() ?? "";
    if (text.length < 2 || /^\d+[.,]\d+$/.test(text)) continue;

    // Walk up to check if this text is inside an odds/selection element
    let skip = false;
    let el: Element | null = node.parentElement;
    while (el && el !== eventContainer) {
      const tag = el.tagName.toLowerCase();
      const cls = el.className?.toString() ?? "";
      if (
        tag.startsWith("obg-selection") ||
        tag.startsWith("obg-event-row-market") ||
        cls.includes("odds") ||
        cls.includes("price") ||
        cls.includes("selection")
      ) {
        skip = true;
        break;
      }
      el = el.parentElement;
    }
    if (!skip) texts.push(text);
  }

  dbg("findTeamNamesInside raw texts:", texts.slice(0, 10));

  // Filter to team-like texts: skip dates, numbers, known non-team labels,
  // and breadcrumb-style "X – Y" strings (country – league)
  const teamTexts = texts.filter(t =>
    t.length >= 2 && t.length < 40
    && /[a-zA-ZäöåÄÖÅ]/.test(t)
    && !NON_TEAM.test(t)
    && !DATE_RE.test(t)
    && !/^\d+[.,]\d+$/.test(t)
    && !/\s*[-–—]\s*/.test(t.includes("–") || t.includes("—") || t.includes(" - ") ? t : "")
  );

  // Remove breadcrumb entries that contain a dash separator (e.g. "Espanja – La Liga")
  const cleanTexts = teamTexts.filter(t => !/^.{2,}\s*[-–—]\s*.{2,}$/.test(t));

  dbg("findTeamNamesInside cleanTexts:", cleanTexts.slice(0, 8));

  // OBG desktop list view: texts typically include header/time info
  // followed by team names. Try to find two consecutive team-like texts.
  if (cleanTexts.length >= 3) {
    return { home: cleanTexts[cleanTexts.length - 2], away: cleanTexts[cleanTexts.length - 1] };
  }
  if (cleanTexts.length >= 2) {
    return { home: cleanTexts[0], away: cleanTexts[1] };
  }
  return null;
}

// Matches Finnish date strings like "21 helmik., 19:30" or "la 22.2."
const DATE_RE = /\d{1,2}\s+(tammik|helmik|maalisk|huhtik|toukok|kes.k|hein.k|elok|syysk|lokak|marrask|jouluk)|klo\s+\d|\d{1,2}\.\d{1,2}\./i;

function findTeamNamesAbove(
  marketContainer: Element
): { home: string; away: string } | null {
  let cur = marketContainer.parentElement;
  for (let level = 0; level < 8 && cur; level++) {
    const texts: string[] = [];
    collectLeafTexts(cur, texts);

    // Look for "Home - Away" pattern
    for (const t of texts) {
      const m = t.match(/^(.{2,}?)\s*[-–—]\s*(.{2,})$/);
      if (m) return { home: m[1].trim(), away: m[2].trim() };
    }

    // Look for "Home vs Away" pattern
    for (const t of texts) {
      const m = t.match(/^(.{2,}?)\s+vs\.?\s+(.{2,})$/i);
      if (m) return { home: m[1].trim(), away: m[2].trim() };
    }

    const teamTexts = texts.filter(t =>
      t.length >= 2 && t.length < 40
      && /[a-zA-ZäöåÄÖÅ]/.test(t)
      && !NON_TEAM.test(t)
      && !DATE_RE.test(t)
      && !/^\d+[.,]\d+$/.test(t)
    );
    if (level < 2 && teamTexts.length > 0) {
      dbg("findTeamNamesAbove level", level, "teamTexts:", teamTexts.slice(0, 5));
    }
    // OBG structure: [league, home, away] — skip the league (first item) when 3+ texts
    if (teamTexts.length >= 3) {
      return { home: teamTexts[1], away: teamTexts[2] };
    }
    if (teamTexts.length >= 2) {
      return { home: teamTexts[0], away: teamTexts[1] };
    }

    cur = cur.parentElement;
  }
  return null;
}

function collectLeafTexts(el: Element, texts: string[]): void {
  const cls = el.className?.toString() ?? "";
  const tag = el.tagName.toLowerCase();
  // Skip elements that look like odds containers or market labels
  if (cls.includes("odds") || cls.includes("price") || cls.includes("coefficient")) return;
  if (cls.includes("selection") || cls.includes("market")) return;
  if (tag.startsWith("obg-selection") || tag.startsWith("obg-event-row-market")) return;

  if (el.children.length === 0) {
    const t = el.textContent?.trim() ?? "";
    if (t.length >= 2 && !NON_TEAM.test(t) && !/^\d+[.,]\d+$/.test(t)) {
      texts.push(t);
    }
    return;
  }

  for (const child of el.children) {
    collectLeafTexts(child, texts);
  }
}

function dumpDomForDiscovery(document: Document): void {
  const w = (...args: unknown[]) => console.warn("[ArbScout:iBet] DOM DUMP —", ...args);

  w("========== STARTING DOM DUMP ==========");
  w("Total elements:", document.querySelectorAll("*").length);
  w("Buttons:", document.querySelectorAll("button").length);
  w("Links:", document.querySelectorAll("a").length);
  const iframes = document.querySelectorAll("iframe");
  w("Iframes:", iframes.length);
  for (const iframe of iframes) {
    const src = iframe.getAttribute("src") ?? "(no src)";
    const id = iframe.getAttribute("id") ?? "";
    const cls = iframe.className?.toString().slice(0, 60) ?? "";
    const w2 = iframe.getAttribute("width") ?? "?";
    const h2 = iframe.getAttribute("height") ?? "?";
    let innerCount = "cross-origin";
    try {
      innerCount = String(iframe.contentDocument?.querySelectorAll("*").length ?? "null");
    } catch { /* cross-origin */ }
    w(`  IFRAME: src="${src.slice(0, 120)}" id="${id}" class="${cls}" size=${w2}x${h2} innerElements=${innerCount}`);
  }

  // Find ALL leaf elements with any number-like text (odds use commas in Finnish locale)
  const oddsEls: { el: Element; text: string }[] = [];
  const numberEls: { el: Element; text: string }[] = [];
  for (const el of document.querySelectorAll("*")) {
    if (el.children.length > 0) continue;
    const text = el.textContent?.trim() ?? "";
    if (text.length > 0 && text.length < 12 && /\d+[.,]\d{2}/.test(text)) {
      numberEls.push({ el, text });
      if (/^\d+[.,]\d{2}$/.test(text)) {
        oddsEls.push({ el, text });
      }
    }
  }
  w("Leaf elements with pure odds text (X.XX or X,XX):", oddsEls.length);
  w("Leaf elements with any decimal number:", numberEls.length);

  // Log first 5 number elements
  for (const { el, text } of numberEls.slice(0, 5)) {
    const tag = el.tagName.toLowerCase();
    const cls = (el.className?.toString() ?? "").slice(0, 80);
    w(`  NUM "${text}": <${tag} class="${cls}">`);
  }

  // Ancestor chain for first 3 odds elements
  for (const { el, text } of oddsEls.slice(0, 3)) {
    const chain: string[] = [];
    let cur: Element | null = el;
    for (let i = 0; i < 10 && cur; i++) {
      const tag = cur.tagName.toLowerCase();
      const cls = (cur.className?.toString() ?? "").slice(0, 80);
      chain.push(`${tag} class="${cls}"`);
      cur = cur.parentElement;
    }
    w(`ODDS "${text}" chain:`, chain);
  }

  // ALL button texts (not just those with odds)
  const allBtns: string[] = [];
  for (const btn of document.querySelectorAll("button")) {
    const text = btn.textContent?.trim().slice(0, 40) ?? "";
    const cls = btn.className.toString().slice(0, 60);
    allBtns.push(`"${text}" class="${cls}"`);
  }
  w("ALL buttons:", allBtns.length, allBtns);

  // ALL link texts that might be odds
  const oddsLinks: string[] = [];
  for (const a of document.querySelectorAll("a")) {
    const text = a.textContent?.trim() ?? "";
    if (text.length < 20 && /\d+[.,]\d{2}/.test(text)) {
      const cls = a.className.toString().slice(0, 60);
      const href = a.getAttribute("href")?.slice(0, 40) ?? "";
      oddsLinks.push(`"${text}" class="${cls}" href="${href}"`);
    }
  }
  w("Links with numbers:", oddsLinks.length, oddsLinks.slice(0, 10));

  // Data attributes with sample values
  const dataAttrs = new Map<string, { count: number; sample: string }>();
  const allEls = document.querySelectorAll("*");
  for (let i = 0; i < Math.min(allEls.length, 5000); i++) {
    for (const attr of allEls[i].attributes) {
      if (attr.name.startsWith("data-")) {
        if (!dataAttrs.has(attr.name)) {
          dataAttrs.set(attr.name, { count: 0, sample: attr.value.slice(0, 50) });
        }
        dataAttrs.get(attr.name)!.count++;
      }
    }
  }
  const sorted = [...dataAttrs.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 20);
  w("Data attributes:", sorted.map(([k, v]) => `${k}(×${v.count})="${v.sample}"`));

  // Class patterns — expanded keyword list
  const keywords = ["odds", "outcome", "market", "event", "match", "team", "bet",
    "selection", "price", "coefficient", "fixture", "competitor", "participant",
    "kerroin", "kohde", "peli", "ottelu", "joukkue", "tulos", "vedon"];
  for (const kw of keywords) {
    const count = document.querySelectorAll(`[class*="${kw}"]`).length;
    if (count > 0) {
      const samples = Array.from(document.querySelectorAll(`[class*="${kw}"]`)).slice(0, 3).map(el =>
        `<${el.tagName.toLowerCase()} class="${el.className.toString().slice(0, 100)}">${(el.textContent ?? "").slice(0, 50)}`
      );
      w(`"${kw}" in class: ${count}`, samples);
    }
  }

  // Body innerHTML snippet (first 2000 chars) to see general structure
  const mainContent = document.querySelector("main") ?? document.querySelector('[id*="app"]') ?? document.body;
  const html = mainContent.innerHTML.slice(0, 3000);
  w("Main content HTML (first 3000 chars):", html);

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
