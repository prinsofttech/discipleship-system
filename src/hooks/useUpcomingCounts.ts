import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export function useUpcomingCounts() {
  const [upcomingEventsCount, setUpcomingEventsCount] = useState(0);
  const [upcomingSessionsCount, setUpcomingSessionsCount] = useState(0);

  useEffect(() => {
    fetchUpcomingCounts();

    const eventsSubscription = supabase
      .channel('events_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
        fetchUpcomingCounts();
      })
      .subscribe();

    const sessionsSubscription = supabase
      .channel('sessions_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => {
        fetchUpcomingCounts();
      })
      .subscribe();

    return () => {
      eventsSubscription.unsubscribe();
      sessionsSubscription.unsubscribe();
    };
  }, []);

  const fetchUpcomingCounts = async () => {
    const now = new Date().toISOString();

    const { count: eventsCount } = await supabase
      .from('events')
      .select('*', { count: 'exact', head: true })
      .gte('start_time', now);

    const { count: sessionsCount } = await supabase
      .from('sessions')
      .select('*', { count: 'exact', head: true })
      .gte('session_date', now)
      .neq('status', 'cancelled');

    setUpcomingEventsCount(eventsCount || 0);
    setUpcomingSessionsCount(sessionsCount || 0);
  };

  return { upcomingEventsCount, upcomingSessionsCount };
}
