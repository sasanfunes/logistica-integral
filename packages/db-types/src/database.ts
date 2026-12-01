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
      audit_action: 'insert' | 'update' | 'delete';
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
      audit_action: ['insert', 'update', 'delete'],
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
    },
  },
} as const;
