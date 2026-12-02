export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: Database['public']['Enums']['audit_action'];
          actor_role: string;
          changed_columns: string[] | null;
          created_at: string;
          created_by: string | null;
          id: string;
          new_data: Json | null;
          old_data: Json | null;
          record_id: string | null;
          table_name: string;
          table_schema: string;
        };
        ComputedFields: never;
        Insert: {
          action: Database['public']['Enums']['audit_action'];
          actor_role: string;
          changed_columns?: string[] | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          new_data?: Json | null;
          old_data?: Json | null;
          record_id?: string | null;
          table_name: string;
          table_schema: string;
        };
        Update: {
          action?: Database['public']['Enums']['audit_action'];
          actor_role?: string;
          changed_columns?: string[] | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          new_data?: Json | null;
          old_data?: Json | null;
          record_id?: string | null;
          table_name?: string;
          table_schema?: string;
        };
        Relationships: [];
      };
      carriers: {
        Row: {
          archived_at: string | null;
          contact_name: string | null;
          contact_phone: string | null;
          country_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_active: boolean;
          legal_name: string;
          notes: string | null;
          tax_id: string | null;
          trade_name: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          country_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          legal_name: string;
          notes?: string | null;
          tax_id?: string | null;
          trade_name?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          country_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          legal_name?: string;
          notes?: string | null;
          tax_id?: string | null;
          trade_name?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'carriers_country_id_fkey';
            columns: ['country_id'];
            isOneToOne: false;
            referencedRelation: 'countries';
            referencedColumns: ['id'];
          },
        ];
      };
      category_compatibility: {
        Row: {
          category_a_id: string;
          category_b_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          level: Database['public']['Enums']['compatibility_level'];
          rule: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_a_id: string;
          category_b_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          level: Database['public']['Enums']['compatibility_level'];
          rule?: string | null;
          updated_at?: string;
        };
        Update: {
          category_a_id?: string;
          category_b_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          level?: Database['public']['Enums']['compatibility_level'];
          rule?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'category_compatibility_category_a_id_fkey';
            columns: ['category_a_id'];
            isOneToOne: false;
            referencedRelation: 'product_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'category_compatibility_category_b_id_fkey';
            columns: ['category_b_id'];
            isOneToOne: false;
            referencedRelation: 'product_categories';
            referencedColumns: ['id'];
          },
        ];
      };
      cost_profiles: {
        Row: {
          archived_at: string | null;
          components: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          currency: string;
          fixed_per_day: number;
          id: string;
          name: string;
          notes: string | null;
          overtime_per_hour: number;
          per_hour: number;
          per_km: number;
          updated_at: string;
          valid_from: string;
          valid_to: string | null;
          vehicle_type_id: string | null;
          waiting_per_hour: number;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          components?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          currency: string;
          fixed_per_day: number;
          id?: string;
          name: string;
          notes?: string | null;
          overtime_per_hour?: number;
          per_hour?: number;
          per_km: number;
          updated_at?: string;
          valid_from: string;
          valid_to?: string | null;
          vehicle_type_id?: string | null;
          waiting_per_hour?: number;
        };
        Update: {
          archived_at?: string | null;
          components?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          fixed_per_day?: number;
          id?: string;
          name?: string;
          notes?: string | null;
          overtime_per_hour?: number;
          per_hour?: number;
          per_km?: number;
          updated_at?: string;
          valid_from?: string;
          valid_to?: string | null;
          vehicle_type_id?: string | null;
          waiting_per_hour?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'cost_profiles_vehicle_type_id_fkey';
            columns: ['vehicle_type_id'];
            isOneToOne: false;
            referencedRelation: 'vehicle_types';
            referencedColumns: ['id'];
          },
        ];
      };
      countries: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string | null;
          currency_code: string;
          default_tax_rate_pct: number;
          document_format: NonNullable<Json>;
          id: string;
          is_active: boolean;
          iso_code: string;
          name: string;
          time_zone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          currency_code: string;
          default_tax_rate_pct?: number;
          document_format?: NonNullable<Json>;
          id?: string;
          is_active?: boolean;
          iso_code: string;
          name: string;
          time_zone: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          currency_code?: string;
          default_tax_rate_pct?: number;
          document_format?: NonNullable<Json>;
          id?: string;
          is_active?: boolean;
          iso_code?: string;
          name?: string;
          time_zone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      departments: {
        Row: {
          archived_at: string | null;
          code: string;
          country_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          code: string;
          country_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          code?: string;
          country_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'departments_country_id_fkey';
            columns: ['country_id'];
            isOneToOne: false;
            referencedRelation: 'countries';
            referencedColumns: ['id'];
          },
        ];
      };
      drivers: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string | null;
          default_vehicle_id: string | null;
          full_name: string;
          id: string;
          is_active: boolean;
          license_class: string | null;
          license_expires_on: string | null;
          license_number: string | null;
          notes: string | null;
          phone: string | null;
          profile_id: string | null;
          region_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          default_vehicle_id?: string | null;
          full_name: string;
          id?: string;
          is_active?: boolean;
          license_class?: string | null;
          license_expires_on?: string | null;
          license_number?: string | null;
          notes?: string | null;
          phone?: string | null;
          profile_id?: string | null;
          region_id: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          default_vehicle_id?: string | null;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          license_class?: string | null;
          license_expires_on?: string | null;
          license_number?: string | null;
          notes?: string | null;
          phone?: string | null;
          profile_id?: string | null;
          region_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'drivers_default_vehicle_id_fkey';
            columns: ['default_vehicle_id'];
            isOneToOne: false;
            referencedRelation: 'vehicles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'drivers_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'drivers_region_id_fkey';
            columns: ['region_id'];
            isOneToOne: false;
            referencedRelation: 'regions';
            referencedColumns: ['id'];
          },
        ];
      };
      helpers: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string | null;
          default_vehicle_id: string | null;
          full_name: string;
          id: string;
          is_active: boolean;
          notes: string | null;
          phone: string | null;
          profile_id: string | null;
          region_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          default_vehicle_id?: string | null;
          full_name: string;
          id?: string;
          is_active?: boolean;
          notes?: string | null;
          phone?: string | null;
          profile_id?: string | null;
          region_id: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          default_vehicle_id?: string | null;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          notes?: string | null;
          phone?: string | null;
          profile_id?: string | null;
          region_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'helpers_default_vehicle_id_fkey';
            columns: ['default_vehicle_id'];
            isOneToOne: false;
            referencedRelation: 'vehicles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'helpers_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'helpers_region_id_fkey';
            columns: ['region_id'];
            isOneToOne: false;
            referencedRelation: 'regions';
            referencedColumns: ['id'];
          },
        ];
      };
      municipalities: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string | null;
          department_id: string;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          department_id: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          department_id?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'municipalities_department_id_fkey';
            columns: ['department_id'];
            isOneToOne: false;
            referencedRelation: 'departments';
            referencedColumns: ['id'];
          },
        ];
      };
      organizations: {
        Row: {
          archived_at: string | null;
          country_id: string;
          created_at: string;
          created_by: string | null;
          fiscal_address: string | null;
          fiscal_data: NonNullable<Json>;
          id: string;
          is_active: boolean;
          legal_name: string;
          notes: string | null;
          tax_id: string | null;
          trade_name: string | null;
          type: Database['public']['Enums']['organization_type'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          country_id: string;
          created_at?: string;
          created_by?: string | null;
          fiscal_address?: string | null;
          fiscal_data?: NonNullable<Json>;
          id?: string;
          is_active?: boolean;
          legal_name: string;
          notes?: string | null;
          tax_id?: string | null;
          trade_name?: string | null;
          type: Database['public']['Enums']['organization_type'];
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          country_id?: string;
          created_at?: string;
          created_by?: string | null;
          fiscal_address?: string | null;
          fiscal_data?: NonNullable<Json>;
          id?: string;
          is_active?: boolean;
          legal_name?: string;
          notes?: string | null;
          tax_id?: string | null;
          trade_name?: string | null;
          type?: Database['public']['Enums']['organization_type'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'organizations_country_id_fkey';
            columns: ['country_id'];
            isOneToOne: false;
            referencedRelation: 'countries';
            referencedColumns: ['id'];
          },
        ];
      };
      product_categories: {
        Row: {
          archived_at: string | null;
          code: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          code: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          code?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          archived_at: string | null;
          category_id: string;
          created_at: string;
          created_by: string | null;
          external_sku: string;
          fragile: boolean;
          height_m: number | null;
          id: string;
          is_active: boolean;
          length_m: number | null;
          max_stack_weight_kg: number | null;
          name: string;
          organization_id: string;
          packaging_unit: string;
          requires_cover: boolean;
          stackable: boolean;
          unit_volume_m3: number;
          unit_weight_kg: number;
          units_per_pallet: number | null;
          updated_at: string;
          width_m: number | null;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          category_id: string;
          created_at?: string;
          created_by?: string | null;
          external_sku: string;
          fragile?: boolean;
          height_m?: number | null;
          id?: string;
          is_active?: boolean;
          length_m?: number | null;
          max_stack_weight_kg?: number | null;
          name: string;
          organization_id: string;
          packaging_unit?: string;
          requires_cover?: boolean;
          stackable?: boolean;
          unit_volume_m3: number;
          unit_weight_kg: number;
          units_per_pallet?: number | null;
          updated_at?: string;
          width_m?: number | null;
        };
        Update: {
          archived_at?: string | null;
          category_id?: string;
          created_at?: string;
          created_by?: string | null;
          external_sku?: string;
          fragile?: boolean;
          height_m?: number | null;
          id?: string;
          is_active?: boolean;
          length_m?: number | null;
          max_stack_weight_kg?: number | null;
          name?: string;
          organization_id?: string;
          packaging_unit?: string;
          requires_cover?: boolean;
          stackable?: boolean;
          unit_volume_m3?: number;
          unit_weight_kg?: number;
          units_per_pallet?: number | null;
          updated_at?: string;
          width_m?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'product_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'products_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          created_by: string | null;
          email: string | null;
          full_name: string;
          id: string;
          is_active: boolean;
          organization_id: string | null;
          phone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          full_name?: string;
          id: string;
          is_active?: boolean;
          organization_id?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          organization_id?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      regions: {
        Row: {
          archived_at: string | null;
          boundary: unknown;
          code: string;
          country_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_active: boolean;
          name: string;
          notes: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          boundary?: unknown;
          code: string;
          country_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          notes?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          boundary?: unknown;
          code?: string;
          country_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'regions_country_id_fkey';
            columns: ['country_id'];
            isOneToOne: false;
            referencedRelation: 'countries';
            referencedColumns: ['id'];
          },
        ];
      };
      setting_definitions: {
        Row: {
          allowed_scopes: Database['public']['Enums']['setting_scope'][];
          archived_at: string | null;
          category: string;
          constraints: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          description_es: string;
          id: string;
          key: string;
          label_es: string;
          sort_order: number;
          unit: string | null;
          updated_at: string;
          value_type: Database['public']['Enums']['setting_value_type'];
        };
        ComputedFields: never;
        Insert: {
          allowed_scopes: Database['public']['Enums']['setting_scope'][];
          archived_at?: string | null;
          category: string;
          constraints?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          description_es: string;
          id?: string;
          key: string;
          label_es: string;
          sort_order?: number;
          unit?: string | null;
          updated_at?: string;
          value_type: Database['public']['Enums']['setting_value_type'];
        };
        Update: {
          allowed_scopes?: Database['public']['Enums']['setting_scope'][];
          archived_at?: string | null;
          category?: string;
          constraints?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          description_es?: string;
          id?: string;
          key?: string;
          label_es?: string;
          sort_order?: number;
          unit?: string | null;
          updated_at?: string;
          value_type?: Database['public']['Enums']['setting_value_type'];
        };
        Relationships: [];
      };
      settings: {
        Row: {
          country_id: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          notes: string | null;
          organization_id: string | null;
          region_id: string | null;
          scope: Database['public']['Enums']['setting_scope'];
          setting_key: string;
          updated_at: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          country_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          notes?: string | null;
          organization_id?: string | null;
          region_id?: string | null;
          scope: Database['public']['Enums']['setting_scope'];
          setting_key: string;
          updated_at?: string;
          value: NonNullable<Json>;
        };
        Update: {
          country_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          notes?: string | null;
          organization_id?: string | null;
          region_id?: string | null;
          scope?: Database['public']['Enums']['setting_scope'];
          setting_key?: string;
          updated_at?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'settings_country_id_fkey';
            columns: ['country_id'];
            isOneToOne: false;
            referencedRelation: 'countries';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'settings_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'settings_region_id_fkey';
            columns: ['region_id'];
            isOneToOne: false;
            referencedRelation: 'regions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'settings_setting_key_fkey';
            columns: ['setting_key'];
            isOneToOne: false;
            referencedRelation: 'setting_definitions';
            referencedColumns: ['key'];
          },
        ];
      };
      shifts: {
        Row: {
          created_at: string;
          created_by: string | null;
          day_of_week: number | null;
          driver_id: string | null;
          end_time: string;
          id: string;
          notes: string | null;
          on_date: string | null;
          start_time: string;
          updated_at: string;
          vehicle_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          day_of_week?: number | null;
          driver_id?: string | null;
          end_time: string;
          id?: string;
          notes?: string | null;
          on_date?: string | null;
          start_time: string;
          updated_at?: string;
          vehicle_id?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          day_of_week?: number | null;
          driver_id?: string | null;
          end_time?: string;
          id?: string;
          notes?: string | null;
          on_date?: string | null;
          start_time?: string;
          updated_at?: string;
          vehicle_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'shifts_driver_id_fkey';
            columns: ['driver_id'];
            isOneToOne: false;
            referencedRelation: 'drivers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'shifts_vehicle_id_fkey';
            columns: ['vehicle_id'];
            isOneToOne: false;
            referencedRelation: 'vehicles';
            referencedColumns: ['id'];
          },
        ];
      };
      site_loading_times: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          loading_time_s: number;
          notes: string | null;
          site_id: string;
          updated_at: string;
          vehicle_type_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          loading_time_s: number;
          notes?: string | null;
          site_id: string;
          updated_at?: string;
          vehicle_type_id?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          loading_time_s?: number;
          notes?: string | null;
          site_id?: string;
          updated_at?: string;
          vehicle_type_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'site_loading_times_site_id_fkey';
            columns: ['site_id'];
            isOneToOne: false;
            referencedRelation: 'sites';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'site_loading_times_vehicle_type_id_fkey';
            columns: ['vehicle_type_id'];
            isOneToOne: false;
            referencedRelation: 'vehicle_types';
            referencedColumns: ['id'];
          },
        ];
      };
      sites: {
        Row: {
          address: string | null;
          archived_at: string | null;
          code: string;
          created_at: string;
          created_by: string | null;
          has_forklift: boolean;
          id: string;
          is_active: boolean;
          kind: Database['public']['Enums']['site_kind'];
          lat: number | null;
          lng: number | null;
          loading_days: number[];
          loading_end: string;
          loading_start: string;
          municipality_id: string | null;
          name: string;
          notes: string | null;
          organization_id: string | null;
          point: unknown;
          region_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          archived_at?: string | null;
          code: string;
          created_at?: string;
          created_by?: string | null;
          has_forklift?: boolean;
          id?: string;
          is_active?: boolean;
          kind: Database['public']['Enums']['site_kind'];
          lat?: never;
          lng?: never;
          loading_days?: number[];
          loading_end: string;
          loading_start: string;
          municipality_id?: string | null;
          name: string;
          notes?: string | null;
          organization_id?: string | null;
          point: unknown;
          region_id: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          archived_at?: string | null;
          code?: string;
          created_at?: string;
          created_by?: string | null;
          has_forklift?: boolean;
          id?: string;
          is_active?: boolean;
          kind?: Database['public']['Enums']['site_kind'];
          lat?: never;
          lng?: never;
          loading_days?: number[];
          loading_end?: string;
          loading_start?: string;
          municipality_id?: string | null;
          name?: string;
          notes?: string | null;
          organization_id?: string | null;
          point?: unknown;
          region_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sites_municipality_id_fkey';
            columns: ['municipality_id'];
            isOneToOne: false;
            referencedRelation: 'municipalities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sites_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sites_region_id_fkey';
            columns: ['region_id'];
            isOneToOne: false;
            referencedRelation: 'regions';
            referencedColumns: ['id'];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          organization_id: string | null;
          role: Database['public']['Enums']['app_role'];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          organization_id?: string | null;
          role: Database['public']['Enums']['app_role'];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          organization_id?: string | null;
          role?: Database['public']['Enums']['app_role'];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_roles_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_roles_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      vehicle_availability: {
        Row: {
          created_at: string;
          created_by: string | null;
          ends_at: string;
          id: string;
          notes: string | null;
          reason: Database['public']['Enums']['availability_reason'];
          starts_at: string;
          updated_at: string;
          vehicle_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          ends_at: string;
          id?: string;
          notes?: string | null;
          reason: Database['public']['Enums']['availability_reason'];
          starts_at: string;
          updated_at?: string;
          vehicle_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          ends_at?: string;
          id?: string;
          notes?: string | null;
          reason?: Database['public']['Enums']['availability_reason'];
          starts_at?: string;
          updated_at?: string;
          vehicle_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vehicle_availability_vehicle_id_fkey';
            columns: ['vehicle_id'];
            isOneToOne: false;
            referencedRelation: 'vehicles';
            referencedColumns: ['id'];
          },
        ];
      };
      vehicle_types: {
        Row: {
          archived_at: string | null;
          axle_count: number;
          bed_length_m: number | null;
          bed_width_m: number | null;
          body_type: string;
          created_at: string;
          created_by: string | null;
          gross_weight_kg: number;
          height_m: number;
          id: string;
          is_articulated: boolean;
          max_load_height_m: number | null;
          name: string;
          notes: string | null;
          overall_length_m: number;
          payload_kg: number;
          updated_at: string;
          volume_m3: number;
          width_m: number;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          axle_count: number;
          bed_length_m?: number | null;
          bed_width_m?: number | null;
          body_type: string;
          created_at?: string;
          created_by?: string | null;
          gross_weight_kg: number;
          height_m: number;
          id?: string;
          is_articulated?: boolean;
          max_load_height_m?: number | null;
          name: string;
          notes?: string | null;
          overall_length_m: number;
          payload_kg: number;
          updated_at?: string;
          volume_m3: number;
          width_m: number;
        };
        Update: {
          archived_at?: string | null;
          axle_count?: number;
          bed_length_m?: number | null;
          bed_width_m?: number | null;
          body_type?: string;
          created_at?: string;
          created_by?: string | null;
          gross_weight_kg?: number;
          height_m?: number;
          id?: string;
          is_articulated?: boolean;
          max_load_height_m?: number | null;
          name?: string;
          notes?: string | null;
          overall_length_m?: number;
          payload_kg?: number;
          updated_at?: string;
          volume_m3?: number;
          width_m?: number;
        };
        Relationships: [];
      };
      vehicles: {
        Row: {
          archived_at: string | null;
          carrier_id: string | null;
          cost_profile_id: string | null;
          created_at: string;
          created_by: string | null;
          gps_device_id: string | null;
          home_site_id: string;
          id: string;
          notes: string | null;
          owner_type: Database['public']['Enums']['vehicle_owner_type'];
          plate: string;
          region_id: string;
          status: Database['public']['Enums']['vehicle_status'];
          updated_at: string;
          vehicle_type_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          carrier_id?: string | null;
          cost_profile_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          gps_device_id?: string | null;
          home_site_id: string;
          id?: string;
          notes?: string | null;
          owner_type?: Database['public']['Enums']['vehicle_owner_type'];
          plate: string;
          region_id: string;
          status?: Database['public']['Enums']['vehicle_status'];
          updated_at?: string;
          vehicle_type_id: string;
        };
        Update: {
          archived_at?: string | null;
          carrier_id?: string | null;
          cost_profile_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          gps_device_id?: string | null;
          home_site_id?: string;
          id?: string;
          notes?: string | null;
          owner_type?: Database['public']['Enums']['vehicle_owner_type'];
          plate?: string;
          region_id?: string;
          status?: Database['public']['Enums']['vehicle_status'];
          updated_at?: string;
          vehicle_type_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vehicles_carrier_id_fkey';
            columns: ['carrier_id'];
            isOneToOne: false;
            referencedRelation: 'carriers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vehicles_cost_profile_id_fkey';
            columns: ['cost_profile_id'];
            isOneToOne: false;
            referencedRelation: 'cost_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vehicles_home_site_id_fkey';
            columns: ['home_site_id'];
            isOneToOne: false;
            referencedRelation: 'sites';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vehicles_region_id_fkey';
            columns: ['region_id'];
            isOneToOne: false;
            referencedRelation: 'regions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vehicles_vehicle_type_id_fkey';
            columns: ['vehicle_type_id'];
            isOneToOne: false;
            referencedRelation: 'vehicle_types';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      resolve_setting: {
        Args: { p_key: string; p_organization_id?: string; p_region_id?: string };
        Returns: {
          scope: Database['public']['Enums']['setting_scope'];
          setting_id: string;
          value: Json;
        }[];
      };
    };
    Enums: {
      app_role:
        | 'admin'
        | 'logistics_manager'
        | 'planner'
        | 'driver'
        | 'helper'
        | 'company_viewer'
        | 'api_client';
      audit_action: 'insert' | 'update' | 'delete';
      availability_reason: 'maintenance' | 'breakdown' | 'other';
      compatibility_level: 'compatible' | 'compatible_with_rule' | 'incompatible';
      organization_type: 'operator' | 'group_company' | 'external_client';
      setting_scope: 'global' | 'country' | 'region' | 'organization';
      setting_value_type:
        | 'boolean'
        | 'integer'
        | 'decimal'
        | 'percent'
        | 'duration_s'
        | 'distance_m'
        | 'time_of_day'
        | 'text'
        | 'enum';
      site_kind: 'factory' | 'branch' | 'cedis' | 'yard';
      vehicle_owner_type: 'own' | 'partner';
      vehicle_status: 'available' | 'maintenance' | 'out_of_service';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: [
        'admin',
        'logistics_manager',
        'planner',
        'driver',
        'helper',
        'company_viewer',
        'api_client',
      ],
      audit_action: ['insert', 'update', 'delete'],
      availability_reason: ['maintenance', 'breakdown', 'other'],
      compatibility_level: ['compatible', 'compatible_with_rule', 'incompatible'],
      organization_type: ['operator', 'group_company', 'external_client'],
      setting_scope: ['global', 'country', 'region', 'organization'],
      setting_value_type: [
        'boolean',
        'integer',
        'decimal',
        'percent',
        'duration_s',
        'distance_m',
        'time_of_day',
        'text',
        'enum',
      ],
      site_kind: ['factory', 'branch', 'cedis', 'yard'],
      vehicle_owner_type: ['own', 'partner'],
      vehicle_status: ['available', 'maintenance', 'out_of_service'],
    },
  },
} as const;
