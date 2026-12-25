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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          details: Json | null
          id: string
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_logs_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_audit_logs_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_audit_logs_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_audit_logs_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_links: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          file_name: string | null
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      call_participants: {
        Row: {
          call_id: string
          joined_at: string | null
          left_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          call_id: string
          joined_at?: string | null
          left_at?: string | null
          user_id: string
        }
        Update: {
          call_id?: string
          joined_at?: string | null
          left_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_participants_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      calls: {
        Row: {
          call_type: Database["public"]["Enums"]["call_type"]
          callee_id: string | null
          conversation_id: string
          ended_at: string | null
          id: string
          initiator_id: string
          started_at: string
          status: Database["public"]["Enums"]["call_status"]
        }
        ComputedFields: never
        Insert: {
          call_type?: Database["public"]["Enums"]["call_type"]
          callee_id?: string | null
          conversation_id: string
          ended_at?: string | null
          id?: string
          initiator_id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["call_status"]
        }
        Update: {
          call_type?: Database["public"]["Enums"]["call_type"]
          callee_id?: string | null
          conversation_id?: string
          ended_at?: string | null
          id?: string
          initiator_id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["call_status"]
        }
        Relationships: [
          {
            foreignKeyName: "calls_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_initiator_id_fkey"
            columns: ["initiator_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_initiator_id_fkey"
            columns: ["initiator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_initiator_id_fkey"
            columns: ["initiator_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_initiator_id_fkey"
            columns: ["initiator_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_backgrounds: {
        Row: {
          conversation_id: string | null
          id: string
          kind: Database["public"]["Enums"]["chat_background_kind"]
          scope: Database["public"]["Enums"]["chat_background_scope"]
          updated_at: string
          user_id: string
          value: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          id?: string
          kind: Database["public"]["Enums"]["chat_background_kind"]
          scope: Database["public"]["Enums"]["chat_background_scope"]
          updated_at?: string
          user_id?: string
          value: string
        }
        Update: {
          conversation_id?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["chat_background_kind"]
          scope?: Database["public"]["Enums"]["chat_background_scope"]
          updated_at?: string
          user_id?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_backgrounds_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_backgrounds_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_backgrounds_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_backgrounds_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_backgrounds_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_notification_settings: {
        Row: {
          contact_id: string
          custom_sound: string | null
          id: string
          mute_until: string | null
          muted: boolean
          schedule_end: string | null
          schedule_start: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          custom_sound?: string | null
          id?: string
          mute_until?: string | null
          muted?: boolean
          schedule_end?: string | null
          schedule_start?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          contact_id?: string
          custom_sound?: string | null
          id?: string
          mute_until?: string | null
          muted?: boolean
          schedule_end?: string | null
          schedule_start?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_notification_settings_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notification_settings_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notification_settings_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notification_settings_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notification_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notification_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notification_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_notification_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_keys: {
        Row: {
          conversation_id: string
          created_at: string
          device_id: string
          iv: string
          sender_device_id: string | null
          user_id: string
          wrapped_key: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          device_id: string
          iv: string
          sender_device_id?: string | null
          user_id: string
          wrapped_key: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          device_id?: string
          iv?: string
          sender_device_id?: string | null
          user_id?: string
          wrapped_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_keys_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_keys_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "device_public_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_keys_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_keys_sender_device_id_fkey"
            columns: ["sender_device_id"]
            isOneToOne: false
            referencedRelation: "device_public_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_keys_sender_device_id_fkey"
            columns: ["sender_device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_keys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_keys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_keys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_keys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          conversation_id: string
          joined_at: string
          last_read_at: string
          muted_until: string | null
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          joined_at?: string
          last_read_at?: string
          muted_until?: string | null
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          conversation_id?: string
          joined_at?: string
          last_read_at?: string
          muted_until?: string | null
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_pins: {
        Row: {
          conversation_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_pins_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          avatar_url: string | null
          created_at: string
          created_by: string | null
          disappearing_seconds: number
          id: string
          last_message_at: string
          title: string | null
          type: Database["public"]["Enums"]["conversation_type"]
          who_can_add_members: Database["public"]["Enums"]["group_permission"]
          who_can_pin: Database["public"]["Enums"]["group_permission"]
          who_can_send: Database["public"]["Enums"]["group_permission"]
          who_can_start_calls: Database["public"]["Enums"]["group_permission"]
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string | null
          disappearing_seconds?: number
          id?: string
          last_message_at?: string
          title?: string | null
          type?: Database["public"]["Enums"]["conversation_type"]
          who_can_add_members?: Database["public"]["Enums"]["group_permission"]
          who_can_pin?: Database["public"]["Enums"]["group_permission"]
          who_can_send?: Database["public"]["Enums"]["group_permission"]
          who_can_start_calls?: Database["public"]["Enums"]["group_permission"]
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string | null
          disappearing_seconds?: number
          id?: string
          last_message_at?: string
          title?: string | null
          type?: Database["public"]["Enums"]["conversation_type"]
          who_can_add_members?: Database["public"]["Enums"]["group_permission"]
          who_can_pin?: Database["public"]["Enums"]["group_permission"]
          who_can_send?: Database["public"]["Enums"]["group_permission"]
          who_can_start_calls?: Database["public"]["Enums"]["group_permission"]
        }
        Relationships: [
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      data_export_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_export_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_export_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_export_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_export_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          created_at: string
          id: string
          kek_iv: string | null
          kek_salt: string | null
          label: string
          last_active_at: string
          public_key: NonNullable<Json>
          user_id: string
          wrapped_private_key: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kek_iv?: string | null
          kek_salt?: string | null
          label?: string
          last_active_at?: string
          public_key: NonNullable<Json>
          user_id?: string
          wrapped_private_key?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kek_iv?: string | null
          kek_salt?: string | null
          label?: string
          last_active_at?: string
          public_key?: NonNullable<Json>
          user_id?: string
          wrapped_private_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_dedupe: {
        Row: {
          created_at: string
          dedupe_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key: string
        }
        Update: {
          created_at?: string
          dedupe_key?: string
        }
        Relationships: []
      }
      email_logs: {
        Row: {
          created_at: string
          email_type: string
          error_code: string | null
          id: string
          provider_message_id: string | null
          recipient: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_type: string
          error_code?: string | null
          id?: string
          provider_message_id?: string | null
          recipient: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email_type?: string
          error_code?: string | null
          id?: string
          provider_message_id?: string | null
          recipient?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          body_html: string
          body_text: string
          enabled: boolean
          key: string
          subject: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body_html: string
          body_text?: string
          enabled?: boolean
          key: string
          subject: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body_html?: string
          body_text?: string
          enabled?: boolean
          key?: string
          subject?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      email_verifications: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          purpose: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          purpose?: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          purpose?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fcm_credentials: {
        Row: {
          client_email: string | null
          enabled: boolean
          id: boolean
          private_key: string | null
          project_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          client_email?: string | null
          enabled?: boolean
          id?: boolean
          private_key?: string | null
          project_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          client_email?: string | null
          enabled?: boolean
          id?: boolean
          private_key?: string | null
          project_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      fcm_tokens: {
        Row: {
          app_id: string | null
          app_version: string | null
          created_at: string
          device_id: string | null
          device_label: string | null
          id: string
          last_seen_at: string
          platform: string
          revoked_at: string | null
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id?: string | null
          app_version?: string | null
          created_at?: string
          device_id?: string | null
          device_label?: string | null
          id?: string
          last_seen_at?: string
          platform?: string
          revoked_at?: string | null
          token: string
          user_id: string
        }
        Update: {
          app_id?: string | null
          app_version?: string | null
          created_at?: string
          device_id?: string | null
          device_label?: string | null
          id?: string
          last_seen_at?: string
          platform?: string
          revoked_at?: string | null
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          category: Database["public"]["Enums"]["feedback_category"]
          comment: string | null
          created_at: string
          feedback_date: string
          id: string
          rating: number
          status: Database["public"]["Enums"]["feedback_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["feedback_category"]
          comment?: string | null
          created_at?: string
          feedback_date?: string
          id?: string
          rating: number
          status?: Database["public"]["Enums"]["feedback_status"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["feedback_category"]
          comment?: string | null
          created_at?: string
          feedback_date?: string
          id?: string
          rating?: number
          status?: Database["public"]["Enums"]["feedback_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feedback_dismissals: {
        Row: {
          created_at: string
          dismissed_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dismissed_on?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          dismissed_on?: string
          user_id?: string
        }
        Relationships: []
      }
      file_transfers: {
        Row: {
          bytes_transferred: number
          completed_at: string | null
          conversation_id: string
          created_at: string
          error: string | null
          file_name: string
          file_size: number
          id: string
          message_id: string | null
          mime_type: string
          recipient_id: string
          relay_used: boolean
          sender_id: string
          sha256: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bytes_transferred?: number
          completed_at?: string | null
          conversation_id: string
          created_at?: string
          error?: string | null
          file_name: string
          file_size: number
          id?: string
          message_id?: string | null
          mime_type?: string
          recipient_id: string
          relay_used?: boolean
          sender_id: string
          sha256?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          bytes_transferred?: number
          completed_at?: string | null
          conversation_id?: string
          created_at?: string
          error?: string | null
          file_name?: string
          file_size?: number
          id?: string
          message_id?: string | null
          mime_type?: string
          recipient_id?: string
          relay_used?: boolean
          sender_id?: string
          sha256?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "file_transfers_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_transfers_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          receiver_id: string
          responded_at: string | null
          sender_id: string
          status: Database["public"]["Enums"]["friend_request_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string
          receiver_id: string
          responded_at?: string | null
          sender_id: string
          status?: Database["public"]["Enums"]["friend_request_status"]
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          receiver_id?: string
          responded_at?: string | null
          sender_id?: string
          status?: Database["public"]["Enums"]["friend_request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "friend_requests_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_call_participants: {
        Row: {
          audio_enabled: boolean
          group_call_id: string
          id: string
          joined_at: string
          last_seen_at: string
          left_at: string | null
          status: string
          user_id: string
          video_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          audio_enabled?: boolean
          group_call_id: string
          id?: string
          joined_at?: string
          last_seen_at?: string
          left_at?: string | null
          status?: string
          user_id: string
          video_enabled?: boolean
        }
        Update: {
          audio_enabled?: boolean
          group_call_id?: string
          id?: string
          joined_at?: string
          last_seen_at?: string
          left_at?: string | null
          status?: string
          user_id?: string
          video_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "group_call_participants_group_call_id_fkey"
            columns: ["group_call_id"]
            isOneToOne: false
            referencedRelation: "group_calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_calls: {
        Row: {
          call_type: Database["public"]["Enums"]["call_type"]
          conversation_id: string
          created_by: string
          ended_at: string | null
          id: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          call_type?: Database["public"]["Enums"]["call_type"]
          conversation_id: string
          created_by?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: string
        }
        Update: {
          call_type?: Database["public"]["Enums"]["call_type"]
          conversation_id?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_calls_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_calls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_calls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_calls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_calls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_invites: {
        Row: {
          conversation_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          max_uses: number | null
          revoked_at: string | null
          token: string
          uses: number
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          revoked_at?: string | null
          token: string
          uses?: number
        }
        Update: {
          conversation_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          revoked_at?: string | null
          token?: string
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      message_deletion_requests: {
        Row: {
          cancelled_at: string | null
          conversation_id: string
          created_at: string
          execute_after: string
          executed_at: string | null
          id: string
          message_id: string
          requested_by: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          conversation_id: string
          created_at?: string
          execute_after: string
          executed_at?: string | null
          id?: string
          message_id: string
          requested_by: string
        }
        Update: {
          cancelled_at?: string | null
          conversation_id?: string
          created_at?: string
          execute_after?: string
          executed_at?: string | null
          id?: string
          message_id?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_deletion_requests_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_deletions: {
        Row: {
          created_at: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_deletions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_pins: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          message_id: string
          pinned_by: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          message_id: string
          pinned_by: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          message_id?: string
          pinned_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_pins_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_pins_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_receipts: {
        Row: {
          delivered_at: string | null
          message_id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          delivered_at?: string | null
          message_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          delivered_at?: string | null
          message_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_receipts_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          ciphertext: string
          conversation_id: string
          created_at: string
          deleted_by: string | null
          deleted_for_everyone: boolean
          edited_at: string | null
          expires_at: string | null
          id: string
          iv: string
          media_meta: Json | null
          media_path: string | null
          movement_id: string | null
          msg_type: Database["public"]["Enums"]["message_type"]
          preview_text: string | null
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          ciphertext: string
          conversation_id: string
          created_at?: string
          deleted_by?: string | null
          deleted_for_everyone?: boolean
          edited_at?: string | null
          expires_at?: string | null
          id?: string
          iv: string
          media_meta?: Json | null
          media_path?: string | null
          movement_id?: string | null
          msg_type?: Database["public"]["Enums"]["message_type"]
          preview_text?: string | null
          reply_to_id?: string | null
          sender_id?: string
        }
        Update: {
          ciphertext?: string
          conversation_id?: string
          created_at?: string
          deleted_by?: string | null
          deleted_for_everyone?: boolean
          edited_at?: string | null
          expires_at?: string | null
          id?: string
          iv?: string
          media_meta?: Json | null
          media_path?: string | null
          movement_id?: string | null
          msg_type?: Database["public"]["Enums"]["message_type"]
          preview_text?: string | null
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messaging_privacy: {
        Row: {
          read_receipts: boolean
          recording_indicators: boolean
          typing_indicators: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          read_receipts?: boolean
          recording_indicators?: boolean
          typing_indicators?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          read_receipts?: boolean
          recording_indicators?: boolean
          typing_indicators?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      movement_settings: {
        Row: {
          allow_likes: boolean
          allow_replies: boolean
          fav_friends: string[]
          hidden_from: string[]
          like_audience: Database["public"]["Enums"]["visibility_level"]
          reply_audience: Database["public"]["Enums"]["visibility_level"]
          selected_contacts: string[]
          updated_at: string
          user_id: string
          video_sound_default: boolean
          view_audience: Database["public"]["Enums"]["visibility_level"]
        }
        ComputedFields: never
        Insert: {
          allow_likes?: boolean
          allow_replies?: boolean
          fav_friends?: string[]
          hidden_from?: string[]
          like_audience?: Database["public"]["Enums"]["visibility_level"]
          reply_audience?: Database["public"]["Enums"]["visibility_level"]
          selected_contacts?: string[]
          updated_at?: string
          user_id: string
          video_sound_default?: boolean
          view_audience?: Database["public"]["Enums"]["visibility_level"]
        }
        Update: {
          allow_likes?: boolean
          allow_replies?: boolean
          fav_friends?: string[]
          hidden_from?: string[]
          like_audience?: Database["public"]["Enums"]["visibility_level"]
          reply_audience?: Database["public"]["Enums"]["visibility_level"]
          selected_contacts?: string[]
          updated_at?: string
          user_id?: string
          video_sound_default?: boolean
          view_audience?: Database["public"]["Enums"]["visibility_level"]
        }
        Relationships: [
          {
            foreignKeyName: "movement_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movement_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movement_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movement_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_category_settings: {
        Row: {
          category: string
          enabled: boolean
          preview_enabled: boolean
          sound_enabled: boolean
          sound_id: string
          updated_at: string
          user_id: string
          vibration_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          category: string
          enabled?: boolean
          preview_enabled?: boolean
          sound_enabled?: boolean
          sound_id?: string
          updated_at?: string
          user_id?: string
          vibration_enabled?: boolean
        }
        Update: {
          category?: string
          enabled?: boolean
          preview_enabled?: boolean
          sound_enabled?: boolean
          sound_id?: string
          updated_at?: string
          user_id?: string
          vibration_enabled?: boolean
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          category: string
          created_at: string
          dedupe_key: string
          error: string | null
          event_id: string | null
          expires_at: string
          id: string
          reason: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          dedupe_key: string
          error?: string | null
          event_id?: string | null
          expires_at?: string
          id?: string
          reason?: string | null
          status?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          dedupe_key?: string
          error?: string | null
          event_id?: string | null
          expires_at?: string
          id?: string
          reason?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "notification_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_events: {
        Row: {
          actor_id: string | null
          body: string
          call_id: string | null
          category: string
          conversation_id: string | null
          created_at: string
          deep_link: string
          dismissed_at: string | null
          expires_at: string
          id: string
          message_id: string | null
          msg_type: string | null
          read_at: string | null
          story_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body: string
          call_id?: string | null
          category: string
          conversation_id?: string | null
          created_at?: string
          deep_link: string
          dismissed_at?: string | null
          expires_at?: string
          id?: string
          message_id?: string | null
          msg_type?: string | null
          read_at?: string | null
          story_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string
          call_id?: string | null
          category?: string
          conversation_id?: string | null
          created_at?: string
          deep_link?: string
          dismissed_at?: string | null
          expires_at?: string
          id?: string
          message_id?: string | null
          msg_type?: string | null
          read_at?: string | null
          story_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_events_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          activity_enabled: boolean
          alert_sound: string
          alert_volume: number
          call_sound: string
          calls_enabled: boolean
          dnd_enabled: boolean
          dnd_end: string
          dnd_start: string
          groups_enabled: boolean
          hide_content_on_lock_screen: boolean
          messages_enabled: boolean
          notification_preview: string
          preset: Database["public"]["Enums"]["privacy_preset"]
          preview_enabled: boolean
          quiet_hours_enabled: boolean
          quiet_hours_end: string
          quiet_hours_start: string
          sound_enabled: boolean
          updated_at: string
          user_id: string
          vibration_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          activity_enabled?: boolean
          alert_sound?: string
          alert_volume?: number
          call_sound?: string
          calls_enabled?: boolean
          dnd_enabled?: boolean
          dnd_end?: string
          dnd_start?: string
          groups_enabled?: boolean
          hide_content_on_lock_screen?: boolean
          messages_enabled?: boolean
          notification_preview?: string
          preset?: Database["public"]["Enums"]["privacy_preset"]
          preview_enabled?: boolean
          quiet_hours_enabled?: boolean
          quiet_hours_end?: string
          quiet_hours_start?: string
          sound_enabled?: boolean
          updated_at?: string
          user_id: string
          vibration_enabled?: boolean
        }
        Update: {
          activity_enabled?: boolean
          alert_sound?: string
          alert_volume?: number
          call_sound?: string
          calls_enabled?: boolean
          dnd_enabled?: boolean
          dnd_end?: string
          dnd_start?: string
          groups_enabled?: boolean
          hide_content_on_lock_screen?: boolean
          messages_enabled?: boolean
          notification_preview?: string
          preset?: Database["public"]["Enums"]["privacy_preset"]
          preview_enabled?: boolean
          quiet_hours_enabled?: boolean
          quiet_hours_end?: string
          quiet_hours_start?: string
          sound_enabled?: boolean
          updated_at?: string
          user_id?: string
          vibration_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      peek_payloads: {
        Row: {
          ciphertext: string
          conversation_id: string
          created_at: string
          expires_at: string | null
          iv: string
          media_meta: Json | null
          media_path: string | null
          message_id: string
          revoked_at: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          ciphertext: string
          conversation_id: string
          created_at?: string
          expires_at?: string | null
          iv: string
          media_meta?: Json | null
          media_path?: string | null
          message_id: string
          revoked_at?: string | null
          sender_id?: string
        }
        Update: {
          ciphertext?: string
          conversation_id?: string
          created_at?: string
          expires_at?: string | null
          iv?: string
          media_meta?: Json | null
          media_path?: string | null
          message_id?: string
          revoked_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "peek_payloads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_payloads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_payloads_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_payloads_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_payloads_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_payloads_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      peek_views: {
        Row: {
          message_id: string
          viewed_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          message_id: string
          viewed_at?: string
          viewer_id?: string
        }
        Update: {
          message_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "peek_views_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peek_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          description: string
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      policies: {
        Row: {
          applies_to: string
          archived_at: string | null
          category: string
          company_identity: string
          content: string
          created_at: string
          created_by: string | null
          description: string
          effective_date: string | null
          id: string
          is_public: boolean
          jurisdiction: string
          language: string
          legal_review_required: boolean
          legal_reviewed_at: string | null
          legal_reviewed_by: string | null
          mandatory: boolean
          policy_key: string
          requires_acceptance: boolean
          requires_reacceptance: boolean
          status: string
          title: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          applies_to?: string
          archived_at?: string | null
          category: string
          company_identity?: string
          content?: string
          created_at?: string
          created_by?: string | null
          description?: string
          effective_date?: string | null
          id?: string
          is_public?: boolean
          jurisdiction?: string
          language?: string
          legal_review_required?: boolean
          legal_reviewed_at?: string | null
          legal_reviewed_by?: string | null
          mandatory?: boolean
          policy_key: string
          requires_acceptance?: boolean
          requires_reacceptance?: boolean
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          applies_to?: string
          archived_at?: string | null
          category?: string
          company_identity?: string
          content?: string
          created_at?: string
          created_by?: string | null
          description?: string
          effective_date?: string | null
          id?: string
          is_public?: boolean
          jurisdiction?: string
          language?: string
          legal_review_required?: boolean
          legal_reviewed_at?: string | null
          legal_reviewed_by?: string | null
          mandatory?: boolean
          policy_key?: string
          requires_acceptance?: boolean
          requires_reacceptance?: boolean
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "policies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_legal_reviewed_by_fkey"
            columns: ["legal_reviewed_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_legal_reviewed_by_fkey"
            columns: ["legal_reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_legal_reviewed_by_fkey"
            columns: ["legal_reviewed_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_legal_reviewed_by_fkey"
            columns: ["legal_reviewed_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_acceptances: {
        Row: {
          accepted_at: string
          id: string
          policy_id: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          policy_id: string
          user_id: string
          version: number
        }
        Update: {
          accepted_at?: string
          id?: string
          policy_id?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "policy_acceptances_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          id: string
          policy_id: string | null
          policy_key: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          policy_id?: string | null
          policy_key?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          policy_id?: string | null
          policy_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "policy_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_audit_logs_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "policies"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_versions: {
        Row: {
          approved_by: string | null
          change_note: string
          content: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          policy_id: string
          published_at: string | null
          published_by: string | null
          status: string
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          change_note?: string
          content?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          policy_id: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          title: string
          version: number
        }
        Update: {
          approved_by?: string | null
          change_note?: string
          content?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          policy_id?: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "policy_versions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_audit: {
        Row: {
          action: string
          created_at: string
          detail: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_audit_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_audit_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_audit_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_audit_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_exceptions: {
        Row: {
          allowed: boolean
          created_at: string
          field: string
          id: string
          target_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          created_at?: string
          field: string
          id?: string
          target_id: string
          user_id: string
        }
        Update: {
          allowed?: boolean
          created_at?: string
          field?: string
          id?: string
          target_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_exceptions_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_exceptions_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_exceptions_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_exceptions_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_exceptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_exceptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_exceptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_exceptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_settings: {
        Row: {
          about: Database["public"]["Enums"]["visibility_level"]
          activity_status: Database["public"]["Enums"]["visibility_level"]
          auto_privacy_rules: boolean
          bio: Database["public"]["Enums"]["visibility_level"]
          cover_photo: Database["public"]["Enums"]["visibility_level"]
          discoverability: Database["public"]["Enums"]["discoverability_level"]
          ip_protection: boolean
          last_seen: Database["public"]["Enums"]["visibility_level"]
          message_policy: Database["public"]["Enums"]["message_policy"]
          online_status: Database["public"]["Enums"]["visibility_level"]
          profile_photo: Database["public"]["Enums"]["visibility_level"]
          read_receipts: Database["public"]["Enums"]["visibility_level"]
          story_audience: string
          updated_at: string
          user_id: string
          who_can_add_to_groups: string
          who_can_message: Database["public"]["Enums"]["visibility_level"]
        }
        ComputedFields: never
        Insert: {
          about?: Database["public"]["Enums"]["visibility_level"]
          activity_status?: Database["public"]["Enums"]["visibility_level"]
          auto_privacy_rules?: boolean
          bio?: Database["public"]["Enums"]["visibility_level"]
          cover_photo?: Database["public"]["Enums"]["visibility_level"]
          discoverability?: Database["public"]["Enums"]["discoverability_level"]
          ip_protection?: boolean
          last_seen?: Database["public"]["Enums"]["visibility_level"]
          message_policy?: Database["public"]["Enums"]["message_policy"]
          online_status?: Database["public"]["Enums"]["visibility_level"]
          profile_photo?: Database["public"]["Enums"]["visibility_level"]
          read_receipts?: Database["public"]["Enums"]["visibility_level"]
          story_audience?: string
          updated_at?: string
          user_id: string
          who_can_add_to_groups?: string
          who_can_message?: Database["public"]["Enums"]["visibility_level"]
        }
        Update: {
          about?: Database["public"]["Enums"]["visibility_level"]
          activity_status?: Database["public"]["Enums"]["visibility_level"]
          auto_privacy_rules?: boolean
          bio?: Database["public"]["Enums"]["visibility_level"]
          cover_photo?: Database["public"]["Enums"]["visibility_level"]
          discoverability?: Database["public"]["Enums"]["discoverability_level"]
          ip_protection?: boolean
          last_seen?: Database["public"]["Enums"]["visibility_level"]
          message_policy?: Database["public"]["Enums"]["message_policy"]
          online_status?: Database["public"]["Enums"]["visibility_level"]
          profile_photo?: Database["public"]["Enums"]["visibility_level"]
          read_receipts?: Database["public"]["Enums"]["visibility_level"]
          story_audience?: string
          updated_at?: string
          user_id?: string
          who_can_add_to_groups?: string
          who_can_message?: Database["public"]["Enums"]["visibility_level"]
        }
        Relationships: [
          {
            foreignKeyName: "privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          about_me: string
          app_lock_enabled: boolean
          avatar_url: string | null
          bio: string
          created_at: string
          display_name: string
          email: string | null
          email_verified: boolean
          id: string
          is_super_admin: boolean
          last_seen_at: string
          role: Database["public"]["Enums"]["user_role"]
          social_links: NonNullable<Json>
          status: Database["public"]["Enums"]["account_status"]
          username: string
        }
        ComputedFields: never
        Insert: {
          about_me?: string
          app_lock_enabled?: boolean
          avatar_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          email?: string | null
          email_verified?: boolean
          id: string
          is_super_admin?: boolean
          last_seen_at?: string
          role?: Database["public"]["Enums"]["user_role"]
          social_links?: NonNullable<Json>
          status?: Database["public"]["Enums"]["account_status"]
          username: string
        }
        Update: {
          about_me?: string
          app_lock_enabled?: boolean
          avatar_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          email?: string | null
          email_verified?: boolean
          id?: string
          is_super_admin?: boolean
          last_seen_at?: string
          role?: Database["public"]["Enums"]["user_role"]
          social_links?: NonNullable<Json>
          status?: Database["public"]["Enums"]["account_status"]
          username?: string
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          app_id: string | null
          app_version: string | null
          created_at: string
          device_id: string | null
          id: string
          last_seen_at: string
          platform: string | null
          provider: string
          revoked_at: string | null
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id?: string | null
          app_version?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          last_seen_at?: string
          platform?: string | null
          provider: string
          revoked_at?: string | null
          token: string
          user_id?: string
        }
        Update: {
          app_id?: string | null
          app_version?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          last_seen_at?: string
          platform?: string | null
          provider?: string
          revoked_at?: string | null
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_seen_at: string
          p256dh: string
          platform: string
          revoked_at: string | null
          user_agent: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_seen_at?: string
          p256dh: string
          platform?: string
          revoked_at?: string | null
          user_agent?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_seen_at?: string
          p256dh?: string
          platform?: string
          revoked_at?: string | null
          user_agent?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          user_id?: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          activated_at: string | null
          code: string
          created_at: string
          id: string
          referred_id: string
          referrer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          code: string
          created_at?: string
          id?: string
          referred_id: string
          referrer_id: string
          status?: string
        }
        Update: {
          activated_at?: string | null
          code?: string
          created_at?: string
          id?: string
          referred_id?: string
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          category: string
          created_at: string
          details: string
          id: string
          reported_user_id: string | null
          reporter_id: string
          resolution_note: string | null
          status: Database["public"]["Enums"]["report_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          details?: string
          id?: string
          reported_user_id?: string | null
          reporter_id?: string
          resolution_note?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          details?: string
          id?: string
          reported_user_id?: string | null
          reporter_id?: string
          resolution_note?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_messages: {
        Row: {
          attempts: number
          ciphertext: string
          conversation_id: string
          created_at: string
          failure_reason: string | null
          id: string
          iv: string
          locked_at: string | null
          locked_by: string | null
          media_meta: Json | null
          media_path: string | null
          msg_type: Database["public"]["Enums"]["message_type"]
          next_attempt_at: string | null
          reply_to_id: string | null
          scheduled_for: string
          sender_id: string
          sent_message_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          ciphertext: string
          conversation_id: string
          created_at?: string
          failure_reason?: string | null
          id?: string
          iv: string
          locked_at?: string | null
          locked_by?: string | null
          media_meta?: Json | null
          media_path?: string | null
          msg_type?: Database["public"]["Enums"]["message_type"]
          next_attempt_at?: string | null
          reply_to_id?: string | null
          scheduled_for: string
          sender_id: string
          sent_message_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          ciphertext?: string
          conversation_id?: string
          created_at?: string
          failure_reason?: string | null
          id?: string
          iv?: string
          locked_at?: string | null
          locked_by?: string | null
          media_meta?: Json | null
          media_path?: string | null
          msg_type?: Database["public"]["Enums"]["message_type"]
          next_attempt_at?: string | null
          reply_to_id?: string | null
          scheduled_for?: string
          sender_id?: string
          sent_message_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_messages_sent_message_id_fkey"
            columns: ["sent_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      secret_chat_lockouts: {
        Row: {
          failed_attempts: number
          locked_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          failed_attempts?: number
          locked_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          failed_attempts?: number
          locked_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_chat_lockouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "secret_chat_lockouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "secret_chat_lockouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "secret_chat_lockouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      secret_chat_settings: {
        Row: {
          biometric_enabled: boolean
          created_at: string
          lock_timeout: number
          pin_salt: string | null
          pin_verifier: string | null
          tap_count: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          biometric_enabled?: boolean
          created_at?: string
          lock_timeout?: number
          pin_salt?: string | null
          pin_verifier?: string | null
          tap_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          biometric_enabled?: boolean
          created_at?: string
          lock_timeout?: number
          pin_salt?: string | null
          pin_verifier?: string | null
          tap_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      secret_chats: {
        Row: {
          conversation_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_chats_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      security_logs: {
        Row: {
          created_at: string
          event_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          severity: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          severity?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          severity?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stories: {
        Row: {
          audience: Database["public"]["Enums"]["visibility_level"] | null
          background: string
          ciphertext: string
          created_at: string
          expires_at: string
          id: string
          iv: string
          media_meta: Json | null
          media_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audience?: Database["public"]["Enums"]["visibility_level"] | null
          background?: string
          ciphertext?: string
          created_at?: string
          expires_at?: string
          id?: string
          iv?: string
          media_meta?: Json | null
          media_path?: string | null
          user_id?: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["visibility_level"] | null
          background?: string
          ciphertext?: string
          created_at?: string
          expires_at?: string
          id?: string
          iv?: string
          media_meta?: Json | null
          media_path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_answers: {
        Row: {
          answer: string
          created_at: string
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          story_id: string
          user_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_answers_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_likes: {
        Row: {
          created_at: string
          emoji: string
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji?: string
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_likes_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_poll_votes: {
        Row: {
          created_at: string
          option_index: number
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          option_index: number
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          option_index?: number
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_poll_votes_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_polls: {
        Row: {
          created_at: string
          options: NonNullable<Json>
          question: string
          story_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          options: NonNullable<Json>
          question: string
          story_id: string
        }
        Update: {
          created_at?: string
          options?: NonNullable<Json>
          question?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_polls_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: true
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_questions: {
        Row: {
          created_at: string
          prompt: string
          story_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          prompt: string
          story_id: string
        }
        Update: {
          created_at?: string
          prompt?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_questions_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: true
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_views: {
        Row: {
          story_id: string
          viewed_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          story_id: string
          viewed_at?: string
          viewer_id?: string
        }
        Update: {
          story_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_views_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          created_at: string
          device_label: string
          id: string
          ip_hash: string | null
          last_active_at: string
          revoked_at: string | null
          user_agent: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_label?: string
          id?: string
          ip_hash?: string | null
          last_active_at?: string
          revoked_at?: string | null
          user_agent?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_label?: string
          id?: string
          ip_hash?: string | null
          last_active_at?: string
          revoked_at?: string | null
          user_agent?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      admin_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          display_name: string | null
          email_masked: string | null
          email_verified: boolean | null
          id: string | null
          last_seen_at: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          status: Database["public"]["Enums"]["account_status"] | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          email_masked?: never
          email_verified?: boolean | null
          id?: string | null
          last_seen_at?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          status?: Database["public"]["Enums"]["account_status"] | null
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          email_masked?: never
          email_verified?: boolean | null
          id?: string | null
          last_seen_at?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          status?: Database["public"]["Enums"]["account_status"] | null
          username?: string | null
        }
        Relationships: []
      }
      device_public_keys: {
        Row: {
          id: string | null
          last_active_at: string | null
          public_key: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          last_active_at?: string | null
          public_key?: Json | null
          user_id?: string | null
        }
        Update: {
          id?: string | null
          last_active_at?: string | null
          public_key?: Json | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "visible_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      public_profiles: {
        Row: {
          about_me: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          display_name: string | null
          id: string | null
          is_online: boolean | null
          last_seen_at: string | null
          status: Database["public"]["Enums"]["account_status"] | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          about_me?: never
          avatar_url?: never
          bio?: never
          created_at?: string | null
          display_name?: string | null
          id?: string | null
          is_online?: never
          last_seen_at?: never
          status?: Database["public"]["Enums"]["account_status"] | null
          username?: string | null
        }
        Update: {
          about_me?: never
          avatar_url?: never
          bio?: never
          created_at?: string | null
          display_name?: string | null
          id?: string | null
          is_online?: never
          last_seen_at?: never
          status?: Database["public"]["Enums"]["account_status"] | null
          username?: string | null
        }
        Relationships: []
      }
      visible_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          display_name: string | null
          id: string | null
          last_seen_at: string | null
          message_policy: Database["public"]["Enums"]["message_policy"] | null
          status: Database["public"]["Enums"]["account_status"] | null
          username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_policy: {
        Args: { p_policy_id: string; p_version: number }
        Returns: undefined
      }
      acknowledge_delivery: {
        Args: { p_conversation_id: string }
        Returns: {
          delivered_at: string | null
          message_id: string
          read_at: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "message_receipts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      active_group_call: {
        Args: { p_conversation_id: string }
        Returns: {
          call_type: Database["public"]["Enums"]["call_type"]
          conversation_id: string
          created_by: string
          ended_at: string | null
          id: string
          started_at: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "group_calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      add_group_members: {
        Args: { p_conversation_id: string; p_user_ids: string[] }
        Returns: number
      }
      admin_dashboard_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_database_health: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_list_users: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          avatar_url: string
          created_at: string
          display_name: string
          email_masked: string
          email_verified: boolean
          id: string
          last_seen_at: string
          message_count: number
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["account_status"]
          username: string
        }[]
      }
      admin_reveal_email: { Args: { p_user_id: string }; Returns: string }
      admin_set_user_role: {
        Args: {
          p_role: Database["public"]["Enums"]["user_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      admin_set_user_status: {
        Args: {
          p_status: Database["public"]["Enums"]["account_status"]
          p_user_id: string
        }
        Returns: undefined
      }
      answer_call: {
        Args: { p_call_id: string }
        Returns: {
          call_type: Database["public"]["Enums"]["call_type"]
          callee_id: string | null
          conversation_id: string
          ended_at: string | null
          id: string
          initiator_id: string
          started_at: string
          status: Database["public"]["Enums"]["call_status"]
        }
        SetofOptions: {
          from: "*"
          to: "calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_message_tombstone:
        | { Args: { p_message_id: string }; Returns: string }
        | {
            Args: { p_deleted_by?: string; p_message_id: string }
            Returns: string
          }
      apply_privacy_preset: {
        Args: { p_preset: Database["public"]["Enums"]["privacy_preset"] }
        Returns: undefined
      }
      can_add_members: { Args: { cid: string; uid: string }; Returns: boolean }
      can_discover: {
        Args: { p_target: string; p_viewer: string }
        Returns: boolean
      }
      can_message: {
        Args: { p_receiver: string; p_sender: string }
        Returns: boolean
      }
      can_pin_in_conversation: {
        Args: { cid: string; uid: string }
        Returns: boolean
      }
      can_send_in_conversation: {
        Args: { cid: string; uid: string }
        Returns: boolean
      }
      can_start_calls: { Args: { cid: string; uid: string }; Returns: boolean }
      can_view_field: {
        Args: { p_field: string; p_owner: string; p_viewer: string }
        Returns: boolean
      }
      can_view_last_seen: {
        Args: { target: string; viewer: string }
        Returns: boolean
      }
      can_view_online: {
        Args: { target: string; viewer: string }
        Returns: boolean
      }
      can_view_story: {
        Args: { owner: string; viewer: string }
        Returns: boolean
      }
      cancel_message_deletion: {
        Args: { p_request_id: string }
        Returns: boolean
      }
      check_login_throttle: { Args: { p_identifier: string }; Returns: Json }
      check_username_available: {
        Args: { p_username: string }
        Returns: boolean
      }
      claim_referral: { Args: { p_code: string }; Returns: boolean }
      clear_secret_auth_failures: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      conversation_permission: {
        Args: { cid: string; p_column: string }
        Returns: Database["public"]["Enums"]["group_permission"]
      }
      conversation_summaries: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          disappearing_seconds: number
          id: string
          last_ciphertext: string
          last_created_at: string
          last_iv: string
          last_message_at: string
          last_sender: string
          last_type: Database["public"]["Enums"]["message_type"]
          member_count: number
          peer_avatar_url: string
          peer_display_name: string
          peer_id: string
          peer_username: string
          title: string
          type: Database["public"]["Enums"]["conversation_type"]
          unread_count: number
        }[]
      }
      conversation_summaries_raw: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          disappearing_seconds: number
          id: string
          last_ciphertext: string
          last_created_at: string
          last_iv: string
          last_message_at: string
          last_sender: string
          last_type: Database["public"]["Enums"]["message_type"]
          member_count: number
          peer_avatar_url: string
          peer_display_name: string
          peer_id: string
          peer_username: string
          title: string
          type: Database["public"]["Enums"]["conversation_type"]
          unread_count: number
        }[]
      }
      count_unseen_movements: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      create_conversation: {
        Args: {
          p_member_ids: string[]
          p_title: string
          p_type: Database["public"]["Enums"]["conversation_type"]
        }
        Returns: string
      }
      create_group_invite: {
        Args: {
          p_conversation_id: string
          p_expires_hours?: number
          p_max_uses?: number
        }
        Returns: {
          conversation_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          max_uses: number | null
          revoked_at: string | null
          token: string
          uses: number
        }
        SetofOptions: {
          from: "*"
          to: "group_invites"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_message_for_everyone: {
        Args: { p_message_id: string }
        Returns: Json
      }
      delete_message_for_me: {
        Args: { p_message_id: string }
        Returns: boolean
      }
      deliver_due_scheduled_messages:
        | { Args: Record<PropertyKey, never>; Returns: number }
        | {
            Args: { p_batch?: number; p_worker_id?: string }
            Returns: {
              delivered: number
              failed: number
              retried: number
              suppressed: number
            }[]
          }
      edit_message: {
        Args: { p_ciphertext: string; p_iv: string; p_message_id: string }
        Returns: {
          ciphertext: string
          conversation_id: string
          created_at: string
          deleted_by: string | null
          deleted_for_everyone: boolean
          edited_at: string | null
          expires_at: string | null
          id: string
          iv: string
          media_meta: Json | null
          media_path: string | null
          movement_id: string | null
          msg_type: Database["public"]["Enums"]["message_type"]
          preview_text: string | null
          reply_to_id: string | null
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      end_call: {
        Args: { p_call_id: string }
        Returns: {
          call_type: Database["public"]["Enums"]["call_type"]
          callee_id: string | null
          conversation_id: string
          ended_at: string | null
          id: string
          initiator_id: string
          started_at: string
          status: Database["public"]["Enums"]["call_status"]
        }
        SetofOptions: {
          from: "*"
          to: "calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      end_group_call_for_all: {
        Args: { p_group_call_id: string }
        Returns: undefined
      }
      ensure_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      execute_due_message_deletions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      feedback_admin_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          category: Database["public"]["Enums"]["feedback_category"]
          comment: string
          created_at: string
          display_name: string
          id: string
          rating: number
          status: Database["public"]["Enums"]["feedback_status"]
          user_id: string
          username: string
        }[]
      }
      feedback_prompt_due: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fetch_hidden_message_ids: {
        Args: { p_conversation_id: string }
        Returns: string[]
      }
      get_user_role: {
        Args: { uid: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      group_call_is_admin: {
        Args: { p_conversation: string; p_user: string }
        Returns: boolean
      }
      heartbeat_group_call: {
        Args: { p_group_call_id: string }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_blocked: { Args: { a: string; b: string }; Returns: boolean }
      is_call_member: { Args: { cid: string; uid: string }; Returns: boolean }
      is_contact: { Args: { a: string; b: string }; Returns: boolean }
      is_conversation_admin: {
        Args: { cid: string; uid: string }
        Returns: boolean
      }
      is_conversation_member: {
        Args: { cid: string; uid: string }
        Returns: boolean
      }
      is_conversation_owner: {
        Args: { p_conversation_id: string }
        Returns: boolean
      }
      is_friend: { Args: { a: string; b: string }; Returns: boolean }
      is_group_call_member: {
        Args: { gcid: string; uid: string }
        Returns: boolean
      }
      is_message_member: {
        Args: { mid: string; uid: string }
        Returns: boolean
      }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_username_available: { Args: { p_username: string }; Returns: boolean }
      join_group_by_invite: { Args: { p_token: string }; Returns: string }
      join_group_call: {
        Args: { p_group_call_id: string }
        Returns: {
          audio_enabled: boolean
          group_call_id: string
          id: string
          joined_at: string
          last_seen_at: string
          left_at: string | null
          status: string
          user_id: string
          video_enabled: boolean
        }
        SetofOptions: {
          from: "*"
          to: "group_call_participants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      leave_conversation: {
        Args: { p_conversation_id: string }
        Returns: undefined
      }
      leave_group_call: {
        Args: { p_group_call_id: string }
        Returns: undefined
      }
      list_group_invites: {
        Args: { p_conversation_id: string }
        Returns: {
          conversation_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          max_uses: number | null
          revoked_at: string | null
          token: string
          uses: number
        }[]
        SetofOptions: {
          from: "*"
          to: "group_invites"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      log_policy_action: {
        Args: {
          p_action: string
          p_detail?: Json
          p_policy_id: string
          p_policy_key: string
        }
        Returns: undefined
      }
      log_security_event: {
        Args: { p_event_type: string; p_metadata?: Json; p_severity?: string }
        Returns: undefined
      }
      lookup_username: {
        Args: { p_username: string }
        Returns: {
          avatar_url: string
          display_name: string
          id: string
          username: string
        }[]
      }
      mark_conversation_read: {
        Args: { p_conversation_id: string }
        Returns: {
          delivered_at: string | null
          message_id: string
          read_at: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "message_receipts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      mark_group_participant_reconnecting: {
        Args: { p_group_call_id: string }
        Returns: undefined
      }
      mark_notification_read: {
        Args: { p_event_id?: string; p_message_id?: string }
        Returns: undefined
      }
      movement_audience_allows: {
        Args: {
          p_audience: Database["public"]["Enums"]["visibility_level"]
          p_owner: string
          p_viewer: string
        }
        Returns: boolean
      }
      movement_can_like: {
        Args: { p_owner: string; p_viewer: string }
        Returns: boolean
      }
      movement_can_reply: {
        Args: { p_owner: string; p_viewer: string }
        Returns: boolean
      }
      movement_can_view: {
        Args: { p_owner: string; p_viewer: string }
        Returns: boolean
      }
      movement_can_view_story: { Args: { p_story: string }; Returns: boolean }
      movement_interaction_flags: {
        Args: { p_owner: string }
        Returns: {
          can_like: boolean
          can_reply: boolean
          can_view: boolean
        }[]
      }
      movement_settings_get: {
        Args: Record<PropertyKey, never>
        Returns: {
          allow_likes: boolean
          allow_replies: boolean
          fav_friends: string[]
          hidden_from: string[]
          like_audience: Database["public"]["Enums"]["visibility_level"]
          reply_audience: Database["public"]["Enums"]["visibility_level"]
          selected_contacts: string[]
          updated_at: string
          user_id: string
          video_sound_default: boolean
          view_audience: Database["public"]["Enums"]["visibility_level"]
        }
        SetofOptions: {
          from: "*"
          to: "movement_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      movement_settings_set: {
        Args: {
          p_allow_likes?: boolean
          p_allow_replies?: boolean
          p_fav_friends?: string[]
          p_hidden_from?: string[]
          p_like_audience?: Database["public"]["Enums"]["visibility_level"]
          p_reply_audience?: Database["public"]["Enums"]["visibility_level"]
          p_selected_contacts?: string[]
          p_video_sound_default?: boolean
          p_view_audience?: Database["public"]["Enums"]["visibility_level"]
        }
        Returns: {
          allow_likes: boolean
          allow_replies: boolean
          fav_friends: string[]
          hidden_from: string[]
          like_audience: Database["public"]["Enums"]["visibility_level"]
          reply_audience: Database["public"]["Enums"]["visibility_level"]
          selected_contacts: string[]
          updated_at: string
          user_id: string
          video_sound_default: boolean
          view_audience: Database["public"]["Enums"]["visibility_level"]
        }
        SetofOptions: {
          from: "*"
          to: "movement_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      movement_story_owner: { Args: { p_story: string }; Returns: string }
      mutual_contacts: {
        Args: { p_other: string }
        Returns: {
          avatar_url: string
          display_name: string
          id: string
          username: string
        }[]
      }
      my_active_call: {
        Args: Record<PropertyKey, never>
        Returns: {
          call_type: Database["public"]["Enums"]["call_type"]
          callee_id: string | null
          conversation_id: string
          ended_at: string | null
          id: string
          initiator_id: string
          started_at: string
          status: Database["public"]["Enums"]["call_status"]
        }
        SetofOptions: {
          from: "*"
          to: "calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      my_referral_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: number
          code: string
          registered: number
          total_invited: number
        }[]
      }
      my_story_likes: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_story_views: { Args: Record<PropertyKey, never>; Returns: string[] }
      peek_is_sender: { Args: { p_message_id: string }; Returns: boolean }
      peek_open: {
        Args: { p_message_id: string }
        Returns: {
          ciphertext: string
          iv: string
          media_meta: Json
          media_path: string
          status: string
        }[]
      }
      peek_purge_expired: {
        Args: Record<PropertyKey, never>
        Returns: {
          media_path: string
        }[]
      }
      peek_revoke: { Args: { p_message_id: string }; Returns: boolean }
      peek_send: {
        Args: {
          p_ciphertext: string
          p_conversation_id: string
          p_display_meta?: Json
          p_expires_at?: string
          p_iv: string
          p_label_ciphertext: string
          p_label_iv: string
          p_media_meta?: Json
          p_media_path?: string
          p_msg_type: Database["public"]["Enums"]["message_type"]
          p_preview_text?: string
          p_reply_to_id?: string
        }
        Returns: {
          ciphertext: string
          conversation_id: string
          created_at: string
          deleted_by: string | null
          deleted_for_everyone: boolean
          edited_at: string | null
          expires_at: string | null
          id: string
          iv: string
          media_meta: Json | null
          media_path: string | null
          movement_id: string | null
          msg_type: Database["public"]["Enums"]["message_type"]
          preview_text: string | null
          reply_to_id: string | null
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      peek_status: {
        Args: { p_message_id: string }
        Returns: {
          user_id: string
          viewed_at: string
        }[]
      }
      pending_policy_acceptances: {
        Args: Record<PropertyKey, never>
        Returns: {
          content: string
          policy_id: string
          policy_key: string
          title: string
          version: number
        }[]
      }
      publish_policy: {
        Args: { p_change_note?: string; p_policy_id: string }
        Returns: {
          applies_to: string
          archived_at: string | null
          category: string
          company_identity: string
          content: string
          created_at: string
          created_by: string | null
          description: string
          effective_date: string | null
          id: string
          is_public: boolean
          jurisdiction: string
          language: string
          legal_review_required: boolean
          legal_reviewed_at: string | null
          legal_reviewed_by: string | null
          mandatory: boolean
          policy_key: string
          requires_acceptance: boolean
          requires_reacceptance: boolean
          status: string
          title: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "policies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      purge_expired_messages: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      push_dispatch: { Args: { payload: Json }; Returns: undefined }
      realtime_topic_allowed: {
        Args: { p_topic: string; p_uid: string }
        Returns: boolean
      }
      record_secret_auth_failure: {
        Args: Record<PropertyKey, never>
        Returns: {
          failed_attempts: number
          locked_until: string
        }[]
      }
      record_story_view: { Args: { p_story_id: string }; Returns: undefined }
      request_message_deletion: {
        Args: { p_delay_seconds?: number; p_message_id: string }
        Returns: Json
      }
      revoke_group_invite: { Args: { p_invite_id: string }; Returns: undefined }
      search_people: {
        Args: { p_query: string }
        Returns: {
          avatar_url: string
          bio: string
          display_name: string
          id: string
          last_seen_at: string
          username: string
        }[]
      }
      search_users: {
        Args: { p_query: string }
        Returns: {
          avatar_url: string
          bio: string
          display_name: string
          id: string
          last_seen_at: string
          username: string
        }[]
      }
      secret_auth_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          failed_attempts: number
          locked_until: string
        }[]
      }
      send_movement_reply: {
        Args: {
          p_ciphertext: string
          p_conversation_id: string
          p_iv: string
          p_message_id?: string
          p_story_id: string
        }
        Returns: string
      }
      set_group_participant_media: {
        Args: { p_audio: boolean; p_group_call_id: string; p_video: boolean }
        Returns: undefined
      }
      shares_conversation: { Args: { a: string; b: string }; Returns: boolean }
      start_call: {
        Args: { p_call_type: string; p_conversation_id: string }
        Returns: {
          call_type: Database["public"]["Enums"]["call_type"]
          callee_id: string | null
          conversation_id: string
          ended_at: string | null
          id: string
          initiator_id: string
          started_at: string
          status: Database["public"]["Enums"]["call_status"]
        }
        SetofOptions: {
          from: "*"
          to: "calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_group_call: {
        Args: {
          p_call_type: Database["public"]["Enums"]["call_type"]
          p_conversation_id: string
        }
        Returns: {
          call_type: Database["public"]["Enums"]["call_type"]
          conversation_id: string
          created_by: string
          ended_at: string | null
          id: string
          started_at: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "group_calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      story_can_view: {
        Args: { p_story_id: string; p_viewer: string }
        Returns: boolean
      }
      story_like_count: { Args: { p_story_id: string }; Returns: number }
      story_likes_list: {
        Args: { p_story_id: string }
        Returns: {
          avatar_url: string
          created_at: string
          display_name: string
          emoji: string
          user_id: string
          username: string
        }[]
      }
      story_view_count: { Args: { p_story_id: string }; Returns: number }
      story_viewers: {
        Args: { p_story_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          username: string
          viewed_at: string
          viewer_id: string
        }[]
      }
      suggested_people: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          display_name: string
          id: string
          mutual_count: number
          username: string
        }[]
      }
      sync_my_verification: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      toggle_story_like: {
        Args: { p_emoji?: string; p_story_id: string }
        Returns: {
          emoji: string
          liked: boolean
        }[]
      }
      touch_last_seen: { Args: Record<PropertyKey, never>; Returns: undefined }
    }
    Enums: {
      account_status: "active" | "suspended"
      call_status: "ringing" | "active" | "ended" | "missed" | "declined"
      call_type: "audio" | "video"
      chat_background_kind: "color" | "theme" | "image"
      chat_background_scope: "chat" | "direct" | "group" | "all"
      conversation_type: "direct" | "group"
      discoverability_level: "everyone" | "contacts" | "nobody"
      feedback_category:
        | "performance"
        | "messaging"
        | "calls"
        | "movements"
        | "privacy"
        | "other"
      feedback_status: "new" | "reviewed" | "in_progress" | "resolved"
      friend_request_status: "pending" | "accepted" | "rejected" | "cancelled"
      group_permission: "everyone" | "admins"
      member_role: "member" | "owner" | "admin"
      message_policy: "everyone" | "friend_request"
      message_type:
        | "text"
        | "image"
        | "video"
        | "document"
        | "voice"
        | "system"
        | "gif"
        | "location"
      privacy_preset: "maximum" | "balanced" | "open"
      report_status: "open" | "reviewing" | "resolved" | "dismissed"
      user_role: "user" | "admin"
      visibility_level:
        | "everyone"
        | "contacts"
        | "selected"
        | "nobody"
        | "fav_friends"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_status: ["active", "suspended"],
      call_status: ["ringing", "active", "ended", "missed", "declined"],
      call_type: ["audio", "video"],
      chat_background_kind: ["color", "theme", "image"],
      chat_background_scope: ["chat", "direct", "group", "all"],
      conversation_type: ["direct", "group"],
      discoverability_level: ["everyone", "contacts", "nobody"],
      feedback_category: [
        "performance",
        "messaging",
        "calls",
        "movements",
        "privacy",
        "other",
      ],
      feedback_status: ["new", "reviewed", "in_progress", "resolved"],
      friend_request_status: ["pending", "accepted", "rejected", "cancelled"],
      group_permission: ["everyone", "admins"],
      member_role: ["member", "owner", "admin"],
      message_policy: ["everyone", "friend_request"],
      message_type: [
        "text",
        "image",
        "video",
        "document",
        "voice",
        "system",
        "gif",
        "location",
      ],
      privacy_preset: ["maximum", "balanced", "open"],
      report_status: ["open", "reviewing", "resolved", "dismissed"],
      user_role: ["user", "admin"],
      visibility_level: [
        "everyone",
        "contacts",
        "selected",
        "nobody",
        "fav_friends",
      ],
    },
  },
} as const
