import { Sport, type SportEvent } from "../types.ts";

const TEAM_ALIASES: Record<string, string> = {
  "man utd": "manchester united",
  "man united": "manchester united",
  "manchester utd": "manchester united",
  "man u": "manchester united",
  "mufc": "manchester united",
  "man city": "manchester city",
  "mcfc": "manchester city",
  "spurs": "tottenham hotspur",
  "tottenham": "tottenham hotspur",
  "wolves": "wolverhampton wanderers",
  "wolverhampton": "wolverhampton wanderers",
  "brighton": "brighton hove albion",
  "west ham": "west ham united",
  "sheffield utd": "sheffield united",
  "nottm forest": "nottingham forest",
  "nott forest": "nottingham forest",
  "nottingham": "nottingham forest",
  "newcastle": "newcastle united",
  "newcastle utd": "newcastle united",
  "leicester": "leicester city",
  "norwich": "norwich city",
  "atletico": "atletico madrid",
  "atleti": "atletico madrid",
  "barca": "barcelona",
  "fc barcelona": "barcelona",
  "bayern": "bayern munich",
  "bayern munchen": "bayern munich",
  "fc bayern": "bayern munich",
  "psg": "paris saint germain",
  "paris sg": "paris saint germain",
  "inter": "inter milan",
  "internazionale": "inter milan",
  "fc internazionale": "inter milan",
  "juve": "juventus",
  "dortmund": "borussia dortmund",
  "bvb": "borussia dortmund",
  "gladbach": "borussia monchengladbach",
  "real": "real madrid",
  "rm": "real madrid",
  "benfica": "sl benfica",
  "sporting": "sporting cp",
  "porto": "fc porto",
  "ajax": "afc ajax",
  "psv": "psv eindhoven",
  "feyenoord": "feyenoord rotterdam",
  "galatasaray": "galatasaray sk",
  "fenerbahce": "fenerbahce sk",
  "besiktas": "besiktas jk",
  "celtic": "celtic glasgow",
  "rangers": "rangers glasgow",
  "red star": "red star belgrade",
  "crvena zvezda": "red star belgrade",
};

const SUFFIXES_TO_REMOVE =
  /\b(fc|sc|cf|ac|afc|ssc|as|us|og|fk|sk|bk|if|ff|1899|1860|1904|1893)\b/gi;

export function normalizeTeamName(raw: string): string {
  let name = raw.toLowerCase().trim();
  name = removeAccents(name);
  name = name.replace(SUFFIXES_TO_REMOVE, "").trim();
  name = name.replace(/[^a-z0-9\s]/g, "").trim();
  name = name.replace(/\s+/g, " ");

  if (TEAM_ALIASES[name]) {
    name = TEAM_ALIASES[name];
  }

  return name;
}

function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Computes similarity between two team names (0.0 to 1.0).
 * Uses token-based Jaccard similarity + substring bonus.
 */
export function teamSimilarity(nameA: string, nameB: string): number {
  const normA = normalizeTeamName(nameA);
  const normB = normalizeTeamName(nameB);

  if (normA === normB) return 1.0;

  const tokensA = new Set(normA.split(" "));
  const tokensB = new Set(normB.split(" "));

  const intersection = new Set([...tokensA].filter((t) => tokensB.has(t)));
  const union = new Set([...tokensA, ...tokensB]);

  const jaccard = intersection.size / union.size;

  const substringBonus =
    normA.includes(normB) || normB.includes(normA) ? 0.3 : 0;

  return Math.min(1.0, jaccard + substringBonus);
}

const SIMILARITY_THRESHOLD = 0.6;
const TIME_WINDOW_MS = 30 * 60 * 1000;

/**
 * Matches incoming event info against known canonical events.
 * Returns the matched SportEvent or creates a new one.
 */
export function matchEvent(
  incoming: {
    homeTeam: string;
    awayTeam: string;
    startTime: number | null;
    league: string | null;
    sport: Sport | null;
    bookmakerSlug: string;
    eventUrl: string;
  },
  knownEvents: SportEvent[]
): SportEvent {
  let bestMatch: SportEvent | null = null;
  let bestScore = 0;

  for (const known of knownEvents) {
    if (incoming.sport && known.sport !== incoming.sport) continue;

    if (incoming.startTime && known.startTime) {
      if (Math.abs(incoming.startTime - known.startTime) > TIME_WINDOW_MS) {
        continue;
      }
    }

    const homeSim = teamSimilarity(incoming.homeTeam, known.homeTeam);
    const awaySim = teamSimilarity(incoming.awayTeam, known.awayTeam);
    const score = (homeSim + awaySim) / 2;

    // Check swapped home/away
    const homeSimSwap = teamSimilarity(incoming.homeTeam, known.awayTeam);
    const awaySimSwap = teamSimilarity(incoming.awayTeam, known.homeTeam);
    const swapScore = (homeSimSwap + awaySimSwap) / 2;

    const finalScore = Math.max(score, swapScore);

    if (finalScore > bestScore && finalScore >= SIMILARITY_THRESHOLD) {
      bestScore = finalScore;
      bestMatch = known;
    }
  }

  if (bestMatch) {
    // Check if this bookmaker already has a source entry
    const alreadyTracked = bestMatch.sourceEvents.some(
      (s) => s.bookmakerSlug === incoming.bookmakerSlug
    );
    if (alreadyTracked) return bestMatch;

    return {
      ...bestMatch,
      sourceEvents: [
        ...bestMatch.sourceEvents,
        {
          bookmakerSlug: incoming.bookmakerSlug,
          rawHomeTeam: incoming.homeTeam,
          rawAwayTeam: incoming.awayTeam,
          eventUrl: incoming.eventUrl,
        },
      ],
    };
  }

  return {
    id: `event_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    sport: incoming.sport ?? Sport.Football,
    homeTeam: normalizeTeamName(incoming.homeTeam),
    awayTeam: normalizeTeamName(incoming.awayTeam),
    startTime: incoming.startTime ?? 0,
    league: incoming.league ?? undefined,
    sourceEvents: [
      {
        bookmakerSlug: incoming.bookmakerSlug,
        rawHomeTeam: incoming.homeTeam,
        rawAwayTeam: incoming.awayTeam,
        eventUrl: incoming.eventUrl,
      },
    ],
  };
}
