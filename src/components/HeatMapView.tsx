import { useState, useEffect } from 'react';
import { supabase, MeetingType, Division, Person } from '../lib/supabase';
import { Calendar, TrendingUp, Users, Filter, MapPin, Map as MapIcon } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface AttendanceData {
  date: string;
  count: number;
}

interface DayData {
  date: Date;
  count: number;
  isCurrentMonth: boolean;
}

interface DivisionWithCount extends Division {
  peopleCount: number;
}

const customIcon = (count: number) => {
  const color = count === 0 ? '#9CA3AF' : count <= 10 ? '#10B981' : count <= 50 ? '#F59E0B' : '#7C3AED';
  return L.divIcon({
    html: `
      <div style="
        background: ${color};
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: bold;
        font-size: 14px;
        border: 3px solid white;
        box-shadow: 0 4px 6px rgba(0,0,0,0.3);
      ">
        ${count}
      </div>
    `,
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
};

function MapController({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 12);
  }, [center, map]);
  return null;
}

export function HeatMapView() {
  const [activeTab, setActiveTab] = useState<'attendance' | 'geography'>('attendance');
  const [attendanceData, setAttendanceData] = useState<AttendanceData[]>([]);
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([]);
  const [selectedMeetingType, setSelectedMeetingType] = useState<string>('');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);

  const [divisions, setDivisions] = useState<DivisionWithCount[]>([]);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapCenter, setMapCenter] = useState<[number, number]>([0.3163, 32.5822]);

  useEffect(() => {
    fetchMeetingTypes();
  }, []);

  useEffect(() => {
    if (selectedMeetingType) {
      fetchAttendanceData();
    }
  }, [selectedMeetingType, currentDate]);

  useEffect(() => {
    if (activeTab === 'geography') {
      fetchGeographicalData();
    }
  }, [activeTab]);

  const fetchGeographicalData = async () => {
    setMapLoading(true);

    const { data: divisionsData } = await supabase
      .from('divisions')
      .select('*')
      .eq('is_active', true);

    const { data: peopleData } = await supabase
      .from('people')
      .select('division_id');

    if (divisionsData && peopleData) {
      const peopleCounts: { [key: string]: number } = {};
      peopleData.forEach((person) => {
        if (person.division_id) {
          peopleCounts[person.division_id] = (peopleCounts[person.division_id] || 0) + 1;
        }
      });

      const divisionsWithCounts: DivisionWithCount[] = divisionsData.map((division) => ({
        ...division,
        peopleCount: peopleCounts[division.id] || 0,
      }));

      setDivisions(divisionsWithCounts);

      const divisionsWithCoords = divisionsWithCounts.filter(d => d.latitude && d.longitude);
      if (divisionsWithCoords.length > 0) {
        const avgLat = divisionsWithCoords.reduce((sum, d) => sum + (d.latitude || 0), 0) / divisionsWithCoords.length;
        const avgLng = divisionsWithCoords.reduce((sum, d) => sum + (d.longitude || 0), 0) / divisionsWithCoords.length;
        setMapCenter([avgLat, avgLng]);
      }
    }

    setMapLoading(false);
  };

  const fetchMeetingTypes = async () => {
    const { data } = await supabase
      .from('meeting_types')
      .select('*')
      .eq('is_active', true)
      .order('display_order');

    if (data && data.length > 0) {
      setMeetingTypes(data);
      setSelectedMeetingType(data[0].name);
    }
  };

  const fetchAttendanceData = async () => {
    setLoading(true);
    const startOfYear = new Date(currentDate.getFullYear(), 0, 1);
    const endOfYear = new Date(currentDate.getFullYear(), 11, 31, 23, 59, 59);

    const { data } = await supabase
      .from('check_ins')
      .select('check_in_time')
      .eq('meeting_type', selectedMeetingType)
      .gte('check_in_time', startOfYear.toISOString())
      .lte('check_in_time', endOfYear.toISOString());

    if (data) {
      const countsByDate: { [key: string]: number } = {};
      data.forEach((item) => {
        const date = new Date(item.check_in_time).toISOString().split('T')[0];
        countsByDate[date] = (countsByDate[date] || 0) + 1;
      });

      const attendance = Object.entries(countsByDate).map(([date, count]) => ({
        date,
        count,
      }));

      setAttendanceData(attendance);
    }
    setLoading(false);
  };

  const getMonthDays = (year: number, month: number): DayData[] => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days: DayData[] = [];

    for (let i = 0; i < startingDayOfWeek; i++) {
      const prevMonthDate = new Date(year, month, -startingDayOfWeek + i + 1);
      days.push({
        date: prevMonthDate,
        count: 0,
        isCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dateStr = date.toISOString().split('T')[0];
      const attendance = attendanceData.find((a) => a.date === dateStr);
      days.push({
        date,
        count: attendance?.count || 0,
        isCurrentMonth: true,
      });
    }

    const remainingDays = 42 - days.length;
    for (let i = 1; i <= remainingDays; i++) {
      const nextMonthDate = new Date(year, month + 1, i);
      days.push({
        date: nextMonthDate,
        count: 0,
        isCurrentMonth: false,
      });
    }

    return days;
  };

  const getIntensityColor = (count: number): string => {
    if (count === 0) return 'bg-gray-100';
    if (count <= 5) return 'bg-green-200';
    if (count <= 10) return 'bg-green-400';
    if (count <= 20) return 'bg-green-600';
    return 'bg-green-800';
  };

  const getMaxCount = () => {
    return Math.max(...attendanceData.map((a) => a.count), 0);
  };

  const getTotalAttendance = () => {
    return attendanceData.reduce((sum, a) => sum + a.count, 0);
  };

  const getTotalPeople = () => {
    return divisions.reduce((sum, d) => sum + d.peopleCount, 0);
  };

  const months = Array.from({ length: 12 }, (_, i) => {
    return {
      name: new Date(currentDate.getFullYear(), i, 1).toLocaleDateString('en-US', {
        month: 'long',
      }),
      month: i,
    };
  });

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-ministry-purple-700 via-ministry-purple-600 to-ministry-purple-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <TrendingUp className="text-ministry-gold-400" size={40} />
              Heat Map
            </h1>
            <p className="text-ministry-purple-100 text-lg">
              Visualize patterns and distributions
            </p>
          </div>
          {activeTab === 'attendance' && (
            <div className="bg-white/10 backdrop-blur-sm rounded-xl px-4 py-2 border border-white/20">
              <p className="text-ministry-purple-100 text-sm font-medium">Year</p>
              <p className="text-2xl font-bold text-white">{currentDate.getFullYear()}</p>
            </div>
          )}
        </div>

        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('attendance')}
            className={`flex-1 px-6 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'attendance'
                ? 'bg-white text-ministry-purple-900 shadow-lg'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Calendar className="inline mr-2" size={20} />
            Attendance Heat Map
          </button>
          <button
            onClick={() => setActiveTab('geography')}
            className={`flex-1 px-6 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'geography'
                ? 'bg-white text-ministry-purple-900 shadow-lg'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <MapIcon className="inline mr-2" size={20} />
            Geographic Map
          </button>
        </div>

        {activeTab === 'attendance' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-gold-500/20 rounded-lg">
                  <Users className="text-ministry-gold-300" size={28} />
                </div>
                <div>
                  <p className="text-ministry-purple-100 text-sm font-medium">Total Attendance</p>
                  <p className="text-3xl font-bold text-white">{getTotalAttendance()}</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-green-500/20 rounded-lg">
                  <TrendingUp className="text-green-300" size={28} />
                </div>
                <div>
                  <p className="text-ministry-purple-100 text-sm font-medium">Peak Day</p>
                  <p className="text-3xl font-bold text-white">{getMaxCount()}</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-blue-500/20 rounded-lg">
                  <Calendar className="text-blue-300" size={28} />
                </div>
                <div>
                  <p className="text-ministry-purple-100 text-sm font-medium">Active Days</p>
                  <p className="text-3xl font-bold text-white">{attendanceData.length}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'geography' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-gold-500/20 rounded-lg">
                  <MapPin className="text-ministry-gold-300" size={28} />
                </div>
                <div>
                  <p className="text-ministry-purple-100 text-sm font-medium">Total Divisions</p>
                  <p className="text-3xl font-bold text-white">{divisions.length}</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-green-500/20 rounded-lg">
                  <Users className="text-green-300" size={28} />
                </div>
                <div>
                  <p className="text-ministry-purple-100 text-sm font-medium">Total People</p>
                  <p className="text-3xl font-bold text-white">{getTotalPeople()}</p>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/20">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-blue-500/20 rounded-lg">
                  <TrendingUp className="text-blue-300" size={28} />
                </div>
                <div>
                  <p className="text-ministry-purple-100 text-sm font-medium">Avg per Division</p>
                  <p className="text-3xl font-bold text-white">
                    {divisions.length > 0 ? Math.round(getTotalPeople() / divisions.length) : 0}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {activeTab === 'attendance' && (
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-lg">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Filter className="text-ministry-purple-600" size={24} />
              <label className="text-sm font-semibold text-gray-700">Meeting Type</label>
            </div>
            <select
              value={selectedMeetingType}
              onChange={(e) => setSelectedMeetingType(e.target.value)}
              className="px-4 py-2 bg-white border-2 border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 transition-all"
            >
              {meetingTypes.map((type) => (
                <option key={type.id} value={type.name}>
                  {type.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setCurrentDate(new Date(currentDate.getFullYear() - 1, 0, 1))}
              className="px-4 py-2 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-lg transition-all font-semibold"
            >
              Previous Year
            </button>
            <h3 className="text-2xl font-bold text-gray-900">{currentDate.getFullYear()}</h3>
            <button
              onClick={() => setCurrentDate(new Date(currentDate.getFullYear() + 1, 0, 1))}
              disabled={currentDate.getFullYear() >= new Date().getFullYear()}
              className="px-4 py-2 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-lg transition-all font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next Year
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-ministry-purple-600"></div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {months.map(({ name, month }) => {
                const days = getMonthDays(currentDate.getFullYear(), month);
                return (
                  <div key={month} className="bg-gray-50 rounded-xl p-4 border-2 border-gray-200">
                    <h4 className="text-lg font-bold text-gray-900 mb-3 text-center">{name}</h4>
                    <div className="grid grid-cols-7 gap-1 mb-2">
                      {weekDays.map((day) => (
                        <div
                          key={day}
                          className="text-xs font-semibold text-gray-500 text-center"
                        >
                          {day}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {days.map((day, index) => (
                        <div
                          key={index}
                          className={`aspect-square rounded-md transition-all cursor-pointer hover:scale-110 hover:shadow-lg ${
                            day.isCurrentMonth
                              ? getIntensityColor(day.count)
                              : 'bg-transparent'
                          }`}
                          title={
                            day.isCurrentMonth
                              ? `${day.date.toLocaleDateString()}: ${day.count} attendees`
                              : ''
                          }
                        >
                          {day.isCurrentMonth && (
                            <div className="flex items-center justify-center h-full">
                              <span
                                className={`text-xs font-semibold ${
                                  day.count > 10 ? 'text-white' : 'text-gray-700'
                                }`}
                              >
                                {day.date.getDate()}
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex items-center justify-center gap-4">
            <span className="text-sm font-medium text-gray-700">Less</span>
            <div className="flex gap-1">
              <div className="w-8 h-8 bg-gray-100 rounded border border-gray-300"></div>
              <div className="w-8 h-8 bg-green-200 rounded border border-gray-300"></div>
              <div className="w-8 h-8 bg-green-400 rounded border border-gray-300"></div>
              <div className="w-8 h-8 bg-green-600 rounded border border-gray-300"></div>
              <div className="w-8 h-8 bg-green-800 rounded border border-gray-300"></div>
            </div>
            <span className="text-sm font-medium text-gray-700">More</span>
          </div>
        </div>
      )}

      {activeTab === 'geography' && (
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-lg">
          <div className="mb-6">
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Geographic Distribution</h3>
            <p className="text-gray-600">
              View the distribution of people across divisions in Kampala
            </p>
          </div>

          {mapLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-ministry-purple-600"></div>
            </div>
          ) : (
            <>
              <div className="rounded-xl overflow-hidden border-4 border-gray-200 shadow-lg mb-6" style={{ height: '600px' }}>
                <MapContainer
                  center={mapCenter}
                  zoom={12}
                  style={{ height: '100%', width: '100%' }}
                  scrollWheelZoom={true}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapController center={mapCenter} />
                  {divisions
                    .filter((division) => division.latitude && division.longitude)
                    .map((division) => (
                      <Marker
                        key={division.id}
                        position={[division.latitude!, division.longitude!]}
                        icon={customIcon(division.peopleCount)}
                      >
                        <Popup>
                          <div className="p-2">
                            <h4 className="font-bold text-lg text-ministry-purple-900 mb-1">
                              {division.division}
                            </h4>
                            <p className="text-gray-600 text-sm mb-2">
                              {division.district}, {division.country}
                            </p>
                            <div className="flex items-center gap-2 bg-ministry-purple-50 px-3 py-2 rounded-lg">
                              <Users size={16} className="text-ministry-purple-600" />
                              <span className="font-semibold text-ministry-purple-900">
                                {division.peopleCount} {division.peopleCount === 1 ? 'person' : 'people'}
                              </span>
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    ))}
                </MapContainer>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {divisions.map((division) => (
                  <div
                    key={division.id}
                    className="bg-gray-50 rounded-xl p-4 border-2 border-gray-200 hover:border-ministry-purple-400 transition-all cursor-pointer"
                    onClick={() => {
                      if (division.latitude && division.longitude) {
                        setMapCenter([division.latitude, division.longitude]);
                      }
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-bold text-lg text-gray-900 mb-1">
                          {division.division}
                        </h4>
                        <p className="text-gray-600 text-sm mb-2">
                          {division.district}, {division.country}
                        </p>
                        {division.latitude && division.longitude && (
                          <p className="text-xs text-gray-500 mb-2">
                            📍 {division.latitude.toFixed(4)}, {division.longitude.toFixed(4)}
                          </p>
                        )}
                      </div>
                      <div className="bg-ministry-purple-100 text-ministry-purple-900 px-4 py-2 rounded-lg font-bold text-xl">
                        {division.peopleCount}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 p-4 bg-ministry-purple-50 rounded-xl border-2 border-ministry-purple-200">
                <h4 className="font-semibold text-ministry-purple-900 mb-3">Legend</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gray-400 border-2 border-white shadow"></div>
                    <span className="text-sm text-gray-700">0 people</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-green-500 border-2 border-white shadow"></div>
                    <span className="text-sm text-gray-700">1-10 people</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-amber-500 border-2 border-white shadow"></div>
                    <span className="text-sm text-gray-700">11-50 people</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-purple-600 border-2 border-white shadow"></div>
                    <span className="text-sm text-gray-700">51+ people</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
