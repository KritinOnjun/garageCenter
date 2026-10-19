import { describe, expect, it } from "vitest";
import { hundredthsToDecimal, lineTotalSatang, toHundredths } from "@/features/jobs/totals";
import { classifyFile, documentPath, scaledSize, withExtension } from "@/lib/uploads/files";

describe("repair item totals (must match Postgres round(qty × price, 2))", () => {
  it.each([
    ["1", "350", 35000],
    ["1.5", "333.33", 50000], // 499.995 → 500.00
    ["4", "320", 128000],
    ["0.25", "0.01", 0], // 0.0025 → 0.00
    ["0.5", "0.01", 1], // 0.005 → 0.01 (half up)
    ["๒", "๑,๐๐๐.๕", 200100], // Thai digits and separators
  ])("%s × %s = %i satang", (qty, price, satang) => {
    expect(lineTotalSatang(qty, price)).toBe(satang);
  });

  it("rejects invalid amounts", () => {
    expect(toHundredths("1.234")).toBeNull();
    expect(toHundredths("-5")).toBeNull();
    expect(toHundredths("abc")).toBeNull();
    expect(lineTotalSatang("", "100")).toBeNull();
  });

  it("formats hundredths for the database", () => {
    expect(hundredthsToDecimal(125050)).toBe("1250.50");
    expect(hundredthsToDecimal(5)).toBe("0.05");
  });
});

describe("upload file helpers", () => {
  it.each([
    [{ name: "scan.pdf", type: "application/pdf" }, "pdf"],
    [{ name: "photo.jpg", type: "image/jpeg" }, "image"],
    [{ name: "IMG_0001.HEIC", type: "" }, "heic"], // Windows: HEIC without a MIME type
    [{ name: "IMG_0002.heic", type: "image/heic" }, "heic"],
    [
      {
        name: "doc.docx",
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      },
      null,
    ],
    [{ name: "evil.pdf", type: "application/x-msdownload" }, null], // real type wins over the name
  ])("classifies %j as %s", (file, kind) => {
    expect(classifyFile(file)).toBe(kind);
  });

  it("renames converted files", () => {
    expect(withExtension("IMG_1234.HEIC", "jpg")).toBe("IMG_1234.jpg");
    expect(withExtension("ใบรับรถ สแกน.png", "jpg")).toBe("ใบรับรถ สแกน.jpg");
    expect(withExtension("noext", "jpg")).toBe("noext.jpg");
  });

  it("scales to fit 2000 px without enlarging", () => {
    expect(scaledSize(4032, 3024)).toEqual({ width: 2000, height: 1500 });
    expect(scaledSize(3024, 4032)).toEqual({ width: 1500, height: 2000 });
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("builds ASCII storage paths", () => {
    const path = documentPath(
      "00000000-0000-4000-8000-000000000001",
      "00000000-0000-4000-8000-000000000002",
      "intake_form",
      "jpg",
    );
    expect(path).toMatch(
      /^00000000-0000-4000-8000-000000000001\/00000000-0000-4000-8000-000000000002\/intake_form\/[0-9a-f-]{36}\.jpg$/,
    );
  });
});
