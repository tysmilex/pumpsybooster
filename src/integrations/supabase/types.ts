export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: Json
          entity_id: string | null
          entity_type: string | null
          id: string
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: Json
          entity_id?: string | null
          entity_type?: string | null
          id?: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: Json
          entity_id?: string | null
          entity_type?: string | null
          id?: string
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          id: number
          large_order_threshold_ngn: number
          low_balance_threshold_ngn: number
          updated_at: string
        }
        Insert: {
          id?: number
          large_order_threshold_ngn?: number
          low_balance_threshold_ngn?: number
          updated_at?: string
        }
        Update: {
          id?: number
          large_order_threshold_ngn?: number
          low_balance_threshold_ngn?: number
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          fx_rate_ngn_per_usd: number
          fx_rate_updated_at: string | null
          id: number
          jap_api_url: string
          markup_multiplier: number
          markup_percent: number
          updated_at: string
        }
        Insert: {
          fx_rate_ngn_per_usd?: number
          fx_rate_updated_at?: string | null
          id?: number
          jap_api_url?: string
          markup_multiplier?: number
          markup_percent?: number
          updated_at?: string
        }
        Update: {
          fx_rate_ngn_per_usd?: number
          fx_rate_updated_at?: string | null
          id?: number
          jap_api_url?: string
          markup_multiplier?: number
          markup_percent?: number
          updated_at?: string
        }
        Relationships: []
      }
      customer_profiles: {
        Row: {
          created_at: string
          notes: string | null
          status: Database["public"]["Enums"]["customer_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["customer_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["customer_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      funding_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          method: Database["public"]["Enums"]["funding_method"]
          notes: string | null
          reference: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["funding_status"]
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["funding_method"]
          notes?: string | null
          reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["funding_status"]
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["funding_method"]
          notes?: string | null
          reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["funding_status"]
          user_id?: string
        }
        Relationships: []
      }
      n1_import_stg: {
        Row: {
          cancellable: boolean | null
          category: string | null
          cost_per_1k: number | null
          max_order: number | null
          min_order: number | null
          name: string | null
          platform: string | null
          raw: Json | null
          refill: boolean | null
          service_id: string
          service_type: string | null
        }
        Insert: {
          cancellable?: boolean | null
          category?: string | null
          cost_per_1k?: number | null
          max_order?: number | null
          min_order?: number | null
          name?: string | null
          platform?: string | null
          raw?: Json | null
          refill?: boolean | null
          service_id: string
          service_type?: string | null
        }
        Update: {
          cancellable?: boolean | null
          category?: string | null
          cost_per_1k?: number | null
          max_order?: number | null
          min_order?: number | null
          name?: string | null
          platform?: string | null
          raw?: Json | null
          refill?: boolean | null
          service_id?: string
          service_type?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          admin_notes: string | null
          created_at: string
          error_message: string | null
          id: string
          last_synced_at: string | null
          link: string
          notes: string | null
          price: number
          product_id: string | null
          provider: string | null
          provider_cost_ngn: number | null
          provider_order_id: string | null
          provider_raw: Json | null
          provider_service_id_snapshot: string | null
          provider_status: string | null
          quantity: number
          remains: number | null
          service_id: string
          start_count: number | null
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          last_synced_at?: string | null
          link: string
          notes?: string | null
          price: number
          product_id?: string | null
          provider?: string | null
          provider_cost_ngn?: number | null
          provider_order_id?: string | null
          provider_raw?: Json | null
          provider_service_id_snapshot?: string | null
          provider_status?: string | null
          quantity: number
          remains?: number | null
          service_id: string
          start_count?: number | null
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          last_synced_at?: string | null
          link?: string
          notes?: string | null
          price?: number
          product_id?: string | null
          provider?: string | null
          provider_cost_ngn?: number | null
          provider_order_id?: string | null
          provider_raw?: Json | null
          provider_service_id_snapshot?: string | null
          provider_status?: string | null
          quantity?: number
          remains?: number | null
          service_id?: string
          start_count?: number | null
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          avg_time: string | null
          backup_provider: string | null
          backup_provider_service_id: string | null
          category: string | null
          created_at: string
          description: string | null
          disabled_reason: string | null
          display_name: string
          id: string
          is_active: boolean
          platform: string
          price_override_per_1k: number | null
          provider: string
          provider_service_id: string
          refill_status: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          avg_time?: string | null
          backup_provider?: string | null
          backup_provider_service_id?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          disabled_reason?: string | null
          display_name: string
          id?: string
          is_active?: boolean
          platform: string
          price_override_per_1k?: number | null
          provider?: string
          provider_service_id: string
          refill_status?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          avg_time?: string | null
          backup_provider?: string | null
          backup_provider_service_id?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          disabled_reason?: string | null
          display_name?: string
          id?: string
          is_active?: boolean
          platform?: string
          price_override_per_1k?: number | null
          provider?: string
          provider_service_id?: string
          refill_status?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      provider_balance_cache: {
        Row: {
          balance_ngn: number | null
          balance_usd: number | null
          currency: string | null
          error: string | null
          fetched_at: string
          id: number
        }
        Insert: {
          balance_ngn?: number | null
          balance_usd?: number | null
          currency?: string | null
          error?: string | null
          fetched_at?: string
          id?: number
        }
        Update: {
          balance_ngn?: number | null
          balance_usd?: number | null
          currency?: string | null
          error?: string | null
          fetched_at?: string
          id?: number
        }
        Relationships: []
      }
      provider_services: {
        Row: {
          cancellable: boolean
          category: string | null
          cost_per_1k: number
          created_at: string
          id: string
          last_synced_at: string
          max_order: number
          min_order: number
          name: string
          platform: string | null
          provider: string
          raw: Json | null
          refill: boolean
          service_id: string
          service_type: string | null
          updated_at: string
        }
        Insert: {
          cancellable?: boolean
          category?: string | null
          cost_per_1k: number
          created_at?: string
          id?: string
          last_synced_at?: string
          max_order?: number
          min_order?: number
          name: string
          platform?: string | null
          provider?: string
          raw?: Json | null
          refill?: boolean
          service_id: string
          service_type?: string | null
          updated_at?: string
        }
        Update: {
          cancellable?: boolean
          category?: string | null
          cost_per_1k?: number
          created_at?: string
          id?: string
          last_synced_at?: string
          max_order?: number
          min_order?: number
          name?: string
          platform?: string | null
          provider?: string
          raw?: Json | null
          refill?: boolean
          service_id?: string
          service_type?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      providers: {
        Row: {
          api_key_env: string
          api_url: string
          balance: number | null
          balance_currency: string | null
          balance_updated_at: string | null
          code: string
          created_at: string
          id: string
          is_active: boolean
          last_error: string | null
          last_error_at: string | null
          low_balance_threshold: number | null
          markup_percent: number | null
          name: string
          updated_at: string
        }
        Insert: {
          api_key_env: string
          api_url: string
          balance?: number | null
          balance_currency?: string | null
          balance_updated_at?: string | null
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_error?: string | null
          last_error_at?: string | null
          low_balance_threshold?: number | null
          markup_percent?: number | null
          name: string
          updated_at?: string
        }
        Update: {
          api_key_env?: string
          api_url?: string
          balance?: number | null
          balance_currency?: string | null
          balance_updated_at?: string | null
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_error?: string | null
          last_error_at?: string | null
          low_balance_threshold?: number | null
          markup_percent?: number | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          avg_completion_time: string | null
          category: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          max_quantity: number
          min_quantity: number
          name: string
          platform: string
          previous_provider_price_usd: number | null
          price_changed_at: string | null
          price_is_manual: boolean
          price_per_unit: number
          provider: string | null
          provider_price_usd: number | null
          provider_service_id: string | null
          refill_days: number | null
          refill_type: Database["public"]["Enums"]["refill_type"]
          supports_drip_feed: boolean
        }
        Insert: {
          avg_completion_time?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          max_quantity?: number
          min_quantity?: number
          name: string
          platform: string
          previous_provider_price_usd?: number | null
          price_changed_at?: string | null
          price_is_manual?: boolean
          price_per_unit: number
          provider?: string | null
          provider_price_usd?: number | null
          provider_service_id?: string | null
          refill_days?: number | null
          refill_type?: Database["public"]["Enums"]["refill_type"]
          supports_drip_feed?: boolean
        }
        Update: {
          avg_completion_time?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          max_quantity?: number
          min_quantity?: number
          name?: string
          platform?: string
          previous_provider_price_usd?: number | null
          price_changed_at?: string | null
          price_is_manual?: boolean
          price_per_unit?: number
          provider?: string | null
          provider_price_usd?: number | null
          provider_service_id?: string | null
          refill_days?: number | null
          refill_type?: Database["public"]["Enums"]["refill_type"]
          supports_drip_feed?: boolean
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: string
          related_funding_id: string | null
          related_order_id: string | null
          type: Database["public"]["Enums"]["txn_type"]
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description: string
          id?: string
          related_funding_id?: string | null
          related_order_id?: string | null
          type: Database["public"]["Enums"]["txn_type"]
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: string
          related_funding_id?: string | null
          related_order_id?: string | null
          type?: Database["public"]["Enums"]["txn_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_related_funding_id_fkey"
            columns: ["related_funding_id"]
            isOneToOne: false
            referencedRelation: "funding_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          balance: number
          created_at: string
          currency: string
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          currency?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          currency?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          created_at: string
          error: string | null
          event_type: string | null
          id: string
          payload: Json
          provider: string
          reconciled: boolean
          reference: string | null
          status: string
        }
        Insert: {
          created_at?: string
          error?: string | null
          event_type?: string | null
          id?: string
          payload?: Json
          provider: string
          reconciled?: boolean
          reference?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          event_type?: string | null
          id?: string
          payload?: Json
          provider?: string
          reconciled?: boolean
          reference?: string | null
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_wallet: {
        Args: {
          p_admin_id: string
          p_amount: number
          p_reason: string
          p_user_id: string
        }
        Returns: {
          balance: number
          created_at: string
          currency: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "wallets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_funding: {
        Args: { p_admin_id: string; p_funding_id: string }
        Returns: {
          amount: number
          created_at: string
          id: string
          method: Database["public"]["Enums"]["funding_method"]
          notes: string | null
          reference: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["funding_status"]
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "funding_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      credit_wallet_paystack: {
        Args: { p_amount: number; p_reference: string; p_user_id: string }
        Returns: {
          amount: number
          created_at: string
          id: string
          method: Database["public"]["Enums"]["funding_method"]
          notes: string | null
          reference: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["funding_status"]
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "funding_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      partial_refund_order: {
        Args: { p_order_id: string; p_reason: string; p_refund_amount: number }
        Returns: {
          admin_notes: string | null
          created_at: string
          error_message: string | null
          id: string
          last_synced_at: string | null
          link: string
          notes: string | null
          price: number
          product_id: string | null
          provider: string | null
          provider_cost_ngn: number | null
          provider_order_id: string | null
          provider_raw: Json | null
          provider_service_id_snapshot: string | null
          provider_status: string | null
          quantity: number
          remains: number | null
          service_id: string
          start_count: number | null
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      place_product_order: {
        Args: {
          p_link: string
          p_product_id: string
          p_quantity: number
          p_user_id: string
        }
        Returns: {
          admin_notes: string | null
          created_at: string
          error_message: string | null
          id: string
          last_synced_at: string | null
          link: string
          notes: string | null
          price: number
          product_id: string | null
          provider: string | null
          provider_cost_ngn: number | null
          provider_order_id: string | null
          provider_raw: Json | null
          provider_service_id_snapshot: string | null
          provider_status: string | null
          quantity: number
          remains: number | null
          service_id: string
          start_count: number | null
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refund_order: {
        Args: { p_order_id: string; p_reason: string }
        Returns: {
          admin_notes: string | null
          created_at: string
          error_message: string | null
          id: string
          last_synced_at: string | null
          link: string
          notes: string | null
          price: number
          product_id: string | null
          provider: string | null
          provider_cost_ngn: number | null
          provider_order_id: string | null
          provider_raw: Json | null
          provider_service_id_snapshot: string | null
          provider_status: string | null
          quantity: number
          remains: number | null
          service_id: string
          start_count: number | null
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reject_funding: {
        Args: { p_admin_id: string; p_funding_id: string; p_reason: string }
        Returns: {
          amount: number
          created_at: string
          id: string
          method: Database["public"]["Enums"]["funding_method"]
          notes: string | null
          reference: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["funding_status"]
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "funding_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "user"
      customer_status: "active" | "suspended" | "banned"
      funding_method:
        | "paystack"
        | "flutterwave"
        | "bank_transfer"
        | "crypto_usdt"
      funding_status: "pending" | "approved" | "rejected"
      order_status:
        | "pending"
        | "processing"
        | "completed"
        | "cancelled"
        | "refunded"
      refill_type: "no_refill" | "refill" | "non_drop"
      txn_type: "credit" | "debit"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      customer_status: ["active", "suspended", "banned"],
      funding_method: [
        "paystack",
        "flutterwave",
        "bank_transfer",
        "crypto_usdt",
      ],
      funding_status: ["pending", "approved", "rejected"],
      order_status: [
        "pending",
        "processing",
        "completed",
        "cancelled",
        "refunded",
      ],
      refill_type: ["no_refill", "refill", "non_drop"],
      txn_type: ["credit", "debit"],
    },
  },
} as const
