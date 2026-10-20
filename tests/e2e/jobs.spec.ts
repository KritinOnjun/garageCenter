import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { loginAsOwner, uniqueSuffix } from "./helpers";

const FIXTURES = path.join(__dirname, "fixtures");
const PDF = path.join(FIXTURES, "intake-form.pdf");
const PNG = path.join(FIXTURES, "scan-3000x2000.png");
const HEIC = path.join(FIXTURES, "iphone-photo.heic");
const UUID = "[0-9a-f-]{36}";

// Role/visibility-aware locators only: Cache Components keeps visited pages mounted (hidden).
const visibleFileInput = (page: Page) =>
  page.locator('input[type="file"]').filter({ visible: true });

test.beforeEach(async ({ page }) => {
  await loginAsOwner(page);
});

test("check in a car with a PDF, a large scan and an iPhone (HEIC) photo", async ({ page }) => {
  test.setTimeout(120_000); // the HEIC decoder is downloaded and run in the browser
  await page.goto("/th/jobs/new");

  await page.getByRole("searchbox", { name: "ค้นหารถ" }).fill("7กธ5555");
  await page.getByRole("button", { name: /Toyota Camry/ }).click();
  await expect(
    page.getByText(/เลขไมล์ครั้งก่อน [\d,]+ กม\./).filter({ visible: true }),
  ).toBeVisible();

  const mileage = page.getByRole("textbox", { name: "เลขไมล์ (กม.)" });
  await mileage.fill("100");
  await expect(page.getByText(/เลขไมล์ต่ำกว่าครั้งก่อน/).filter({ visible: true })).toBeVisible();
  await mileage.fill("๙๙๙๐๐๐"); // Thai digits are accepted
  await expect(page.getByText(/เลขไมล์ต่ำกว่าครั้งก่อน/).filter({ visible: true })).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "อาการที่ลูกค้าแจ้ง" })
    .fill("เปลี่ยนน้ำมันเครื่อง ตรวจเช็คช่วงล่าง");

  await visibleFileInput(page).setInputFiles([PDF, PNG, HEIC]);
  await expect(page.getByText("รออัปโหลด").filter({ visible: true })).toHaveCount(3);

  await page.getByRole("button", { name: "บันทึกการรับรถ" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/jobs/${UUID}$`), { timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/JOB-\d{6}-\d{4}/);
  await expect(page.getByText("ใบรับรถ").filter({ visible: true }).first()).toBeVisible();

  for (const name of ["intake-form.pdf", "scan-3000x2000.jpg", "iphone-photo.jpg"]) {
    await expect(page.getByText(name, { exact: true }).filter({ visible: true })).toBeVisible();
  }

  // The 3000×2000 scan was stored at ≤ 2000 px; the HEIC became a JPEG the browser can show.
  const width = async (name: string) => {
    const img = page
      .locator("li")
      .filter({ hasText: name })
      .locator("img")
      .filter({ visible: true });
    await expect(img).toHaveJSProperty("complete", true);
    return img.evaluate((el: HTMLImageElement) => el.naturalWidth);
  };
  expect(await width("scan-3000x2000.jpg")).toBe(2000);
  expect(await width("iphone-photo.jpg")).toBeGreaterThan(0);
  expect(await width("iphone-photo.jpg")).toBeLessThanOrEqual(2000);
});

test("job page: status, repair items with live totals, details, documents", async ({ page }) => {
  // Fresh job on a seeded car without an open job.
  await page.goto("/th/jobs/new");
  await page.getByRole("searchbox", { name: "ค้นหารถ" }).fill("ฒร 9191");
  await page.getByRole("button", { name: /Nissan Navara/ }).click();
  await page.getByRole("textbox", { name: "เลขไมล์ (กม.)" }).fill("990000");
  await page.getByRole("button", { name: "บันทึกการรับรถ" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/jobs/${UUID}$`));

  // Status
  await page.getByRole("button", { name: "กำลังตรวจเช็ค" }).click();
  await expect(page.getByText("เปลี่ยนสถานะเป็น “กำลังตรวจเช็ค” แล้ว")).toBeVisible();
  await expect(page.getByRole("button", { name: "กำลังตรวจเช็ค" })).toHaveAttribute(
    "aria-current",
    "step",
  );

  // Repair items: 1 × 1,150 + 1.5 × 333.33 (= 500.00) = 1,650.00
  await page.getByRole("button", { name: "เพิ่มรายการ" }).click();
  await page
    .getByRole("textbox", { name: "รายการที่ 1 · รายการ" })
    .fill("น้ำมันเครื่องสังเคราะห์ 4 ลิตร");
  await page.getByRole("textbox", { name: "รายการที่ 1 · ราคาต่อหน่วย" }).fill("1150");
  await page.getByRole("button", { name: "เพิ่มรายการ" }).click();
  await page.getByRole("combobox", { name: "รายการที่ 2 · ประเภท" }).selectOption("labor");
  await page.getByRole("textbox", { name: "รายการที่ 2 · รายการ" }).fill("ค่าแรงตรวจช่วงล่าง");
  await page.getByRole("textbox", { name: "รายการที่ 2 · จำนวน" }).fill("1.5");
  await page.getByRole("textbox", { name: "รายการที่ 2 · ราคาต่อหน่วย" }).fill("333.33");
  await expect(page.getByText("฿500.00").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("฿1,650.00").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("มีการแก้ไขที่ยังไม่ได้บันทึก").first()).toBeVisible();

  const itemsForm = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "เพิ่มรายการ" }) });
  await itemsForm.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("บันทึกรายการซ่อมแล้ว")).toBeVisible();
  // The refreshed page re-creates the form with the saved rows: wait for it, or the
  // reorder below could land on the old form and be wiped.
  await expect(
    itemsForm.getByText("มีการแก้ไขที่ยังไม่ได้บันทึก").filter({ visible: true }),
  ).toHaveCount(0);

  // Reorder and persist
  await page.getByRole("button", { name: "รายการที่ 2 · เลื่อนขึ้น" }).click();
  await itemsForm.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("บันทึกรายการซ่อมแล้ว").first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "รายการที่ 1 · รายการ" })).toHaveValue(
    "ค่าแรงตรวจช่วงล่าง",
  );
  await expect(page.getByText("฿1,650.00").filter({ visible: true }).first()).toBeVisible();

  // Invalid price shows a translated error and nothing is saved
  await page.getByRole("textbox", { name: "รายการที่ 2 · ราคาต่อหน่วย" }).fill("12.345");
  await page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "เพิ่มรายการ" }) })
    .getByRole("button", { name: "บันทึก" })
    .click();
  await expect(page.getByText("ราคาต้องเป็น 0 ขึ้นไป (ทศนิยมไม่เกิน 2 ตำแหน่ง)")).toBeVisible();
  await page.getByRole("button", { name: "ยกเลิกการแก้ไข" }).click();

  // Details: inspection + next service date (shown back in Thai with the Buddhist year)
  await page
    .getByRole("textbox", { name: "รายงานการตรวจเช็ค" })
    .fill("ลูกหมากปีกนกซ้ายหลวม แนะนำเปลี่ยน");
  await page
    .getByLabel("นัดเช็คระยะครั้งถัดไป (วันที่)")
    .filter({ visible: true })
    .fill("2027-04-20");
  await expect(page.getByText("วันอังคารที่ 20 เมษายน 2570")).toBeVisible();
  const detailsForm = page
    .locator("form")
    .filter({ has: page.getByRole("textbox", { name: "รายงานการตรวจเช็ค" }) });
  await detailsForm.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("บันทึกรายละเอียดงานแล้ว")).toBeVisible();

  // Documents: typed upload, preview, delete; unsupported file rejected
  await page.getByRole("combobox", { name: "ประเภทเอกสาร" }).selectOption("repair_list");
  // The job page has two uploaders (bill photo, documents): use the documents one.
  const documentsSection = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "เอกสารและรูปถ่าย" }) });
  await documentsSection.locator('input[type="file"]').setInputFiles([PNG]);
  await expect(page.getByText("อัปโหลดแล้ว 1 ไฟล์")).toBeVisible();
  await expect(page.getByRole("heading", { name: "ใบรายการซ่อม" })).toBeVisible();

  await page.getByRole("button", { name: "ดูตัวอย่าง scan-3000x2000.jpg" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("img", { name: "scan-3000x2000.jpg" })).toBeVisible();
  await dialog.getByRole("button", { name: "ปิด" }).click();

  await page.getByRole("button", { name: "ลบเอกสาร" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "ลบเอกสาร" }).click();
  await expect(page.getByText("ลบเอกสารแล้ว")).toBeVisible();
  await expect(page.getByText("ยังไม่มีเอกสาร")).toBeVisible();

  await documentsSection.locator('input[type="file"]').setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("x"),
  });
  await expect(page.getByText("ไฟล์ประเภทนี้อัปโหลดไม่ได้ (รองรับ PDF และรูปภาพ)")).toBeVisible();

  // Status history lists every change
  await page.getByRole("button", { name: "ซ่อมเสร็จ" }).click();
  await expect(page.getByText("เปลี่ยนสถานะเป็น “ซ่อมเสร็จ” แล้ว")).toBeVisible();
  const history = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "ประวัติสถานะ" }) });
  await expect(history.getByText("ซ่อมเสร็จ")).toBeVisible();
  await expect(history.getByText("กำลังตรวจเช็ค")).toBeVisible();
  await expect(history.getByText("รับรถแล้ว")).toBeVisible();
});

