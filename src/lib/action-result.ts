// What every Server Action returns. Errors are translation keys, never text:
// `error` is a key in the `common` namespace unless the caller maps it, and
// `fieldErrors` values are `vmsg()` validation messages for form fields.

export type ActionError =
  | "session" // not signed in / deactivated
  | "unknown"
  | "notFound"
  | "invalid" // failed validation (fieldErrors has details)
  | (string & {}); // domain-specific keys, e.g. "hasVehicles"

export type ActionResult<T = null> =
  { ok: true; data: T } | { ok: false; error: ActionError; fieldErrors?: Record<string, string> };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(
  error: ActionError,
  fieldErrors?: Record<string, string>,
): { ok: false; error: ActionError; fieldErrors?: Record<string, string> } {
  return fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };
}
