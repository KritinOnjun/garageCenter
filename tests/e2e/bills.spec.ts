import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { loginAsOwner } from "./helpers";

const PNG = path.join(__dirname, "fixtures", "scan-3000x2000.png");
const UUID = "[0-9a-f-]{36}";

const billSection = (page: Page) =>
  page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "บิลค่าซ่อม", exact: true }) });

/** A fresh job with one repair item (฿1,200.00) on a seeded car. */
async function newJobWithItem(page: Page) {
  await page.goto("/th/jobs/new");
  await page.getByRole("searchbox", { name: "ค้นหารถ" }).fill("2กอ8080");
  await page.getByRole("button", { name: /Mitsubishi Pajero Sport/ }).click();
  await page.getByRole("textbox", { name: "เลขไมล์ (กม.)" }).fill("995000");
  await page.getByRole("button", { name: "บันทึกการรับรถ" }).click();
  await expect(page).toHaveURL(new RegExp(`/th/jobs/${UUID}$`));
  await page.getByRole("button", { name: "เพิ่มรายการ" }).click();
  await page.getByRole("textbox", { name: "รายการที่ 1 · รายการ" }).fill("เปลี่ยนผ้าเบรกหน้า");
  await page.getByRole("textbox", { name: "รายการที่ 1 · ราคาต่อหน่วย" }).fill("1200");
  await page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "เพิ่มรายการ" }) })
    .getByRole("button", { name: "บันทึก" })
    .click();
  await expect(page.getByText("บันทึกรายการซ่อมแล้ว")).toBeVisible();
  // Saving items refreshes the page and re-creates the bill form with the new total:
  // wait for it, or typing into the old form would be wiped by the refresh.
  await expect(billSection(page).getByRole("textbox", { name: "ยอดเงินตามบิล (บาท)" })).toHaveValue(
    "1200.00",
  );
}

test.beforeEach(async ({ page }) => {
  await loginAsOwner(page);
});

test("record a handwritten bill, take payments, void and re-record", async ({ page }) => {
  await newJobWithItem(page);
  const bill = billSection(page);

  // Starts from the repair items; the written bill has a discount.
  const total = bill.getByRole("textbox", { name: "ยอดเงินตามบิล (บาท)" });
  await expect(total).toHaveValue("1200.00");
  await total.fill("1,100");
  const paperNumber = `9/${String(Date.now()).slice(-3)}`;
  await bill.getByRole("textbox", { name: "เลขที่บิลในสมุด" }).fill(paperNumber);
  await bill.locator('input[type="file"]').setInputFiles([PNG]);
  await bill.getByRole("button", { name: "บันทึกบิล" }).click();
  await expect(page.getByText(/^บันทึกบิล INV-\d{6}-\d{4} แล้ว$/)).toBeVisible();

  await expect(bill.getByText(paperNumber, { exact: true })).toBeVisible();
  await expect(bill.getByText("฿1,100.00").first()).toBeVisible();
  await expect(bill.getByText("ค้างชำระ", { exact: true }).first()).toBeVisible();
  // The photo of the bill is stored with the job as "สำเนาบิล".
  await expect(page.getByRole("heading", { name: "สำเนาบิล" })).toBeVisible();

  // Repair items are locked while the bill exists.
  await expect(page.getByText("งานนี้ออกบิลแล้ว รายการซ่อมจึงแก้ไขไม่ได้")).toBeVisible();

  // Partial payment, then the rest (the amount field starts at the balance).
  const amount = bill.getByRole("textbox", { name: "จำนวนเงิน (บาท)" });
  await expect(amount).toHaveValue("1100.00");
  await amount.fill("2000");
  await bill.getByRole("button", { name: "บันทึกการชำระ" }).click();
  await expect(page.getByText("ยอดชำระเกินยอดค้างชำระ")).toBeVisible();

  await amount.fill("500");
  await bill.getByRole("combobox", { name: "ช่องทาง" }).selectOption("transfer");
  await bill.getByRole("button", { name: "บันทึกการชำระ" }).click();
  await expect(page.getByText("บันทึกการชำระเงินแล้ว")).toBeVisible();
  await expect(bill.getByText("ชำระบางส่วน")).toBeVisible();
  await expect(bill.getByRole("textbox", { name: "จำนวนเงิน (บาท)" })).toHaveValue("600.00");

  await bill.getByRole("button", { name: "บันทึกการชำระ" }).click();
  await expect(bill.getByText("ชำระครบแล้ว")).toBeVisible();
  await expect(bill.getByText("ชำระแล้ว", { exact: true }).first()).toBeVisible();

  // The bills list finds it by the paper number.
  const jobUrl = page.url();
  await page.goto(`/th/invoices?status=all&q=${encodeURIComponent(paperNumber)}`);
  await expect(page.getByText(`สมุด ${paperNumber}`)).toBeVisible();
  await page.goto(jobUrl);

  // Owner voids it (with a reason); items unlock and a new bill can be recorded.
  await bill.getByRole("button", { name: "ยกเลิกบิล" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("button", { name: "ยกเลิกบิล" })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "เหตุผลที่ยกเลิก" }).fill("บันทึกยอดผิด");
  await dialog.getByRole("button", { name: "ยกเลิกบิล" }).click();
  await expect(page.getByText("ยกเลิกบิลแล้ว")).toBeVisible();
  await expect(bill.getByText("บิลที่ยกเลิกแล้ว")).toBeVisible();
  await expect(bill.getByText(/บันทึกยอดผิด/)).toBeVisible();
  await expect(page.getByRole("button", { name: "เพิ่มรายการ" })).toBeVisible();
  await expect(bill.getByRole("button", { name: "บันทึกบิล" })).toBeVisible();
});

