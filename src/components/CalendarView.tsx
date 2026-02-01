import { useState, useEffect } from 'react';
import { supabase, Event } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Calendar as CalendarIcon, Plus, X, ChevronLeft, ChevronRight, Clock, MapPin, Edit2, Trash2, AlertCircle, LayoutGrid, List
} from 'lucide-react';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

type ViewType = 'month' | 'week';

export function CalendarView() {
  const { profile } = useAuth();
  const [viewType, setViewType] = useState<ViewType>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<Event[]>([]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [showDayView, setShowDayView] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [eventToDelete, setEventToDelete] = useState<string | null>(null);

  const [eventForm, setEventForm] = useState({
    id: '',
    title: '',
    description: '',
    start_time: '',
    end_time: '',
    location: '',
    event_type: '',
    color: '#7C3AED',
    all_day: false,
  });

  const eventColors = [
    { name: 'Purple', value: '#7C3AED' },
    { name: 'Violet', value: '#8B5CF6' },
    { name: 'Blue', value: '#3B82F6' },
    { name: 'Pink', value: '#EC4899' },
    { name: 'Green', value: '#10B981' },
    { name: 'Amber', value: '#F59E0B' },
  ];

  useEffect(() => {
    fetchEvents();
  }, [currentDate, viewType]);

  const addToast = (message: string, type: 'success' | 'error') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3000);
  };

  const fetchEvents = async () => {
    let startDate: Date;
    let endDate: Date;

    if (viewType === 'month') {
      startDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      endDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59);
    } else {
      const weekStart = getWeekStart(currentDate);
      startDate = new Date(weekStart);
      endDate = new Date(weekStart);
      endDate.setDate(endDate.getDate() + 6);
      endDate.setHours(23, 59, 59, 999);
    }

    const { data } = await supabase
      .from('events')
      .select('*')
      .gte('start_time', startDate.toISOString())
      .lte('start_time', endDate.toISOString())
      .order('start_time', { ascending: true });

    setEvents(data || []);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.title.trim() || !eventForm.start_time || !eventForm.end_time || !profile) return;

    setLoading(true);

    try {
      if (eventForm.id) {
        const { error } = await supabase
          .from('events')
          .update({
            title: eventForm.title,
            description: eventForm.description || null,
            start_time: new Date(eventForm.start_time).toISOString(),
            end_time: new Date(eventForm.end_time).toISOString(),
            location: eventForm.location || null,
            event_type: eventForm.event_type || null,
            color: eventForm.color,
            all_day: eventForm.all_day,
            updated_at: new Date().toISOString(),
          })
          .eq('id', eventForm.id);

        if (error) throw error;
        addToast('Event updated successfully!', 'success');
      } else {
        const { error } = await supabase.from('events').insert({
          title: eventForm.title,
          description: eventForm.description || null,
          start_time: new Date(eventForm.start_time).toISOString(),
          end_time: new Date(eventForm.end_time).toISOString(),
          location: eventForm.location || null,
          event_type: eventForm.event_type || null,
          color: eventForm.color,
          all_day: eventForm.all_day,
          created_by: profile.id,
        });

        if (error) throw error;
        addToast('Event created successfully!', 'success');
      }

      setShowEventForm(false);
      setShowDayView(false);
      resetForm();
      fetchEvents();
    } catch (error: any) {
      addToast(error.message || 'Error saving event', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!eventToDelete) return;

    try {
      const { error } = await supabase
        .from('events')
        .delete()
        .eq('id', eventToDelete);

      if (error) throw error;

      addToast('Event deleted successfully!', 'success');
      fetchEvents();
      setShowEventDetails(false);
      setShowDayView(false);
      setSelectedEvent(null);
    } catch (error: any) {
      addToast(error.message || 'Error deleting event', 'error');
    } finally {
      setShowDeleteConfirm(false);
      setEventToDelete(null);
    }
  };

  const resetForm = () => {
    setEventForm({
      id: '',
      title: '',
      description: '',
      start_time: '',
      end_time: '',
      location: '',
      event_type: '',
      color: '#7C3AED',
      all_day: false,
    });
  };

  const getDaysInMonth = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  };

  const getWeekStart = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day;
    return new Date(d.setDate(diff));
  };

  const getWeekDays = () => {
    const weekStart = getWeekStart(currentDate);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart);
      day.setDate(day.getDate() + i);
      days.push(day);
    }
    return days;
  };

  const getEventsForDay = (day: number | Date) => {
    let date: Date;
    if (typeof day === 'number') {
      date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    } else {
      date = new Date(day);
    }
    const startOfDay = new Date(date.setHours(0, 0, 0, 0));
    const endOfDay = new Date(date.setHours(23, 59, 59, 999));

    return events.filter(event => {
      const eventStart = new Date(event.start_time);
      return eventStart >= startOfDay && eventStart <= endOfDay;
    });
  };

  const getEventsForTimeSlot = (day: Date, hour: number) => {
    const slotStart = new Date(day);
    slotStart.setHours(hour, 0, 0, 0);
    const slotEnd = new Date(day);
    slotEnd.setHours(hour, 59, 59, 999);

    return events.filter(event => {
      const eventStart = new Date(event.start_time);
      const eventEnd = new Date(event.end_time);
      return (eventStart >= slotStart && eventStart <= slotEnd) ||
             (eventEnd >= slotStart && eventEnd <= slotEnd) ||
             (eventStart <= slotStart && eventEnd >= slotEnd);
    });
  };

  const handleDayClick = (day: number) => {
    const clickedDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    setSelectedDate(clickedDate);
    setShowDayView(true);
  };

  const handlePreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handlePreviousWeek = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() - 7);
    setCurrentDate(newDate);
  };

  const handleNextWeek = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + 7);
    setCurrentDate(newDate);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const isToday = (day: number | Date) => {
    const today = new Date();
    if (typeof day === 'number') {
      return (
        day === today.getDate() &&
        currentDate.getMonth() === today.getMonth() &&
        currentDate.getFullYear() === today.getFullYear()
      );
    } else {
      return (
        day.getDate() === today.getDate() &&
        day.getMonth() === today.getMonth() &&
        day.getFullYear() === today.getFullYear()
      );
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fullDayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const selectedDayEvents = selectedDate ? getEventsForDay(selectedDate.getDate()) : [];

  const hours = Array.from({ length: 24 }, (_, i) => i);

  const getWeekDateRange = () => {
    const weekDays = getWeekDays();
    const start = weekDays[0];
    const end = weekDays[6];
    return `${monthNames[start.getMonth()]} ${start.getDate()} - ${
      start.getMonth() !== end.getMonth() ? monthNames[end.getMonth()] + ' ' : ''
    }${end.getDate()}, ${end.getFullYear()}`;
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-ministry-purple-900 via-ministry-purple-800 to-ministry-purple-900 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <CalendarIcon className="text-ministry-purple-200" size={40} />
              Calendar
            </h1>
            <p className="text-ministry-purple-100 text-lg">
              Manage and view ministry events
            </p>
          </div>
          <button
            onClick={() => {
              resetForm();
              const now = new Date();
              const defaultStart = new Date(now);
              defaultStart.setMinutes(0);
              defaultStart.setSeconds(0);
              const defaultEnd = new Date(defaultStart);
              defaultEnd.setHours(defaultEnd.getHours() + 1);

              setEventForm({
                ...eventForm,
                start_time: defaultStart.toISOString().slice(0, 16),
                end_time: defaultEnd.toISOString().slice(0, 16),
              });
              setShowEventForm(true);
            }}
            className="px-6 py-3 bg-white hover:bg-ministry-purple-50 text-ministry-purple-900 rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
          >
            <Plus size={22} />
            Add Event
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-lg">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-bold text-gray-900">
              {viewType === 'month'
                ? `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`
                : getWeekDateRange()
              }
            </h2>
            <button
              onClick={handleToday}
              className="px-4 py-2 bg-ministry-purple-100 hover:bg-ministry-purple-200 text-ministry-purple-900 rounded-lg transition-colors font-medium"
            >
              Today
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewType('month')}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  viewType === 'month'
                    ? 'bg-white text-ministry-purple-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <LayoutGrid className="inline mr-2" size={18} />
                Month
              </button>
              <button
                onClick={() => setViewType('week')}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  viewType === 'week'
                    ? 'bg-white text-ministry-purple-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <List className="inline mr-2" size={18} />
                Week
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={viewType === 'month' ? handlePreviousMonth : handlePreviousWeek}
                className="p-2 hover:bg-ministry-purple-50 rounded-lg transition-colors"
              >
                <ChevronLeft size={24} className="text-ministry-purple-900" />
              </button>
              <button
                onClick={viewType === 'month' ? handleNextMonth : handleNextWeek}
                className="p-2 hover:bg-ministry-purple-50 rounded-lg transition-colors"
              >
                <ChevronRight size={24} className="text-ministry-purple-900" />
              </button>
            </div>
          </div>
        </div>

        {viewType === 'month' ? (
          <div className="grid grid-cols-7 gap-2">
            {dayNames.map(day => (
              <div key={day} className="text-center font-semibold text-ministry-purple-900 py-2">
                {day}
              </div>
            ))}

            {getDaysInMonth().map((day, index) => {
              const dayEvents = day ? getEventsForDay(day) : [];
              return (
                <div
                  key={index}
                  onClick={() => day && handleDayClick(day)}
                  className={`min-h-32 border-2 rounded-lg p-2 ${
                    day
                      ? isToday(day)
                        ? 'bg-ministry-purple-50 border-ministry-purple-400 cursor-pointer'
                        : 'bg-gray-50 border-gray-200 hover:bg-ministry-purple-50 hover:border-ministry-purple-300 cursor-pointer'
                      : 'bg-white border-transparent'
                  } transition-all`}
                >
                  {day && (
                    <>
                      <div
                        className={`text-sm font-bold mb-1 ${
                          isToday(day) ? 'text-ministry-purple-900' : 'text-gray-700'
                        }`}
                      >
                        {day}
                      </div>
                      <div className="space-y-1">
                        {dayEvents.slice(0, 2).map(event => (
                          <div
                            key={event.id}
                            className="w-full text-left text-xs px-2 py-1 rounded truncate font-medium"
                            style={{ backgroundColor: event.color, color: 'white' }}
                          >
                            {event.all_day ? '📅' : formatTime(event.start_time)} {event.title}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <div className="text-xs text-ministry-purple-700 font-semibold px-2">
                            +{dayEvents.length - 2} more
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[900px]">
              <div className="grid grid-cols-8 gap-1 mb-2">
                <div className="text-center font-semibold text-gray-500 text-sm py-2"></div>
                {getWeekDays().map((day, index) => (
                  <div
                    key={index}
                    className={`text-center py-3 rounded-lg ${
                      isToday(day)
                        ? 'bg-ministry-purple-100 border-2 border-ministry-purple-400'
                        : 'bg-gray-50'
                    }`}
                  >
                    <div className="font-semibold text-gray-900">{fullDayNames[day.getDay()]}</div>
                    <div className={`text-2xl font-bold ${isToday(day) ? 'text-ministry-purple-900' : 'text-gray-700'}`}>
                      {day.getDate()}
                    </div>
                  </div>
                ))}
              </div>

              <div className="max-h-[600px] overflow-y-auto border border-gray-200 rounded-lg">
                {hours.map(hour => (
                  <div key={hour} className="grid grid-cols-8 gap-1 border-b border-gray-100">
                    <div className="text-xs text-gray-500 text-right pr-2 py-2 font-medium bg-gray-50">
                      {hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`}
                    </div>
                    {getWeekDays().map((day, dayIndex) => {
                      const timeSlotEvents = getEventsForTimeSlot(day, hour);
                      return (
                        <div
                          key={dayIndex}
                          className={`min-h-16 p-1 ${
                            isToday(day) ? 'bg-ministry-purple-50/30' : 'bg-white'
                          } hover:bg-gray-50 cursor-pointer transition-colors`}
                          onClick={() => {
                            const clickedDateTime = new Date(day);
                            clickedDateTime.setHours(hour, 0, 0, 0);
                            const endTime = new Date(clickedDateTime);
                            endTime.setHours(hour + 1, 0, 0, 0);

                            setEventForm({
                              id: '',
                              title: '',
                              description: '',
                              start_time: clickedDateTime.toISOString().slice(0, 16),
                              end_time: endTime.toISOString().slice(0, 16),
                              location: '',
                              event_type: '',
                              color: '#7C3AED',
                              all_day: false,
                            });
                            setShowEventForm(true);
                          }}
                        >
                          {timeSlotEvents.map(event => (
                            <div
                              key={event.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEvent(event);
                                setShowEventDetails(true);
                              }}
                              className="text-xs px-2 py-1 rounded mb-1 truncate font-medium shadow-sm hover:shadow-md transition-shadow"
                              style={{ backgroundColor: event.color, color: 'white' }}
                              title={event.title}
                            >
                              {formatTime(event.start_time)} {event.title}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {showDayView && selectedDate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-ministry-purple-900 to-ministry-purple-800 p-6 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">
                    {formatDate(selectedDate.toISOString())}
                  </h2>
                  <p className="text-ministry-purple-200 mt-1">
                    {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}
                  </p>
                </div>
                <button
                  onClick={() => setShowDayView(false)}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            <div className="p-6">
              {selectedDayEvents.length === 0 ? (
                <div className="text-center py-12">
                  <CalendarIcon size={64} className="mx-auto text-gray-300 mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">No events scheduled</h3>
                  <p className="text-gray-600 mb-6">Would you like to create an event for this day?</p>
                  <button
                    onClick={() => {
                      const startTime = new Date(selectedDate);
                      startTime.setHours(9, 0, 0, 0);
                      const endTime = new Date(selectedDate);
                      endTime.setHours(10, 0, 0, 0);

                      setEventForm({
                        id: '',
                        title: '',
                        description: '',
                        start_time: startTime.toISOString().slice(0, 16),
                        end_time: endTime.toISOString().slice(0, 16),
                        location: '',
                        event_type: '',
                        color: '#7C3AED',
                        all_day: false,
                      });
                      setShowEventForm(true);
                    }}
                    className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
                  >
                    <Plus size={20} />
                    Create Event
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedDayEvents.map(event => (
                    <div
                      key={event.id}
                      onClick={() => {
                        setSelectedEvent(event);
                        setShowEventDetails(true);
                        setShowDayView(false);
                      }}
                      className="p-4 border-2 border-gray-200 rounded-xl hover:border-ministry-purple-400 hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-1 h-full rounded-full flex-shrink-0"
                          style={{ backgroundColor: event.color, minHeight: '60px' }}
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 mb-1 truncate">{event.title}</h4>
                          {event.description && (
                            <p className="text-sm text-gray-600 mb-2 line-clamp-2">{event.description}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
                            <span className="flex items-center gap-1">
                              <Clock size={14} />
                              {event.all_day ? 'All day' : `${formatTime(event.start_time)} - ${formatTime(event.end_time)}`}
                            </span>
                            {event.location && (
                              <span className="flex items-center gap-1">
                                <MapPin size={14} />
                                {event.location}
                              </span>
                            )}
                          </div>
                          {event.event_type && (
                            <span className="inline-block mt-2 px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                              {event.event_type}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      const startTime = new Date(selectedDate);
                      startTime.setHours(9, 0, 0, 0);
                      const endTime = new Date(selectedDate);
                      endTime.setHours(10, 0, 0, 0);

                      setEventForm({
                        id: '',
                        title: '',
                        description: '',
                        start_time: startTime.toISOString().slice(0, 16),
                        end_time: endTime.toISOString().slice(0, 16),
                        location: '',
                        event_type: '',
                        color: '#7C3AED',
                        all_day: false,
                      });
                      setShowEventForm(true);
                    }}
                    className="w-full mt-4 px-6 py-3 bg-ministry-purple-100 hover:bg-ministry-purple-200 text-ministry-purple-900 rounded-xl transition-all duration-200 inline-flex items-center justify-center gap-2 font-semibold"
                  >
                    <Plus size={20} />
                    Add Another Event
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showEventForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-ministry-purple-900 to-ministry-purple-800 p-6 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-white">
                  {eventForm.id ? 'Edit Event' : 'Create New Event'}
                </h2>
                <button
                  onClick={() => {
                    setShowEventForm(false);
                    resetForm();
                  }}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveEvent} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Event Title *
                </label>
                <input
                  type="text"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500"
                  placeholder="Enter event title"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500"
                  placeholder="Enter event description"
                  rows={3}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="all_day"
                  checked={eventForm.all_day}
                  onChange={(e) => setEventForm({ ...eventForm, all_day: e.target.checked })}
                  className="w-4 h-4 text-ministry-purple-600 border-gray-300 rounded focus:ring-ministry-purple-500"
                />
                <label htmlFor="all_day" className="text-sm font-medium text-gray-700">
                  All-day event
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Start {eventForm.all_day ? 'Date' : 'Date & Time'} *
                  </label>
                  <input
                    type={eventForm.all_day ? 'date' : 'datetime-local'}
                    value={eventForm.start_time}
                    onChange={(e) => setEventForm({ ...eventForm, start_time: e.target.value })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    End {eventForm.all_day ? 'Date' : 'Date & Time'} *
                  </label>
                  <input
                    type={eventForm.all_day ? 'date' : 'datetime-local'}
                    value={eventForm.end_time}
                    onChange={(e) => setEventForm({ ...eventForm, end_time: e.target.value })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Location
                </label>
                <input
                  type="text"
                  value={eventForm.location}
                  onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500"
                  placeholder="Enter event location"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Event Type
                </label>
                <input
                  type="text"
                  value={eventForm.event_type}
                  onChange={(e) => setEventForm({ ...eventForm, event_type: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500"
                  placeholder="E.g., Service, Meeting, Conference"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Color
                </label>
                <div className="flex gap-3">
                  {eventColors.map(color => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => setEventForm({ ...eventForm, color: color.value })}
                      className={`w-10 h-10 rounded-lg border-4 transition-all ${
                        eventForm.color === color.value ? 'border-ministry-purple-900 scale-110' : 'border-gray-300'
                      }`}
                      style={{ backgroundColor: color.value }}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {eventForm.id ? 'Update Event' : 'Create Event'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowEventForm(false);
                    resetForm();
                  }}
                  className="px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl transition-colors font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEventDetails && selectedEvent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full">
            <div
              className="p-6 rounded-t-2xl"
              style={{ backgroundColor: selectedEvent.color }}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h2 className="text-3xl font-bold text-white mb-2">
                    {selectedEvent.title}
                  </h2>
                  {selectedEvent.event_type && (
                    <span className="inline-block px-3 py-1 bg-white/20 text-white rounded-lg text-sm font-medium">
                      {selectedEvent.event_type}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => {
                    setShowEventDetails(false);
                    setSelectedEvent(null);
                  }}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {selectedEvent.description && (
                <div>
                  <p className="text-gray-700">{selectedEvent.description}</p>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center gap-3 text-gray-700">
                  <Clock size={20} className="text-ministry-purple-600" />
                  <div>
                    <p className="font-semibold">
                      {selectedEvent.all_day ? 'All Day' : formatTime(selectedEvent.start_time)}
                    </p>
                    <p className="text-sm text-gray-600">
                      {formatDate(selectedEvent.start_time)}
                      {new Date(selectedEvent.start_time).toDateString() !==
                        new Date(selectedEvent.end_time).toDateString() &&
                        ` - ${formatDate(selectedEvent.end_time)}`}
                    </p>
                  </div>
                </div>

                {selectedEvent.location && (
                  <div className="flex items-center gap-3 text-gray-700">
                    <MapPin size={20} className="text-ministry-purple-600" />
                    <p>{selectedEvent.location}</p>
                  </div>
                )}
              </div>

              {selectedEvent.created_by === profile?.id && (
                <div className="flex gap-3 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => {
                      setEventForm({
                        id: selectedEvent.id,
                        title: selectedEvent.title,
                        description: selectedEvent.description || '',
                        start_time: new Date(selectedEvent.start_time)
                          .toISOString()
                          .slice(0, 16),
                        end_time: new Date(selectedEvent.end_time)
                          .toISOString()
                          .slice(0, 16),
                        location: selectedEvent.location || '',
                        event_type: selectedEvent.event_type || '',
                        color: selectedEvent.color || '#7C3AED',
                        all_day: selectedEvent.all_day,
                      });
                      setShowEventDetails(false);
                      setShowEventForm(true);
                    }}
                    className="flex-1 px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center justify-center gap-2 font-semibold"
                  >
                    <Edit2 size={20} />
                    Edit Event
                  </button>
                  <button
                    onClick={() => {
                      setEventToDelete(selectedEvent.id);
                      setShowDeleteConfirm(true);
                    }}
                    className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
                  >
                    <Trash2 size={20} />
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-red-100 rounded-full">
                <AlertCircle className="text-red-600" size={24} />
              </div>
              <h3 className="text-xl font-bold text-gray-900">Delete Event</h3>
            </div>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this event? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleDeleteEvent}
                className="flex-1 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-semibold"
              >
                Delete
              </button>
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setEventToDelete(null);
                }}
                className="flex-1 px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl transition-colors font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-6 py-4 rounded-xl shadow-2xl text-white font-semibold min-w-64 ${
                toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
              }`}
            >
              {toast.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
