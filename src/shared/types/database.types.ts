export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      faculties: {
        Row: {
          id: string
          name: string
          code: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          code: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          code?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      departments: {
        Row: {
          id: string
          faculty_id: string
          name: string
          code: string
          official_website_url: string | null
          is_active: boolean
          needs_admin_review: boolean
          source_url: string | null
          source_checked_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          faculty_id: string
          name: string
          code: string
          official_website_url?: string | null
          is_active?: boolean
          needs_admin_review?: boolean
          source_url?: string | null
          source_checked_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          faculty_id?: string
          name?: string
          code?: string
          official_website_url?: string | null
          is_active?: boolean
          needs_admin_review?: boolean
          source_url?: string | null
          source_checked_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          }
        ]
      }
      facility_units: {
        Row: {
          id: string
          name: string
          unit_type: 'department' | 'central' | 'office' | 'other'
          department_id: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          unit_type: 'department' | 'central' | 'office' | 'other'
          department_id?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          unit_type?: 'department' | 'central' | 'office' | 'other'
          department_id?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "facility_units_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          }
        ]
      }
      profiles: {
        Row: {
          id: string
          full_name: string
          email_normalized: string
          student_or_staff_id: string | null
          user_category: 'student' | 'faculty' | 'staff' | 'other'
          department_id: string | null
          institutional_status: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended'
          institutional_verified_at: string | null
          institutional_verified_by: string | null
          institutional_review_note: string | null
          avatar_path: string | null
          notify_in_app: boolean
          notify_email: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name: string
          email_normalized: string
          student_or_staff_id?: string | null
          user_category?: 'student' | 'faculty' | 'staff' | 'other'
          department_id?: string | null
          institutional_status?: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended'
          institutional_verified_at?: string | null
          institutional_verified_by?: string | null
          institutional_review_note?: string | null
          avatar_path?: string | null
          notify_in_app?: boolean
          notify_email?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          email_normalized?: string
          student_or_staff_id?: string | null
          user_category?: 'student' | 'faculty' | 'staff' | 'other'
          department_id?: string | null
          institutional_status?: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended'
          institutional_verified_at?: string | null
          institutional_verified_by?: string | null
          institutional_review_note?: string | null
          avatar_path?: string | null
          notify_in_app?: boolean
          notify_email?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          }
        ]
      }
      role_assignments: {
        Row: {
          id: string
          user_id: string
          role_key: 'super_admin' | 'department_admin' | 'facility_admin' | 'approver' | 'organization_admin' | 'booking_representative' | 'auditor'
          scope_type: 'global' | 'department' | 'facility_unit' | 'organization'
          scope_id: string | null
          granted_by: string | null
          valid_from: string
          valid_until: string | null
          revoked_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          role_key: 'super_admin' | 'department_admin' | 'facility_admin' | 'approver' | 'organization_admin' | 'booking_representative' | 'auditor'
          scope_type?: 'global' | 'department' | 'facility_unit' | 'organization'
          scope_id?: string | null
          granted_by?: string | null
          valid_from?: string
          valid_until?: string | null
          revoked_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          role_key?: 'super_admin' | 'department_admin' | 'facility_admin' | 'approver' | 'organization_admin' | 'booking_representative' | 'auditor'
          scope_type?: 'global' | 'department' | 'facility_unit' | 'organization'
          scope_id?: string | null
          granted_by?: string | null
          valid_from?: string
          valid_until?: string | null
          revoked_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      organizations: {
        Row: {
          id: string
          name: string
          slug: string
          organization_type: 'department_club' | 'central_club' | 'university_society' | 'student_team' | 'department_unit' | 'other'
          department_id: string | null
          description: string | null
          official_contact_email: string | null
          website_url: string | null
          verification_status: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended'
          verification_authority_unit_id: string | null
          submitted_by: string
          verified_by: string | null
          verified_at: string | null
          verification_notes_internal: string | null
          rejection_reason: string | null
          current_committee_valid_from: string | null
          current_committee_valid_until: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          organization_type: 'department_club' | 'central_club' | 'university_society' | 'student_team' | 'department_unit' | 'other'
          department_id?: string | null
          description?: string | null
          official_contact_email?: string | null
          website_url?: string | null
          verification_status?: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended'
          verification_authority_unit_id?: string | null
          submitted_by: string
          verified_by?: string | null
          verified_at?: string | null
          verification_notes_internal?: string | null
          rejection_reason?: string | null
          current_committee_valid_from?: string | null
          current_committee_valid_until?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          organization_type?: 'department_club' | 'central_club' | 'university_society' | 'student_team' | 'department_unit' | 'other'
          department_id?: string | null
          description?: string | null
          official_contact_email?: string | null
          website_url?: string | null
          verification_status?: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended'
          verification_authority_unit_id?: string | null
          submitted_by?: string
          verified_by?: string | null
          verified_at?: string | null
          verification_notes_internal?: string | null
          rejection_reason?: string | null
          current_committee_valid_from?: string | null
          current_committee_valid_until?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      organization_verification_documents: {
        Row: {
          id: string
          organization_id: string
          uploaded_by: string
          document_type: 'recognition_letter' | 'committee_list' | 'advisor_endorsement' | 'authorization_letter' | 'other'
          storage_path: string
          original_filename: string
          mime_type: string
          size_bytes: number
          review_status: 'pending' | 'accepted' | 'rejected'
          reviewed_by: string | null
          reviewed_at: string | null
          review_note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          uploaded_by: string
          document_type: 'recognition_letter' | 'committee_list' | 'advisor_endorsement' | 'authorization_letter' | 'other'
          storage_path: string
          original_filename: string
          mime_type: string
          size_bytes: number
          review_status?: 'pending' | 'accepted' | 'rejected'
          reviewed_by?: string | null
          reviewed_at?: string | null
          review_note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          uploaded_by?: string
          document_type?: 'recognition_letter' | 'committee_list' | 'advisor_endorsement' | 'authorization_letter' | 'other'
          storage_path?: string
          original_filename?: string
          mime_type?: string
          size_bytes?: number
          review_status?: 'pending' | 'accepted' | 'rejected'
          reviewed_by?: string | null
          reviewed_at?: string | null
          review_note?: string | null
          created_at?: string
        }
        Relationships: []
      }
      organization_memberships: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          membership_status: 'requested' | 'active' | 'declined' | 'revoked' | 'expired'
          organization_role: 'member' | 'president' | 'general_secretary' | 'advisor' | 'booking_representative' | 'organization_admin' | 'other'
          can_apply_for_bookings: boolean
          valid_from: string | null
          valid_until: string | null
          requested_at: string
          decided_at: string | null
          decided_by: string | null
          evidence_document_id: string | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          membership_status?: 'requested' | 'active' | 'declined' | 'revoked' | 'expired'
          organization_role?: 'member' | 'president' | 'general_secretary' | 'advisor' | 'booking_representative' | 'organization_admin' | 'other'
          can_apply_for_bookings?: boolean
          valid_from?: string | null
          valid_until?: string | null
          requested_at?: string
          decided_at?: string | null
          decided_by?: string | null
          evidence_document_id?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          membership_status?: 'requested' | 'active' | 'declined' | 'revoked' | 'expired'
          organization_role?: 'member' | 'president' | 'general_secretary' | 'advisor' | 'booking_representative' | 'organization_admin' | 'other'
          can_apply_for_bookings?: boolean
          valid_from?: string | null
          valid_until?: string | null
          requested_at?: string
          decided_at?: string | null
          decided_by?: string | null
          evidence_document_id?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      organization_registration_reviews: {
        Row: {
          id: string
          organization_id: string
          reviewer_id: string
          action: 'submitted' | 'assigned' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended' | 'reinstated'
          public_note: string | null
          internal_note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          reviewer_id: string
          action: 'submitted' | 'assigned' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended' | 'reinstated'
          public_note?: string | null
          internal_note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          reviewer_id?: string
          action?: 'submitted' | 'assigned' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended' | 'reinstated'
          public_note?: string | null
          internal_note?: string | null
          created_at?: string
        }
        Relationships: []
      }
      rooms: {
        Row: {
          id: string
          room_code: string
          name: string
          description: string | null
          room_type: 'classroom' | 'seminar_room' | 'conference_room' | 'exam_hall' | 'laboratory' | 'jury_room' | 'auditorium' | 'event_space' | 'other'
          building: string
          floor: string
          map_location: string | null
          capacity: number
          owner_unit_id: string
          approval_workflow_id: string | null
          is_active: boolean
          visibility: 'public' | 'authenticated' | 'private'
          booking_enabled: boolean
          min_duration_minutes: number
          max_duration_minutes: number
          buffer_before_minutes: number
          buffer_after_minutes: number
          advance_booking_days: number
          cancellation_policy: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          room_code: string
          name: string
          description?: string | null
          room_type: 'classroom' | 'seminar_room' | 'conference_room' | 'exam_hall' | 'laboratory' | 'jury_room' | 'auditorium' | 'event_space' | 'other'
          building: string
          floor: string
          map_location?: string | null
          capacity: number
          owner_unit_id: string
          approval_workflow_id?: string | null
          is_active?: boolean
          visibility?: 'public' | 'authenticated' | 'private'
          booking_enabled?: boolean
          min_duration_minutes?: number
          max_duration_minutes?: number
          buffer_before_minutes?: number
          buffer_after_minutes?: number
          advance_booking_days?: number
          cancellation_policy?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          room_code?: string
          name?: string
          description?: string | null
          room_type?: 'classroom' | 'seminar_room' | 'conference_room' | 'exam_hall' | 'laboratory' | 'jury_room' | 'auditorium' | 'event_space' | 'other'
          building?: string
          floor?: string
          map_location?: string | null
          capacity?: number
          owner_unit_id?: string
          approval_workflow_id?: string | null
          is_active?: boolean
          visibility?: 'public' | 'authenticated' | 'private'
          booking_enabled?: boolean
          min_duration_minutes?: number
          max_duration_minutes?: number
          buffer_before_minutes?: number
          buffer_after_minutes?: number
          advance_booking_days?: number
          cancellation_policy?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      facility_catalog: {
        Row: {
          id: string
          name: string
          category: 'audio_visual' | 'furniture' | 'utility' | 'computing' | 'other'
          unit_label: string
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          category: 'audio_visual' | 'furniture' | 'utility' | 'computing' | 'other'
          unit_label?: string
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          category?: 'audio_visual' | 'furniture' | 'utility' | 'computing' | 'other'
          unit_label?: string
          is_active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      room_facilities: {
        Row: {
          id: string
          room_id: string
          facility_id: string
          quantity: number
          notes: string | null
          condition_status: 'operational' | 'degraded' | 'non_functional'
          last_verified_at: string | null
          verified_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          room_id: string
          facility_id: string
          quantity?: number
          notes?: string | null
          condition_status?: 'operational' | 'degraded' | 'non_functional'
          last_verified_at?: string | null
          verified_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          room_id?: string
          facility_id?: string
          quantity?: number
          notes?: string | null
          condition_status?: 'operational' | 'degraded' | 'non_functional'
          last_verified_at?: string | null
          verified_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      booking_requests: {
        Row: {
          id: string
          request_code: string
          applicant_user_id: string
          booking_mode: 'individual' | 'organization'
          organization_id: string | null
          room_id: string
          event_title: string
          purpose: string
          expected_attendees: number
          start_at: string
          end_at: string
          setup_notes: string | null
          requested_facilities: Json
          rules_accepted: boolean
          applicant_contact_snapshot: Json
          workflow_snapshot: Json
          room_owner_snapshot: Json
          organization_snapshot: Json | null
          status: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'approved' | 'rejected' | 'cancelled' | 'completed'
          current_step_order: number
          submitted_at: string | null
          final_decided_at: string | null
          final_decided_by: string | null
          final_decision_note: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          request_code: string
          applicant_user_id: string
          booking_mode: 'individual' | 'organization'
          organization_id?: string | null
          room_id: string
          event_title: string
          purpose: string
          expected_attendees: number
          start_at: string
          end_at: string
          setup_notes?: string | null
          requested_facilities?: Json
          rules_accepted?: boolean
          applicant_contact_snapshot?: Json
          workflow_snapshot?: Json
          room_owner_snapshot?: Json
          organization_snapshot?: Json | null
          status?: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'approved' | 'rejected' | 'cancelled' | 'completed'
          current_step_order?: number
          submitted_at?: string | null
          final_decided_at?: string | null
          final_decided_by?: string | null
          final_decision_note?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          request_code?: string
          applicant_user_id?: string
          booking_mode?: 'individual' | 'organization'
          organization_id?: string | null
          room_id?: string
          event_title?: string
          purpose?: string
          expected_attendees?: number
          start_at?: string
          end_at?: string
          setup_notes?: string | null
          requested_facilities?: Json
          rules_accepted?: boolean
          applicant_contact_snapshot?: Json
          workflow_snapshot?: Json
          room_owner_snapshot?: Json
          organization_snapshot?: Json | null
          status?: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'approved' | 'rejected' | 'cancelled' | 'completed'
          current_step_order?: number
          submitted_at?: string | null
          final_decided_at?: string | null
          final_decided_by?: string | null
          final_decision_note?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      confirmed_bookings: {
        Row: {
          id: string
          room_id: string
          booking_request_id: string
          start_at: string
          end_at: string
          status: 'confirmed' | 'cancelled'
          created_at: string
        }
        Insert: {
          id?: string
          room_id: string
          booking_request_id: string
          start_at: string
          end_at: string
          status?: 'confirmed' | 'cancelled'
          created_at?: string
        }
        Update: {
          id?: string
          room_id?: string
          booking_request_id?: string
          start_at?: string
          end_at?: string
          status?: 'confirmed' | 'cancelled'
          created_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          recipient_user_id: string
          channel: 'in_app' | 'email'
          event_type: string
          title: string
          body: string
          payload: Json | null
          idempotency_key: string | null
          status: 'pending' | 'sent' | 'failed'
          attempt_count: number
          next_retry_at: string | null
          sent_at: string | null
          read_at: string | null
          failure_reason: string | null
          created_at: string
        }
        Insert: {
          id?: string
          recipient_user_id: string
          channel: 'in_app' | 'email'
          event_type: string
          title: string
          body: string
          payload?: Json | null
          idempotency_key?: string | null
          status?: 'pending' | 'sent' | 'failed'
          attempt_count?: number
          next_retry_at?: string | null
          sent_at?: string | null
          read_at?: string | null
          failure_reason?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          recipient_user_id?: string
          channel?: 'in_app' | 'email'
          event_type?: string
          title?: string
          body?: string
          payload?: Json | null
          idempotency_key?: string | null
          status?: 'pending' | 'sent' | 'failed'
          attempt_count?: number
          next_retry_at?: string | null
          sent_at?: string | null
          read_at?: string | null
          failure_reason?: string | null
          created_at?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          id: string
          actor_id: string | null
          action: string
          entity_type: string
          entity_id: string
          request_correlation_id: string | null
          changes_before: Json | null
          changes_after: Json | null
          ip_address: string | null
          user_agent: string | null
          created_at: string
        }
        Insert: {
          id?: string
          actor_id?: string | null
          action: string
          entity_type: string
          entity_id: string
          request_correlation_id?: string | null
          changes_before?: Json | null
          changes_after?: Json | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          actor_id?: string | null
          action?: string
          entity_type?: string
          entity_id?: string
          request_correlation_id?: string | null
          changes_before?: Json | null
          changes_after?: Json | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          value: Json
          description: string | null
          updated_by: string | null
          updated_at: string
        }
        Insert: {
          key: string
          value: Json
          description?: string | null
          updated_by?: string | null
          updated_at?: string
        }
        Update: {
          key?: string
          value?: Json
          description?: string | null
          updated_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      application_templates: {
        Row: {
          id: string
          name: string
          owner_unit_id: string
          workflow_id: string | null
          version: number
          template_storage_path: string
          mime_type: string
          recipient_title: string
          header_text: string
          body_template: string | null
          footer_text: string
          field_mapping: Json
          is_active: boolean
          effective_from: string
          effective_until: string | null
          uploaded_by: string
          approved_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          owner_unit_id: string
          workflow_id?: string | null
          version?: number
          template_storage_path?: string
          mime_type?: string
          recipient_title?: string
          header_text?: string
          body_template?: string | null
          footer_text?: string
          field_mapping?: Json
          is_active?: boolean
          effective_from?: string
          effective_until?: string | null
          uploaded_by: string
          approved_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          owner_unit_id?: string
          workflow_id?: string | null
          version?: number
          template_storage_path?: string
          mime_type?: string
          recipient_title?: string
          header_text?: string
          body_template?: string | null
          footer_text?: string
          field_mapping?: Json
          is_active?: boolean
          effective_from?: string
          effective_until?: string | null
          uploaded_by?: string
          approved_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      application_documents: {
        Row: {
          id: string
          booking_request_id: string
          template_id: string | null
          template_version: number
          storage_path: string
          file_hash: string
          document_type: 'application' | 'revised_application' | 'approval_certificate'
          version: number
          generated_by: string
          generated_at: string
        }
        Insert: {
          id?: string
          booking_request_id: string
          template_id?: string | null
          template_version?: number
          storage_path: string
          file_hash: string
          document_type: 'application' | 'revised_application' | 'approval_certificate'
          version?: number
          generated_by: string
          generated_at?: string
        }
        Update: {
          id?: string
          booking_request_id?: string
          template_id?: string | null
          template_version?: number
          storage_path?: string
          file_hash?: string
          document_type?: 'application' | 'revised_application' | 'approval_certificate'
          version?: number
          generated_by?: string
          generated_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      is_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_scoped_role: {
        Args: {
          p_role: string
          p_scope_type: string
          p_scope_id: string | null
        }
        Returns: boolean
      }
    }
    Enums: Record<string, never>
  }
}
