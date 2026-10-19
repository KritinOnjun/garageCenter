// pnpm i18n:check — fails if th/en message files differ in keys or placeholders.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkMessages } from "../src/lib/i18n/check-messages";

const locales = ["th", "en"] as const;
const catalogs = Object.fromEntries(
  locales.map((locale) => [
    locale,
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "messages", `${locale}.json`), "utf8")),
  ]),
);

const problems = checkMessages(catalogs);
if (problems.length > 0) {
  console.error(`i18n check failed (${problems.length} problem(s)):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`i18n check passed: ${locales.join(", ")} have identical keys and placeholders.`);
