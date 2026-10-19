import type messages from "../../messages/th.json";

// Zod schemas are shared by client and server, so they don't translate.
// They emit a key from the `validation` namespace (optionally with values),
// and the UI translates it with `useValidationMessage()`.

export type ValidationKey = keyof (typeof messages)["validation"];
export type ValidationValues = Record<string, string | number>;

const SEPARATOR = "|";

export function vmsg(key: ValidationKey, values?: ValidationValues): string {
  return values ? `${key}${SEPARATOR}${JSON.stringify(values)}` : key;
}

export function parseVmsg(message: string): { key: string; values?: ValidationValues } {
  const index = message.indexOf(SEPARATOR);
  if (index === -1) return { key: message };
  try {
    const values: unknown = JSON.parse(message.slice(index + 1));
    if (values && typeof values === "object") {
      return { key: message.slice(0, index), values: values as ValidationValues };
    }
  } catch {
    // Not one of ours; fall through to the bare key.
  }
  return { key: message.slice(0, index) };
}

/** First message per field path ("vehicle.brand", "owner.customer.phone_1", …) from a Zod error. */
export function fieldErrorsFrom(error: { issues: { path: PropertyKey[]; message: string }[] }) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.map(String).join(".");
    fieldErrors[path] ??= issue.message;
  }
  return fieldErrors;
}
