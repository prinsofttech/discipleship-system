import { useEffect, useState } from 'react';
import { supabase, Course, Lesson } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { BookOpen, Clock, Play, CheckCircle, Circle } from 'lucide-react';

export function CoursesView() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progress, setProgress] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (selectedCourse) {
      fetchLessons(selectedCourse.id);
    }
  }, [selectedCourse]);

  const fetchCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('is_published', true)
        .order('order_index');

      if (error) throw error;
      setCourses(data || []);
      if (data && data.length > 0) {
        setSelectedCourse(data[0]);
      }
    } catch (error) {
      console.error('Error fetching courses:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLessons = async (courseId: string) => {
    if (!profile) return;

    try {
      const { data: lessonsData, error: lessonsError } = await supabase
        .from('lessons')
        .select('*')
        .eq('course_id', courseId)
        .eq('is_published', true)
        .order('order_index');

      if (lessonsError) throw lessonsError;
      setLessons(lessonsData || []);

      const { data: progressData, error: progressError } = await supabase
        .from('user_progress')
        .select('lesson_id, status')
        .eq('user_id', profile.id);

      if (progressError) throw progressError;

      const progressMap: Record<string, string> = {};
      progressData?.forEach((p) => {
        progressMap[p.lesson_id] = p.status;
      });
      setProgress(progressMap);
    } catch (error) {
      console.error('Error fetching lessons:', error);
    }
  };

  const startLesson = async (lessonId: string) => {
    if (!profile) return;

    try {
      const { error } = await supabase.from('user_progress').upsert({
        user_id: profile.id,
        lesson_id: lessonId,
        status: 'in_progress',
        started_at: new Date().toISOString(),
      });

      if (error) throw error;
      fetchLessons(selectedCourse!.id);
    } catch (error) {
      console.error('Error starting lesson:', error);
    }
  };

  const completeLesson = async (lessonId: string) => {
    if (!profile) return;

    try {
      const { error } = await supabase.from('user_progress').upsert({
        user_id: profile.id,
        lesson_id: lessonId,
        status: 'completed',
        completed_at: new Date().toISOString(),
      });

      if (error) throw error;
      fetchLessons(selectedCourse!.id);
    } catch (error) {
      console.error('Error completing lesson:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-ministry-purple-600 text-xl font-medium">Loading courses...</div>
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <BookOpen className="mx-auto text-ministry-purple-400 mb-4" size={64} />
          <h3 className="text-xl text-gray-900 font-bold mb-2">No Courses Available</h3>
          <p className="text-gray-600">Check back later for new courses</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
      <div className="lg:col-span-1 space-y-4">
        <h3 className="text-lg font-bold text-gray-900">Available Courses</h3>
        <div className="space-y-3">
          {courses.map((course) => (
            <button
              key={course.id}
              onClick={() => setSelectedCourse(course)}
              className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 ${
                selectedCourse?.id === course.id
                  ? 'bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 border-ministry-gold-400 shadow-md'
                  : 'bg-white border-gray-200 hover:border-ministry-purple-300 shadow-sm hover:shadow-md'
              }`}
            >
              <h4 className={`font-semibold mb-2 ${
                selectedCourse?.id === course.id ? 'text-white' : 'text-gray-900'
              }`}>{course.title}</h4>
              <div className="flex items-center gap-2 text-sm">
                <span className={`px-2 py-1 rounded-md text-xs font-medium ${
                  selectedCourse?.id === course.id
                    ? 'bg-white/20 text-white'
                    : 'bg-ministry-purple-100 text-ministry-purple-700'
                }`}>
                  {course.level}
                </span>
                <span className={`text-xs font-medium ${
                  selectedCourse?.id === course.id ? 'text-white/90' : 'text-gray-600'
                }`}>
                  {course.duration_weeks} weeks
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-2 space-y-6">
        {selectedCourse && (
          <>
            <div className="bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 rounded-2xl p-8 shadow-lg">
              <h2 className="text-2xl font-bold text-white mb-2">{selectedCourse.title}</h2>
              <p className="text-white/90 mb-4 text-lg">{selectedCourse.description}</p>
              <div className="flex items-center gap-4 text-sm">
                <span className="flex items-center gap-2 text-white/90 font-medium">
                  <BookOpen size={16} />
                  {lessons.length} Lessons
                </span>
                <span className="flex items-center gap-2 text-white/90 font-medium">
                  <Clock size={16} />
                  {selectedCourse.duration_weeks} Weeks
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-gray-900">Course Lessons</h3>
              {lessons.map((lesson, index) => {
                const status = progress[lesson.id] || 'not_started';
                return (
                  <div
                    key={lesson.id}
                    className="bg-white rounded-xl p-6 border border-gray-200 hover:border-ministry-purple-300 shadow-sm hover:shadow-md transition-all duration-200"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-ministry-purple-600 to-ministry-gold-500 rounded-full flex items-center justify-center text-white font-bold shadow-md">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <h4 className="text-gray-900 font-semibold mb-2">{lesson.title}</h4>
                        <p className="text-gray-600 text-sm mb-4">{lesson.content}</p>
                        <div className="flex items-center justify-between flex-wrap gap-3">
                          <div className="flex items-center gap-4 text-sm">
                            <span className="text-gray-500 font-medium">
                              {lesson.duration_minutes} minutes
                            </span>
                            {status === 'completed' && (
                              <span className="flex items-center gap-1 text-green-600 font-medium">
                                <CheckCircle size={16} />
                                Completed
                              </span>
                            )}
                            {status === 'in_progress' && (
                              <span className="flex items-center gap-1 text-ministry-gold-600 font-medium">
                                <Circle size={16} />
                                In Progress
                              </span>
                            )}
                          </div>
                          <div className="flex gap-2">
                            {status === 'not_started' && (
                              <button
                                onClick={() => startLesson(lesson.id)}
                                className="px-4 py-2 bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 hover:from-ministry-purple-700 hover:to-ministry-gold-600 text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex items-center gap-2 font-medium"
                              >
                                <Play size={16} />
                                Start
                              </button>
                            )}
                            {status === 'in_progress' && (
                              <button
                                onClick={() => completeLesson(lesson.id)}
                                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex items-center gap-2 font-medium"
                              >
                                <CheckCircle size={16} />
                                Complete
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
