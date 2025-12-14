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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      buses: {
        Row: {
          condition_rating: number | null
          created_at: string
          id: string
          make: string
          mileage: number
          model: string
          service_history_type: string | null
          status: string | null
          updated_at: string
          vin: string | null
          year: number
        }
        Insert: {
          condition_rating?: number | null
          created_at?: string
          id?: string
          make: string
          mileage: number
          model: string
          service_history_type?: string | null
          status?: string | null
          updated_at?: string
          vin?: string | null
          year: number
        }
        Update: {
          condition_rating?: number | null
          created_at?: string
          id?: string
          make?: string
          mileage?: number
          model?: string
          service_history_type?: string | null
          status?: string | null
          updated_at?: string
          vin?: string | null
          year?: number
        }
        Relationships: []
      }
      buyer_personas: {
        Row: {
          created_at: string
          id: string
          max_budget: number | null
          region: string
          shipping_sensitivity: string | null
          target_euro_standard: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          max_budget?: number | null
          region: string
          shipping_sensitivity?: string | null
          target_euro_standard?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          max_budget?: number | null
          region?: string
          shipping_sensitivity?: string | null
          target_euro_standard?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seller_profiles: {
        Row: {
          created_at: string
          id: string
          liquidation_deadline: string | null
          org_name: string
          storage_cost_per_day: number | null
          updated_at: string
          urgency_score: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          liquidation_deadline?: string | null
          org_name: string
          storage_cost_per_day?: number | null
          updated_at?: string
          urgency_score?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          liquidation_deadline?: string | null
          org_name?: string
          storage_cost_per_day?: number | null
          updated_at?: string
          urgency_score?: number | null
        }
        Relationships: []
      }
      valuation_logs: {
        Row: {
          bus_id: string | null
          buyer_persona_id: string | null
          confidence_score: number | null
          created_at: string
          id: string
          input_data: Json
          output_data: Json
          reasoning: string | null
          recommended_price: number
          seller_profile_id: string | null
        }
        Insert: {
          bus_id?: string | null
          buyer_persona_id?: string | null
          confidence_score?: number | null
          created_at?: string
          id?: string
          input_data: Json
          output_data: Json
          reasoning?: string | null
          recommended_price: number
          seller_profile_id?: string | null
        }
        Update: {
          bus_id?: string | null
          buyer_persona_id?: string | null
          confidence_score?: number | null
          created_at?: string
          id?: string
          input_data?: Json
          output_data?: Json
          reasoning?: string | null
          recommended_price?: number
          seller_profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "valuation_logs_bus_id_fkey"
            columns: ["bus_id"]
            isOneToOne: false
            referencedRelation: "buses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valuation_logs_buyer_persona_id_fkey"
            columns: ["buyer_persona_id"]
            isOneToOne: false
            referencedRelation: "buyer_personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valuation_logs_seller_profile_id_fkey"
            columns: ["seller_profile_id"]
            isOneToOne: false
            referencedRelation: "seller_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
