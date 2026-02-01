import { useEffect, useState } from 'react';
import { supabase, UserProgress, Lesson, Course } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { CheckCircle, Clock, BookOpen, TrendingUp } from 'lucide-react';

interface ProgressWithDetails extends UserProgress {
  lesson?: Lesson;
  course?: Course;
}

export function ProgressView() {
  const { profile } = useAuth();
  const [progressData, setProgressData] = useState<ProgressWithDetails[]>([]);
  const [stats, setStats] = useState({
    completed: 0,
    inProgress: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProgress();
  }, [profile]);

  const fetchProgress = async () => {
    if (!profile) return;

    try {
      const { data: progressData, error: progressError } = await supabase
        .from('user_progress')
        .select(`
          *,
          lesson:lessons(
            *,
            course:courses(*)
          )
        `)
        .eq('user_id', profile.id)
        .order('updated_at', { ascending: false });

      if (progressError) throw progressError;

      const formattedData = (progressData || []).map(p => ({
        ...p,
        lesson: (p as any).lesson,
        course: (p as any).lesson?.course,
      }));

      setProgressData(formattedData);

      const completed = formattedData.filter(p => p.status === 'completed').length;
      const inProgress = formattedData.filter(p => p.status === 'in_progress').length;

      const { count: totalLessons } = await supabase
        .from('lessons')
        .select('*', { count: 'exact', head: true })
        .eq('is_published', true);

      setStats({
        completed,
        inProgress,
        total: totalLessons || 0,
      });
    } catch (error) {
      console.error('Error fetching progress:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-ministry-purple-600 text-xl font-medium">Loading progress...</div>
      </div>
    );
  }

  const completionPercentage = stats.total > 0
    ? Math.round((stats.completed / stats.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 rounded-2xl p-8 shadow-lg">
        <h2 className="text-2xl font-bold text-white mb-2">My Learning Progress</h2>
        <p className="text-white/90 text-lg">
          Track your journey through the discipleship program
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl p-6 border-2 border-green-200 shadow-md hover:shadow-lg transition-all duration-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-green-50 rounded-lg">
              <CheckCircle className="text-green-600" size={28} />
            </div>
          </div>
          <div className="text-3xl font-bold text-gray-900 mb-1">{stats.completed}</div>
          <div className="text-sm text-gray-600 font-medium">Completed Lessons</div>
        </div>

        <div className="bg-white rounded-xl p-6 border-2 border-ministry-gold-200 shadow-md hover:shadow-lg transition-all duration-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-ministry-gold-50 rounded-lg">
              <Clock className="text-ministry-gold-600" size={28} />
            </div>
          </div>
          <div className="text-3xl font-bold text-gray-900 mb-1">{stats.inProgress}</div>
          <div className="text-sm text-gray-600 font-medium">In Progress</div>
        </div>

        <div className="bg-white rounded-xl p-6 border-2 border-ministry-purple-200 shadow-md hover:shadow-lg transition-all duration-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-ministry-purple-50 rounded-lg">
              <TrendingUp className="text-ministry-purple-600" size={28} />
            </div>
          </div>
          <div className="text-3xl font-bold text-gray-900 mb-1">{completionPercentage}%</div>
          <div className="text-sm text-gray-600 font-medium">Overall Progress</div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-900 font-semibold">Overall Completion</span>
            <span className="text-gray-600 font-medium">{stats.completed} / {stats.total}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 h-3 rounded-full transition-all duration-500 shadow-sm"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {progressData.length === 0 ? (
        <div className="text-center py-12">
          <BookOpen className="mx-auto text-ministry-purple-400 mb-4" size={64} />
          <h3 className="text-xl text-gray-900 font-bold mb-2">No Progress Yet</h3>
          <p className="text-gray-600">Start a course to begin tracking your progress</p>
        </div>
      ) : (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-gray-900">Recent Activity</h3>
          {progressData.map((progress) => {
            if (!progress.lesson) return null;

            return (
              <div
                key={progress.id}
                className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm hover:shadow-md transition-all duration-200"
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    {progress.status === 'completed' ? (
                      <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                        <CheckCircle className="text-green-600" size={24} />
                      </div>
                    ) : (
                      <div className="w-12 h-12 bg-ministry-gold-100 rounded-full flex items-center justify-center">
                        <Clock className="text-ministry-gold-600" size={24} />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="text-gray-900 font-semibold mb-1">{progress.lesson.title}</h4>
                    {progress.course && (
                      <p className="text-ministry-purple-600 text-sm mb-2 font-medium">{progress.course.title}</p>
                    )}
                    <div className="flex items-center gap-4 text-sm flex-wrap">
                      <span className={`px-3 py-1 rounded-md font-medium ${
                        progress.status === 'completed'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-ministry-gold-100 text-ministry-gold-700'
                      }`}>
                        {progress.status === 'completed' ? 'Completed' : 'In Progress'}
                      </span>
                      {progress.completed_at && (
                        <span className="text-gray-600 font-medium">
                          Completed {new Date(progress.completed_at).toLocaleDateString()}
                        </span>
                      )}
                      {progress.started_at && !progress.completed_at && (
                        <span className="text-gray-600 font-medium">
                          Started {new Date(progress.started_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    {progress.notes && (
                      <p className="text-gray-600 text-sm mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        {progress.notes}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
