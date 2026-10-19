import { vmsg, type ValidationKey } from "./validation";

// Maps Postgres / PostgREST errors raised by our constraints and triggers to
// translation keys. Anything unknown becomes "unknown" (and is logged by the caller).

type DbError = { code?: string; message?: string; details?: string | null } | null | undefined;

const UNIQUE_CONSTRAINTS: Record<string, { field: string; message: ValidationKey }> = {
  vehicles_plate_unique: { field: "plate_number", message: "duplicatePlate" },
  vehicles_vin_unique: { field: "vin", message: "duplicateVin" },
};

/** Messages raised by our triggers (`raise exception using message = ...`). */
const RAISED: Record<string, string> = {
  customer_has_vehicles: "hasVehicles",
  customer_deleted: "customerDeleted",
  job_items_locked_by_invoice: "locked",
  job_not_found: "notFound",
  document_path_invalid: "invalid",
  document_immutable: "invalid",
};

export type MappedDbError = { error: string; fieldErrors?: Record<string, string> };

export function mapDbError(error: DbError): MappedDbError {
  if (!error) return { error: "unknown" };
  const message = error.message ?? "";

  if (error.code === "23505") {
    for (const [constraint, target] of Object.entries(UNIQUE_CONSTRAINTS)) {
      if (message.includes(constraint)) {
        return { error: "invalid", fieldErrors: { [target.field]: vmsg(target.message) } };
      }
    }
  }
  if (error.code === "23514" && message === "vehicle_year_out_of_range") {
    return { error: "invalid", fieldErrors: { year: vmsg("invalid") } };
  }
  if (error.code === "42501") return { error: "session" };
  if (error.code === "PGRST116") return { error: "notFound" };

  const raised = RAISED[message];
  if (raised) return { error: raised };
  return { error: "unknown" };
}
