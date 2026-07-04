import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      roles: {
        Row: {
          id: string;
          name: string;
          level: number;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          level: number;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          level?: number;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      divisions: {
        Row: {
          id: string;
          name: string;
          code: string;
          description: string | null;
          head_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          code: string;
          description?: string | null;
          head_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string;
          description?: string | null;
          head_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          nip: string | null;
          position: string | null;
          phone: string | null;
          role_id: string;
          division_id: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          full_name: string;
          nip?: string | null;
          position?: string | null;
          phone?: string | null;
          role_id: string;
          division_id?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          nip?: string | null;
          position?: string | null;
          phone?: string | null;
          role_id?: string;
          division_id?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      activities: {
        Row: {
          id: string;
          user_id: string;
          division_id: string;
          activity_date: string;
          title: string;
          description: string;
          output: string | null;
          status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'revised';
          submitted_at: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          review_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          division_id: string;
          activity_date: string;
          title: string;
          description: string;
          output?: string | null;
          status?: 'draft' | 'submitted' | 'approved' | 'rejected' | 'revised';
          submitted_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          review_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          division_id?: string;
          activity_date?: string;
          title?: string;
          description?: string;
          output?: string | null;
          status?: 'draft' | 'submitted' | 'approved' | 'rejected' | 'revised';
          submitted_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          review_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      attachments: {
        Row: {
          id: string;
          activity_id: string;
          file_name: string;
          file_path: string;
          file_type: string | null;
          file_size: number | null;
          uploaded_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          activity_id: string;
          file_name: string;
          file_path: string;
          file_type?: string | null;
          file_size?: number | null;
          uploaded_by?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          activity_id?: string;
          file_name?: string;
          file_path?: string;
          file_type?: string | null;
          file_size?: number | null;
          uploaded_by?: string;
          created_at?: string;
        };
      };
      activity_logs: {
        Row: {
          id: string;
          activity_id: string;
          action: string;
          old_status: string | null;
          new_status: string | null;
          notes: string | null;
          performed_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          activity_id: string;
          action: string;
          old_status?: string | null;
          new_status?: string | null;
          notes?: string | null;
          performed_by?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          activity_id?: string;
          action?: string;
          old_status?: string | null;
          new_status?: string | null;
          notes?: string | null;
          performed_by?: string;
          created_at?: string;
        };
      };
    };
    Views: {
      monthly_report_view: {
        Row: {
          division_id: string;
          year: number;
          month: number;
          total_activities: number;
          approved_count: number;
          pending_count: number;
          rejected_count: number;
          period_start: string;
          period_end: string;
        };
      };
      quarterly_report_view: {
        Row: {
          division_id: string;
          year: number;
          quarter: number;
          total_activities: number;
          approved_count: number;
          pending_count: number;
          rejected_count: number;
          period_start: string;
          period_end: string;
        };
      };
      semester_report_view: {
        Row: {
          division_id: string;
          year: number;
          semester: number;
          total_activities: number;
          approved_count: number;
          pending_count: number;
          rejected_count: number;
          period_start: string;
          period_end: string;
        };
      };
    };
  };
}

export type Role = Database['public']['Tables']['roles']['Row'];
export type Division = Database['public']['Tables']['divisions']['Row'];
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Activity = Database['public']['Tables']['activities']['Row'];
export type Attachment = Database['public']['Tables']['attachments']['Row'];
export type ActivityLog = Database['public']['Tables']['activity_logs']['Row'];
export type MonthlyReport = Database['public']['Views']['monthly_report_view']['Row'];
export type QuarterlyReport = Database['public']['Views']['quarterly_report_view']['Row'];
export type SemesterReport = Database['public']['Views']['semester_report_view']['Row'];

export type ActivityWithRelations = Activity & {
  profiles: {
    full_name: string;
    division_id: string | null;
  };
  divisions: {
    name: string;
    code: string;
  };
  attachments: Attachment[];
};

export type ProfileWithRelations = Profile & {
  roles: {
    name: string;
    level: number;
  };
  divisions: {
    name: string;
    code: string;
  } | null;
};
