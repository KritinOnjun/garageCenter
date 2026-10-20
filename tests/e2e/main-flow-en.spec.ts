import { expect, test } from "@playwright/test";
import { loginAsOwner } from "./helpers";

const UUID = "[0-9a-f-]{36}";

// The everyday flow, in English: check a car in, write up the repairs,
// record the handwritten bill (paid in full) and find it in the bills list.
test("check-in → repair items → bill → bills list (en)", async ({ page }) => {
  await loginAsOwner(page, "en");
  await page
    .getByRole("navigation", { name: "Main menu" })
    .getByRole("button", { name: "New job" })
    .click();
  await expect(page).toHaveURL(/\/en\/jobs\/new$/);

  await page.getByRole("searchbox", { name: "Find the car" }).fill("2กอ8080");
  await page.getByRole("button", { name: /Mitsubishi Pajero Sport/ }).click();
  await page.getByRole("textbox", { name: "Mileage (km)" }).fill("996000");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/jobs/${UUID}$`));
  const jobNumber =
    (await page
      .getByText(/^JOB-\d{6}-\d{4}$/)
      .first()
      .textContent()) ?? "";
  expect(jobNumber).toMatch(/^JOB-/);

  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByRole("textbox", { name: "Item 1 · Description" }).fill("Oil change");
  await page.getByRole("textbox", { name: "Item 1 · Unit price" }).fill("850");
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByRole("textbox", { name: "Item 2 · Description" }).fill("Oil filter");
  await page.getByRole("textbox", { name: "Item 2 · Qty" }).fill("2");
  await page.getByRole("textbox", { name: "Item 2 · Unit price" }).fill("175.50");
  await expect(page.getByText("฿1,201.00").first()).toBeVisible();
  await page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Add item" }) })
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect(page.getByText("Repair items saved")).toBeVisible();

  const total = page.getByRole("textbox", { name: "Bill total (THB)" });
  await expect(total).toHaveValue("1201.00");
  const paperNumber = `7/${String(Date.now()).slice(-3)}`;
  await page.getByRole("textbox", { name: "Bill-book number" }).fill(paperNumber);
  await page.getByRole("checkbox", { name: "Paid in full now" }).check();
  await page.getByRole("button", { name: "Save bill" }).click();
  await expect(page.getByText(/^Bill INV-\d{6}-\d{4} saved$/)).toBeVisible();

  await page.goto(`/en/invoices?status=all&q=${encodeURIComponent(paperNumber)}`);
  await expect(page.getByRole("heading", { name: "Bills" })).toBeVisible();
  await expect(page.getByText(jobNumber)).toBeVisible();
  await expect(page.getByText("฿1,201.00").first()).toBeVisible();
});
