import { useState, useEffect, useRef } from 'react';
import { supabase, Person, Department, MeetingType, ProfileType, Division } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Search, UserPlus, X, CheckCircle, Users, Clock, Filter, Calendar, TrendingUp, CalendarDays, History } from 'lucide-react';

interface PersonWithCheckIn extends Person {
  isCheckedInToday?: boolean;
}

interface CheckIn {
  id: string;
  person_id: string;
  check_in_time: string;
  people: Person;
}

export function CheckInView() {
  const { profile } = useAuth();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PersonWithCheckIn[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([]);
  const [meetingType, setMeetingType] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [recentCheckIns, setRecentCheckIns] = useState<CheckIn[]>([]);
  const [todayCount, setTodayCount] = useState(0);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [predateMode, setPredateMode] = useState(false);
  const [selectedDateTime, setSelectedDateTime] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarDate, setCalendarDate] = useState(new Date().toISOString().split('T')[0]);
  const [calendarCheckIns, setCalendarCheckIns] = useState<CheckIn[]>([]);

  const [newPerson, setNewPerson] = useState({
    full_name: '',
    email: '',
    phone: '',
    department_id: '',
    division_id: '',
    profile_type: 'Individual' as ProfileType,
    profile_details: '',
    notes: '',
  });

  const profileTypes: ProfileType[] = ['Individual', 'Company', 'Organisation', 'Politician', 'Minister', 'Ministry'];

  useEffect(() => {
    fetchDepartments();
    fetchDivisions();
    fetchMeetingTypes();
  }, []);

  useEffect(() => {
    if (meetingType) {
      fetchRecentCheckIns();
      fetchTodayCount();
    }
  }, [meetingType]);

  useEffect(() => {
    if (showCalendar && calendarDate && meetingType) {
      fetchCalendarCheckIns();
    }
  }, [calendarDate, meetingType, showCalendar]);

  useEffect(() => {
    if (searchQuery.length >= 2) {
      searchPeople();
    } else {
      setSearchResults([]);
    }
  }, [searchQuery, meetingType, selectedDepartment]);

  const fetchDepartments = async () => {
    const { data } = await supabase
      .from('departments')
      .select('*')
      .eq('is_active', true)
      .order('name');
    setDepartments(data || []);
  };

  const fetchDivisions = async () => {
    const { data } = await supabase
      .from('divisions')
      .select('*')
      .eq('is_active', true)
      .order('country, district, division');
    setDivisions(data || []);
  };

  const fetchMeetingTypes = async () => {
    const { data } = await supabase
      .from('meeting_types')
      .select('*')
      .eq('is_active', true)
      .order('display_order');

    if (data && data.length > 0) {
      setMeetingTypes(data);
      setMeetingType(data[0].name);
    }
  };

  const fetchRecentCheckIns = async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data } = await supabase
      .from('check_ins')
      .select('*, people(*, departments(*))')
      .eq('meeting_type', meetingType)
      .gte('check_in_time', today.toISOString())
      .order('check_in_time', { ascending: false })
      .limit(10);

    setRecentCheckIns(data || []);
  };

  const fetchTodayCount = async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { count } = await supabase
      .from('check_ins')
      .select('*', { count: 'exact', head: true })
      .eq('meeting_type', meetingType)
      .gte('check_in_time', today.toISOString());

    setTodayCount(count || 0);
  };

  const fetchCalendarCheckIns = async () => {
    const startOfDay = new Date(calendarDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(calendarDate);
    endOfDay.setHours(23, 59, 59, 999);

    const { data } = await supabase
      .from('check_ins')
      .select('*, people(*, departments(*))')
      .eq('meeting_type', meetingType)
      .gte('check_in_time', startOfDay.toISOString())
      .lte('check_in_time', endOfDay.toISOString())
      .order('check_in_time', { ascending: false });

    setCalendarCheckIns(data || []);
  };

  const searchPeople = async () => {
    let query = supabase
      .from('people')
      .select('*, departments(*)')
      .or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%,phone.ilike.%${searchQuery}%`);

    if (selectedDepartment) {
      query = query.eq('department_id', selectedDepartment);
    }

    const { data } = await query
      .order('full_name')
      .limit(10);

    if (data) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const peopleWithCheckIns = await Promise.all(
        data.map(async (person) => {
          const { data: checkIns } = await supabase
            .from('check_ins')
            .select('*')
            .eq('person_id', person.id)
            .eq('meeting_type', meetingType)
            .gte('check_in_time', today.toISOString())
            .limit(1);

          return {
            ...person,
            isCheckedInToday: (checkIns && checkIns.length > 0) || false,
          };
        })
      );

      setSearchResults(peopleWithCheckIns);
    } else {
      setSearchResults([]);
    }
  };

  const handleCheckIn = async (personId: string) => {
    if (!profile) return;

    if (predateMode && !selectedDateTime) {
      setMessage('Please select a date and time for the check-in');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const checkInTime = predateMode && selectedDateTime
        ? new Date(selectedDateTime).toISOString()
        : new Date().toISOString();

      const { error } = await supabase.from('check_ins').insert({
        person_id: personId,
        checked_in_by: profile.id,
        meeting_type: meetingType,
        check_in_time: checkInTime,
      });

      if (error) throw error;

      setMessage(predateMode ? 'Check-in recorded successfully!' : 'Check-in successful!');
      setSearchQuery('');
      setSearchResults([]);
      fetchRecentCheckIns();
      fetchTodayCount();
      if (showCalendar) {
        fetchCalendarCheckIns();
      }

      setTimeout(() => {
        setMessage('');
        searchInputRef.current?.focus();
      }, 1500);
    } catch (error: any) {
      setMessage(error.message || 'Error during check-in');
    } finally {
      setLoading(false);
    }
  };

  const handleUncheck = async (personId: string) => {
    if (!profile) return;

    setLoading(true);
    setMessage('');

    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { error } = await supabase
        .from('check_ins')
        .delete()
        .eq('person_id', personId)
        .eq('meeting_type', meetingType)
        .gte('check_in_time', today.toISOString());

      if (error) throw error;

      setMessage('Check-in removed successfully!');

      if (searchQuery.length >= 2) {
        searchPeople();
      }
      fetchRecentCheckIns();
      fetchTodayCount();
      if (showCalendar) {
        fetchCalendarCheckIns();
      }

      setTimeout(() => {
        setMessage('');
      }, 1500);
    } catch (error: any) {
      setMessage(error.message || 'Error removing check-in');
    } finally {
      setLoading(false);
    }
  };

  const handleAddPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPerson.full_name.trim()) return;

    setLoading(true);
    setMessage('');

    try {
      const { data, error } = await supabase
        .from('people')
        .insert({
          full_name: newPerson.full_name,
          email: newPerson.email || null,
          phone: newPerson.phone || null,
          department_id: newPerson.department_id || null,
          division_id: newPerson.division_id || null,
          profile_type: newPerson.profile_type,
          profile_details: newPerson.profile_details || null,
          notes: newPerson.notes || '',
        })
        .select()
        .single();

      if (error) throw error;

      if (data) {
        await handleCheckIn(data.id);
      }

      setShowAddForm(false);
      setNewPerson({
        full_name: '',
        email: '',
        phone: '',
        department_id: '',
        division_id: '',
        profile_type: 'Individual',
        profile_details: '',
        notes: '',
      });
      setMessage('Person added and checked in successfully!');
    } catch (error: any) {
      setMessage(error.message || 'Error adding person');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-ministry-purple-700 via-ministry-purple-600 to-ministry-purple-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <Users className="text-ministry-gold-400" size={40} />
              Check-In Station
            </h1>
            <p className="text-ministry-purple-100 text-lg">
              Quick and easy attendance tracking
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowCalendar(!showCalendar)}
              className={`px-6 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold ${
                showCalendar
                  ? 'bg-ministry-purple-600 text-white'
                  : 'bg-white text-ministry-purple-600 border-2 border-ministry-purple-600'
              }`}
            >
              <CalendarDays size={22} />
              Calendar
            </button>
            <button
              onClick={() => setShowAddForm(true)}
              className="px-6 py-3 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
            >
              <UserPlus size={22} />
              Add Person
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-ministry-gold-500/20 rounded-lg">
                <Calendar className="text-ministry-gold-300" size={28} />
              </div>
              <div>
                <p className="text-ministry-purple-100 text-sm font-medium">Today's Check-Ins</p>
                <p className="text-3xl font-bold text-white">{todayCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-green-500/20 rounded-lg">
                <TrendingUp className="text-green-300" size={28} />
              </div>
              <div>
                <p className="text-ministry-purple-100 text-sm font-medium">Recent Activity</p>
                <p className="text-3xl font-bold text-white">{recentCheckIns.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-500/20 rounded-lg">
                <Clock className="text-blue-300" size={28} />
              </div>
              <div>
                <p className="text-ministry-purple-100 text-sm font-medium">Current Time</p>
                <p className="text-2xl font-bold text-white">
                  {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div className={`px-5 py-4 rounded-xl shadow-lg animate-pulse ${
          message.includes('successful')
            ? 'bg-green-50 border-2 border-green-400 text-green-800'
            : 'bg-red-50 border-2 border-red-400 text-red-800'
        }`}>
          <div className="flex items-center gap-3">
            {message.includes('successful') ? (
              <CheckCircle size={24} className="text-green-600" />
            ) : (
              <X size={24} className="text-red-600" />
            )}
            <span className="font-semibold">{message}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-lg">
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Users size={18} className="text-ministry-purple-600" />
                  Meeting Type
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {meetingTypes.map((type) => (
                    <button
                      key={type.id}
                      onClick={() => setMeetingType(type.name)}
                      className={`p-4 rounded-xl border-2 font-semibold transition-all duration-200 ${
                        meetingType === type.name
                          ? 'bg-ministry-purple-600 text-white border-ministry-purple-600 shadow-lg'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-ministry-purple-400 hover:shadow-md'
                      }`}
                    >
                      {type.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>

              <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                    <History size={18} className="text-blue-600" />
                    Backdate Check-In
                  </label>
                  <button
                    onClick={() => {
                      setPredateMode(!predateMode);
                      if (!predateMode) {
                        const now = new Date();
                        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
                        setSelectedDateTime(now.toISOString().slice(0, 16));
                      } else {
                        setSelectedDateTime('');
                      }
                    }}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      predateMode ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        predateMode ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                {predateMode && (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-600">
                      Select a past date and time to record historical attendance
                    </p>
                    <input
                      type="datetime-local"
                      value={selectedDateTime}
                      onChange={(e) => setSelectedDateTime(e.target.value)}
                      max={new Date().toISOString().slice(0, 16)}
                      className="w-full px-4 py-2 bg-white border-2 border-blue-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                    />
                  </div>
                )}
              </div>

              <div className="relative">
                <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Search size={18} className="text-ministry-purple-600" />
                  Search Person
                </label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={22} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Type name, email, or phone number..."
                    className="w-full pl-12 pr-12 py-4 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all text-lg"
                    autoFocus
                  />
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={`absolute right-3 top-1/2 transform -translate-y-1/2 p-2 rounded-lg transition-all ${
                      showFilters ? 'bg-ministry-purple-600 text-white' : 'text-gray-400 hover:bg-gray-100'
                    }`}
                  >
                    <Filter size={20} />
                  </button>
                </div>

                {showFilters && (
                  <div className="mt-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Filter by Department
                    </label>
                    <select
                      value={selectedDepartment}
                      onChange={(e) => setSelectedDepartment(e.target.value)}
                      className="w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
                    >
                      <option value="">All Departments</option>
                      {departments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {searchQuery.length >= 2 && searchResults.length === 0 && (
                <div className="text-center py-8 bg-gray-50 rounded-xl border-2 border-dashed border-gray-300">
                  <Users className="mx-auto text-gray-400 mb-3" size={48} />
                  <p className="text-gray-600 mb-4 text-lg">No person found</p>
                  <button
                    onClick={() => {
                      setNewPerson({ ...newPerson, full_name: searchQuery });
                      setShowAddForm(true);
                    }}
                    className="px-6 py-3 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200 inline-flex items-center gap-2 font-semibold"
                  >
                    <UserPlus size={20} />
                    Add "{searchQuery}" as New Person
                  </button>
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                    <CheckCircle size={18} className="text-green-600" />
                    Search Results ({searchResults.length})
                  </h3>
                  <div className="max-h-96 overflow-y-auto space-y-3 pr-2">
                    {searchResults.map((person: any) => (
                      <div
                        key={person.id}
                        className={`flex items-center justify-between p-5 rounded-xl border-2 transition-all duration-200 ${
                          person.isCheckedInToday
                            ? 'bg-green-50 border-green-300'
                            : 'bg-white border-gray-200 hover:border-ministry-purple-400 hover:shadow-md'
                        }`}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="text-gray-900 font-bold text-lg">{person.full_name}</h4>
                            <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-md font-medium">
                              {person.profile_type}
                            </span>
                          </div>
                          <div className="text-sm text-gray-600 mt-1 space-y-1">
                            {person.email && <p className="flex items-center gap-2">
                              <span className="text-gray-400">@</span>{person.email}
                            </p>}
                            {person.phone && <p className="flex items-center gap-2">
                              <span className="text-gray-400">📱</span>{person.phone}
                            </p>}
                            {person.departments && (
                              <span className="inline-block mt-2 text-xs px-3 py-1 bg-ministry-gold-100 text-ministry-gold-800 rounded-lg font-semibold">
                                {person.departments.name}
                              </span>
                            )}
                          </div>
                        </div>
                        {person.isCheckedInToday ? (
                          <div className="ml-4 flex gap-2">
                            <div className="px-5 py-3 bg-green-100 text-green-700 rounded-xl inline-flex items-center gap-2 font-bold border-2 border-green-400">
                              <CheckCircle size={22} className="text-green-600" />
                              Checked In
                            </div>
                            <button
                              onClick={() => handleUncheck(person.id)}
                              disabled={loading}
                              className="px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <X size={22} />
                              Uncheck
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleCheckIn(person.id)}
                            disabled={loading}
                            className="ml-4 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <CheckCircle size={22} />
                            Check In
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-lg sticky top-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Clock size={24} className="text-ministry-purple-600" />
              Recent Check-Ins
            </h3>
            {recentCheckIns.length > 0 ? (
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
                {recentCheckIns.map((checkIn: any) => (
                  <div
                    key={checkIn.id}
                    className="p-4 bg-gradient-to-br from-green-50 to-green-100/50 border border-green-200 rounded-xl"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-bold text-gray-900">{checkIn.people.full_name}</p>
                          <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-md font-medium">
                            {checkIn.people.profile_type}
                          </span>
                        </div>
                        {checkIn.people.departments && (
                          <span className="inline-block mt-1 text-xs px-2 py-1 bg-ministry-gold-100 text-ministry-gold-800 rounded-md font-medium">
                            {checkIn.people.departments.name}
                          </span>
                        )}
                      </div>
                      <CheckCircle size={20} className="text-green-600 flex-shrink-0" />
                    </div>
                    <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                      <Clock size={14} />
                      {new Date(checkIn.check_in_time).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Users className="mx-auto text-gray-300 mb-2" size={48} />
                <p className="text-gray-500">No check-ins yet today</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {showCalendar && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-purple-100 rounded-xl">
                  <CalendarDays size={28} className="text-ministry-purple-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">Calendar View</h3>
                  <p className="text-sm text-gray-500">View check-ins by date</p>
                </div>
              </div>
              <button
                onClick={() => setShowCalendar(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Select Date
                  </label>
                  <input
                    type="date"
                    value={calendarDate}
                    onChange={(e) => setCalendarDate(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 transition-all"
                  />
                </div>
                <div className="pt-7">
                  <button
                    onClick={() => setCalendarDate(new Date().toISOString().split('T')[0])}
                    className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl transition-all duration-200 font-semibold"
                  >
                    Today
                  </button>
                </div>
              </div>

              <div className="bg-gray-50 rounded-xl p-6 border-2 border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-bold text-gray-900">
                    Check-Ins for {new Date(calendarDate + 'T00:00:00').toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </h4>
                  <span className="px-4 py-2 bg-ministry-purple-100 text-ministry-purple-800 rounded-lg font-bold">
                    {calendarCheckIns.length} Total
                  </span>
                </div>

                {calendarCheckIns.length > 0 ? (
                  <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                    {calendarCheckIns.map((checkIn: any) => (
                      <div
                        key={checkIn.id}
                        className="p-4 bg-white border-2 border-gray-200 rounded-xl hover:border-ministry-purple-400 transition-all"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h5 className="font-bold text-gray-900 text-lg">{checkIn.people.full_name}</h5>
                              <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-md font-medium">
                                {checkIn.people.profile_type}
                              </span>
                            </div>
                            <div className="mt-2 space-y-1">
                              {checkIn.people.email && (
                                <p className="text-sm text-gray-600 flex items-center gap-2">
                                  <span className="text-gray-400">@</span>{checkIn.people.email}
                                </p>
                              )}
                              {checkIn.people.phone && (
                                <p className="text-sm text-gray-600 flex items-center gap-2">
                                  <span className="text-gray-400">📱</span>{checkIn.people.phone}
                                </p>
                              )}
                              {checkIn.people.departments && (
                                <span className="inline-block mt-1 text-xs px-3 py-1 bg-ministry-gold-100 text-ministry-gold-800 rounded-lg font-semibold">
                                  {checkIn.people.departments.name}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right ml-4">
                            <div className="flex items-center gap-2 text-green-700 font-bold mb-1">
                              <CheckCircle size={20} className="text-green-600" />
                              Checked In
                            </div>
                            <p className="text-sm text-gray-500 flex items-center gap-1">
                              <Clock size={14} />
                              {new Date(checkIn.check_in_time).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Users className="mx-auto text-gray-300 mb-3" size={64} />
                    <p className="text-gray-500 text-lg">No check-ins recorded for this date</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddForm && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl transform transition-all max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-8 pb-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-gold-100 rounded-xl">
                  <UserPlus size={28} className="text-ministry-gold-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">Add New Person</h3>
                  <p className="text-sm text-gray-500">Fill in the details below</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddForm(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleAddPerson} className="flex flex-col flex-1 overflow-hidden">
              <div className="overflow-y-auto px-8 py-4 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={newPerson.full_name}
                  onChange={(e) => setNewPerson({ ...newPerson, full_name: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  placeholder="Enter full name"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Profile Type *
                </label>
                <select
                  value={newPerson.profile_type}
                  onChange={(e) => setNewPerson({ ...newPerson, profile_type: e.target.value as ProfileType })}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  required
                >
                  {profileTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              {newPerson.profile_type !== 'Individual' && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    {newPerson.profile_type === 'Company' && 'Company Name'}
                    {newPerson.profile_type === 'Minister' && 'Minister Type (e.g., Gospel Minister, Pastor)'}
                    {newPerson.profile_type === 'Ministry' && 'Ministry Name'}
                    {newPerson.profile_type === 'Organisation' && 'Organisation Name'}
                    {newPerson.profile_type === 'Politician' && 'Political Details'}
                  </label>
                  <input
                    type="text"
                    value={newPerson.profile_details}
                    onChange={(e) => setNewPerson({ ...newPerson, profile_details: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder={
                      newPerson.profile_type === 'Company' ? 'Enter company name' :
                      newPerson.profile_type === 'Minister' ? 'e.g., Gospel Minister, Pastor, Evangelist' :
                      newPerson.profile_type === 'Ministry' ? 'Enter ministry name' :
                      newPerson.profile_type === 'Organisation' ? 'Enter organisation name' :
                      'Enter details'
                    }
                  />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={newPerson.email}
                    onChange={(e) => setNewPerson({ ...newPerson, email: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder="email@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={newPerson.phone}
                    onChange={(e) => setNewPerson({ ...newPerson, phone: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder="(123) 456-7890"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Department
                </label>
                <select
                  value={newPerson.department_id}
                  onChange={(e) => setNewPerson({ ...newPerson, department_id: e.target.value })}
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
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Division
                </label>
                <select
                  value={newPerson.division_id}
                  onChange={(e) => setNewPerson({ ...newPerson, division_id: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                >
                  <option value="">Select division (optional)</option>
                  {divisions.map((div) => (
                    <option key={div.id} value={div.id}>
                      {div.country} - {div.district} - {div.division}
                    </option>
                  ))}
                </select>
              </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Notes
                  </label>
                  <textarea
                    value={newPerson.notes}
                    onChange={(e) => setNewPerson({ ...newPerson, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all resize-none"
                    placeholder="Any additional information..."
                  />
                </div>
              </div>

              <div className="flex gap-3 p-8 pt-4 border-t border-gray-200">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-6 py-4 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-bold disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="animate-spin">⏳</span>
                      Adding...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={20} />
                      Add & Check In
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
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
    </div>
  );
}
