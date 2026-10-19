import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";

// Used by `pnpm i18n:check` and its unit test. Pure: takes parsed JSON, returns problems.

type Messages = { [key: string]: string | Messages };

export function flattenMessages(messages: Messages, prefix = ""): Map<string, string> {
  const flat = new Map<string, string>();
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") flat.set(path, value);
    else for (const [k, v] of flattenMessages(value, path)) flat.set(k, v);
  }
  return flat;
}

/** Argument names used by an ICU message ({name}, {count, plural, …}, <b>…</b>). */
export function messageArguments(message: string): Set<string> {
  const names = new Set<string>();
  const visit = (elements: MessageFormatElement[]) => {
    for (const element of elements) {
      switch (element.type) {
        case TYPE.argument:
        case TYPE.number:
        case TYPE.date:
        case TYPE.time:
          names.add(element.value);
          break;
        case TYPE.plural:
        case TYPE.select:
          names.add(element.value);
          for (const option of Object.values(element.options)) visit(option.value);
          break;
        case TYPE.tag:
          names.add(`<${element.value}>`);
          visit(element.children);
          break;
        default:
          break;
      }
    }
  };
  visit(parse(message));
  return names;
}

export function checkMessages(catalogs: Record<string, Messages>): string[] {
  const problems: string[] = [];
  const flat = Object.fromEntries(
    Object.entries(catalogs).map(([locale, messages]) => [locale, flattenMessages(messages)]),
  );
  const allKeys = new Set(Object.values(flat).flatMap((map) => [...map.keys()]));
  const locales = Object.keys(flat);

  for (const key of [...allKeys].sort()) {
    const args: Record<string, string> = {};
    for (const locale of locales) {
      const message = flat[locale]!.get(key);
      if (message === undefined) {
        problems.push(`[${locale}] missing key: ${key}`);
        continue;
      }
      if (message.trim() === "") problems.push(`[${locale}] empty message: ${key}`);
      try {
        args[locale] = [...messageArguments(message)].sort().join(", ");
      } catch (error) {
        problems.push(`[${locale}] invalid ICU syntax in ${key}: ${(error as Error).message}`);
      }
    }
    const distinct = new Set(Object.values(args));
    if (distinct.size > 1) {
      const detail = Object.entries(args)
        .map(([locale, names]) => `${locale}={${names}}`)
        .join(" ");
      problems.push(`placeholders differ in ${key}: ${detail}`);
    }
  }
  return problems;
}