test("check in a brand-new car and owner from the intake page", async ({ page }) => {
  const id = uniqueSuffix();
  await page.goto("/th/jobs/new");
  await page.getByRole("button", { name: "เพิ่มรถใหม่" }).click();
  await page.getByRole("radio", { name: "ลูกค้าใหม่" }).click();
  await page
    .getByRole("textbox", { name: "ชื่อลูกค้า / ชื่อบริษัท", exact: true })
    .fill(`ลูกค้าหน้าร้าน ${id}`);
  await page
    .getByRole("textbox", { name: "เบอร์โทรหลัก", exact: true })
    .fill(`08${id.slice(0, 8).padEnd(8, "3")}`);
  await page.getByRole("textbox", { name: "เลขทะเบียน", exact: true }).fill(`7ทท ${id.slice(-4)}`);
  await page.getByRole("combobox", { name: "ยี่ห้อ", exact: true }).fill("Mazda");
  await page.getByRole("textbox", { name: "รุ่น", exact: true }).fill("2");
  await page.getByRole("button", { name: "บันทึก", exact: true }).click();

  await expect(page.getByText("มาครั้งแรก")).toBeVisible();
  await page.getByRole("textbox", { name: "เลขไมล์ (กม.)" }).fill("12,345");
  await page.getByRole("button", { name: "บันทึกการรับรถ" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/jobs/${UUID}$`));
  await expect(page.getByRole("link", { name: `ลูกค้าหน้าร้าน ${id}` })).toBeVisible();
  await expect(page.getByText("เลขไมล์ 12,345")).toBeVisible();
});

test("a car with an open job warns at check-in; jobs list filters and search", async ({ page }) => {
  await page.goto("/th/jobs/new");
  await page.getByRole("searchbox", { name: "ค้นหารถ" }).fill("ฆฆ5050"); // seeded: completed, not delivered
  await page.getByRole("button", { name: /Toyota Corolla Altis/ }).click();
  await expect(page.getByText(/รถคันนี้มีงานที่ยังไม่ปิดอยู่: JOB-/)).toBeVisible();

  await page.goto("/th/jobs");
  await expect(page.getByRole("link", { name: "ในอู่" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "ส่งมอบแล้ว" }).click();
  await expect(page).toHaveURL(/status=delivered/);
  await expect(page.getByText("ส่งมอบแล้ว").filter({ visible: true }).nth(1)).toBeVisible();

  await page.getByRole("link", { name: "ทั้งหมด" }).click();
  await page.getByRole("searchbox", { name: "ค้นหางานซ่อม" }).fill("หม้อน้ำรั่ว");
  await expect(page).toHaveURL(/q=/);
  await expect(
    page.getByText("หม้อน้ำรั่ว ความร้อนขึ้นสูง").filter({ visible: true }).first(),
  ).toBeVisible();
});
