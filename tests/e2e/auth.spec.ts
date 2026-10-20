import { expect, test, type Page } from "@playwright/test";

// Local test users (create them with `pnpm user:create`, see README).
const OWNER = {
  username: process.env.E2E_OWNER_USERNAME ?? "owner",
  password: process.env.E2E_OWNER_PASSWORD ?? "owner-pass-2026",
  name: process.env.E2E_OWNER_NAME ?? "สมชาย",
};
const STAFF = {
  username: process.env.E2E_STAFF_USERNAME ?? "staff",
  password: process.env.E2E_STAFF_PASSWORD ?? "staff-pass-2026",
  name: process.env.E2E_STAFF_NAME ?? "Somsak",
};

const TEXT = {
  th: {
    username: "ชื่อผู้ใช้",
    password: "รหัสผ่าน",
    submit: "เข้าสู่ระบบ",
    settings: "ตั้งค่า",
    jobs: "งานซ่อม",
  },
  en: {
    username: "Username",
    password: "Password",
    submit: "Sign in",
    settings: "Settings",
    jobs: "Jobs",
  },
} as const;

async function login(
  page: Page,
  locale: "th" | "en",
  user: { username: string; password: string },
) {
  const t = TEXT[locale];
  await page.getByLabel(t.username).fill(user.username);
  await page.getByLabel(t.password, { exact: true }).fill(user.password);
  await page.getByRole("button", { name: t.submit }).click();
}

test("anonymous visitor is sent to login and back to the page they wanted (th)", async ({
  page,
}) => {
  await page.goto("/jobs");
  await expect(page).toHaveURL(/\/th\/login\?next=%2Fth%2Fjobs$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "th");

  await login(page, "th", OWNER);
  await expect(page).toHaveURL(/\/th\/jobs$/);
  await expect(page.getByRole("heading", { level: 1, name: TEXT.th.jobs })).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(OWNER.name) })).toBeVisible();
});

for (const locale of ["th", "en"] as const) {
  test(`login errors are translated (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/login`);
    await page.getByRole("button", { name: TEXT[locale].submit }).click();
    await expect(
      page.getByText(locale === "th" ? "กรุณากรอกข้อมูลช่องนี้" : "This field is required").first(),
    ).toBeVisible();

    await login(page, locale, { username: OWNER.username, password: "wrong-password" });
    await expect(
      page.getByText(
        locale === "th" ? "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" : "Incorrect username or password",
      ),
    ).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/${locale}/login`));
  });
}

test("language switch keeps the page and is remembered", async ({ page }) => {
  await page.goto("/th/login");
  await login(page, "th", OWNER);
  await expect(page).toHaveURL(/\/th$/);

  // A search param (not ?page=, which depends on how many customers exist).
  await page.goto("/th/customers?q=081");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/customers\?q=081$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();

  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
});

test("owner sees Settings, staff does not", async ({ page, browser }) => {
  await page.goto("/th/login");
  await login(page, "th", OWNER);
  const nav = page.getByRole("navigation", { name: "เมนูหลัก" });
  await expect(nav.getByRole("link", { name: TEXT.th.settings })).toBeVisible();

  const staffContext = await browser.newContext();
  const staffPage = await staffContext.newPage();
  await staffPage.goto("/en/login");
  await login(staffPage, "en", STAFF);
  await expect(staffPage).toHaveURL(/\/en$/);
  await expect(
    staffPage
      .getByRole("navigation", { name: "Main menu" })
      .getByRole("link", { name: TEXT.en.jobs }),
  ).toBeVisible();
  await expect(staffPage.getByRole("link", { name: TEXT.en.settings })).toHaveCount(0);

  await staffPage.goto("/en/settings");
  await expect(staffPage).toHaveURL(/\/en$/);
  await staffContext.close();
});

test("sign out ends the session", async ({ page }) => {
  await page.goto("/en/login");
  await login(page, "en", OWNER);
  await expect(page).toHaveURL(/\/en$/);

  await page.getByRole("button", { name: new RegExp(OWNER.name) }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/en\/login$/);

  await page.goto("/en/vehicles");
  await expect(page).toHaveURL(/\/en\/login\?next=/);
});

test("search shortcut works with the physical / key and Ctrl+K", async ({ page }) => {
  await page.goto("/th/login");
  await login(page, "th", OWNER);
  await expect(page).toHaveURL(/\/th$/);
  const search = page.getByRole("combobox", { name: "ค้นหา" });

  await page.locator("body").click();
  await page.keyboard.press("Slash");
  await expect(search).toBeFocused();

  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+KeyK");
  await expect(search).toBeFocused();
});
