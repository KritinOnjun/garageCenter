import { expect, type Page } from "@playwright/test";

export const OWNER = {
  username: process.env.E2E_OWNER_USERNAME ?? "owner",
  password: process.env.E2E_OWNER_PASSWORD ?? "owner-pass-2026",
};

/** Signs in as the owner on the Thai login page and waits for the dashboard. */
export async function loginAsOwner(page: Page, locale: "th" | "en" = "th") {
  await page.goto(`/${locale}/login`);
  await page.getByLabel(locale === "th" ? "ชื่อผู้ใช้" : "Username").fill(OWNER.username);
  await page
    .getByLabel(locale === "th" ? "รหัสผ่าน" : "Password", { exact: true })
    .fill(OWNER.password);
  await page.getByRole("button", { name: locale === "th" ? "เข้าสู่ระบบ" : "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}$`));
}

/** Unique-enough suffix so repeated runs never collide on names, phones or plates. */
export function uniqueSuffix() {
  return String(Date.now()).slice(-6) + String(Math.floor(Math.random() * 10));
}
