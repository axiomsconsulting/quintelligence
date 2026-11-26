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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      auction_history: {
        Row: {
          assets_in_sale_event: number | null
          auction_date: string | null
          created_at: string
          final_price: number | null
          id: string
          listing_price: number | null
          price_per_unit: number | null
          sale_event_id: string | null
          sale_event_type: string | null
          sold: boolean | null
          source: string | null
          total_price: number | null
          updated_at: string
          vin: string
        }
        Insert: {
          assets_in_sale_event?: number | null
          auction_date?: string | null
          created_at?: string
          final_price?: number | null
          id?: string
          listing_price?: number | null
          price_per_unit?: number | null
          sale_event_id?: string | null
          sale_event_type?: string | null
          sold?: boolean | null
          source?: string | null
          total_price?: number | null
          updated_at?: string
          vin: string
        }
        Update: {
          assets_in_sale_event?: number | null
          auction_date?: string | null
          created_at?: string
          final_price?: number | null
          id?: string
          listing_price?: number | null
          price_per_unit?: number | null
          sale_event_id?: string | null
          sale_event_type?: string | null
          sold?: boolean | null
          source?: string | null
          total_price?: number | null
          updated_at?: string
          vin?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          id: string
          ip_address: string | null
          resource_id: string | null
          resource_type: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          resource_id?: string | null
          resource_type: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          resource_id?: string | null
          resource_type?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      branding_settings: {
        Row: {
          api_display_url: string | null
          app_name: string
          client_name: string | null
          created_at: string
          default_language: string | null
          favicon_url: string | null
          id: string
          login_description: string | null
          logo_url: string | null
          tagline: string | null
          updated_at: string
        }
        Insert: {
          api_display_url?: string | null
          app_name?: string
          client_name?: string | null
          created_at?: string
          default_language?: string | null
          favicon_url?: string | null
          id?: string
          login_description?: string | null
          logo_url?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          api_display_url?: string | null
          app_name?: string
          client_name?: string | null
          created_at?: string
          default_language?: string | null
          favicon_url?: string | null
          id?: string
          login_description?: string | null
          logo_url?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      buses: {
        Row: {
          brand: string | null
          condition_rating: number | null
          created_at: string
          euro_norm: string | null
          height: number | null
          id: string
          kw: number | null
          make: string
          mileage: number
          model: string
          registration_date: string | null
          scrap_flg: boolean | null
          seats: number | null
          service_history_type: string | null
          standing_places: number | null
          status: string | null
          to_be_scrapped: boolean | null
          total_capacity: number | null
          updated_at: string
          user_id: string | null
          vehicle_condition: string | null
          vin: string | null
          window_type: string | null
          year: number
        }
        Insert: {
          brand?: string | null
          condition_rating?: number | null
          created_at?: string
          euro_norm?: string | null
          height?: number | null
          id?: string
          kw?: number | null
          make: string
          mileage: number
          model: string
          registration_date?: string | null
          scrap_flg?: boolean | null
          seats?: number | null
          service_history_type?: string | null
          standing_places?: number | null
          status?: string | null
          to_be_scrapped?: boolean | null
          total_capacity?: number | null
          updated_at?: string
          user_id?: string | null
          vehicle_condition?: string | null
          vin?: string | null
          window_type?: string | null
          year: number
        }
        Update: {
          brand?: string | null
          condition_rating?: number | null
          created_at?: string
          euro_norm?: string | null
          height?: number | null
          id?: string
          kw?: number | null
          make?: string
          mileage?: number
          model?: string
          registration_date?: string | null
          scrap_flg?: boolean | null
          seats?: number | null
          service_history_type?: string | null
          standing_places?: number | null
          status?: string | null
          to_be_scrapped?: boolean | null
          total_capacity?: number | null
          updated_at?: string
          user_id?: string | null
          vehicle_condition?: string | null
          vin?: string | null
          window_type?: string | null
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
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          max_budget?: number | null
          region: string
          shipping_sensitivity?: string | null
          target_euro_standard?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          max_budget?: number | null
          region?: string
          shipping_sensitivity?: string | null
          target_euro_standard?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      demo_control_sessions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          last_heartbeat: string
          pin: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          last_heartbeat?: string
          pin: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          last_heartbeat?: string
          pin?: string
        }
        Relationships: []
      }
      demo_settings: {
        Row: {
          default_delay: number
          default_scroll_speed: number
          demo_fetch_url: string | null
          enabled: boolean
          id: string
          mode: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          default_delay?: number
          default_scroll_speed?: number
          demo_fetch_url?: string | null
          enabled?: boolean
          id?: string
          mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          default_delay?: number
          default_scroll_speed?: number
          demo_fetch_url?: string | null
          enabled?: boolean
          id?: string
          mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      demo_steps: {
        Row: {
          actions: Json
          admin_only: boolean
          badge_level: string
          created_at: string
          description: string
          id: string
          is_selected: boolean
          route: string
          scroll_behavior: string
          sort_order: number
          speaker_notes: string | null
          step_delay: number | null
          step_key: string
          step_scroll_speed: number | null
          title: string
          updated_at: string
          wait_for_process: boolean
          wait_timeout: number
        }
        Insert: {
          actions?: Json
          admin_only?: boolean
          badge_level?: string
          created_at?: string
          description?: string
          id?: string
          is_selected?: boolean
          route: string
          scroll_behavior?: string
          sort_order?: number
          speaker_notes?: string | null
          step_delay?: number | null
          step_key: string
          step_scroll_speed?: number | null
          title: string
          updated_at?: string
          wait_for_process?: boolean
          wait_timeout?: number
        }
        Update: {
          actions?: Json
          admin_only?: boolean
          badge_level?: string
          created_at?: string
          description?: string
          id?: string
          is_selected?: boolean
          route?: string
          scroll_behavior?: string
          sort_order?: number
          speaker_notes?: string | null
          step_delay?: number | null
          step_key?: string
          step_scroll_speed?: number | null
          title?: string
          updated_at?: string
          wait_for_process?: boolean
          wait_timeout?: number
        }
        Relationships: []
      }
      firecrawl_usage: {
        Row: {
          created_at: string
          id: string
          job_id: string | null
          pages_scraped: number
          source_site: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          job_id?: string | null
          pages_scraped?: number
          source_site?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string | null
          pages_scraped?: number
          source_site?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "firecrawl_usage_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "scrape_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_access_logs: {
        Row: {
          accessed_at: string
          id: string
          ip_address: string | null
          pages_accessed: string[]
          session_id: string | null
          share_token: string
          user_agent: string | null
        }
        Insert: {
          accessed_at?: string
          id?: string
          ip_address?: string | null
          pages_accessed?: string[]
          session_id?: string | null
          share_token: string
          user_agent?: string | null
        }
        Update: {
          accessed_at?: string
          id?: string
          ip_address?: string | null
          pages_accessed?: string[]
          session_id?: string | null
          share_token?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      import_history: {
        Row: {
          created_at: string
          duration_seconds: number | null
          error_count: number
          error_details: Json | null
          file_name: string | null
          id: string
          import_type: string
          imported_record_ids: Json | null
          reverted_at: string | null
          skipped_count: number
          status: string
          success_count: number
          total_rows: number
          user_id: string | null
        }
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          error_count?: number
          error_details?: Json | null
          file_name?: string | null
          id?: string
          import_type: string
          imported_record_ids?: Json | null
          reverted_at?: string | null
          skipped_count?: number
          status?: string
          success_count?: number
          total_rows?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          error_count?: number
          error_details?: Json | null
          file_name?: string | null
          id?: string
          import_type?: string
          imported_record_ids?: Json | null
          reverted_at?: string | null
          skipped_count?: number
          status?: string
          success_count?: number
          total_rows?: number
          user_id?: string | null
        }
        Relationships: []
      }
      model_versions: {
        Row: {
          accuracy_score: number | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          mae: number | null
          name: string
          r_squared: number | null
          rmse: number | null
          trained_at: string | null
          training_data_count: number
          updated_at: string
          version_number: number
        }
        Insert: {
          accuracy_score?: number | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          mae?: number | null
          name: string
          r_squared?: number | null
          rmse?: number | null
          trained_at?: string | null
          training_data_count?: number
          updated_at?: string
          version_number: number
        }
        Update: {
          accuracy_score?: number | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          mae?: number | null
          name?: string
          r_squared?: number | null
          rmse?: number | null
          trained_at?: string | null
          training_data_count?: number
          updated_at?: string
          version_number?: number
        }
        Relationships: []
      }
      nav_settings: {
        Row: {
          enable_sub_menus: boolean
          id: string
          layout_mode: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          enable_sub_menus?: boolean
          id?: string
          layout_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enable_sub_menus?: boolean
          id?: string
          layout_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      original_selling_prices: {
        Row: {
          confidence_score: number
          created_at: string
          currency_original: string | null
          id: string
          image_url: string | null
          make: string
          model: string
          original_price_eur: number
          price_type: string | null
          source: string
          source_details: string | null
          updated_at: string
          variant: string | null
          year_from: number | null
          year_to: number | null
        }
        Insert: {
          confidence_score?: number
          created_at?: string
          currency_original?: string | null
          id?: string
          image_url?: string | null
          make: string
          model: string
          original_price_eur: number
          price_type?: string | null
          source?: string
          source_details?: string | null
          updated_at?: string
          variant?: string | null
          year_from?: number | null
          year_to?: number | null
        }
        Update: {
          confidence_score?: number
          created_at?: string
          currency_original?: string | null
          id?: string
          image_url?: string | null
          make?: string
          model?: string
          original_price_eur?: number
          price_type?: string | null
          source?: string
          source_details?: string | null
          updated_at?: string
          variant?: string | null
          year_from?: number | null
          year_to?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          email: string | null
          first_name: string | null
          id: string
          last_name: string | null
          location: string | null
          notify_email_alerts: boolean
          notify_price_alerts: boolean
          notify_weekly_digest: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          location?: string | null
          notify_email_alerts?: boolean
          notify_price_alerts?: boolean
          notify_weekly_digest?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          location?: string | null
          notify_email_alerts?: boolean
          notify_price_alerts?: boolean
          notify_weekly_digest?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reason_codes: {
        Row: {
          category: string
          code: string
          confidence_contribution: number
          created_at: string
          data_required: string[] | null
          description: string
          edited_by: string | null
          examples: string[] | null
          id: string
          impact_type: string
          is_default: boolean
          ml_weight: string
          name: string
          price_impact_max: number
          price_impact_min: number
          updated_at: string
        }
        Insert: {
          category: string
          code: string
          confidence_contribution?: number
          created_at?: string
          data_required?: string[] | null
          description: string
          edited_by?: string | null
          examples?: string[] | null
          id?: string
          impact_type: string
          is_default?: boolean
          ml_weight?: string
          name: string
          price_impact_max?: number
          price_impact_min?: number
          updated_at?: string
        }
        Update: {
          category?: string
          code?: string
          confidence_contribution?: number
          created_at?: string
          data_required?: string[] | null
          description?: string
          edited_by?: string | null
          examples?: string[] | null
          id?: string
          impact_type?: string
          is_default?: boolean
          ml_weight?: string
          name?: string
          price_impact_max?: number
          price_impact_min?: number
          updated_at?: string
        }
        Relationships: []
      }
      research_analyses: {
        Row: {
          created_at: string | null
          created_by: string | null
          data_limitations: string[] | null
          description: string | null
          feature_correlations: Json | null
          feature_importance: Json | null
          id: string
          model_metrics: Json | null
          name: string
          source: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          data_limitations?: string[] | null
          description?: string | null
          feature_correlations?: Json | null
          feature_importance?: Json | null
          id?: string
          model_metrics?: Json | null
          name: string
          source?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          data_limitations?: string[] | null
          description?: string | null
          feature_correlations?: Json | null
          feature_importance?: Json | null
          id?: string
          model_metrics?: Json | null
          name?: string
          source?: string | null
        }
        Relationships: []
      }
      scheduled_reports: {
        Row: {
          created_at: string
          frequency: string
          id: string
          is_active: boolean
          last_sent_at: string | null
          next_run_at: string | null
          recipients: string[]
          report_name: string
          report_type: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          frequency: string
          id?: string
          is_active?: boolean
          last_sent_at?: string | null
          next_run_at?: string | null
          recipients?: string[]
          report_name: string
          report_type: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_sent_at?: string | null
          next_run_at?: string | null
          recipients?: string[]
          report_name?: string
          report_type?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      scrape_credentials: {
        Row: {
          created_at: string
          email_encrypted: string
          id: string
          site_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          email_encrypted: string
          id?: string
          site_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          email_encrypted?: string
          id?: string
          site_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      scrape_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          items_found: number | null
          items_saved: number | null
          pages_scraped: number | null
          source_site: string
          source_url: string
          started_at: string | null
          status: string
          user_id: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          items_found?: number | null
          items_saved?: number | null
          pages_scraped?: number | null
          source_site: string
          source_url: string
          started_at?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          items_found?: number | null
          items_saved?: number | null
          pages_scraped?: number | null
          source_site?: string
          source_url?: string
          started_at?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      scrape_schedule_config: {
        Row: {
          created_at: string
          cron_expression: string
          cron_job_id: number | null
          id: string
          is_active: boolean
          last_triggered_at: string | null
          max_pages: number
          next_run_description: string | null
          schedule_type: string
          sites_to_scrape: string[]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          cron_expression?: string
          cron_job_id?: number | null
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          max_pages?: number
          next_run_description?: string | null
          schedule_type?: string
          sites_to_scrape?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          cron_expression?: string
          cron_job_id?: number | null
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          max_pages?: number
          next_run_description?: string | null
          schedule_type?: string
          sites_to_scrape?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      scraped_comparables: {
        Row: {
          asking_price: number | null
          auction_end_date: string | null
          condition_description: string | null
          country: string | null
          created_at: string
          currency: string | null
          data_quality_score: number | null
          engine_power_kw: number | null
          euro_norm: string | null
          fuel_type: string | null
          height_meters: number | null
          id: string
          image_url: string | null
          is_auction: boolean | null
          make: string | null
          mileage: number | null
          ml_processed: boolean | null
          model: string | null
          price_eur: number | null
          raw_data: Json | null
          region: string | null
          scraped_at: string
          seating_capacity: number | null
          source_site: string
          source_url: string | null
          title: string | null
          transmission: string | null
          updated_at: string
          variant: string | null
          vin: string | null
          year: number | null
        }
        Insert: {
          asking_price?: number | null
          auction_end_date?: string | null
          condition_description?: string | null
          country?: string | null
          created_at?: string
          currency?: string | null
          data_quality_score?: number | null
          engine_power_kw?: number | null
          euro_norm?: string | null
          fuel_type?: string | null
          height_meters?: number | null
          id?: string
          image_url?: string | null
          is_auction?: boolean | null
          make?: string | null
          mileage?: number | null
          ml_processed?: boolean | null
          model?: string | null
          price_eur?: number | null
          raw_data?: Json | null
          region?: string | null
          scraped_at?: string
          seating_capacity?: number | null
          source_site: string
          source_url?: string | null
          title?: string | null
          transmission?: string | null
          updated_at?: string
          variant?: string | null
          vin?: string | null
          year?: number | null
        }
        Update: {
          asking_price?: number | null
          auction_end_date?: string | null
          condition_description?: string | null
          country?: string | null
          created_at?: string
          currency?: string | null
          data_quality_score?: number | null
          engine_power_kw?: number | null
          euro_norm?: string | null
          fuel_type?: string | null
          height_meters?: number | null
          id?: string
          image_url?: string | null
          is_auction?: boolean | null
          make?: string | null
          mileage?: number | null
          ml_processed?: boolean | null
          model?: string | null
          price_eur?: number | null
          raw_data?: Json | null
          region?: string | null
          scraped_at?: string
          seating_capacity?: number | null
          source_site?: string
          source_url?: string | null
          title?: string | null
          transmission?: string | null
          updated_at?: string
          variant?: string | null
          vin?: string | null
          year?: number | null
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
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          liquidation_deadline?: string | null
          org_name: string
          storage_cost_per_day?: number | null
          updated_at?: string
          urgency_score?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          liquidation_deadline?: string | null
          org_name?: string
          storage_cost_per_day?: number | null
          updated_at?: string
          urgency_score?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      supported_languages: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          language_code: string
          language_name: string
          native_name: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          language_code: string
          language_name: string
          native_name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          language_code?: string
          language_name?: string
          native_name?: string
        }
        Relationships: []
      }
      themes: {
        Row: {
          border_radius: string | null
          colors: Json
          created_at: string
          description: string | null
          fonts: Json
          id: string
          is_active: boolean | null
          is_default: boolean | null
          name: string
          source_url: string | null
          updated_at: string
        }
        Insert: {
          border_radius?: string | null
          colors?: Json
          created_at?: string
          description?: string | null
          fonts?: Json
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name: string
          source_url?: string | null
          updated_at?: string
        }
        Update: {
          border_radius?: string | null
          colors?: Json
          created_at?: string
          description?: string | null
          fonts?: Json
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name?: string
          source_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      training_data: {
        Row: {
          actual_price: number | null
          adjustment_reason: string | null
          bus_id: string | null
          condition_rating: number | null
          created_at: string
          data_type: string
          id: string
          make: string | null
          mileage: number | null
          model: string | null
          predicted_price: number | null
          service_history_type: string | null
          source: string | null
          updated_at: string
          valuation_id: string | null
          year: number | null
        }
        Insert: {
          actual_price?: number | null
          adjustment_reason?: string | null
          bus_id?: string | null
          condition_rating?: number | null
          created_at?: string
          data_type: string
          id?: string
          make?: string | null
          mileage?: number | null
          model?: string | null
          predicted_price?: number | null
          service_history_type?: string | null
          source?: string | null
          updated_at?: string
          valuation_id?: string | null
          year?: number | null
        }
        Update: {
          actual_price?: number | null
          adjustment_reason?: string | null
          bus_id?: string | null
          condition_rating?: number | null
          created_at?: string
          data_type?: string
          id?: string
          make?: string | null
          mileage?: number | null
          model?: string | null
          predicted_price?: number | null
          service_history_type?: string | null
          source?: string | null
          updated_at?: string
          valuation_id?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "training_data_bus_id_fkey"
            columns: ["bus_id"]
            isOneToOne: false
            referencedRelation: "buses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_data_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: false
            referencedRelation: "valuation_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      training_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          data_points_used: number | null
          error_message: string | null
          id: string
          model_version_id: string | null
          started_at: string | null
          status: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          data_points_used?: number | null
          error_message?: string | null
          id?: string
          model_version_id?: string | null
          started_at?: string | null
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          data_points_used?: number | null
          error_message?: string | null
          id?: string
          model_version_id?: string | null
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_jobs_model_version_id_fkey"
            columns: ["model_version_id"]
            isOneToOne: false
            referencedRelation: "model_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      translations: {
        Row: {
          category: string | null
          created_at: string
          id: string
          language_code: string
          translation_key: string
          translation_value: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          language_code: string
          translation_key: string
          translation_value: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          language_code?: string
          translation_key?: string
          translation_value?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_dashboard_configs: {
        Row: {
          created_at: string
          id: string
          layout: Json
          onboarding_completed: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          layout?: Json
          onboarding_completed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          layout?: Json
          onboarding_completed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_feature_exploration: {
        Row: {
          feature_id: string
          first_visited_at: string
          id: string
          last_visited_at: string
          user_id: string
          visit_count: number
        }
        Insert: {
          feature_id: string
          first_visited_at?: string
          id?: string
          last_visited_at?: string
          user_id: string
          visit_count?: number
        }
        Update: {
          feature_id?: string
          first_visited_at?: string
          id?: string
          last_visited_at?: string
          user_id?: string
          visit_count?: number
        }
        Relationships: []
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
      valuation_logs: {
        Row: {
          bus_id: string | null
          buyer_persona_id: string | null
          confidence_score: number | null
          created_at: string
          id: string
          image_url: string | null
          input_data: Json
          output_data: Json
          reasoning: string | null
          recommended_price: number
          seller_profile_id: string | null
          user_id: string | null
        }
        Insert: {
          bus_id?: string | null
          buyer_persona_id?: string | null
          confidence_score?: number | null
          created_at?: string
          id?: string
          image_url?: string | null
          input_data: Json
          output_data: Json
          reasoning?: string | null
          recommended_price: number
          seller_profile_id?: string | null
          user_id?: string | null
        }
        Update: {
          bus_id?: string | null
          buyer_persona_id?: string | null
          confidence_score?: number | null
          created_at?: string
          id?: string
          image_url?: string | null
          input_data?: Json
          output_data?: Json
          reasoning?: string | null
          recommended_price?: number
          seller_profile_id?: string | null
          user_id?: string | null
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
      valuation_share_links: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          share_token: string
          valuation_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean
          share_token?: string
          valuation_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          share_token?: string
          valuation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "valuation_share_links_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: false
            referencedRelation: "valuation_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      version_history: {
        Row: {
          changes: string[]
          created_at: string
          credits_used: number | null
          cumulative_credits: number | null
          id: string
          is_current: boolean
          prompt_summary: string | null
          release_date: string
          title: string
          version: string
        }
        Insert: {
          changes?: string[]
          created_at?: string
          credits_used?: number | null
          cumulative_credits?: number | null
          id?: string
          is_current?: boolean
          prompt_summary?: string | null
          release_date?: string
          title: string
          version: string
        }
        Update: {
          changes?: string[]
          created_at?: string
          credits_used?: number | null
          cumulative_credits?: number | null
          id?: string
          is_current?: boolean
          prompt_summary?: string | null
          release_date?: string
          title?: string
          version?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      log_audit_event: {
        Args: {
          p_action: string
          p_details?: Json
          p_resource_id?: string
          p_resource_type: string
          p_user_id: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "user" | "superuser"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "user", "superuser"],
    },
  },
} as const
