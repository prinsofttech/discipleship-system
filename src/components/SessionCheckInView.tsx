import { useState, useEffect } from 'react';
import { supabase, Session, Person, SessionEnrollment, Department } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  BookOpen,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
  UserCheck,
  UserX,
  Building2,
  GraduationCap,
} from 'lucide-react';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

interface SessionWithDetails extends Session {
  department?: Department;
  teacher?: Person;
  enrollments?: (SessionEnrollment & { person?: Person })[];
}

export function SessionCheckInView() {
  const { profile } = useAuth();
  const [todaySessions, setTodaySessions] = useState<SessionWithDetails[]>([]);
  const [selectedSession, setSelectedSession] = useState<SessionWithDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchTodaySessions();
  }, []);

  const addToast = (message: string, type: 'success' | 'error') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3000);
  };

  const fetchTodaySessions = async () => {
    setRefreshing(true);
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const { data: sessionsData, error } = await supabase
        .from('sessions')
        .select('*')
        .gte('session_date', today.toISOString())
        .lt('session_date', tomorrow.toISOString())
        .neq('status', 'cancelled')
        .order('session_date', { ascending: true });

      if (error) throw error;

      const sessionsWithDetails = await Promise.all(
        (sessionsData || []).map(async (session) => {
          const details: SessionWithDetails = { ...session };

          if (session.department_id) {
            const { data: dept } = await supabase
              .from('departments')
              .select('*')
              .eq('id', session.department_id)
              .maybeSingle();
            details.department = dept || undefined;
          }

          if (session.teacher_id) {
            const { data: teacher } = await supabase
              .from('people')
              .select('*')
              .eq('id', session.teacher_id)
              .maybeSingle();
            details.teacher = teacher || undefined;
          }

          const { data: enrollmentsData } = await supabase
            .from('session_enrollments')
            .select('*')
            .eq('session_id', session.id);

          if (enrollmentsData && enrollmentsData.length > 0) {
            const enrollmentsWithPeople = await Promise.all(
              enrollmentsData.map(async (enrollment) => {
                const { data: person } = await supabase
                  .from('people')
                  .select('*')
                  .eq('id', enrollment.person_id)
                  .maybeSingle();
                return { ...enrollment, person: person || undefined };
              })
            );
            details.enrollments = enrollmentsWithPeople;
          } else {
            details.enrollments = [];
          }

          return details;
        })
      );

      setTodaySessions(sessionsWithDetails);

      if (selectedSession) {
        const updatedSelected = sessionsWithDetails.find(s => s.id === selectedSession.id);
        if (updatedSelected) {
          setSelectedSession(updatedSelected);
        }
      }
    } catch (error: any) {
      addToast(error.message || 'Error fetching sessions', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const handleMarkAttendance = async (
    enrollmentId: string,
    status: 'attended' | 'absent'
  ) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('session_enrollments')
        .update({
          attendance_status: status,
          updated_at: new Date().toISOString()
        })
        .eq('id', enrollmentId);

      if (error) throw error;

      addToast(
        `Attendance marked as ${status === 'attended' ? 'present' : 'absent'}`,
        'success'
      );

      await fetchTodaySessions();
    } catch (error: any) {
      addToast(error.message || 'Error updating attendance', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkMarkAttended = async () => {
    if (!selectedSession || !selectedSession.enrollments) return;

    setLoading(true);
    try {
      const updates = selectedSession.enrollments.map((enrollment) => ({
        id: enrollment.id,
        attendance_status: 'attended' as const,
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase
        .from('session_enrollments')
        .upsert(updates);

      if (error) throw error;

      addToast('All participants marked as present', 'success');
      await fetchTodaySessions();
    } catch (error: any) {
      addToast(error.message || 'Error updating attendance', 'error');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getAttendanceStats = (session: SessionWithDetails) => {
    const enrollments = session.enrollments || [];
    const attended = enrollments.filter((e) => e.attendance_status === 'attended').length;
    const absent = enrollments.filter((e) => e.attendance_status === 'absent').length;
    const pending = enrollments.filter((e) => e.attendance_status === 'enrolled').length;
    return { attended, absent, pending, total: enrollments.length };
  };

  const isAdmin = profile?.role === 'admin';
  const isLeader = profile?.role === 'leader';
  const canManageSessions = isAdmin || isLeader;

  const canCheckIn = (session: SessionWithDetails) => {
    if (isAdmin) return true;
    if (session.teacher_id === profile?.id) return true;
    return false;
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-ministry-purple-600 via-ministry-purple-700 to-ministry-purple-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <UserCheck className="text-ministry-gold-200" size={40} />
              Session Check-In
            </h1>
            <p className="text-ministry-purple-100 text-lg">Mark attendance for today's sessions</p>
          </div>
          <button
            onClick={fetchTodaySessions}
            disabled={refreshing}
            className="px-6 py-3 bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold border border-white/30"
          >
            <RefreshCw size={20} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Today's Sessions</p>
            <p className="text-3xl font-bold text-white mt-1">{todaySessions.length}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Total Participants</p>
            <p className="text-3xl font-bold text-white mt-1">
              {todaySessions.reduce((sum, s) => sum + (s.enrollments?.length || 0), 0)}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Checked In</p>
            <p className="text-3xl font-bold text-white mt-1">
              {todaySessions.reduce(
                (sum, s) => sum + (s.enrollments?.filter((e) => e.attendance_status === 'attended').length || 0),
                0
              )}
            </p>
          </div>
        </div>
      </div>

      {todaySessions.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border-2 border-dashed border-gray-300 shadow-lg">
          <div className="text-center">
            <Calendar className="mx-auto text-gray-400 mb-4" size={64} />
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Sessions Today</h3>
            <p className="text-gray-600">There are no sessions scheduled for today</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-gray-900">Today's Sessions</h2>
            <div className="space-y-4">
              {todaySessions.map((session) => {
                const stats = getAttendanceStats(session);
                const isSelected = selectedSession?.id === session.id;

                return (
                  <div
                    key={session.id}
                    onClick={() => setSelectedSession(session)}
                    className={`bg-white rounded-xl border-2 shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? 'border-ministry-purple-500 shadow-lg'
                        : 'border-gray-200 hover:border-ministry-purple-300'
                    }`}
                  >
                    <div className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <h3 className="text-lg font-bold text-gray-900 mb-1">{session.title}</h3>
                          {session.department && (
                            <div className="flex items-center gap-2 text-sm text-gray-600 mb-1">
                              <Building2 size={14} className="text-ministry-purple-600" />
                              <span>{session.department.name}</span>
                            </div>
                          )}
                          {session.teacher && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <GraduationCap size={14} className="text-ministry-gold-600" />
                              <span>{session.teacher.full_name}</span>
                            </div>
                          )}
                        </div>
                        {canCheckIn(session) && (
                          <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
                            Can Check In
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-sm text-gray-600 mb-4">
                        {session.session_date && (
                          <div className="flex items-center gap-1">
                            <Clock size={14} />
                            <span>{formatTime(session.session_date)}</span>
                          </div>
                        )}
                        {session.location && (
                          <div className="flex items-center gap-1">
                            <MapPin size={14} />
                            <span>{session.location}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-4 pt-3 border-t border-gray-200">
                        <div className="flex items-center gap-2">
                          <CheckCircle size={16} className="text-green-600" />
                          <span className="text-sm font-semibold text-gray-900">
                            {stats.attended} Present
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <XCircle size={16} className="text-red-600" />
                          <span className="text-sm font-semibold text-gray-900">
                            {stats.absent} Absent
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <AlertCircle size={16} className="text-yellow-600" />
                          <span className="text-sm font-semibold text-gray-900">
                            {stats.pending} Pending
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:sticky lg:top-6 lg:self-start">
            {selectedSession ? (
              <div className="bg-white rounded-2xl border-2 border-ministry-purple-300 shadow-xl">
                <div className="p-6 border-b border-gray-200 bg-gradient-to-br from-ministry-purple-50 to-white">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-start gap-3">
                      <div className="p-3 bg-ministry-purple-100 rounded-xl">
                        <BookOpen size={28} className="text-ministry-purple-600" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">{selectedSession.title}</h3>
                        {selectedSession.session_date && (
                          <p className="text-sm text-gray-600 mt-1">
                            {formatDate(selectedSession.session_date)} at {formatTime(selectedSession.session_date)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {canCheckIn(selectedSession) && (
                    <button
                      onClick={handleBulkMarkAttended}
                      disabled={loading || !selectedSession.enrollments?.length}
                      className="w-full px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-all duration-200 inline-flex items-center justify-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle size={20} />
                      Mark All as Present
                    </button>
                  )}
                </div>

                <div className="p-6">
                  <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Users size={20} />
                    Participants ({selectedSession.enrollments?.length || 0})
                  </h4>

                  {selectedSession.enrollments && selectedSession.enrollments.length > 0 ? (
                    <div className="space-y-3">
                      {selectedSession.enrollments.map((enrollment) => {
                        if (!enrollment.person) return null;

                        const isAttended = enrollment.attendance_status === 'attended';
                        const isAbsent = enrollment.attendance_status === 'absent';

                        return (
                          <div
                            key={enrollment.id}
                            className={`p-4 rounded-xl border-2 transition-all ${
                              isAttended
                                ? 'bg-green-50 border-green-300'
                                : isAbsent
                                ? 'bg-red-50 border-red-300'
                                : 'bg-gray-50 border-gray-200'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-10 h-10 rounded-full flex items-center justify-center ${
                                    isAttended
                                      ? 'bg-green-100'
                                      : isAbsent
                                      ? 'bg-red-100'
                                      : 'bg-ministry-purple-100'
                                  }`}
                                >
                                  <Users
                                    size={20}
                                    className={
                                      isAttended
                                        ? 'text-green-600'
                                        : isAbsent
                                        ? 'text-red-600'
                                        : 'text-ministry-purple-600'
                                    }
                                  />
                                </div>
                                <div>
                                  <p className="font-semibold text-gray-900">{enrollment.person.full_name}</p>
                                  <p className="text-xs text-gray-600 capitalize">
                                    {enrollment.attendance_status.replace('_', ' ')}
                                  </p>
                                </div>
                              </div>

                              {canCheckIn(selectedSession) && (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleMarkAttendance(enrollment.id, 'attended')}
                                    disabled={loading || isAttended}
                                    className={`p-2 rounded-lg transition-all ${
                                      isAttended
                                        ? 'bg-green-200 text-green-700 cursor-default'
                                        : 'bg-green-100 hover:bg-green-200 text-green-700'
                                    } disabled:opacity-50`}
                                    title="Mark as present"
                                  >
                                    <UserCheck size={18} />
                                  </button>
                                  <button
                                    onClick={() => handleMarkAttendance(enrollment.id, 'absent')}
                                    disabled={loading || isAbsent}
                                    className={`p-2 rounded-lg transition-all ${
                                      isAbsent
                                        ? 'bg-red-200 text-red-700 cursor-default'
                                        : 'bg-red-100 hover:bg-red-200 text-red-700'
                                    } disabled:opacity-50`}
                                    title="Mark as absent"
                                  >
                                    <UserX size={18} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Users className="mx-auto text-gray-300 mb-3" size={48} />
                      <p className="text-gray-500">No participants enrolled</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-12 border-2 border-dashed border-gray-300 shadow-lg">
                <div className="text-center">
                  <BookOpen className="mx-auto text-gray-400 mb-4" size={64} />
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Select a Session</h3>
                  <p className="text-gray-600">Choose a session from the list to check in participants</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="fixed bottom-6 right-6 z-40 space-y-3">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-6 py-4 rounded-xl shadow-2xl transform transition-all duration-300 animate-slideIn flex items-center gap-3 min-w-[300px] ${
              toast.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle size={24} className="flex-shrink-0" />
            ) : (
              <AlertCircle size={24} className="flex-shrink-0" />
            )}
            <span className="font-semibold">{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
