import type { NextRequest } from "next/server";
import { INTAKE_VEHICLE_COLUMNS, type IntakeVehicle } from "@/features/jobs/vehicle-option";
import { getCurrentUser } from "@/lib/auth/session";
import { isUuid } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

const LIMIT = 8;

type Row = {
  id: string;
  plate_type: IntakeVehicle["plate_type"];
  plate_number: string | null;
  plate_province: string | null;
  brand: string;
  model: string;
  year: number | null;
  color: string | null;
  vehicle_last_mileage: number | null;
  vehicle_last_visit_at: string | null;
  customers: { id: string; full_name: string; phone_1: string } | null;
  open_job: { id: string; job_number: string } | null;
};

function toOption(row: Row): IntakeVehicle {
  return {
    id: row.id,
    plate_type: row.plate_type,
    plate_number: row.plate_number,
    plate_province: row.plate_province,
    brand: row.brand,
    model: row.model,
    year: row.year,
    color: row.color,
    last_mileage: row.vehicle_last_mileage,
    last_visit_at: row.vehicle_last_visit_at,
    owner: row.customers,
    open_job: row.open_job,
  };
}

/**
 * Vehicle lookup for the intake flow (signed-in users only; RLS applies).
 *   ?q=1กข1234 / 0812345678 / สมชาย → up to 8 vehicles (plate, VIN, brand, owner name/phone)
 *   ?id=<uuid>                      → that one vehicle
 */
export async function GET(request: NextRequest) {
  if (!(await getCurrentUser())) return Response.json({ error: "session" }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const supabase = await createClient();

  const id = params.get("id");
  if (id) {
    if (!isUuid(id)) return Response.json({ vehicles: [] });
    const { data, error } = await supabase
      .from("vehicles")
      .select(INTAKE_VEHICLE_COLUMNS)
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) return Response.json({ error: "unknown" }, { status: 500 });
    return Response.json({ vehicles: data ? [toOption(data)] : [] });
  }

  const q = params.get("q")?.trim().slice(0, 100) ?? "";
  if (q.length < 2) return Response.json({ vehicles: [] });
  const { data, error } = await supabase
    .rpc("filter_vehicles", { q })
    .select(INTAKE_VEHICLE_COLUMNS)
    .order("updated_at", { ascending: false })
    .limit(LIMIT);
  if (error) {
    console.error("vehicle lookup failed", error.code, error.message);
    return Response.json({ error: "unknown" }, { status: 500 });
  }
  return Response.json({ vehicles: data.map(toOption) });
}
