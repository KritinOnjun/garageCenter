import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

const UUID = "[0-9a-f-]{36}";

test.beforeEach(async ({ page }) => {
  await loginAsOwner(page);
});

test("dashboard: today's numbers, cars in the shop, service due (≤ 90 days overdue)", async ({
  page,
}) => {
  await expect(page.getByRole("heading", { level: 1, name: "หน้าหลัก" })).toBeVisible();
  for (const label of [
    "รับรถวันนี้",
    "ซ่อมเสร็จวันนี้",
    "ส่งมอบวันนี้",
    "รถในอู่ตอนนี้",
    "บิลค้างชำระ",
  ]) {
    await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  }

  const inShop = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "รถในอู่ตามสถานะ" }) });
  await expect(inShop.getByText("รออะไหล่")).toBeVisible();
  await expect(inShop.getByRole("link", { name: /Isuzu D-Max/ }).first()).toBeVisible();

  const due = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "ถึงกำหนดเช็คระยะ" }) });
  const items = due.locator("li");
  await expect(items.first()).toBeVisible();
  // Nothing older than 90 days overdue (the seed has customers ~1 year overdue).
  for (const text of await due.getByText(/^เลยกำหนด \d+ วัน$/).allTextContents()) {
    expect(Number(text.match(/\d+/)![0])).toBeLessThanOrEqual(90);
  }

  // Mark the first reminder as contacted, then undo.
  const first = items.filter({ has: page.getByRole("button", { name: "ติดต่อแล้ว" }) }).first();
  const plate = (await first.locator("a").first().innerText()).split("\n")[0]!;
  await first.getByRole("button", { name: "ติดต่อแล้ว" }).click();
  await expect(page.getByText("บันทึกว่าติดต่อลูกค้าแล้ว")).toBeVisible();
  const row = items.filter({ hasText: plate });
  await expect(row.getByText(/^ติดต่อแล้วเมื่อ /)).toBeVisible();
  await row.getByRole("button", { name: "ยกเลิก" }).click();
  await expect(page.getByText("ยกเลิกการบันทึกติดต่อแล้ว")).toBeVisible();
  await expect(row.getByRole("button", { name: "ติดต่อแล้ว" })).toBeVisible();
});

test("global search: keyboard, highlight, plate / phone / bill-book number", async ({ page }) => {
  const search = page.getByRole("combobox", { name: "ค้นหา" });

  // "/" focuses it (physical key, works with the Thai keyboard layout too).
  await page.locator("body").click();
  await page.keyboard.press("Slash");
  await expect(search).toBeFocused();

  await search.fill("ฆฆ5050");
  const listbox = page.getByRole("listbox", { name: "ผลการค้นหา" });
  const vehicle = listbox.getByRole("option", { name: /ฆฆ 5050/ }).first();
  await expect(vehicle).toBeVisible();
  await expect(vehicle.locator("mark")).toHaveText("ฆฆ 5050"); // highlighted despite the space

  await search.press("ArrowDown");
  await search.press("ArrowUp");
  await expect(listbox.getByRole("option", { selected: true })).toContainText("ฆฆ 5050");
  await search.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/th/vehicles/${UUID}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Toyota Corolla Altis");

  // Phone with dashes → the customer, with the matched phone highlighted.
  await search.fill("081-777");
  const customer = listbox.getByRole("option", { name: /วีระพงษ์ จันทร์เพ็ญ/ });
  await expect(customer).toBeVisible();
  await expect(customer.locator("mark")).toHaveText("081-777");

  // The number written on the paper bill finds the job.
  await search.fill("1/001");
  await expect(listbox.getByRole("option", { name: /JOB-\d{6}-\d{4}/ }).first()).toContainText(
    "1/001",
  );

  // "See all" opens the list page with the search.
  await search.fill("ใจดี");
  await listbox.getByRole("option", { name: "ดูทั้งหมดใน “ลูกค้า”" }).click();
  await expect(page).toHaveURL(/\/th\/customers\?q=/);

  // Escape closes the results.
  await search.fill("สม");
  await expect(listbox).toBeVisible();
  await search.press("Escape");
  await expect(listbox).toBeHidden();

  await search.fill("zzzzzz");
  await expect(page.getByText("ไม่พบผลลัพธ์สำหรับ “zzzzzz”")).toBeVisible();
});

test("dashboard in English", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { name: "Service due soon" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cars in the shop by status" })).toBeVisible();
  await expect(page.getByText("Unpaid bills", { exact: true }).first()).toBeVisible();
});
