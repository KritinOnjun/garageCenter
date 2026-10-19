import { describe, expect, it } from "vitest";
import { isValidThaiTaxId, maxVehicleYear, parseVehicleYear } from "@/lib/validators";

describe("isValidThaiTaxId", () => {
  it.each(["0105556123453", "0105548012346", "0-1055-48012-34-6", "๐๑๐๕๕๔๘๐๑๒๓๔๖"])(
    "accepts %j",
    (id) => {
      expect(isValidThaiTaxId(id)).toBe(true);
    },
  );
  it.each(["0105556123454", "010555612345", "abcdefghijklm", ""])("rejects %j", (id) => {
    expect(isValidThaiTaxId(id)).toBe(false);
  });
});

describe("parseVehicleYear", () => {
  it("keeps Gregorian years", () => {
    expect(parseVehicleYear("2019")).toEqual({ year: 2019, fromBuddhistEra: false });
  });
  it("converts Buddhist Era years", () => {
    expect(parseVehicleYear("2562")).toEqual({ year: 2019, fromBuddhistEra: true });
    expect(parseVehicleYear("๒๕๖๒")).toEqual({ year: 2019, fromBuddhistEra: true });
  });
  it("empty is null, garbage is NaN", () => {
    expect(parseVehicleYear("  ")).toBeNull();
    expect(Number.isNaN(parseVehicleYear("19")?.year)).toBe(true);
    expect(Number.isNaN(parseVehicleYear("abcd")?.year)).toBe(true);
  });
});

it("max vehicle year is next year in Bangkok", () => {
  // 31 Dec 2026 18:00 UTC is already 1 Jan 2027 in Bangkok.
  expect(maxVehicleYear(new Date("2026-12-31T18:00:00Z"))).toBe(2028);
  expect(maxVehicleYear(new Date("2026-06-01T00:00:00Z"))).toBe(2027);
});
