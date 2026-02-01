/*
  # Discipleship System for Prophet Elvis Mbonye Fellowship

  ## Overview
  Complete discipleship system with courses, lessons, progress tracking, groups, and assignments.

  ## 1. New Tables

  ### `user_profiles`
  - `id` (uuid, primary key, references auth.users)
  - `full_name` (text) - User's full name
  - `role` (text) - Role: 'admin', 'leader', 'disciple'
  - `phone` (text) - Contact phone number
  - `joined_at` (timestamptz) - When user joined fellowship
  - `bio` (text) - User biography
  - `avatar_url` (text) - Profile picture URL
  - `created_at` (timestamptz) - Record creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### `courses`
  - `id` (uuid, primary key)
  - `title` (text) - Course title
  - `description` (text) - Course description
  - `image_url` (text) - Course cover image
  - `level` (text) - Difficulty: 'beginner', 'intermediate', 'advanced'
  - `duration_weeks` (integer) - Expected duration in weeks
  - `is_published` (boolean) - Whether course is visible to disciples
  - `order_index` (integer) - Display order
  - `created_by` (uuid, references user_profiles) - Course creator
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `lessons`
  - `id` (uuid, primary key)
  - `course_id` (uuid, references courses) - Parent course
  - `title` (text) - Lesson title
  - `content` (text) - Lesson content/description
  - `video_url` (text) - Optional video URL
  - `order_index` (integer) - Order within course
  - `duration_minutes` (integer) - Estimated completion time
  - `is_published` (boolean) - Whether lesson is visible
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `user_progress`
  - `id` (uuid, primary key)
  - `user_id` (uuid, references user_profiles) - The disciple
  - `lesson_id` (uuid, references lessons) - The lesson
  - `status` (text) - Status: 'not_started', 'in_progress', 'completed'
  - `started_at` (timestamptz) - When user started lesson
  - `completed_at` (timestamptz) - When user completed lesson
  - `notes` (text) - User's personal notes
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `groups`
  - `id` (uuid, primary key)
  - `name` (text) - Group name
  - `description` (text) - Group description
  - `leader_id` (uuid, references user_profiles) - Group leader
  - `meeting_schedule` (text) - Meeting schedule description
  - `is_active` (boolean) - Whether group is active
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `group_members`
  - `id` (uuid, primary key)
  - `group_id` (uuid, references groups) - The group
  - `user_id` (uuid, references user_profiles) - The member
  - `joined_at` (timestamptz) - When member joined group
  - `created_at` (timestamptz)

  ### `assignments`
  - `id` (uuid, primary key)
  - `lesson_id` (uuid, references lessons) - Related lesson
  - `title` (text) - Assignment title
  - `description` (text) - Assignment instructions
  - `due_date` (timestamptz) - Optional due date
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `assignment_submissions`
  - `id` (uuid, primary key)
  - `assignment_id` (uuid, references assignments) - The assignment
  - `user_id` (uuid, references user_profiles) - Submitting user
  - `content` (text) - Submission content
  - `submitted_at` (timestamptz) - Submission timestamp
  - `feedback` (text) - Leader feedback
  - `grade` (text) - Grade: 'excellent', 'good', 'needs_improvement'
  - `reviewed_by` (uuid, references user_profiles) - Who reviewed it
  - `reviewed_at` (timestamptz) - When it was reviewed
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ## 2. Security (Row Level Security)

  All tables have RLS enabled with appropriate policies:
  
  - **user_profiles**: Users can read all profiles, update own profile, admins can manage all
  - **courses**: Everyone can read published courses, admins/leaders can manage
  - **lessons**: Everyone can read published lessons, admins/leaders can manage
  - **user_progress**: Users can manage own progress, leaders can view group members' progress
  - **groups**: Everyone can read active groups, leaders manage own groups, admins manage all
  - **group_members**: Members can view own group memberships, leaders/admins can manage
  - **assignments**: Everyone can read assignments for published lessons, admins/leaders can create
  - **assignment_submissions**: Users manage own submissions, leaders/admins can review

  ## 3. Important Notes
  
  1. Cascade deletes ensure data integrity when courses/lessons are removed
  2. Default values set for timestamps and boolean fields
  3. Unique constraints prevent duplicate enrollments and group memberships
  4. Indexes added for frequently queried foreign keys for performance
*/

-- Create user_profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'disciple' CHECK (role IN ('admin', 'leader', 'disciple')),
  phone text,
  joined_at timestamptz DEFAULT now(),
  bio text,
  avatar_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create courses table
CREATE TABLE IF NOT EXISTS courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  image_url text,
  level text NOT NULL DEFAULT 'beginner' CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  duration_weeks integer DEFAULT 4,
  is_published boolean DEFAULT false,
  order_index integer DEFAULT 0,
  created_by uuid REFERENCES user_profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create lessons table
