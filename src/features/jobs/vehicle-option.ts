// Shape of a vehicle in the intake picker (returned by /api/vehicles/lookup).
export type IntakeVehicle = {
  id: string;
  plate_type: "normal" | "red" | "none";
  plate_number: string | null;
  plate_province: string | null;
  brand: string;
  model: string;
  year: number | null;
  color: string | null;
  last_mileage: number | null;
  last_visit_at: string | null;
  owner: { id: string; full_name: string; phone_1: string } | null;
  open_job: { id: string; job_number: string } | null;
};

export const INTAKE_VEHICLE_COLUMNS =
  `id, plate_type, plate_number, plate_province, brand, model, year, color,
  updated_at, vehicle_last_mileage, vehicle_last_visit_at,
  customers(id, full_name, phone_1), open_job(id, job_number)` as const;
