import { useEffect, useState } from 'react';
import { supabase, Group, UserProfile } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Users, Calendar, UserPlus, UserMinus } from 'lucide-react';

interface GroupWithLeader extends Group {
  leader?: UserProfile;
  members?: UserProfile[];
  memberCount?: number;
}

export function GroupsView() {
  const { profile } = useAuth();
  const [groups, setGroups] = useState<GroupWithLeader[]>([]);
  const [userGroups, setUserGroups] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchGroups();
  }, [profile]);

  const fetchGroups = async () => {
    if (!profile) return;

    try {
      const { data: groupsData, error: groupsError } = await supabase
        .from('groups')
        .select(`
          *,
          leader:user_profiles!groups_leader_id_fkey(*)
        `)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (groupsError) throw groupsError;

      const { data: membershipsData, error: membershipsError } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', profile.id);

      if (membershipsError) throw membershipsError;

      const userGroupIds = new Set(membershipsData?.map(m => m.group_id) || []);
      setUserGroups(userGroupIds);

      const groupsWithCounts = await Promise.all(
        (groupsData || []).map(async (group) => {
          const { count } = await supabase
            .from('group_members')
            .select('*', { count: 'exact', head: true })
            .eq('group_id', group.id);

          return {
            ...group,
            memberCount: count || 0,
          };
        })
      );

      setGroups(groupsWithCounts);
    } catch (error) {
      console.error('Error fetching groups:', error);
    } finally {
      setLoading(false);
    }
  };

  const joinGroup = async (groupId: string) => {
    if (!profile) return;

    try {
      const { error } = await supabase.from('group_members').insert({
        group_id: groupId,
        user_id: profile.id,
      });

      if (error) throw error;
      fetchGroups();
    } catch (error) {
      console.error('Error joining group:', error);
    }
  };

  const leaveGroup = async (groupId: string) => {
    if (!profile) return;

    try {
      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('group_id', groupId)
        .eq('user_id', profile.id);

      if (error) throw error;
      fetchGroups();
    } catch (error) {
      console.error('Error leaving group:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-ministry-purple-600 text-xl font-medium">Loading groups...</div>
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Users className="mx-auto text-ministry-purple-400 mb-4" size={64} />
          <h3 className="text-xl text-gray-900 font-bold mb-2">No Groups Available</h3>
          <p className="text-gray-600">Check back later for new groups</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 rounded-2xl p-8 shadow-lg">
        <h2 className="text-2xl font-bold text-white mb-2">Discipleship Groups</h2>
        <p className="text-white/90 text-lg">
          Join a group to grow together in fellowship and learning
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {groups.map((group) => {
          const isMember = userGroups.has(group.id);
          const isLeader = profile?.id === group.leader_id;

          return (
            <div
              key={group.id}
              className={`bg-white rounded-xl p-6 border-2 transition-all duration-200 shadow-md hover:shadow-lg ${
                isMember
                  ? 'border-ministry-gold-400'
                  : 'border-gray-200 hover:border-ministry-purple-300'
              }`}
            >
              <div className="mb-4">
                <h3 className="text-xl font-bold text-gray-900 mb-2">{group.name}</h3>
                <p className="text-gray-600 text-sm mb-4">
                  {group.description || 'No description provided'}
                </p>
              </div>

              <div className="space-y-3 mb-4">
                <div className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                  <Users size={16} className="text-ministry-purple-600" />
                  <span>{group.memberCount} members</span>
                </div>

                {group.meeting_schedule && (
                  <div className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                    <Calendar size={16} className="text-ministry-purple-600" />
                    <span>{group.meeting_schedule}</span>
                  </div>
                )}

                {group.leader && (
                  <div className="text-sm text-gray-600">
                    <span className="text-ministry-purple-700 font-semibold">Leader:</span> {group.leader.full_name}
                  </div>
                )}
              </div>

              {isLeader ? (
                <div className="px-4 py-3 bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 text-white rounded-lg text-center font-semibold shadow-md">
                  You lead this group
                </div>
              ) : isMember ? (
                <button
                  onClick={() => leaveGroup(group.id)}
                  className="w-full px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-all duration-200 flex items-center justify-center gap-2 font-medium shadow-md hover:shadow-lg"
                >
                  <UserMinus size={16} />
                  Leave Group
                </button>
              ) : (
                <button
                  onClick={() => joinGroup(group.id)}
                  className="w-full px-4 py-3 bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 hover:from-ministry-purple-700 hover:to-ministry-gold-600 text-white rounded-lg transition-all duration-200 flex items-center justify-center gap-2 font-medium shadow-md hover:shadow-lg"
                >
                  <UserPlus size={16} />
                  Join Group
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
