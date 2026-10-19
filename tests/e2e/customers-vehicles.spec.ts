import { expect, test } from "@playwright/test";
import { loginAsOwner, uniqueSuffix } from "./helpers";

const UUID = "[0-9a-f-]{36}";

// Form fields are found by role, not label: role queries skip pages that
// Cache Components keeps mounted (hidden) in the background.

test.beforeEach(async ({ page }) => {
  await loginAsOwner(page);
});

test("create a customer: validation, duplicate-phone warning, save, edit", async ({ page }) => {
  const id = uniqueSuffix();
  const name = `ลูกค้าทดสอบ ${id}`;
  await page.goto("/th/customers/new");

  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("กรุณากรอกข้อมูลช่องนี้").first()).toBeVisible();

  await page.getByRole("textbox", { name: "ชื่อลูกค้า / ชื่อบริษัท", exact: true }).fill(name);
  await page.getByRole("textbox", { name: "เบอร์โทรหลัก", exact: true }).fill("081-234-5678"); // belongs to the seeded สมชาย ใจดี
  await expect(page.getByText("เบอร์นี้เป็นของลูกค้า “สมชาย ใจดี” อยู่แล้ว")).toBeVisible();

  await page
    .getByRole("textbox", { name: "เบอร์โทรหลัก", exact: true })
    .fill(`09${id.slice(0, 8).padEnd(8, "0")}`);
  await page
    .getByRole("textbox", { name: "เลขประจำตัวผู้เสียภาษี", exact: true })
    .fill("1234567890123");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(
    page.getByText("เลขประจำตัวผู้เสียภาษีไม่ถูกต้อง (ต้องเป็นตัวเลข 13 หลัก)"),
  ).toBeVisible();

  await page.getByRole("textbox", { name: "เลขประจำตัวผู้เสียภาษี", exact: true }).fill("");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/customers/${UUID}$`));
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("เพิ่มลูกค้าแล้ว")).toBeVisible();

  await page.getByRole("link", { name: "แก้ไข" }).click();
  await page.getByRole("textbox", { name: "ที่อยู่", exact: true }).fill("99 ถนนทดสอบ แขวงทดสอบ");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/customers/${UUID}$`));
  await expect(page.getByText("99 ถนนทดสอบ แขวงทดสอบ").filter({ visible: true })).toBeVisible();
});

test("new vehicle with a new owner: Buddhist-era year, duplicate plate, atomic save", async ({
  page,
}) => {
  const id = uniqueSuffix();
  const owner = `เจ้าของใหม่ ${id}`;
  await page.goto("/th/vehicles/new");

  await page.getByRole("radio", { name: "ลูกค้าใหม่" }).click();
  await page.getByRole("textbox", { name: "ชื่อลูกค้า / ชื่อบริษัท", exact: true }).fill(owner);
  await page
    .getByRole("textbox", { name: "เบอร์โทรหลัก", exact: true })
    .fill(`08${id.slice(0, 8).padEnd(8, "1")}`);
  await page.getByRole("textbox", { name: "เลขทะเบียน", exact: true }).fill("1กข 1234"); // already registered in Bangkok (seed)
  await page.getByRole("combobox", { name: "ยี่ห้อ", exact: true }).fill("Toyota");
  await page.getByRole("textbox", { name: "รุ่น", exact: true }).fill("Yaris");
  await page.getByRole("textbox", { name: "ปีรถ", exact: true }).fill("2562");
  await expect(page.getByText("พ.ศ. 2562 = ค.ศ. 2019")).toBeVisible();

  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("ทะเบียนนี้มีอยู่แล้วในจังหวัดนี้")).toBeVisible();

  // The failed save must not have created the new owner.
  const check = await page.context().newPage();
  await check.goto(`/th/customers?q=${encodeURIComponent(owner)}`);
  await expect(check.getByText("ไม่พบลูกค้าที่ค้นหา")).toBeVisible();
  await check.close();

  await page.getByRole("textbox", { name: "เลขทะเบียน", exact: true }).fill(`9กท ${id.slice(-4)}`);
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/vehicles/${UUID}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Toyota Yaris 2019");
  await expect(page.getByRole("link", { name: owner })).toBeVisible();
});

