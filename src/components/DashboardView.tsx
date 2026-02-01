import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Users, Calendar, TrendingUp, UserCheck, BookOpen, Target, Activity, Award } from 'lucide-react';
import { LineChart } from './charts/LineChart';
import { BarChart } from './charts/BarChart';
import { ProgressRing } from './charts/ProgressRing';

interface Stats {
  totalPeople: number;
  totalDepartments: number;
  todayCheckIns: number;
  weekCheckIns: number;
  activePeople: number;
  totalSessions: number;
  upcomingSessions: number;
  avgSessionAttendance: number;
}

interface DepartmentStats {
  id: string;
  name: string;
  peopleCount: number;
  checkInsToday: number;
  checkInsWeek: number;
}

interface CheckInTrend {
  date: string;
  count: number;
}

interface SessionMetrics {
  totalEnrollments: number;
  totalCapacity: number;
  completedSessions: number;
  averageAttendance: number;
}

export function DashboardView() {
  const [stats, setStats] = useState<Stats>({
    totalPeople: 0,
    totalDepartments: 0,
    todayCheckIns: 0,
    weekCheckIns: 0,
    activePeople: 0,
    totalSessions: 0,
    upcomingSessions: 0,
    avgSessionAttendance: 0,
  });
  const [departmentStats, setDepartmentStats] = useState<DepartmentStats[]>([]);
  const [checkInTrends, setCheckInTrends] = useState<CheckInTrend[]>([]);
  const [sessionMetrics, setSessionMetrics] = useState<SessionMetrics>({
    totalEnrollments: 0,
    totalCapacity: 0,
    completedSessions: 0,
    averageAttendance: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      const thirtyDaysAgo = new Date(today);
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { count: peopleCount } = await supabase
        .from('people')
        .select('*', { count: 'exact', head: true });

      const { count: deptCount } = await supabase
        .from('departments')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);

      const { count: todayCount } = await supabase
        .from('check_ins')
        .select('*', { count: 'exact', head: true })
        .gte('check_in_time', today.toISOString());

      const { count: weekCount } = await supabase
        .from('check_ins')
        .select('*', { count: 'exact', head: true })
        .gte('check_in_time', weekAgo.toISOString());

      const { data: activeCheckIns } = await supabase
        .from('check_ins')
        .select('person_id')
        .gte('check_in_time', thirtyDaysAgo.toISOString());

      const uniqueActivePeople = new Set(activeCheckIns?.map(c => c.person_id) || []).size;

      const { count: totalSessionsCount } = await supabase
        .from('sessions')
        .select('*', { count: 'exact', head: true });

      const { count: upcomingSessionsCount } = await supabase
        .from('sessions')
        .select('*', { count: 'exact', head: true })
        .gte('session_date', new Date().toISOString())
        .neq('status', 'cancelled');

      const { data: completedSessionsData } = await supabase
        .from('sessions')
        .select('id, max_participants')
        .eq('status', 'completed');

      const { data: allEnrollments } = await supabase
        .from('session_enrollments')
        .select('session_id, attendance_status');

      let avgAttendance = 0;
      if (completedSessionsData && completedSessionsData.length > 0) {
        const attendedCounts = allEnrollments?.filter(e =>
          e.attendance_status === 'attended' &&
          completedSessionsData.some(s => s.id === e.session_id)
        ).length || 0;
        avgAttendance = Math.round((attendedCounts / completedSessionsData.length) * 10) / 10;
      }

      setStats({
        totalPeople: peopleCount || 0,
        totalDepartments: deptCount || 0,
        todayCheckIns: todayCount || 0,
        weekCheckIns: weekCount || 0,
        activePeople: uniqueActivePeople,
        totalSessions: totalSessionsCount || 0,
        upcomingSessions: upcomingSessionsCount || 0,
        avgSessionAttendance: avgAttendance,
      });

      const { data: departments } = await supabase
        .from('departments')
        .select('*')
        .eq('is_active', true);

      if (departments) {
        const deptStats = await Promise.all(
          departments.map(async (dept) => {
            const { count: peopleCount } = await supabase
              .from('people')
              .select('*', { count: 'exact', head: true })
              .eq('department_id', dept.id);

            const { data: checkInsTodayData } = await supabase
              .from('check_ins')
              .select('*, people!inner(department_id)')
              .eq('people.department_id', dept.id)
              .gte('check_in_time', today.toISOString());

            const { data: checkInsWeekData } = await supabase
              .from('check_ins')
              .select('*, people!inner(department_id)')
              .eq('people.department_id', dept.id)
              .gte('check_in_time', weekAgo.toISOString());

            return {
              id: dept.id,
              name: dept.name,
              peopleCount: peopleCount || 0,
              checkInsToday: checkInsTodayData?.length || 0,
              checkInsWeek: checkInsWeekData?.length || 0,
            };
          })
        );
        setDepartmentStats(deptStats);
      }

      const trends: CheckInTrend[] = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);

        const { count } = await supabase
          .from('check_ins')
          .select('*', { count: 'exact', head: true })
          .gte('check_in_time', date.toISOString())
          .lt('check_in_time', nextDate.toISOString());

        trends.push({
          date: date.toLocaleDateString('en-US', { weekday: 'short' }),
          count: count || 0,
        });
      }
      setCheckInTrends(trends);

      const { data: allSessionsData } = await supabase
        .from('sessions')
        .select('id, max_participants');

      const totalCapacity = allSessionsData?.reduce((sum, s) => sum + (s.max_participants || 0), 0) || 0;
      const totalEnrollments = allEnrollments?.length || 0;
      const completedCount = completedSessionsData?.length || 0;

      setSessionMetrics({
        totalEnrollments,
        totalCapacity,
        completedSessions: completedCount,
        averageAttendance: avgAttendance,
      });

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-ministry-purple-600 text-xl font-medium">Loading dashboard...</div>
      </div>
    );
  }

  const engagementRate = stats.totalPeople > 0
    ? Math.round((stats.activePeople / stats.totalPeople) * 100)
    : 0;

  const enrollmentRate = sessionMetrics.totalCapacity > 0
    ? Math.round((sessionMetrics.totalEnrollments / sessionMetrics.totalCapacity) * 100)
    : 0;

  const weeklyAvgCheckIns = stats.weekCheckIns > 0
    ? Math.round(stats.weekCheckIns / 7)
    : 0;

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-ministry-purple-700 to-ministry-purple-600 rounded-xl p-8 shadow-lg">
        <h1 className="text-3xl font-bold text-white mb-2">
          Discipleship Dashboard
        </h1>
        <p className="text-ministry-purple-100">
          Track your ministry's growth and engagement metrics
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl p-6 border-2 border-ministry-purple-200 shadow-md hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-ministry-purple-50 rounded-lg">
              <Users className="text-ministry-purple-600" size={28} />
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-gray-900">{stats.totalPeople}</div>
              <div className="text-sm text-gray-600 font-medium">Total People</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Activity size={14} className="text-green-500" />
            <span className="text-green-600 font-semibold">{stats.activePeople} active</span>
            <span className="text-gray-500">in last 30 days</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 border-2 border-blue-200 shadow-md hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-blue-50 rounded-lg">
              <UserCheck className="text-blue-600" size={28} />
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-gray-900">{stats.todayCheckIns}</div>
              <div className="text-sm text-gray-600 font-medium">Today's Check-ins</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <TrendingUp size={14} className="text-blue-500" />
            <span className="text-blue-600 font-semibold">{stats.weekCheckIns} this week</span>
            <span className="text-gray-500">({weeklyAvgCheckIns}/day avg)</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 border-2 border-ministry-gold-200 shadow-md hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-ministry-gold-50 rounded-lg">
              <BookOpen className="text-ministry-gold-600" size={28} />
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-gray-900">{stats.totalSessions}</div>
              <div className="text-sm text-gray-600 font-medium">Total Sessions</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Calendar size={14} className="text-ministry-gold-500" />
            <span className="text-ministry-gold-600 font-semibold">{stats.upcomingSessions} upcoming</span>
            <span className="text-gray-500">scheduled</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 border-2 border-green-200 shadow-md hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-green-50 rounded-lg">
              <Target className="text-green-600" size={28} />
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-gray-900">{engagementRate}%</div>
              <div className="text-sm text-gray-600 font-medium">Engagement Rate</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Award size={14} className="text-green-500" />
            <span className="text-green-600 font-semibold">{stats.activePeople}/{stats.totalPeople}</span>
            <span className="text-gray-500">active members</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl p-6 border border-gray-200 shadow-md">
          <h3 className="text-xl font-bold text-ministry-purple-800 mb-4 flex items-center gap-2">
            <TrendingUp size={24} />
            Check-in Trends (Last 7 Days)
          </h3>
          <LineChart
            data={checkInTrends.map(t => ({ label: t.date, value: t.count }))}
            color="#7C3AED"
            height={250}
          />
        </div>

        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
          <h3 className="text-xl font-bold text-ministry-purple-800 mb-6 flex items-center gap-2">
            <Target size={24} />
            Key Metrics
          </h3>
          <div className="space-y-6">
            <div className="flex flex-col items-center">
              <ProgressRing
                progress={engagementRate}
                color="#7C3AED"
                size={100}
                label="Engagement Rate"
              />
            </div>
            <div className="flex flex-col items-center">
              <ProgressRing
                progress={enrollmentRate}
                color="#D4AF37"
                size={100}
                label="Session Enrollment"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
          <h3 className="text-xl font-bold text-ministry-purple-800 mb-4 flex items-center gap-2">
            <Users size={24} />
            Department Check-ins (This Week)
          </h3>
          {departmentStats.length > 0 ? (
            <BarChart
              data={departmentStats.map(dept => ({
                label: dept.name.length > 10 ? dept.name.substring(0, 10) + '...' : dept.name,
                value: dept.checkInsWeek,
                color: '#7C3AED',
              }))}
              height={300}
            />
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-400">
              No department data available
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
          <h3 className="text-xl font-bold text-ministry-purple-800 mb-4 flex items-center gap-2">
            <BookOpen size={24} />
            Session Performance
          </h3>
          <div className="space-y-4">
            <div className="bg-ministry-purple-50 rounded-lg p-4 border border-ministry-purple-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600 font-medium">Total Enrollments</span>
                <span className="text-2xl font-bold text-ministry-purple-700">
                  {sessionMetrics.totalEnrollments}
                </span>
              </div>
              <div className="text-xs text-gray-500">
                Across all sessions
              </div>
            </div>

            <div className="bg-ministry-gold-50 rounded-lg p-4 border border-ministry-gold-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600 font-medium">Completed Sessions</span>
                <span className="text-2xl font-bold text-ministry-gold-700">
                  {sessionMetrics.completedSessions}
                </span>
              </div>
              <div className="text-xs text-gray-500">
                Successfully finished
              </div>
            </div>

            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600 font-medium">Avg Attendance</span>
                <span className="text-2xl font-bold text-green-700">
                  {sessionMetrics.averageAttendance}
                </span>
              </div>
              <div className="text-xs text-gray-500">
                Per completed session
              </div>
            </div>

            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600 font-medium">Capacity Utilization</span>
                <span className="text-2xl font-bold text-blue-700">
                  {enrollmentRate}%
                </span>
              </div>
              <div className="text-xs text-gray-500">
                {sessionMetrics.totalEnrollments} / {sessionMetrics.totalCapacity} seats filled
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
        <h3 className="text-xl font-bold text-ministry-purple-800 mb-4">
          Department Overview
        </h3>
        {departmentStats.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departmentStats.map((dept) => (
              <div
                key={dept.id}
                className="bg-gradient-to-br from-ministry-purple-50 to-white border-2 border-ministry-purple-200 rounded-lg p-5 hover:border-ministry-gold-400 hover:shadow-lg transition-all duration-200"
              >
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-gray-900 font-bold text-lg">{dept.name}</h4>
                  <div className="px-3 py-1 bg-ministry-gold-100 text-ministry-gold-800 rounded-full text-xs font-bold">
                    {dept.peopleCount}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Today:</span>
                    <span className="font-semibold text-green-600">{dept.checkInsToday} check-ins</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">This Week:</span>
                    <span className="font-semibold text-blue-600">{dept.checkInsWeek} check-ins</span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-ministry-purple-200">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Engagement</span>
                      <span className="font-bold text-ministry-purple-700">
                        {dept.peopleCount > 0
                          ? Math.round((dept.checkInsWeek / dept.peopleCount) * 100)
                          : 0}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-center py-8">No departments yet</p>
        )}
      </div>
    </div>
  );
}