CREATE TABLE IF NOT EXISTS lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  video_url text,
  order_index integer DEFAULT 0,
  duration_minutes integer DEFAULT 30,
  is_published boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create user_progress table
CREATE TABLE IF NOT EXISTS user_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  started_at timestamptz,
  completed_at timestamptz,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, lesson_id)
);

-- Create groups table
CREATE TABLE IF NOT EXISTS groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  leader_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  meeting_schedule text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create group_members table
CREATE TABLE IF NOT EXISTS group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  joined_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(group_id, user_id)
);

-- Create assignments table
CREATE TABLE IF NOT EXISTS assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  due_date timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create assignment_submissions table
CREATE TABLE IF NOT EXISTS assignment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  submitted_at timestamptz DEFAULT now(),
  feedback text,
  grade text CHECK (grade IN ('excellent', 'good', 'needs_improvement')),
  reviewed_by uuid REFERENCES user_profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(assignment_id, user_id)
);

-- Create indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_lessons_course_id ON lessons(course_id);
CREATE INDEX IF NOT EXISTS idx_user_progress_user_id ON user_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_user_progress_lesson_id ON user_progress(lesson_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_lesson_id ON assignments(lesson_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_assignment_id ON assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_user_id ON assignment_submissions(user_id);

-- Enable Row Level Security on all tables
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment_submissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_profiles
CREATE POLICY "Users can view all profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can update any profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for courses
CREATE POLICY "Anyone can view published courses"
  ON courses FOR SELECT
  TO authenticated
  USING (is_published = true OR EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid() AND role IN ('admin', 'leader')
  ));

CREATE POLICY "Admins and leaders can insert courses"
  ON courses FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins and leaders can update courses"
  ON courses FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins can delete courses"
  ON courses FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for lessons
CREATE POLICY "Anyone can view published lessons"
  ON lessons FOR SELECT
  TO authenticated
  USING (is_published = true OR EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid() AND role IN ('admin', 'leader')
  ));

CREATE POLICY "Admins and leaders can insert lessons"
  ON lessons FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins and leaders can update lessons"
  ON lessons FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins can delete lessons"
  ON lessons FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for user_progress
CREATE POLICY "Users can view own progress"
  ON user_progress FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Leaders can view group members' progress"
  ON user_progress FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members gm
      JOIN groups g ON g.id = gm.group_id
      WHERE gm.user_id = user_progress.user_id
      AND g.leader_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all progress"
  ON user_progress FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Users can insert own progress"
  ON user_progress FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own progress"
  ON user_progress FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own progress"
  ON user_progress FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for groups
CREATE POLICY "Anyone can view active groups"
  ON groups FOR SELECT
  TO authenticated
  USING (is_active = true OR EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid() AND role IN ('admin', 'leader')
  ));

CREATE POLICY "Leaders and admins can insert groups"
  ON groups FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Leaders can update own groups"
  ON groups FOR UPDATE
  TO authenticated
  USING (auth.uid() = leader_id)
  WITH CHECK (auth.uid() = leader_id);

CREATE POLICY "Admins can update any group"
  ON groups FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can delete groups"
  ON groups FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for group_members
CREATE POLICY "Users can view own group memberships"
  ON group_members FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Leaders can view own group members"
  ON group_members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id AND leader_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all group members"
  ON group_members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Leaders can add members to own groups"
  ON group_members FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id AND leader_id = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Leaders can remove members from own groups"
  ON group_members FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM groups
      WHERE id = group_members.group_id AND leader_id = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for assignments
CREATE POLICY "Anyone can view assignments for published lessons"
  ON assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM lessons
      WHERE id = assignments.lesson_id AND is_published = true
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins and leaders can insert assignments"
  ON assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins and leaders can update assignments"
  ON assignments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins can delete assignments"
  ON assignments FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for assignment_submissions
CREATE POLICY "Users can view own submissions"
  ON assignment_submissions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Leaders can view group members' submissions"
  ON assignment_submissions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members gm
      JOIN groups g ON g.id = gm.group_id
      WHERE gm.user_id = assignment_submissions.user_id
      AND g.leader_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all submissions"
  ON assignment_submissions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Users can insert own submissions"
  ON assignment_submissions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own submissions"
  ON assignment_submissions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Leaders can update submissions for review"
  ON assignment_submissions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM group_members gm
      JOIN groups g ON g.id = gm.group_id
      WHERE gm.user_id = assignment_submissions.user_id
      AND g.leader_id = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Users can delete own submissions"
  ON assignment_submissions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);