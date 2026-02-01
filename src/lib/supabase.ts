import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type UserRole = 'admin' | 'leader' | 'disciple';

export interface UserProfile {
  id: string;
  full_name: string;
  role: UserRole;
  phone?: string;
  joined_at: string;
  bio?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export type ProfileType = 'Individual' | 'Company' | 'Organisation' | 'Politician' | 'Minister' | 'Ministry';

export interface Division {
  id: string;
  country: string;
  district: string;
  division: string;
  latitude?: number;
  longitude?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Person {
  id: string;
  user_id?: string;
  full_name: string;
  email?: string;
  phone?: string;
  department_id?: string;
  division_id?: string;
  profile_type: ProfileType;
  profile_details?: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CheckIn {
  id: string;
  person_id: string;
  checked_in_by: string;
  check_in_time: string;
  meeting_type: string;
  notes: string;
  created_at: string;
}

export interface MeetingType {
  id: string;
  name: string;
  description?: string;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: string;
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  location?: string;
  event_type?: string;
  color?: string;
  all_day: boolean;
  meeting_type?: string;
  session_id?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type SessionLevel = 'beginner' | 'intermediate' | 'advanced';
export type SessionStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export type AttendanceStatus = 'enrolled' | 'attended' | 'absent' | 'cancelled';

export interface Session {
  id: string;
  title: string;
  description?: string;
  department_id?: string;
  teacher_id?: string;
  session_date?: string;
  duration_minutes: number;
  location?: string;
  max_participants?: number;
  level: SessionLevel;
  status: SessionStatus;
  is_published: boolean;
  content?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface SessionEnrollment {
  id: string;
  session_id: string;
  person_id: string;
  enrolled_at: string;
  attendance_status: AttendanceStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface SessionWithDetails extends Session {
  department?: Department;
  teacher?: UserProfile;
  enrollment_count?: number;
}
