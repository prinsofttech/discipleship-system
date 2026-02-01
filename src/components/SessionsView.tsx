import { useState, useEffect } from 'react';
import {
  supabase,
  Session,
  SessionLevel,
  SessionStatus,
  Department,
  UserProfile,
  SessionEnrollment,
  Person,
} from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Plus,
  Calendar,
  Clock,
  MapPin,
  Users,
  BookOpen,
  Edit2,
  Trash2,
  X,
  CheckCircle,
  AlertCircle,
  UserPlus,
  Building2,
  GraduationCap,
  Search,
  Filter,
  Download,
} from 'lucide-react';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

interface SessionWithDetails extends Session {
  department?: Department;
  teacher?: Person;
  enrollment_count?: number;
}

export function SessionsView() {
  const { profile } = useAuth();
  const [sessions, setSessions] = useState<SessionWithDetails[]>([]);
  const [filteredSessions, setFilteredSessions] = useState<SessionWithDetails[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SessionStatus | 'all'>('all');
  const [selectedSession, setSelectedSession] = useState<SessionWithDetails | null>(null);
  const [enrollments, setEnrollments] = useState<SessionEnrollment[]>([]);
  const [enrolledPeople, setEnrolledPeople] = useState<Person[]>([]);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [showEnrollmentModal, setShowEnrollmentModal] = useState(false);
  const [showAddParticipantModal, setShowAddParticipantModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [availablePeople, setAvailablePeople] = useState<Person[]>([]);
  const [selectedPeopleToAdd, setSelectedPeopleToAdd] = useState<string[]>([]);
  const [searchParticipant, setSearchParticipant] = useState('');

  const [sessionForm, setSessionForm] = useState({
    id: '',
    title: '',
    description: '',
    department_id: '',
    teacher_id: '',
    session_date: '',
    duration_minutes: 60,
    location: '',
    max_participants: '',
    level: 'beginner' as SessionLevel,
    status: 'scheduled' as SessionStatus,
    is_published: false,
    content: '',
  });

  const sessionLevels: SessionLevel[] = ['beginner', 'intermediate', 'advanced'];
  const sessionStatuses: SessionStatus[] = ['scheduled', 'in_progress', 'completed', 'cancelled'];

  useEffect(() => {
    fetchSessions();
    fetchDepartments();
    fetchPeople();
  }, []);

  useEffect(() => {
    let filtered = sessions;

    if (searchQuery.trim()) {
      filtered = filtered.filter(
        (session) =>
          session.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (session.description && session.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (session.department?.name && session.department.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (session.teacher?.full_name && session.teacher.full_name.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((session) => session.status === statusFilter);
    }

    setFilteredSessions(filtered);
  }, [searchQuery, statusFilter, sessions]);

  const addToast = (message: string, type: 'success' | 'error') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3000);
  };

  const fetchSessions = async () => {
    try {
      const { data: sessionsData, error } = await supabase
        .from('sessions')
        .select('*')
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

          const { count } = await supabase
            .from('session_enrollments')
            .select('*', { count: 'exact', head: true })
            .eq('session_id', session.id);

          details.enrollment_count = count || 0;

          return details;
        })
      );

      setSessions(sessionsWithDetails);
    } catch (error: any) {
      addToast(error.message || 'Error fetching sessions', 'error');
    }
  };

  const fetchDepartments = async () => {
    const { data } = await supabase
      .from('departments')
      .select('*')
      .eq('is_active', true)
      .order('name');
    setDepartments(data || []);
  };

  const fetchPeople = async () => {
    const { data } = await supabase
      .from('people')
      .select('*')
      .order('full_name');
    setPeople(data || []);
  };

  const fetchSessionEnrollments = async (sessionId: string) => {
    const { data: enrollmentsData } = await supabase
      .from('session_enrollments')
      .select('*')
      .eq('session_id', sessionId);

    setEnrollments(enrollmentsData || []);

    if (enrollmentsData && enrollmentsData.length > 0) {
      const personIds = enrollmentsData.map((e) => e.person_id);
      const { data: peopleData } = await supabase
        .from('people')
        .select('*')
        .in('id', personIds);
      setEnrolledPeople(peopleData || []);
    } else {
      setEnrolledPeople([]);
    }
  };

  const fetchAvailablePeople = async (sessionId: string) => {
    const { data: allPeople } = await supabase
      .from('people')
      .select('*')
      .order('full_name');

    const { data: enrolledData } = await supabase
      .from('session_enrollments')
      .select('person_id')
      .eq('session_id', sessionId);

    const enrolledIds = enrolledData?.map((e) => e.person_id) || [];
    const available = (allPeople || []).filter((person) => !enrolledIds.includes(person.id));
    setAvailablePeople(available);
  };

  const handleAddParticipants = async () => {
    if (!selectedSession || selectedPeopleToAdd.length === 0) return;

    setLoading(true);
    try {
      const enrollments = selectedPeopleToAdd.map((personId) => ({
        session_id: selectedSession.id,
        person_id: personId,
        attendance_status: 'enrolled' as const,
      }));

      const { error } = await supabase.from('session_enrollments').insert(enrollments);

      if (error) throw error;

      addToast(`${selectedPeopleToAdd.length} participant(s) added successfully!`, 'success');
      setShowAddParticipantModal(false);
      setSelectedPeopleToAdd([]);
      setSearchParticipant('');
      await fetchSessionEnrollments(selectedSession.id);
      await fetchSessions();
    } catch (error: any) {
      addToast(error.message || 'Error adding participants', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveParticipant = async (personId: string) => {
    if (!selectedSession) return;

    try {
      const { error } = await supabase
        .from('session_enrollments')
        .delete()
        .eq('session_id', selectedSession.id)
        .eq('person_id', personId);

      if (error) throw error;

      addToast('Participant removed successfully!', 'success');
      await fetchSessionEnrollments(selectedSession.id);
      await fetchSessions();
    } catch (error: any) {
      addToast(error.message || 'Error removing participant', 'error');
    }
  };

  const handleOpenAddParticipants = async () => {
    if (!selectedSession) return;
    await fetchAvailablePeople(selectedSession.id);
    setShowAddParticipantModal(true);
  };

  const handleViewSession = async (session: SessionWithDetails) => {
    setSelectedSession(session);
    await fetchSessionEnrollments(session.id);
    setShowEnrollmentModal(true);
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionForm.title.trim() || !profile) return;

    setLoading(true);

    try {
      const sessionData = {
        title: sessionForm.title,
        description: sessionForm.description || null,
        department_id: sessionForm.department_id || null,
        teacher_id: sessionForm.teacher_id || null,
        session_date: sessionForm.session_date || null,
        duration_minutes: sessionForm.duration_minutes,
        location: sessionForm.location || null,
        max_participants: sessionForm.max_participants ? parseInt(sessionForm.max_participants) : null,
        level: sessionForm.level,
        status: sessionForm.status,
        is_published: sessionForm.is_published,
        content: sessionForm.content || null,
        updated_at: new Date().toISOString(),
      };

      if (sessionForm.id) {
        const { error } = await supabase
          .from('sessions')
          .update(sessionData)
          .eq('id', sessionForm.id);

        if (error) throw error;
        addToast('Session updated successfully!', 'success');
      } else {
        const { error } = await supabase.from('sessions').insert({
          ...sessionData,
          created_by: profile.id,
        });

        if (error) throw error;
        addToast('Session created successfully!', 'success');
      }

      setShowSessionForm(false);
      resetSessionForm();
      fetchSessions();
    } catch (error: any) {
      addToast(error.message || 'Error saving session', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSession = async () => {
    if (!sessionToDelete) return;

    try {
      const { error } = await supabase.from('sessions').delete().eq('id', sessionToDelete);

      if (error) throw error;

      addToast('Session deleted successfully!', 'success');
      fetchSessions();
      if (selectedSession?.id === sessionToDelete) {
        setSelectedSession(null);
        setShowEnrollmentModal(false);
      }
      setShowDeleteConfirm(false);
      setSessionToDelete(null);
    } catch (error: any) {
      addToast(error.message || 'Error deleting session', 'error');
    }
  };

  const resetSessionForm = () => {
    setSessionForm({
      id: '',
      title: '',
      description: '',
      department_id: '',
      teacher_id: '',
      session_date: '',
      duration_minutes: 60,
      location: '',
      max_participants: '',
      level: 'beginner',
      status: 'scheduled',
      is_published: false,
      content: '',
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusColor = (status: SessionStatus) => {
    switch (status) {
      case 'scheduled':
        return 'bg-blue-100 text-blue-700';
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-700';
      case 'completed':
        return 'bg-green-100 text-green-700';
      case 'cancelled':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getLevelColor = (level: SessionLevel) => {
    switch (level) {
      case 'beginner':
        return 'bg-emerald-100 text-emerald-700';
      case 'intermediate':
        return 'bg-orange-100 text-orange-700';
      case 'advanced':
        return 'bg-purple-100 text-purple-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const isAdmin = profile?.role === 'admin';
  const isLeader = profile?.role === 'leader';
  const canManageSessions = isAdmin || isLeader;

  const handleExportParticipants = () => {
    if (!selectedSession || enrolledPeople.length === 0) return;

    const headers = [
      'Full Name',
      'Email',
      'Phone',
      'Attendance Status',
      'Enrollment Date',
      'Session Title',
      'Department',
      'Teacher',
      'Session Date',
    ];

    const rows = enrolledPeople.map((person) => {
      const enrollment = enrollments.find((e) => e.person_id === person.id);
      return [
        person.full_name,
        person.email || '',
        person.phone || '',
        enrollment?.attendance_status.replace('_', ' ').toUpperCase() || '',
        enrollment?.enrolled_at ? new Date(enrollment.enrolled_at).toLocaleDateString() : '',
        selectedSession.title,
        selectedSession.department?.name || '',
        selectedSession.teacher?.full_name || '',
        selectedSession.session_date ? formatDate(selectedSession.session_date) : '',
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `${selectedSession.title.replace(/[^a-z0-9]/gi, '_')}_participants_${
        new Date().toISOString().split('T')[0]
      }.csv`
    );
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addToast('Participants exported successfully!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-ministry-purple-600 via-ministry-purple-700 to-ministry-purple-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <BookOpen className="text-ministry-gold-200" size={40} />
              Classes & Sessions
            </h1>
            <p className="text-ministry-purple-100 text-lg">Manage and schedule training sessions</p>
          </div>
          {canManageSessions && (
            <button
              onClick={() => {
                resetSessionForm();
                setShowSessionForm(true);
              }}
              className="px-6 py-3 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
            >
              <Plus size={22} />
              New Session
            </button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Total Sessions</p>
            <p className="text-3xl font-bold text-white mt-1">{sessions.length}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Scheduled</p>
            <p className="text-3xl font-bold text-white mt-1">
              {sessions.filter((s) => s.status === 'scheduled').length}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">In Progress</p>
            <p className="text-3xl font-bold text-white mt-1">
              {sessions.filter((s) => s.status === 'in_progress').length}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Completed</p>
            <p className="text-3xl font-bold text-white mt-1">
              {sessions.filter((s) => s.status === 'completed').length}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-lg">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sessions by title, department, or teacher..."
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as SessionStatus | 'all')}
              className="pl-12 pr-10 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all appearance-none cursor-pointer"
            >
              <option value="all">All Status</option>
              {sessionStatuses.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredSessions.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border-2 border-dashed border-gray-300 shadow-lg">
          <div className="text-center">
            <BookOpen className="mx-auto text-gray-400 mb-4" size={64} />
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Sessions Found</h3>
            <p className="text-gray-600 mb-6">
              {sessions.length === 0
                ? 'Get started by creating your first session'
                : 'No sessions match your search criteria'}
            </p>
            {canManageSessions && sessions.length === 0 && (
              <button
                onClick={() => {
                  resetSessionForm();
                  setShowSessionForm(true);
                }}
                className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
              >
                <Plus size={20} />
                Create Session
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSessions.map((session) => (
            <div
              key={session.id}
              className="bg-white rounded-2xl border-2 border-gray-200 hover:border-ministry-purple-400 shadow-lg hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col"
            >
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-3">
                      <span className={`px-3 py-1 rounded-lg text-xs font-semibold ${getStatusColor(session.status)}`}>
                        {session.status.replace('_', ' ').toUpperCase()}
                      </span>
                      <span className={`px-3 py-1 rounded-lg text-xs font-semibold ${getLevelColor(session.level)}`}>
                        {session.level.toUpperCase()}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2 leading-tight">{session.title}</h3>
                  </div>
                  {canManageSessions && (
                    <div className="flex gap-1 ml-2">
                      <button
                        onClick={() => {
                          setSessionForm({
                            id: session.id,
                            title: session.title,
                            description: session.description || '',
                            department_id: session.department_id || '',
                            teacher_id: session.teacher_id || '',
                            session_date: session.session_date
                              ? new Date(session.session_date).toISOString().slice(0, 16)
                              : '',
                            duration_minutes: session.duration_minutes,
                            location: session.location || '',
                            max_participants: session.max_participants?.toString() || '',
                            level: session.level,
                            status: session.status,
                            is_published: session.is_published,
                            content: session.content || '',
                          });
                          setShowSessionForm(true);
                        }}
                        className="p-2 text-ministry-purple-600 hover:bg-ministry-purple-100 rounded-lg transition-colors"
                      >
                        <Edit2 size={18} />
                      </button>
                      {isAdmin && (
                        <button
                          onClick={() => {
                            setSessionToDelete(session.id);
                            setShowDeleteConfirm(true);
                          }}
                          className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {session.description && (
                  <p className="text-sm text-gray-600 mb-4 line-clamp-2">{session.description}</p>
                )}

                <div className="space-y-2 mb-4">
                  {session.department && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Building2 size={16} className="text-ministry-purple-600 flex-shrink-0" />
                      <span className="font-medium">{session.department.name}</span>
                    </div>
                  )}
                  {session.teacher && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <GraduationCap size={16} className="text-ministry-gold-600 flex-shrink-0" />
                      <span className="font-medium">{session.teacher.full_name}</span>
                    </div>
                  )}
                  {session.session_date && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Calendar size={16} className="text-ministry-purple-500 flex-shrink-0" />
                      <span>{formatDate(session.session_date)}</span>
                    </div>
                  )}
                  {session.location && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <MapPin size={16} className="text-ministry-gold-500 flex-shrink-0" />
                      <span>{session.location}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Clock size={16} className="text-ministry-purple-400 flex-shrink-0" />
                    <span>{session.duration_minutes} minutes</span>
                  </div>
                </div>
              </div>

              <div className="px-6 pb-6 pt-4 bg-gradient-to-b from-gray-50 to-white border-t border-gray-200">
                <div className="flex items-center gap-2 mb-4">
                  <Users size={20} className="text-ministry-purple-600" />
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-gray-900">{session.enrollment_count || 0}</span>
                    <span className="text-sm font-medium text-gray-600">
                      {session.max_participants ? `/ ${session.max_participants}` : 'Enrolled'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleViewSession(session)}
                  className="w-full px-4 py-3 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl font-semibold transition-all duration-200 inline-flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
                >
                  <UserPlus size={18} />
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showSessionForm && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-8 pb-4 border-b border-gray-200 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-purple-100 rounded-xl">
                  <BookOpen size={28} className="text-ministry-purple-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {sessionForm.id ? 'Edit Session' : 'New Session'}
                  </h3>
                  <p className="text-sm text-gray-500">Fill in the session details</p>
                </div>
              </div>
              <button
                onClick={() => setShowSessionForm(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSaveSession} className="p-8 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Session Title *</label>
                  <input
                    type="text"
                    value={sessionForm.title}
                    onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder="Enter session title"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                  <textarea
                    value={sessionForm.description}
                    onChange={(e) => setSessionForm({ ...sessionForm, description: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all resize-none"
                    placeholder="Brief description of the session"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Department</label>
                  <select
                    value={sessionForm.department_id}
                    onChange={(e) => setSessionForm({ ...sessionForm, department_id: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  >
                    <option value="">Select department (optional)</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Teacher/Leader</label>
                  <select
                    value={sessionForm.teacher_id}
                    onChange={(e) => setSessionForm({ ...sessionForm, teacher_id: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  >
                    <option value="">Select teacher (optional)</option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Session Date & Time</label>
                  <input
                    type="datetime-local"
                    value={sessionForm.session_date}
                    onChange={(e) => setSessionForm({ ...sessionForm, session_date: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Duration (minutes)</label>
                  <input
                    type="number"
                    value={sessionForm.duration_minutes}
                    onChange={(e) => setSessionForm({ ...sessionForm, duration_minutes: parseInt(e.target.value) || 60 })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    min="1"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Location</label>
                  <input
                    type="text"
                    value={sessionForm.location}
                    onChange={(e) => setSessionForm({ ...sessionForm, location: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder="Session location"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Max Participants</label>
                  <input
                    type="number"
                    value={sessionForm.max_participants}
                    onChange={(e) => setSessionForm({ ...sessionForm, max_participants: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder="Optional limit"
                    min="1"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Level</label>
                  <select
                    value={sessionForm.level}
                    onChange={(e) => setSessionForm({ ...sessionForm, level: e.target.value as SessionLevel })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  >
                    {sessionLevels.map((level) => (
                      <option key={level} value={level}>
                        {level.charAt(0).toUpperCase() + level.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Status</label>
                  <select
                    value={sessionForm.status}
                    onChange={(e) => setSessionForm({ ...sessionForm, status: e.target.value as SessionStatus })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  >
                    {sessionStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Content/Materials</label>
                  <textarea
                    value={sessionForm.content}
                    onChange={(e) => setSessionForm({ ...sessionForm, content: e.target.value })}
                    rows={4}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all resize-none"
                    placeholder="Session materials, notes, or resources"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sessionForm.is_published}
                      onChange={(e) => setSessionForm({ ...sessionForm, is_published: e.target.checked })}
                      className="w-5 h-5 text-ministry-purple-600 border-gray-300 rounded focus:ring-ministry-purple-500"
                    />
                    <span className="text-sm font-semibold text-gray-700">
                      Publish session (make visible to members)
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-6 py-4 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-bold disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="animate-spin">⏳</span>
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={20} />
                      {sessionForm.id ? 'Update' : 'Create'} Session
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSessionForm(false)}
                  disabled={loading}
                  className="px-6 py-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-all duration-200 font-bold disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEnrollmentModal && selectedSession && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-8 pb-4 border-b border-gray-200 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-4">
                <div className="p-4 bg-ministry-purple-100 rounded-2xl">
                  <BookOpen size={36} className="text-ministry-purple-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">{selectedSession.title}</h3>
                  {selectedSession.department && (
                    <p className="text-sm text-gray-600 mt-1">{selectedSession.department.name}</p>
                  )}
                </div>
              </div>
              <button
                onClick={() => {
                  setShowEnrollmentModal(false);
                  setSelectedSession(null);
                }}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-8 space-y-6">
              {selectedSession.description && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Description</h4>
                  <p className="text-gray-600">{selectedSession.description}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                {selectedSession.teacher && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">Teacher</h4>
                    <p className="text-gray-900">{selectedSession.teacher.full_name}</p>
                  </div>
                )}
                {selectedSession.session_date && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">Date & Time</h4>
                    <p className="text-gray-900">{formatDate(selectedSession.session_date)}</p>
                  </div>
                )}
                {selectedSession.location && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">Location</h4>
                    <p className="text-gray-900">{selectedSession.location}</p>
                  </div>
                )}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-1">Duration</h4>
                  <p className="text-gray-900">{selectedSession.duration_minutes} minutes</p>
                </div>
              </div>

              {selectedSession.content && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Content</h4>
                  <p className="text-gray-600 whitespace-pre-wrap">{selectedSession.content}</p>
                </div>
              )}

              <div className="border-t border-gray-200 pt-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-bold text-gray-900">
                    Enrolled Participants ({enrolledPeople.length}
                    {selectedSession.max_participants && ` / ${selectedSession.max_participants}`})
                  </h4>
                  <div className="flex items-center gap-3">
                    {enrolledPeople.length > 0 && (
                      <button
                        onClick={handleExportParticipants}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-all duration-200 inline-flex items-center gap-2"
                      >
                        <Download size={18} />
                        Export
                      </button>
                    )}
                    {canManageSessions && (
                      <button
                        onClick={handleOpenAddParticipants}
                        className="px-4 py-2 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-lg font-semibold transition-all duration-200 inline-flex items-center gap-2"
                      >
                        <UserPlus size={18} />
                        Add Participants
                      </button>
                    )}
                  </div>
                </div>
                {enrolledPeople.length > 0 ? (
                  <div className="space-y-2">
                    {enrolledPeople.map((person) => {
                      const enrollment = enrollments.find((e) => e.person_id === person.id);
                      return (
                        <div
                          key={person.id}
                          className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200 hover:border-ministry-purple-300 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-ministry-purple-100 rounded-full flex items-center justify-center">
                              <Users size={20} className="text-ministry-purple-600" />
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">{person.full_name}</p>
                              {enrollment && (
                                <p className="text-sm text-gray-600">
                                  Status: <span className="capitalize">{enrollment.attendance_status.replace('_', ' ')}</span>
                                </p>
                              )}
                            </div>
                          </div>
                          {canManageSessions && (
                            <button
                              onClick={() => handleRemoveParticipant(person.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-all"
                              title="Remove participant"
                            >
                              <Trash2 size={18} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Users className="mx-auto text-gray-300 mb-3" size={48} />
                    <p className="text-gray-500 mb-4">No participants enrolled yet</p>
                    {canManageSessions && (
                      <button
                        onClick={handleOpenAddParticipants}
                        className="px-4 py-2 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-lg font-semibold transition-all duration-200 inline-flex items-center gap-2"
                      >
                        <UserPlus size={18} />
                        Add Participants
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddParticipantModal && selectedSession && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-purple-100 rounded-xl">
                  <UserPlus size={28} className="text-ministry-purple-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">Add Participants</h3>
                  <p className="text-sm text-gray-600">{selectedSession.title}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowAddParticipantModal(false);
                  setSelectedPeopleToAdd([]);
                  setSearchParticipant('');
                }}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  value={searchParticipant}
                  onChange={(e) => setSearchParticipant(e.target.value)}
                  placeholder="Search people..."
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                />
              </div>

              {selectedPeopleToAdd.length > 0 && (
                <div className="bg-ministry-purple-50 border border-ministry-purple-200 rounded-xl p-4">
                  <p className="text-sm font-semibold text-ministry-purple-900">
                    {selectedPeopleToAdd.length} person(s) selected
                  </p>
                </div>
              )}

              <div className="max-h-96 overflow-y-auto space-y-2">
                {availablePeople
                  .filter((person) =>
                    person.full_name.toLowerCase().includes(searchParticipant.toLowerCase())
                  )
                  .map((person) => (
                    <label
                      key={person.id}
                      className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border-2 border-gray-200 hover:border-ministry-purple-300 cursor-pointer transition-all"
                    >
                      <input
                        type="checkbox"
                        checked={selectedPeopleToAdd.includes(person.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedPeopleToAdd([...selectedPeopleToAdd, person.id]);
                          } else {
                            setSelectedPeopleToAdd(selectedPeopleToAdd.filter((id) => id !== person.id));
                          }
                        }}
                        className="w-5 h-5 text-ministry-purple-600 border-gray-300 rounded focus:ring-ministry-purple-500"
                      />
                      <div className="w-10 h-10 bg-ministry-purple-100 rounded-full flex items-center justify-center">
                        <Users size={20} className="text-ministry-purple-600" />
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-gray-900">{person.full_name}</p>
                        {person.email && (
                          <p className="text-sm text-gray-600">{person.email}</p>
                        )}
                      </div>
                    </label>
                  ))}

                {availablePeople.filter((person) =>
                  person.full_name.toLowerCase().includes(searchParticipant.toLowerCase())
                ).length === 0 && (
                  <div className="text-center py-8">
                    <Users className="mx-auto text-gray-300 mb-3" size={48} />
                    <p className="text-gray-500">
                      {availablePeople.length === 0
                        ? 'All people are already enrolled'
                        : 'No people found matching your search'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  onClick={handleAddParticipants}
                  disabled={loading || selectedPeopleToAdd.length === 0}
                  className="flex-1 px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-bold disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="animate-spin">⏳</span>
                      Adding...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={20} />
                      Add {selectedPeopleToAdd.length} Participant(s)
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowAddParticipantModal(false);
                    setSelectedPeopleToAdd([]);
                    setSearchParticipant('');
                  }}
                  disabled={loading}
                  className="px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-all duration-200 font-bold disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-red-100 rounded-xl">
                <AlertCircle size={32} className="text-red-600" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-gray-900">Delete Session?</h3>
                <p className="text-sm text-gray-500">This action cannot be undone</p>
              </div>
            </div>

            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this session? All enrollments will also be removed.
            </p>

            <div className="flex gap-3">
              <button
                onClick={handleDeleteSession}
                className="flex-1 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-bold inline-flex items-center justify-center gap-2"
              >
                <Trash2 size={20} />
                Delete
              </button>
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setSessionToDelete(null);
                }}
                className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-all duration-200 font-bold"
              >
                Cancel
              </button>
            </div>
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
