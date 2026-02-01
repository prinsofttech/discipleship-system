import { useEffect, useState } from 'react';
import { supabase, Course, Lesson } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Plus, Edit, Trash2, BookOpen, Save, X } from 'lucide-react';

export function ManageCourses() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Partial<Course>>({});
  const [editingLesson, setEditingLesson] = useState<Partial<Lesson>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (selectedCourse) {
      fetchLessons(selectedCourse.id);
    }
  }, [selectedCourse]);

  const fetchCourses = async () => {
    const { data } = await supabase.from('courses').select('*').order('order_index');
    setCourses(data || []);
  };

  const fetchLessons = async (courseId: string) => {
    const { data } = await supabase
      .from('lessons')
      .select('*')
      .eq('course_id', courseId)
      .order('order_index');
    setLessons(data || []);
  };

  const saveCourse = async () => {
    if (!profile) return;
    setLoading(true);

    try {
      if (editingCourse.id) {
        await supabase
          .from('courses')
          .update({ ...editingCourse, updated_at: new Date().toISOString() })
          .eq('id', editingCourse.id);
      } else {
        await supabase.from('courses').insert({
          ...editingCourse,
          created_by: profile.id,
        });
      }
      setShowCourseForm(false);
      setEditingCourse({});
      fetchCourses();
    } catch (error) {
      console.error('Error saving course:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveLesson = async () => {
    setLoading(true);

    try {
      if (editingLesson.id) {
        await supabase
          .from('lessons')
          .update({ ...editingLesson, updated_at: new Date().toISOString() })
          .eq('id', editingLesson.id);
      } else {
        await supabase.from('lessons').insert({
          ...editingLesson,
          course_id: selectedCourse!.id,
        });
      }
      setShowLessonForm(false);
      setEditingLesson({});
      fetchLessons(selectedCourse!.id);
    } catch (error) {
      console.error('Error saving lesson:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteCourse = async (id: string) => {
    if (!confirm('Are you sure? This will delete all lessons in this course.')) return;
    await supabase.from('courses').delete().eq('id', id);
    fetchCourses();
    if (selectedCourse?.id === id) setSelectedCourse(null);
  };

  const deleteLesson = async (id: string) => {
    if (!confirm('Are you sure you want to delete this lesson?')) return;
    await supabase.from('lessons').delete().eq('id', id);
    fetchLessons(selectedCourse!.id);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-white">Courses</h3>
          <button
            onClick={() => {
              setEditingCourse({
                title: '',
                description: '',
                level: 'beginner',
                duration_weeks: 4,
                is_published: false,
                order_index: courses.length,
              });
              setShowCourseForm(true);
            }}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-amber-600 hover:from-purple-700 hover:to-amber-700 text-white rounded-lg flex items-center gap-2"
          >
            <Plus size={16} />
            Add Course
          </button>
        </div>

        {showCourseForm && (
          <div className="bg-purple-950 rounded-lg p-4 border border-purple-700 space-y-3">
            <input
              type="text"
              placeholder="Course Title"
              value={editingCourse.title || ''}
              onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
              className="w-full px-3 py-2 bg-purple-900 border border-purple-700 rounded text-white"
            />
            <textarea
              placeholder="Description"
              value={editingCourse.description || ''}
              onChange={(e) => setEditingCourse({ ...editingCourse, description: e.target.value })}
              className="w-full px-3 py-2 bg-purple-900 border border-purple-700 rounded text-white"
              rows={3}
            />
            <select
              value={editingCourse.level || 'beginner'}
              onChange={(e) => setEditingCourse({ ...editingCourse, level: e.target.value as any })}
              className="w-full px-3 py-2 bg-purple-900 border border-purple-700 rounded text-white"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <input
              type="number"
              placeholder="Duration (weeks)"
              value={editingCourse.duration_weeks || 4}
              onChange={(e) => setEditingCourse({ ...editingCourse, duration_weeks: parseInt(e.target.value) })}
              className="w-full px-3 py-2 bg-purple-900 border border-purple-700 rounded text-white"
            />
            <label className="flex items-center gap-2 text-white">
              <input
                type="checkbox"
                checked={editingCourse.is_published || false}
                onChange={(e) => setEditingCourse({ ...editingCourse, is_published: e.target.checked })}
                className="rounded"
              />
              Published
            </label>
            <div className="flex gap-2">
              <button
                onClick={saveCourse}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded flex items-center justify-center gap-2"
              >
                <Save size={16} />
                Save
              </button>
              <button
                onClick={() => {
                  setShowCourseForm(false);
                  setEditingCourse({});
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {courses.map((course) => (
            <div
              key={course.id}
              className={`bg-purple-950 rounded-lg p-4 border-2 cursor-pointer ${
                selectedCourse?.id === course.id ? 'border-amber-500' : 'border-purple-700'
              }`}
              onClick={() => setSelectedCourse(course)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h4 className="text-white font-semibold">{course.title}</h4>
                  <p className="text-purple-300 text-sm">{course.description}</p>
                  <div className="flex gap-2 mt-2">
                    <span className="text-xs px-2 py-1 bg-purple-900 text-purple-300 rounded">
                      {course.level}
                    </span>
                    {course.is_published && (
                      <span className="text-xs px-2 py-1 bg-green-900 text-green-300 rounded">
                        Published
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingCourse(course);
                      setShowCourseForm(true);
                    }}
                    className="p-2 text-amber-400 hover:bg-purple-900 rounded"
                  >
                    <Edit size={16} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteCourse(course.id);
                    }}
                    className="p-2 text-red-400 hover:bg-purple-900 rounded"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-white">
            {selectedCourse ? `Lessons: ${selectedCourse.title}` : 'Select a course'}
          </h3>
          {selectedCourse && (
            <button
              onClick={() => {
                setEditingLesson({
                  title: '',
                  content: '',
                  order_index: lessons.length,
                  duration_minutes: 30,
                  is_published: false,
                });
                setShowLessonForm(true);
              }}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-amber-600 hover:from-purple-700 hover:to-amber-700 text-white rounded-lg flex items-center gap-2"
            >
              <Plus size={16} />
              Add Lesson
            </button>
          )}
        </div>

        {showLessonForm && selectedCourse && (
          <div className="bg-purple-950 rounded-lg p-4 border border-purple-700 space-y-3">
            <input
              type="text"
              placeholder="Lesson Title"
              value={editingLesson.title || ''}
              onChange={(e) => setEditingLesson({ ...editingLesson, title: e.target.value })}
              className="w-full px-3 py-2 bg-purple-900 border border-purple-700 rounded text-white"
            />
            <textarea
              placeholder="Lesson Content"
              value={editingLesson.content || ''}
              onChange={(e) => setEditingLesson({ ...editingLesson, content: e.target.value })}
              className="w-full px-3 py-2 bg-purple-900 border border-purple-700 rounded text-white"
              rows={4}
            />
            <input
              type="number"
              placeholder="Duration (minutes)"
              value={editingLesson.duration_minutes || 30}
              onChange={(e) => setEditingLesson({ ...editingLesson, duration_minutes: parseInt(e.target.value) })}
              className="w-full px-3 py-2 bg-purple-900 border border-purple-700 rounded text-white"
            />
            <label className="flex items-center gap-2 text-white">
              <input
                type="checkbox"
                checked={editingLesson.is_published || false}
                onChange={(e) => setEditingLesson({ ...editingLesson, is_published: e.target.checked })}
                className="rounded"
              />
              Published
            </label>
            <div className="flex gap-2">
              <button
                onClick={saveLesson}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded flex items-center justify-center gap-2"
              >
                <Save size={16} />
                Save
              </button>
              <button
                onClick={() => {
                  setShowLessonForm(false);
                  setEditingLesson({});
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        {selectedCourse && (
          <div className="space-y-2">
            {lessons.length === 0 ? (
              <div className="text-center py-8 text-purple-400">
                <BookOpen className="mx-auto mb-2" size={32} />
                <p>No lessons yet</p>
              </div>
            ) : (
              lessons.map((lesson, index) => (
                <div
                  key={lesson.id}
                  className="bg-purple-950 rounded-lg p-4 border border-purple-700"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-8 h-8 bg-gradient-to-br from-purple-600 to-amber-600 rounded-full flex items-center justify-center text-white font-bold text-sm">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <h4 className="text-white font-semibold">{lesson.title}</h4>
                      <p className="text-purple-300 text-sm">{lesson.content}</p>
                      <div className="flex gap-2 mt-2">
                        <span className="text-xs text-purple-400">
                          {lesson.duration_minutes} min
                        </span>
                        {lesson.is_published && (
                          <span className="text-xs px-2 py-1 bg-green-900 text-green-300 rounded">
                            Published
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditingLesson(lesson);
                          setShowLessonForm(true);
                        }}
                        className="p-2 text-amber-400 hover:bg-purple-900 rounded"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => deleteLesson(lesson.id)}
                        className="p-2 text-red-400 hover:bg-purple-900 rounded"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
