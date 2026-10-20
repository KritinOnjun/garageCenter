// One row of public.search_all (see the search migration). meta depends on kind.
export type SearchKind = "customer" | "vehicle" | "job";

export type SearchResult = {
  kind: SearchKind;
  id: string;
  title: string;
  matched_field: string;
  matched_text: string;
  rank: number;
  meta: {
    phone_1?: string;
    phone_2?: string | null;
    brand?: string;
    model?: string;
    year?: number | null;
    color?: string | null;
    plate_type?: "normal" | "red" | "none";
    plate_number?: string | null;
    plate_province?: string | null;
    customer_name?: string;
    status?: string;
    received_at?: string;
    invoice_number?: string | null;
  };
};

export const SEARCH_KINDS: SearchKind[] = ["customer", "vehicle", "job"];
