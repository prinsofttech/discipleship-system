import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  Users, LogOut, CheckSquare, LayoutDashboard, Menu, X, Building2, BarChart3, Calendar, BookOpen, GraduationCap, UserCog, UsersRound, MapPin, UserCheck
} from 'lucide-react';
import { DashboardView } from './DashboardView';
import { CheckInView } from './CheckInView';
import { DepartmentsView } from './DepartmentsView';
import { MinistersView } from './MinistersView';
import { HeatMapView } from './HeatMapView';
import { CalendarView } from './CalendarView';
import { SessionsView } from './SessionsView';
import { SessionCheckInView } from './SessionCheckInView';
import { ManageGroups } from './admin/ManageGroups';
import { ManageUsers } from './admin/ManageUsers';
import { ManageMeetingTypes } from './admin/ManageMeetingTypes';
import { ManageCohorts } from './admin/ManageCohorts';
import { ManageDivisions } from './admin/ManageDivisions';
import { useUpcomingCounts } from '../hooks/useUpcomingCounts';

type View = 'dashboard' | 'checkin' | 'departments' | 'ministers' | 'heatmap' | 'calendar' | 'courses' | 'session-checkin' | 'groups' | 'users' | 'meeting-types' | 'cohorts' | 'divisions';

export function Dashboard() {
  const { profile, signOut } = useAuth();
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { upcomingEventsCount, upcomingSessionsCount } = useUpcomingCounts();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const navigationItems = [
    { id: 'dashboard' as View, label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'leader'] },
    { id: 'checkin' as View, label: 'Check In', icon: CheckSquare, roles: ['admin', 'leader'] },
    { id: 'departments' as View, label: 'Departments', icon: Building2, roles: ['admin', 'leader'] },
    { id: 'ministers' as View, label: 'Manage Profiles', icon: Users, roles: ['admin', 'leader'] },
    { id: 'calendar' as View, label: 'Calendar', icon: Calendar, roles: ['admin', 'leader'] },
    { id: 'heatmap' as View, label: 'Heat Map', icon: BarChart3, roles: ['admin', 'leader'] },
    { id: 'courses' as View, label: 'Classes & Sessions', icon: BookOpen, roles: ['admin', 'leader'] },
    { id: 'session-checkin' as View, label: 'Session Check-In', icon: UserCheck, roles: ['admin', 'leader'] },
    { id: 'groups' as View, label: 'Groups', icon: UserCog, roles: ['admin', 'leader'] },
    { id: 'cohorts' as View, label: 'Cohorts And Family', icon: UsersRound, roles: ['admin', 'leader'] },
    { id: 'divisions' as View, label: 'Divisions', icon: MapPin, roles: ['admin', 'leader'] },
    { id: 'meeting-types' as View, label: 'Meeting Types', icon: Calendar, roles: ['admin', 'leader'] },
    { id: 'users' as View, label: 'Users', icon: GraduationCap, roles: ['admin'] },
  ];

  const filteredNavigation = navigationItems.filter(item =>
    item.roles.includes(profile?.role || 'admin')
  );

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <DashboardView />;
      case 'checkin':
        return <CheckInView />;
      case 'departments':
        return <DepartmentsView />;
      case 'ministers':
        return <MinistersView />;
      case 'calendar':
        return <CalendarView />;
      case 'heatmap':
        return <HeatMapView />;
      case 'courses':
        return <SessionsView />;
      case 'session-checkin':
        return <SessionCheckInView />;
      case 'groups':
        return <ManageGroups />;
      case 'cohorts':
        return <ManageCohorts />;
      case 'divisions':
        return <ManageDivisions />;
      case 'users':
        return <ManageUsers />;
      case 'meeting-types':
        return <ManageMeetingTypes />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex h-screen overflow-hidden">
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-50 w-64 bg-ministry-purple-900 shadow-xl transition-transform duration-300 ease-in-out`}
        >
          <div className="flex flex-col h-full">
            <div className="p-8 border-b border-ministry-purple-800 bg-gradient-to-b from-ministry-purple-800 to-ministry-purple-900">
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden absolute top-4 right-4 text-ministry-purple-200 hover:text-white"
              >
                <X size={24} />
              </button>
              <div className="flex flex-col items-center space-y-4">
                <div className="w-full flex justify-center">
                  <img
                    src="/image.png"
                    alt="Prophet Elvis Mbonye Ministries"
                    className="h-24 w-auto object-contain"
                  />
                </div>
                <div className="w-full text-center space-y-1">
                  <div className="h-px bg-gradient-to-r from-transparent via-ministry-gold-500 to-transparent opacity-30"></div>
                  <h1 className="text-lg font-bold text-ministry-gold-400 tracking-wide uppercase">
                    Discipleship
                  </h1>
                  <h2 className="text-base font-semibold text-ministry-gold-300/80 tracking-widest uppercase text-xs">
                    System
                  </h2>
                </div>
              </div>
            </div>

            <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
              {filteredNavigation.map((item) => {
                const Icon = item.icon;
                const showBadge = (item.id === 'calendar' && upcomingEventsCount > 0) ||
                                  (item.id === 'courses' && upcomingSessionsCount > 0);
                const badgeCount = item.id === 'calendar' ? upcomingEventsCount : upcomingSessionsCount;

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setCurrentView(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                      currentView === item.id
                        ? 'bg-ministry-gold-500 text-ministry-purple-900 shadow-md font-semibold'
                        : 'text-ministry-purple-100 hover:bg-ministry-purple-800 hover:text-white'
                    }`}
                  >
                    <div className="relative">
                      <Icon size={20} />
                      {showBadge && (
                        <span className={`absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold ${
                          currentView === item.id
                            ? 'bg-ministry-purple-900 text-ministry-gold-400'
                            : 'bg-ministry-gold-500 text-ministry-purple-900'
                        }`}>
                          {badgeCount}
                        </span>
                      )}
                    </div>
                    <span className="font-medium">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-ministry-purple-800">
              <button
                onClick={handleSignOut}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-red-300 hover:bg-ministry-purple-800 hover:text-red-200 transition-all duration-200"
              >
                <LogOut size={20} />
                <span className="font-medium">Sign Out</span>
              </button>
            </div>
          </div>
        </aside>

        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="bg-white border-b border-gray-200 px-6 py-5 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden text-gray-600 hover:text-gray-900"
              >
                <Menu size={24} />
              </button>
              <h2 className="text-2xl font-bold text-ministry-purple-900">
                {filteredNavigation.find(item => item.id === currentView)?.label || 'Dashboard'}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right hidden md:block">
                <p className="text-sm text-gray-900 font-semibold">{profile?.full_name}</p>
                <p className="text-xs text-ministry-gold-600 capitalize font-medium">{profile?.role}</p>
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
            {renderView()}
          </main>
        </div>
      </div>

      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-gray-900 bg-opacity-50 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}
