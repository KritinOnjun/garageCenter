import { expect, test, type Page } from "@playwright/test";
import { loginAsOwner, OWNER, uniqueSuffix } from "./helpers";

async function login(page: Page, username: string, password: string) {
  await page.goto("/th/login");
  await page.getByLabel("ชื่อผู้ใช้").fill(username);
  await page.getByLabel("รหัสผ่าน", { exact: true }).fill(password);
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
}

// Tests share the users table (and the "at least one owner" rule): run in order, stop at the first failure.
test.describe.configure({ mode: "serial" });

const userRow = (page: Page, username: string) =>
  page.getByRole("row").filter({ has: page.getByText(username, { exact: true }) });

test("owner adds a worker, resets the password, deactivates and reactivates", async ({
  page,
  browser,
}) => {
  const username = `e2e.${uniqueSuffix()}`;
  await loginAsOwner(page);
  await page.goto("/th/settings");

  // Add the worker.
  await page.getByRole("button", { name: "เพิ่มผู้ใช้" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "ชื่อที่แสดง" }).fill("ช่างทดสอบ");
  await dialog.getByRole("textbox", { name: "ชื่อผู้ใช้" }).fill(username.toUpperCase());
  await dialog.getByRole("textbox", { name: "รหัสผ่าน" }).fill("1234567");
  await dialog.getByRole("button", { name: "เพิ่มผู้ใช้" }).click();
  await expect(dialog.getByText("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร")).toBeVisible();
  await dialog.getByRole("textbox", { name: "รหัสผ่าน" }).fill("first-pass-1");
  await dialog.getByRole("button", { name: "เพิ่มผู้ใช้" }).click();
  await expect(page.getByText(`เพิ่มผู้ใช้ “${username}” แล้ว`)).toBeVisible();
  const row = userRow(page, username);
  await expect(row.getByText("พนักงาน", { exact: true })).toBeVisible();
  await expect(row.getByText("ยังไม่เคยเข้า")).toBeVisible();

  // The same username again is refused on the field.
  await page.getByRole("button", { name: "เพิ่มผู้ใช้" }).click();
  await dialog.getByRole("textbox", { name: "ชื่อที่แสดง" }).fill("ซ้ำ");
  await dialog.getByRole("textbox", { name: "ชื่อผู้ใช้" }).fill(username);
  await dialog.getByRole("textbox", { name: "รหัสผ่าน" }).fill("another-pass");
  await dialog.getByRole("button", { name: "เพิ่มผู้ใช้" }).click();
  await expect(dialog.getByText("ชื่อผู้ใช้นี้มีคนใช้แล้ว")).toBeVisible();
  await dialog.getByRole("button", { name: "ยกเลิก" }).click();

  // The worker can sign in, and is not allowed into Settings.
  const worker = await (await browser.newContext()).newPage();
  await login(worker, username, "first-pass-1");
  await expect(worker).toHaveURL(/\/th$/);
  await worker.goto("/th/settings");
  await expect(worker).toHaveURL(/\/th$/);

  // Forgot the password: the owner sets a new one.
  await row.getByRole("button", { name: /^ตั้งรหัสผ่านใหม่/ }).click();
  await dialog.getByRole("textbox", { name: "รหัสผ่านใหม่" }).fill("second-pass-2");
  await dialog.getByRole("button", { name: "ตั้งรหัสผ่านใหม่" }).click();
  await expect(page.getByText("ตั้งรหัสผ่านใหม่แล้ว")).toBeVisible();
  await worker.context().clearCookies();
  await login(worker, username, "first-pass-1");
  await expect(worker.getByText(/ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง/)).toBeVisible();
  await login(worker, username, "second-pass-2");
  await expect(worker).toHaveURL(/\/th$/);

  // Rename and promote, then back to staff.
  await row.getByRole("button", { name: /^แก้ไข/ }).click();
  await dialog.getByRole("textbox", { name: "ชื่อที่แสดง" }).fill("ช่างเก่ง");
  await dialog.getByRole("combobox", { name: "สิทธิ์" }).selectOption("owner");
  await dialog.getByRole("button", { name: "แก้ไข" }).click();
  await expect(page.getByText("บันทึกข้อมูลผู้ใช้แล้ว")).toBeVisible();
  await expect(row.getByRole("cell").first()).toContainText("ช่างเก่ง");
  await expect(row.getByText("เจ้าของอู่", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: /^แก้ไข/ }).click();
  await dialog.getByRole("combobox", { name: "สิทธิ์" }).selectOption("staff");
  await dialog.getByRole("button", { name: "แก้ไข" }).click();
  await expect(row.getByText("พนักงาน", { exact: true })).toBeVisible();

  // Left the shop: deactivate. The open session ends and sign-in is refused.
  await row.getByRole("button", { name: /^ปิดการใช้งาน/ }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("ปิดการใช้งาน “ช่างเก่ง” ?");
  await confirm.getByRole("button", { name: "ปิดการใช้งาน" }).click();
  await expect(page.getByText("ปิดการใช้งานแล้ว", { exact: true })).toBeVisible();
  await expect(row.getByText("ปิดการใช้งาน", { exact: true })).toBeVisible();
  await worker.goto("/th/jobs");
  await expect(worker).toHaveURL(/\/th\/login/);
  await login(worker, username, "second-pass-2");
  await expect(worker.getByText("บัญชีนี้ถูกปิดการใช้งานแล้ว", { exact: false })).toBeVisible();

  // Came back: reactivate.
  await row.getByRole("button", { name: /^เปิดใช้งาน/ }).click();
  await expect(page.getByText("เปิดใช้งานแล้ว", { exact: true })).toBeVisible();
  await login(worker, username, "second-pass-2");
  await expect(worker).toHaveURL(/\/th$/);
  await worker.context().close();
});

test("the last owner can't be demoted, and nobody can deactivate themselves", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/th/settings");
  const self = userRow(page, OWNER.username);
  await expect(self.getByText("(คุณ)")).toBeVisible();
  await expect(self.getByRole("button", { name: /^ปิดการใช้งาน/ })).toHaveCount(0);

  await self.getByRole("button", { name: /^แก้ไข/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "สิทธิ์" }).selectOption("staff");
  await dialog.getByRole("button", { name: "แก้ไข" }).click();
  await expect(page.getByText("ต้องมีเจ้าของอู่ที่ใช้งานอยู่อย่างน้อย 1 คน")).toBeVisible();
  await dialog.getByRole("button", { name: "ยกเลิก" }).click();
  await expect(self.getByText("เจ้าของอู่", { exact: true })).toBeVisible();
});

test("shop name is shown in the top bar", async ({ page }) => {
  await loginAsOwner(page, "en");
  await page.goto("/en/settings");
  const nameEn = page.getByRole("textbox", { name: "Shop name (English)" });
  const original = await nameEn.inputValue();
  const name = `Test Garage ${uniqueSuffix()}`;
  await nameEn.fill(name);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Shop details saved")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name })).toBeVisible();

  await page.getByRole("textbox", { name: "Tax ID" }).fill("1234567890123");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/tax ID/i).nth(1)).toBeVisible();

  await page.reload();
  await nameEn.fill(original);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Shop details saved")).toBeVisible();
});
