
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "customers": {
                  Row: {
                    "address": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"full_name": string,"id": string,"note": string | null,"phone_1": string,"phone_1_digits": string | null,"phone_2": string | null,"phone_2_digits": string | null,"search_text": string | null,"tax_branch": string | null,"tax_id": string | null,"updated_at": string,"updated_by": string | null,"customer_last_visit_at": string | null,"vehicle_count": number | null
                  }
                  ComputedFields: "customer_last_visit_at" | "vehicle_count"
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"full_name": string,"id"?: string,"note"?: string | null,"phone_1": string,"phone_1_digits"?: never,"phone_2"?: string | null,"phone_2_digits"?: never,"search_text"?: never,"tax_branch"?: string | null,"tax_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"full_name"?: string,"id"?: string,"note"?: string | null,"phone_1"?: string,"phone_1_digits"?: never,"phone_2"?: string | null,"phone_2_digits"?: never,"search_text"?: never,"tax_branch"?: string | null,"tax_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customers_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "created_at": string,"created_by": string | null,"deleted_at": string | null,"deleted_by": string | null,"doc_type": Database["public"]['Enums']["document_type"],"file_name": string,"id": string,"job_id": string,"mime_type": string,"size_bytes": number,"storage_path": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"doc_type": Database["public"]['Enums']["document_type"],"file_name": string,"id"?: string,"job_id": string,"mime_type": string,"size_bytes": number,"storage_path": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"doc_type"?: Database["public"]['Enums']["document_type"],"file_name"?: string,"id"?: string,"job_id"?: string,"mime_type"?: string,"size_bytes"?: number,"storage_path"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invoice_items": {
                  Row: {
                    "description": string,"id": string,"invoice_id": string,"line_total": number,"quantity": number,"sort_order": number,"type": Database["public"]['Enums']["job_item_type"],"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"id"?: string,"invoice_id": string,"line_total": number,"quantity": number,"sort_order": number,"type": Database["public"]['Enums']["job_item_type"],"unit_price": number
                  }
                  Update: {
                    "description"?: string,"id"?: string,"invoice_id"?: string,"line_total"?: number,"quantity"?: number,"sort_order"?: number,"type"?: Database["public"]['Enums']["job_item_type"],"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_items_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "created_at": string,"created_by": string | null,"discount": number,"id": string,"invoice_number": string,"issued_at": string,"job_id": string,"note": string | null,"paid_amount": number,"paid_at": string | null,"paper_number": string | null,"payment_status": Database["public"]['Enums']["payment_status"],"snapshot": NonNullable<Json>,"status": Database["public"]['Enums']["invoice_status"],"subtotal": number,"total": number,"updated_at": string,"updated_by": string | null,"vat_amount": number,"vat_inclusive": boolean,"vat_rate": number,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null,"balance": number | null
                  }
                  ComputedFields: "balance"
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"discount"?: number,"id"?: string,"invoice_number": string,"issued_at"?: string,"job_id": string,"note"?: string | null,"paid_amount"?: number,"paid_at"?: string | null,"paper_number"?: string | null,"payment_status"?: Database["public"]['Enums']["payment_status"],"snapshot": NonNullable<Json>,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal": number,"total": number,"updated_at"?: string,"updated_by"?: string | null,"vat_amount"?: number,"vat_inclusive"?: boolean,"vat_rate"?: number,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"discount"?: number,"id"?: string,"invoice_number"?: string,"issued_at"?: string,"job_id"?: string,"note"?: string | null,"paid_amount"?: number,"paid_at"?: string | null,"paper_number"?: string | null,"payment_status"?: Database["public"]['Enums']["payment_status"],"snapshot"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal"?: number,"total"?: number,"updated_at"?: string,"updated_by"?: string | null,"vat_amount"?: number,"vat_inclusive"?: boolean,"vat_rate"?: number,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"job_items": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string,"id": string,"job_id": string,"line_total": number | null,"quantity": number,"sort_order": number,"type": Database["public"]['Enums']["job_item_type"],"unit_price": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description": string,"id"?: string,"job_id": string,"line_total"?: never,"quantity"?: number,"sort_order"?: number,"type"?: Database["public"]['Enums']["job_item_type"],"unit_price"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string,"id"?: string,"job_id"?: string,"line_total"?: never,"quantity"?: number,"sort_order"?: number,"type"?: Database["public"]['Enums']["job_item_type"],"unit_price"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_items_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_items_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_items_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"job_status_history": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"from_status": Database["public"]['Enums']["job_status"] | null,"id": number,"job_id": string,"to_status": Database["public"]['Enums']["job_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["job_status"] | null,"id"?: never,"job_id": string,"to_status": Database["public"]['Enums']["job_status"]
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["job_status"] | null,"id"?: never,"job_id"?: string,"to_status"?: Database["public"]['Enums']["job_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_status_history_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"created_by": string | null,"customer_complaint": string | null,"customer_id": string,"deleted_at": string | null,"delivered_at": string | null,"id": string,"inspection_report": string | null,"job_number": string,"mileage_in": number,"next_service_date": string | null,"next_service_mileage": number | null,"received_at": string,"reminder_notified_at": string | null,"reminder_status": Database["public"]['Enums']["reminder_status"],"search_text": string | null,"status": Database["public"]['Enums']["job_status"],"updated_at": string,"updated_by": string | null,"vehicle_id": string,"job_items_total": number | null
                  }
                  ComputedFields: "job_items_total"
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_complaint"?: string | null,"customer_id": string,"deleted_at"?: string | null,"delivered_at"?: string | null,"id"?: string,"inspection_report"?: string | null,"job_number": string,"mileage_in": number,"next_service_date"?: string | null,"next_service_mileage"?: number | null,"received_at"?: string,"reminder_notified_at"?: string | null,"reminder_status"?: Database["public"]['Enums']["reminder_status"],"search_text"?: never,"status"?: Database["public"]['Enums']["job_status"],"updated_at"?: string,"updated_by"?: string | null,"vehicle_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_complaint"?: string | null,"customer_id"?: string,"deleted_at"?: string | null,"delivered_at"?: string | null,"id"?: string,"inspection_report"?: string | null,"job_number"?: string,"mileage_in"?: number,"next_service_date"?: string | null,"next_service_mileage"?: number | null,"received_at"?: string,"reminder_notified_at"?: string | null,"reminder_status"?: Database["public"]['Enums']["reminder_status"],"search_text"?: never,"status"?: Database["public"]['Enums']["job_status"],"updated_at"?: string,"updated_by"?: string | null,"vehicle_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_vehicle_id_fkey"
      columns: ["vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"created_by": string | null,"id": string,"invoice_id": string,"method": Database["public"]['Enums']["payment_method"],"note": string | null,"paid_at": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"invoice_id": string,"method"?: Database["public"]['Enums']["payment_method"],"note"?: string | null,"paid_at"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"invoice_id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"note"?: string | null,"paid_at"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"is_active": boolean,"role": Database["public"]['Enums']["user_role"],"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id": string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"provinces": {
                  Row: {
                    "id": number,"name_th": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id": number,"name_th": string,"sort_order": number
                  }
                  Update: {
                    "id"?: number,"name_th"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"shop_settings": {
                  Row: {
                    "address": string | null,"address_en": string | null,"branch_label": string | null,"created_at": string,"created_by": string | null,"default_vat_rate": number,"id": boolean,"invoice_footer": string | null,"phone": string | null,"prices_include_vat": boolean,"shop_name": string,"shop_name_en": string | null,"tax_id": string | null,"updated_at": string,"updated_by": string | null,"vat_registered": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"address_en"?: string | null,"branch_label"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_vat_rate"?: number,"id"?: boolean,"invoice_footer"?: string | null,"phone"?: string | null,"prices_include_vat"?: boolean,"shop_name": string,"shop_name_en"?: string | null,"tax_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"vat_registered"?: boolean
                  }
                  Update: {
                    "address"?: string | null,"address_en"?: string | null,"branch_label"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_vat_rate"?: number,"id"?: boolean,"invoice_footer"?: string | null,"phone"?: string | null,"prices_include_vat"?: boolean,"shop_name"?: string,"shop_name_en"?: string | null,"tax_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"vat_registered"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "shop_settings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shop_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"vehicle_brands": {
                  Row: {
                    "aliases": (string)[],"name_en": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "aliases"?: (string)[],"name_en": string,"sort_order"?: number
                  }
                  Update: {
                    "aliases"?: (string)[],"name_en"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"vehicle_owner_changes": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"from_customer_id": string | null,"id": string,"to_customer_id": string,"vehicle_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_customer_id"?: string | null,"id"?: string,"to_customer_id": string,"vehicle_id": string
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_customer_id"?: string | null,"id"?: string,"to_customer_id"?: string,"vehicle_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicle_owner_changes_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicle_owner_changes_from_customer_id_fkey"
      columns: ["from_customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicle_owner_changes_to_customer_id_fkey"
      columns: ["to_customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicle_owner_changes_vehicle_id_fkey"
      columns: ["vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["id"]
    }
                  ]
                },"vehicles": {
                  Row: {
                    "brand": string,"color": string | null,"created_at": string,"created_by": string | null,"customer_id": string,"deleted_at": string | null,"id": string,"model": string,"note": string | null,"plate_compact": string | null,"plate_number": string | null,"plate_province": string | null,"plate_type": Database["public"]['Enums']["plate_type"],"search_text": string | null,"updated_at": string,"updated_by": string | null,"vin": string | null,"year": number | null,"open_job": {
              "completed_at": string | null,
"created_at": string,
"created_by": string | null,
"customer_complaint": string | null,
"customer_id": string,
"deleted_at": string | null,
"delivered_at": string | null,
"id": string,
"inspection_report": string | null,
"job_number": string,
"mileage_in": number,
"next_service_date": string | null,
"next_service_mileage": number | null,
"received_at": string,
"reminder_notified_at": string | null,
"reminder_status": Database["public"]['Enums']["reminder_status"],
"search_text": string | null,
"status": Database["public"]['Enums']["job_status"],
"updated_at": string,
"updated_by": string | null,
"vehicle_id": string
            } | null,"vehicle_last_mileage": number | null,"vehicle_last_visit_at": string | null
                  }
                  ComputedFields: "open_job" | "vehicle_last_mileage" | "vehicle_last_visit_at"
                  Insert: {
                    "brand": string,"color"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id": string,"deleted_at"?: string | null,"id"?: string,"model": string,"note"?: string | null,"plate_compact"?: never,"plate_number"?: string | null,"plate_province"?: string | null,"plate_type"?: Database["public"]['Enums']["plate_type"],"search_text"?: never,"updated_at"?: string,"updated_by"?: string | null,"vin"?: string | null,"year"?: number | null
                  }
                  Update: {
                    "brand"?: string,"color"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string,"deleted_at"?: string | null,"id"?: string,"model"?: string,"note"?: string | null,"plate_compact"?: never,"plate_number"?: string | null,"plate_province"?: string | null,"plate_type"?: Database["public"]['Enums']["plate_type"],"search_text"?: never,"updated_at"?: string,"updated_by"?: string | null,"vin"?: string | null,"year"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicles_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicles_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicles_plate_province_fkey"
      columns: ["plate_province"]
isOneToOne: false
      referencedRelation: "provinces"
      referencedColumns: ["name_th"]
    },{
      foreignKeyName: "vehicles_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "balance":
{ Args: { "i": Omit<Database["public"]['Tables']["invoices"]['Row'], Database["public"]['Tables']["invoices"]['ComputedFields']> }; Returns: number
                           },
"create_job":
{ Args: { "p_customer_complaint"?: string,"p_mileage_in": number,"p_vehicle_id": string }; Returns: {
              "completed_at": string | null,
"created_at": string,
"created_by": string | null,
"customer_complaint": string | null,
"customer_id": string,
"deleted_at": string | null,
"delivered_at": string | null,
"id": string,
"inspection_report": string | null,
"job_number": string,
"mileage_in": number,
"next_service_date": string | null,
"next_service_mileage": number | null,
"received_at": string,
"reminder_notified_at": string | null,
"reminder_status": Database["public"]['Enums']["reminder_status"],
"search_text": string | null,
"status": Database["public"]['Enums']["job_status"],
"updated_at": string,
"updated_by": string | null,
"vehicle_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_vehicle":
{ Args: { "p_new_customer"?: Json,"p_vehicle": Json }; Returns: string
                           },
"customer_last_visit_at":
{ Args: { "c": Omit<Database["public"]['Tables']["customers"]['Row'], Database["public"]['Tables']["customers"]['ComputedFields']> }; Returns: string
                           },
"dashboard_summary":
{ Args: Record<PropertyKey, never>; Returns: {
              "completed_today": number,"delivered_today": number,"in_shop": Json,"received_today": number,"unpaid_count": number,"unpaid_total": number
            }[]
                           },
"escape_like":
{ Args: { "input": string }; Returns: string
                           },
"filter_customers":
{ Args: { "q": string }; Returns: {
              "address": string | null,
"created_at": string,
"created_by": string | null,
"deleted_at": string | null,
"full_name": string,
"id": string,
"note": string | null,
"phone_1": string,
"phone_1_digits": string | null,
"phone_2": string | null,
"phone_2_digits": string | null,
"search_text": string | null,
"tax_branch": string | null,
"tax_id": string | null,
"updated_at": string,
"updated_by": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "customers"
        isOneToOne: false
        isSetofReturn: true
      } },
"filter_invoices":
{ Args: { "q": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"discount": number,
"id": string,
"invoice_number": string,
"issued_at": string,
"job_id": string,
"note": string | null,
"paid_amount": number,
"paid_at": string | null,
"paper_number": string | null,
"payment_status": Database["public"]['Enums']["payment_status"],
"snapshot": NonNullable<Json>,
"status": Database["public"]['Enums']["invoice_status"],
"subtotal": number,
"total": number,
"updated_at": string,
"updated_by": string | null,
"vat_amount": number,
"vat_inclusive": boolean,
"vat_rate": number,
"void_reason": string | null,
"voided_at": string | null,
"voided_by": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "invoices"
        isOneToOne: false
        isSetofReturn: true
      } },
"filter_jobs":
{ Args: { "q": string }; Returns: {
              "completed_at": string | null,
"created_at": string,
"created_by": string | null,
"customer_complaint": string | null,
"customer_id": string,
"deleted_at": string | null,
"delivered_at": string | null,
"id": string,
"inspection_report": string | null,
"job_number": string,
"mileage_in": number,
"next_service_date": string | null,
"next_service_mileage": number | null,
"received_at": string,
"reminder_notified_at": string | null,
"reminder_status": Database["public"]['Enums']["reminder_status"],
"search_text": string | null,
"status": Database["public"]['Enums']["job_status"],
"updated_at": string,
"updated_by": string | null,
"vehicle_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"filter_vehicles":
{ Args: { "q": string }; Returns: {
              "brand": string,
"color": string | null,
"created_at": string,
"created_by": string | null,
"customer_id": string,
"deleted_at": string | null,
"id": string,
"model": string,
"note": string | null,
"plate_compact": string | null,
"plate_number": string | null,
"plate_province": string | null,
"plate_type": Database["public"]['Enums']["plate_type"],
"search_text": string | null,
"updated_at": string,
"updated_by": string | null,
"vin": string | null,
"year": number | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "vehicles"
        isOneToOne: false
        isSetofReturn: true
      } },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"issue_invoice":
{ Args: { "p_discount"?: number,"p_job_id": string,"p_vat_inclusive"?: boolean,"p_vat_rate"?: number }; Returns: {
              "created_at": string,
"created_by": string | null,
"discount": number,
"id": string,
"invoice_number": string,
"issued_at": string,
"job_id": string,
"note": string | null,
"paid_amount": number,
"paid_at": string | null,
"paper_number": string | null,
"payment_status": Database["public"]['Enums']["payment_status"],
"snapshot": NonNullable<Json>,
"status": Database["public"]['Enums']["invoice_status"],
"subtotal": number,
"total": number,
"updated_at": string,
"updated_by": string | null,
"vat_amount": number,
"vat_inclusive": boolean,
"vat_rate": number,
"void_reason": string | null,
"voided_at": string | null,
"voided_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "invoices"
        isOneToOne: true
        isSetofReturn: false
      } },
"job_items_total":
{ Args: { "j": Omit<Database["public"]['Tables']["jobs"]['Row'], Database["public"]['Tables']["jobs"]['ComputedFields']> }; Returns: number
                           },
"normalize_phone":
{ Args: { "input": string }; Returns: string
                           },
"normalize_plate":
{ Args: { "input": string }; Returns: string
                           },
"normalize_search_text":
{ Args: { "input": string }; Returns: string
                           },
"normalize_thai":
{ Args: { "input": string }; Returns: string
                           },
"normalize_vin":
{ Args: { "input": string }; Returns: string
                           },
"open_job":
{ Args: { "v": Omit<Database["public"]['Tables']["vehicles"]['Row'], Database["public"]['Tables']["vehicles"]['ComputedFields']> }; Returns: {
              "completed_at": string | null,
"created_at": string,
"created_by": string | null,
"customer_complaint": string | null,
"customer_id": string,
"deleted_at": string | null,
"delivered_at": string | null,
"id": string,
"inspection_report": string | null,
"job_number": string,
"mileage_in": number,
"next_service_date": string | null,
"next_service_mileage": number | null,
"received_at": string,
"reminder_notified_at": string | null,
"reminder_status": Database["public"]['Enums']["reminder_status"],
"search_text": string | null,
"status": Database["public"]['Enums']["job_status"],
"updated_at": string,
"updated_by": string | null,
"vehicle_id": string
            }
                          SetofOptions: {
          from: "vehicles"
          to: "jobs"
          isOneToOne: true
          isSetofReturn: true
        } },
"record_bill":
{ Args: { "p_issued_on"?: string,"p_job_id": string,"p_note"?: string,"p_paper_number"?: string,"p_total": number }; Returns: {
              "created_at": string,
"created_by": string | null,
"discount": number,
"id": string,
"invoice_number": string,
"issued_at": string,
"job_id": string,
"note": string | null,
"paid_amount": number,
"paid_at": string | null,
"paper_number": string | null,
"payment_status": Database["public"]['Enums']["payment_status"],
"snapshot": NonNullable<Json>,
"status": Database["public"]['Enums']["invoice_status"],
"subtotal": number,
"total": number,
"updated_at": string,
"updated_by": string | null,
"vat_amount": number,
"vat_inclusive": boolean,
"vat_rate": number,
"void_reason": string | null,
"voided_at": string | null,
"voided_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "invoices"
        isOneToOne: true
        isSetofReturn: false
      } },
"save_job_items":
{ Args: { "p_items": Json,"p_job_id": string }; Returns: undefined
                           },
"search_all":
{ Args: { "max_results"?: number,"q": string }; Returns: {
              "id": string,"kind": string,"matched_field": string,"matched_text": string,"meta": Json,"rank": number,"title": string
            }[]
                           },
"service_due":
{ Args: { "p_days_ahead"?: number,"p_days_overdue"?: number }; Returns: {
              "brand": string,"customer_id": string,"customer_name": string,"days_until": number,"job_id": string,"last_mileage": number,"model": string,"next_service_date": string,"next_service_mileage": number,"phone_1": string,"plate_number": string,"plate_province": string,"plate_type": Database["public"]['Enums']["plate_type"],"reminder_notified_at": string,"reminder_status": Database["public"]['Enums']["reminder_status"],"vehicle_id": string
            }[]
                           },
"vehicle_count":
{ Args: { "c": Omit<Database["public"]['Tables']["customers"]['Row'], Database["public"]['Tables']["customers"]['ComputedFields']> }; Returns: number
                           },
"vehicle_last_mileage":
{ Args: { "v": Omit<Database["public"]['Tables']["vehicles"]['Row'], Database["public"]['Tables']["vehicles"]['ComputedFields']> }; Returns: number
                           },
"vehicle_last_visit_at":
{ Args: { "v": Omit<Database["public"]['Tables']["vehicles"]['Row'], Database["public"]['Tables']["vehicles"]['ComputedFields']> }; Returns: string
                           },
"void_invoice":
{ Args: { "p_invoice_id": string,"p_reason": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"discount": number,
"id": string,
"invoice_number": string,
"issued_at": string,
"job_id": string,
"note": string | null,
"paid_amount": number,
"paid_at": string | null,
"paper_number": string | null,
"payment_status": Database["public"]['Enums']["payment_status"],
"snapshot": NonNullable<Json>,
"status": Database["public"]['Enums']["invoice_status"],
"subtotal": number,
"total": number,
"updated_at": string,
"updated_by": string | null,
"vat_amount": number,
"vat_inclusive": boolean,
"vat_rate": number,
"void_reason": string | null,
"voided_at": string | null,
"voided_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "invoices"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "document_type": "intake_form"|"work_order"|"repair_list"|"invoice_scan"|"photo"|"other","invoice_status": "issued"|"void","job_item_type": "part"|"labor"|"other","job_status": "received"|"inspecting"|"waiting_parts"|"in_progress"|"completed"|"delivered"|"cancelled","payment_method": "cash"|"transfer"|"promptpay"|"card"|"other","payment_status": "unpaid"|"partial"|"paid","plate_type": "normal"|"red"|"none","reminder_status": "none"|"pending"|"notified"|"done","user_role": "owner"|"staff"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "document_type": ["intake_form", "work_order", "repair_list", "invoice_scan", "photo", "other"],"invoice_status": ["issued", "void"],"job_item_type": ["part", "labor", "other"],"job_status": ["received", "inspecting", "waiting_parts", "in_progress", "completed", "delivered", "cancelled"],"payment_method": ["cash", "transfer", "promptpay", "card", "other"],"payment_status": ["unpaid", "partial", "paid"],"plate_type": ["normal", "red", "none"],"reminder_status": ["none", "pending", "notified", "done"],"user_role": ["owner", "staff"]
          }
        }
} as const