test("add a vehicle from a customer page, transfer it, then delete", async ({ page }) => {
  const id = uniqueSuffix();
  const name = `ลูกค้ามีรถ ${id}`;
  const plate = `8กท ${id.slice(-4)}`;

  await page.goto("/th/customers/new");
  await page.getByRole("textbox", { name: "ชื่อลูกค้า / ชื่อบริษัท", exact: true }).fill(name);
  await page
    .getByRole("textbox", { name: "เบอร์โทรหลัก", exact: true })
    .fill(`06${id.slice(0, 8).padEnd(8, "2")}`);
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/customers/${UUID}$`));
  const customerUrl = page.url();

  await page.getByRole("link", { name: "เพิ่มรถ" }).click();
  await expect(page.getByRole("combobox", { name: "เจ้าของรถ" })).toHaveValue(name);
  await page.getByRole("textbox", { name: "เลขทะเบียน", exact: true }).fill(plate);
  await page.getByRole("combobox", { name: "ยี่ห้อ", exact: true }).fill("Honda");
  await page.getByRole("textbox", { name: "รุ่น", exact: true }).fill("City");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/vehicles/${UUID}$`));
  await expect(page.getByRole("link", { name })).toBeVisible();

  // A customer who owns a vehicle cannot be deleted.
  await page.goto(customerUrl);
  await page.getByRole("button", { name: "ลบ" }).click();
  await page.getByRole("button", { name: "ลบลูกค้า" }).click();
  await expect(page.getByText("ลบไม่ได้: ลูกค้ายังมีรถอยู่ กรุณาโอนหรือลบรถก่อน")).toBeVisible();

  // Transfer the vehicle to a seeded customer.
  await page.getByRole("link", { name: new RegExp(plate) }).click();
  await page.getByRole("button", { name: "โอนเจ้าของ" }).click();
  await page.getByRole("combobox", { name: "เจ้าของใหม่" }).fill("สมศักดิ์");
  await page.getByRole("option", { name: /สมศักดิ์ รุ่งเรือง/ }).click();
  await page.getByRole("button", { name: "โอนรถ" }).click();
  await expect(page.getByText("โอนรถแล้ว")).toBeVisible();
  await expect(page.getByRole("link", { name: "สมศักดิ์ รุ่งเรือง" })).toBeVisible();
  await expect(page.getByText(`โอนรถจาก ${name} เป็น สมศักดิ์ รุ่งเรือง`)).toBeVisible();

  // Now the original customer can be deleted.
  await page.goto(customerUrl);
  await page.getByRole("button", { name: "ลบ" }).click();
  await page.getByRole("button", { name: "ลบลูกค้า" }).click();
  await expect(page).toHaveURL(/\/th\/customers$/);
  await expect(page.getByText("ลบลูกค้าแล้ว")).toBeVisible();

  // And the vehicle.
  await page.goto(`/th/vehicles?q=${encodeURIComponent(plate)}`);
  await page.getByRole("link", { name: "Honda City", exact: true }).click();
  await page.getByRole("button", { name: "ลบ" }).click();
  await page.getByRole("button", { name: "ลบรถ" }).click();
  await expect(page).toHaveURL(/\/th\/vehicles$/);
  await page.goto(`/th/vehicles?q=${encodeURIComponent(plate)}`);
  await expect(page.getByText("ไม่พบรถที่ค้นหา")).toBeVisible();
});

test("list search: phone without dashes, plate without space", async ({ page }) => {
  await page.goto("/th/customers");
  await page.getByRole("searchbox", { name: "ค้นหาลูกค้า" }).fill("0845678901");
  await expect(page).toHaveURL(/q=0845678901/);
  await expect(page.getByRole("link", { name: "สมศักดิ์ รุ่งเรือง" })).toBeVisible();

  await page.goto("/th/vehicles?q=" + encodeURIComponent("ฆฆ5050"));
  await expect(
    page.getByRole("link", { name: "Toyota Corolla Altis 2015", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("1–1 จาก 1 รายการ")).toBeVisible();
});

test("vehicle history in English", async ({ page }) => {
  await page.goto("/en/vehicles?q=" + encodeURIComponent("ฆฆ 5050"));
  await page.getByRole("link", { name: "Toyota Corolla Altis 2015", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Vehicle history" })).toBeVisible();
  await expect(page.getByText("Customer complaint").first()).toBeVisible();
  await expect(page.getByText(/^Bill INV-\d{6}-\d{4}$/).first()).toBeVisible();
});
