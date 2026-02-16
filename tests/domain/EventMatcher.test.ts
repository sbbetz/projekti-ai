import { describe, it, expect } from "vitest";
import {
  normalizeTeamName,
  teamSimilarity,
  matchEvent,
} from "../../src/domain/services/EventMatcher.ts";
import { Sport } from "../../src/domain/types.ts";
import type { SportEvent } from "../../src/domain/types.ts";

describe("EventMatcher", () => {
  describe("normalizeTeamName", () => {
    it("lowercases and trims", () => {
      expect(normalizeTeamName("  Arsenal  ")).toBe("arsenal");
    });

    it("removes FC/SC suffixes", () => {
      expect(normalizeTeamName("Arsenal FC")).toBe("arsenal");
      expect(normalizeTeamName("SC Freiburg")).toBe("freiburg");
    });

    it("removes accents", () => {
      expect(normalizeTeamName("Atlético Madrid")).toBe("atletico madrid");
    });

    it("resolves known aliases", () => {
      expect(normalizeTeamName("Man Utd")).toBe("manchester united");
      expect(normalizeTeamName("Spurs")).toBe("tottenham hotspur");
      expect(normalizeTeamName("BVB")).toBe("borussia dortmund");
      expect(normalizeTeamName("PSG")).toBe("paris saint germain");
    });

    it("removes punctuation", () => {
      expect(normalizeTeamName("1. FC Köln")).toBe("1 koln");
    });
  });

  describe("teamSimilarity", () => {
    it("returns 1.0 for identical normalized names", () => {
      expect(teamSimilarity("Arsenal", "Arsenal FC")).toBe(1.0);
    });

    it("returns 1.0 for aliased names", () => {
      expect(teamSimilarity("Man Utd", "Manchester United")).toBe(1.0);
    });

    it("returns high similarity for overlapping tokens", () => {
      const sim = teamSimilarity("Manchester United", "Manchester Utd");
      expect(sim).toBeGreaterThan(0.5);
    });

    it("returns low similarity for different teams", () => {
      const sim = teamSimilarity("Arsenal", "Chelsea");
      expect(sim).toBeLessThan(0.3);
    });

    it("handles substring matching", () => {
      const sim = teamSimilarity("Arsenal", "Arsenal London");
      expect(sim).toBeGreaterThan(0.6);
    });
  });

  describe("matchEvent", () => {
    const knownEvents: SportEvent[] = [
      {
        id: "event_1",
        sport: Sport.Football,
        homeTeam: "manchester united",
        awayTeam: "arsenal",
        startTime: Date.now() + 3600_000,
        sourceEvents: [
          {
            bookmakerSlug: "pinnacle",
            rawHomeTeam: "Manchester United",
            rawAwayTeam: "Arsenal FC",
            eventUrl: "https://pinnacle.com/match/1",
          },
        ],
      },
    ];

    it("matches same event from different bookmaker", () => {
      const result = matchEvent(
        {
          homeTeam: "Man Utd",
          awayTeam: "Arsenal",
          startTime: Date.now() + 3600_000,
          league: "Premier League",
          sport: Sport.Football,
          bookmakerSlug: "bet365",
          eventUrl: "https://bet365.com/match/1",
        },
        knownEvents
      );

      expect(result.id).toBe("event_1");
      expect(result.sourceEvents).toHaveLength(2);
    });

    it("creates new event when no match found", () => {
      const result = matchEvent(
        {
          homeTeam: "Barcelona",
          awayTeam: "Real Madrid",
          startTime: Date.now() + 7200_000,
          league: "La Liga",
          sport: Sport.Football,
          bookmakerSlug: "bet365",
          eventUrl: "https://bet365.com/match/2",
        },
        knownEvents
      );

      expect(result.id).not.toBe("event_1");
      expect(result.homeTeam).toBe("barcelona");
      expect(result.awayTeam).toBe("real madrid");
    });

    it("does not match events with different sports", () => {
      const result = matchEvent(
        {
          homeTeam: "Manchester United",
          awayTeam: "Arsenal",
          startTime: Date.now() + 3600_000,
          league: null,
          sport: Sport.Tennis,
          bookmakerSlug: "bet365",
          eventUrl: "",
        },
        knownEvents
      );

      expect(result.id).not.toBe("event_1");
    });

    it("does not match events outside time window", () => {
      const result = matchEvent(
        {
          homeTeam: "Manchester United",
          awayTeam: "Arsenal",
          startTime: Date.now() + 86400_000, // 24 hours later
          league: null,
          sport: Sport.Football,
          bookmakerSlug: "bet365",
          eventUrl: "",
        },
        knownEvents
      );

      expect(result.id).not.toBe("event_1");
    });

    it("does not add duplicate bookmaker source", () => {
      const result = matchEvent(
        {
          homeTeam: "Manchester United",
          awayTeam: "Arsenal FC",
          startTime: Date.now() + 3600_000,
          league: null,
          sport: Sport.Football,
          bookmakerSlug: "pinnacle",
          eventUrl: "",
        },
        knownEvents
      );

      expect(result.sourceEvents).toHaveLength(1);
    });
  });
});
