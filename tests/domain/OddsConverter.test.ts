import { describe, it, expect } from "vitest";
import {
  toAmerican,
  fromAmerican,
  toFractional,
  fromFractional,
  formatOdds,
} from "../../src/domain/services/OddsConverter.ts";

describe("OddsConverter", () => {
  describe("toAmerican", () => {
    it("converts decimal >= 2.0 to positive American", () => {
      expect(toAmerican({ value: 2.0 })).toBe(100);
      expect(toAmerican({ value: 2.5 })).toBe(150);
      expect(toAmerican({ value: 3.0 })).toBe(200);
    });

    it("converts decimal < 2.0 to negative American", () => {
      expect(toAmerican({ value: 1.5 })).toBe(-200);
      expect(toAmerican({ value: 1.25 })).toBe(-400);
    });
  });

  describe("fromAmerican", () => {
    it("converts positive American to decimal", () => {
      expect(fromAmerican(100).value).toBe(2.0);
      expect(fromAmerican(150).value).toBe(2.5);
      expect(fromAmerican(200).value).toBe(3.0);
    });

    it("converts negative American to decimal", () => {
      expect(fromAmerican(-200).value).toBe(1.5);
      expect(fromAmerican(-400).value).toBe(1.25);
    });

    it("round-trips correctly", () => {
      const decimals = [1.2, 1.5, 2.0, 2.5, 3.0, 5.0, 10.0];
      for (const d of decimals) {
        const american = toAmerican({ value: d });
        const roundTripped = fromAmerican(american);
        expect(roundTripped.value).toBeCloseTo(d, 1);
      }
    });
  });

  describe("toFractional", () => {
    it("converts common decimal odds to fractions", () => {
      expect(toFractional({ value: 2.0 })).toBe("1/1");
      expect(toFractional({ value: 3.0 })).toBe("2/1");
      expect(toFractional({ value: 1.5 })).toBe("1/2");
    });
  });

  describe("fromFractional", () => {
    it("converts fractions to decimal", () => {
      expect(fromFractional("1/1").value).toBe(2.0);
      expect(fromFractional("2/1").value).toBe(3.0);
      expect(fromFractional("1/2").value).toBe(1.5);
    });

    it("handles edge cases", () => {
      expect(fromFractional("0/0").value).toBe(1);
      expect(fromFractional("invalid").value).toBe(1);
    });
  });

  describe("formatOdds", () => {
    it("formats decimal", () => {
      expect(formatOdds({ value: 2.15 }, "decimal")).toBe("2.15");
    });

    it("formats American positive", () => {
      expect(formatOdds({ value: 2.5 }, "american")).toBe("+150");
    });

    it("formats American negative", () => {
      expect(formatOdds({ value: 1.5 }, "american")).toBe("-200");
    });

    it("formats fractional", () => {
      expect(formatOdds({ value: 2.0 }, "fractional")).toBe("1/1");
    });
  });
});