test("paid in full at once; bills list tabs and outstanding total", async ({ page }) => {
  await newJobWithItem(page);
  const bill = billSection(page);
  await bill.getByRole("checkbox", { name: "ลูกค้าชำระเต็มจำนวนแล้ว" }).check();
  await bill.getByRole("combobox", { name: "ช่องทางชำระ" }).selectOption("promptpay");
  await bill.getByRole("button", { name: "บันทึกบิล" }).click();
  await expect(bill.getByText("ชำระครบแล้ว")).toBeVisible();
  await expect(bill.getByText("พร้อมเพย์")).toBeVisible();

  await page.goto("/th/invoices");
  await expect(page.getByRole("link", { name: "ค้างชำระ" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByText("ยอดค้างชำระรวม")).toBeVisible();
  await expect(page.getByText(/^\d+ บิล$/)).toBeVisible();
  await page.getByRole("link", { name: "ชำระแล้ว", exact: true }).click();
  await expect(page).toHaveURL(/status=paid/);
  await expect(page.getByRole("cell", { name: "ชำระแล้ว" }).first()).toBeVisible();

  await page.goto("/en/invoices");
  await expect(page.getByRole("heading", { name: "Bills" })).toBeVisible();
  await expect(page.getByText("Total outstanding")).toBeVisible();
});

test("bill amount validation (translated)", async ({ page }) => {
  await newJobWithItem(page);
  const bill = billSection(page);
  await bill.getByRole("textbox", { name: "ยอดเงินตามบิล (บาท)" }).fill("12.345");
  await bill.getByRole("button", { name: "บันทึกบิล" }).click();
  await expect(page.getByText("กรุณากรอกจำนวนเงิน (ทศนิยมไม่เกิน 2 ตำแหน่ง)")).toBeVisible();
  await bill.getByRole("textbox", { name: "ยอดเงินตามบิล (บาท)" }).fill("");
  await bill.getByRole("button", { name: "บันทึกบิล" }).click();
  await expect(page.getByText("กรุณากรอกข้อมูลช่องนี้").first()).toBeVisible();
});
