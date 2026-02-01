import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Course, Group } from '../lib/supabase';
import { BookOpen, Users, Award, TrendingUp } from 'lucide-react';

export function HomeView() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    totalCourses: 0,
    completedLessons: 0,
    activeGroups: 0,
    progressPercentage: 0,
  });
  const [recentCourses, setRecentCourses] = useState<Course[]>([]);
  const [userGroups, setUserGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, [profile]);

  const fetchDashboardData = async () => {
    if (!profile) return;

    try {
      const { data: courses } = await supabase
        .from('courses')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(3);

      const { count: completedCount } = await supabase
        .from('user_progress')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', profile.id)
        .eq('status', 'completed');

      const { count: totalLessonsCount } = await supabase
        .from('lessons')
        .select('*', { count: 'exact', head: true })
        .eq('is_published', true);

      const { data: groupMemberships } = await supabase
        .from('group_members')
        .select('group_id, groups(*)')
        .eq('user_id', profile.id);

      const groups = groupMemberships?.map(gm => (gm as any).groups).filter(Boolean) || [];

      setStats({
        totalCourses: courses?.length || 0,
        completedLessons: completedCount || 0,
        activeGroups: groups.length,
        progressPercentage: totalLessonsCount
          ? Math.round(((completedCount || 0) / totalLessonsCount) * 100)
          : 0,
      });

      setRecentCourses(courses || []);
      setUserGroups(groups);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-ministry-purple-600 text-xl font-medium">Loading...</div>
      </div>
    );
  }

  const statCards = [
    {
      title: 'Available Courses',
      value: stats.totalCourses,
      icon: BookOpen,
      color: 'ministry-purple-600',
      bgColor: 'ministry-purple-50',
      borderColor: 'ministry-purple-200',
    },
    {
      title: 'Completed Lessons',
      value: stats.completedLessons,
      icon: Award,
      color: 'ministry-gold-600',
      bgColor: 'ministry-gold-50',
      borderColor: 'ministry-gold-200',
    },
    {
      title: 'Active Groups',
      value: stats.activeGroups,
      icon: Users,
      color: 'ministry-purple-600',
      bgColor: 'ministry-purple-50',
      borderColor: 'ministry-purple-200',
    },
    {
      title: 'Overall Progress',
      value: `${stats.progressPercentage}%`,
      icon: TrendingUp,
      color: 'green-600',
      bgColor: 'green-50',
      borderColor: 'green-200',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 rounded-2xl p-8 shadow-lg">
        <h1 className="text-3xl font-bold text-white mb-2">
          Welcome back, {profile?.full_name}!
        </h1>
        <p className="text-white/90 text-lg">
          Continue your spiritual journey and grow in discipleship
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className={`bg-white rounded-xl p-6 border-2 border-${card.borderColor} shadow-md hover:shadow-lg transition-all duration-300`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 bg-${card.bgColor} rounded-lg`}>
                  <Icon className={`text-${card.color}`} size={28} />
                </div>
              </div>
              <div className="text-3xl font-bold text-gray-900 mb-1">{card.value}</div>
              <div className="text-sm text-gray-600 font-medium">{card.title}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
          <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-600 mb-4">
            Recent Courses
          </h3>
          {recentCourses.length > 0 ? (
            <div className="space-y-3">
              {recentCourses.map((course) => (
                <div
                  key={course.id}
                  className="bg-gray-50 border border-ministry-purple-200 rounded-lg p-4 hover:border-ministry-gold-400 hover:shadow-md transition-all duration-200"
                >
                  <h4 className="text-gray-900 font-semibold mb-1">{course.title}</h4>
                  <p className="text-gray-600 text-sm line-clamp-2">{course.description}</p>
                  <div className="flex items-center gap-2 mt-3">
                    <span className="text-xs px-2 py-1 bg-ministry-purple-100 text-ministry-purple-700 rounded-md font-medium">
                      {course.level}
                    </span>
                    <span className="text-xs text-gray-500 font-medium">
                      {course.duration_weeks} weeks
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500">No courses available yet</p>
          )}
        </div>

        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
          <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-600 mb-4">
            My Groups
          </h3>
          {userGroups.length > 0 ? (
            <div className="space-y-3">
              {userGroups.map((group) => (
                <div
                  key={group.id}
                  className="bg-gray-50 border border-ministry-purple-200 rounded-lg p-4 hover:border-ministry-gold-400 hover:shadow-md transition-all duration-200"
                >
                  <h4 className="text-gray-900 font-semibold mb-1">{group.name}</h4>
                  <p className="text-gray-600 text-sm line-clamp-2">{group.description}</p>
                  {group.meeting_schedule && (
                    <p className="text-xs text-gray-500 mt-2 font-medium">
                      {group.meeting_schedule}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500">You're not part of any group yet</p>
          )}
        </div>
      </div>
    </div>
  );
}
