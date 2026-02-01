import { useEffect, useState } from 'react';
import { supabase, Group, UserProfile } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Plus, Edit, Trash2, Save, X, Users as UsersIcon } from 'lucide-react';

interface GroupWithDetails extends Group {
  leader?: UserProfile;
  memberCount?: number;
}

export function ManageGroups() {
  const { profile } = useAuth();
  const [groups, setGroups] = useState<GroupWithDetails[]>([]);
  const [leaders, setLeaders] = useState<UserProfile[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Partial<Group>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchGroups();
    fetchLeaders();
  }, []);

  const fetchGroups = async () => {
    const { data } = await supabase
      .from('groups')
      .select(`
        *,
        leader:user_profiles!groups_leader_id_fkey(*)
      `)
      .order('created_at', { ascending: false });

    const groupsWithCounts = await Promise.all(
      (data || []).map(async (group) => {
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
  };

  const fetchLeaders = async () => {
    const { data } = await supabase
      .from('user_profiles')
      .select('*')
      .in('role', ['admin', 'leader'])
      .order('full_name');

    setLeaders(data || []);
  };

  const saveGroup = async () => {
    setLoading(true);

    try {
      if (editingGroup.id) {
        await supabase
          .from('groups')
          .update({ ...editingGroup, updated_at: new Date().toISOString() })
          .eq('id', editingGroup.id);
      } else {
        await supabase.from('groups').insert(editingGroup);
      }
      setShowForm(false);
      setEditingGroup({});
      fetchGroups();
    } catch (error) {
      console.error('Error saving group:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteGroup = async (id: string) => {
    if (!confirm('Are you sure you want to delete this group?')) return;
    await supabase.from('groups').delete().eq('id', id);
    fetchGroups();
  };

  const canEditGroup = (group: Group) => {
    if (profile?.role === 'admin') return true;
    if (profile?.role === 'leader' && group.leader_id === profile.id) return true;
    return false;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-white">Manage Groups</h3>
        {(profile?.role === 'admin' || profile?.role === 'leader') && (
          <button
            onClick={() => {
              setEditingGroup({
                name: '',
                description: '',
                leader_id: profile.role === 'leader' ? profile.id : '',
                is_active: true,
              });
              setShowForm(true);
            }}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-amber-600 hover:from-purple-700 hover:to-amber-700 text-white rounded-lg flex items-center gap-2"
          >
            <Plus size={16} />
            Create Group
          </button>
        )}
      </div>

      {showForm && (
        <div className="bg-purple-950 rounded-lg p-6 border border-purple-700 space-y-4">
          <h4 className="text-white font-semibold">
            {editingGroup.id ? 'Edit Group' : 'Create New Group'}
          </h4>
          <input
            type="text"
            placeholder="Group Name"
            value={editingGroup.name || ''}
            onChange={(e) => setEditingGroup({ ...editingGroup, name: e.target.value })}
            className="w-full px-4 py-2 bg-purple-900 border border-purple-700 rounded text-white"
          />
          <textarea
            placeholder="Description"
            value={editingGroup.description || ''}
            onChange={(e) => setEditingGroup({ ...editingGroup, description: e.target.value })}
            className="w-full px-4 py-2 bg-purple-900 border border-purple-700 rounded text-white"
            rows={3}
          />
          <input
            type="text"
            placeholder="Meeting Schedule (e.g., Sundays 3 PM)"
            value={editingGroup.meeting_schedule || ''}
            onChange={(e) => setEditingGroup({ ...editingGroup, meeting_schedule: e.target.value })}
            className="w-full px-4 py-2 bg-purple-900 border border-purple-700 rounded text-white"
          />
          {profile?.role === 'admin' && (
            <select
              value={editingGroup.leader_id || ''}
              onChange={(e) => setEditingGroup({ ...editingGroup, leader_id: e.target.value })}
              className="w-full px-4 py-2 bg-purple-900 border border-purple-700 rounded text-white"
            >
              <option value="">Select Leader</option>
              {leaders.map((leader) => (
                <option key={leader.id} value={leader.id}>
                  {leader.full_name} ({leader.role})
                </option>
              ))}
            </select>
          )}
          <label className="flex items-center gap-2 text-white">
            <input
              type="checkbox"
              checked={editingGroup.is_active !== false}
              onChange={(e) => setEditingGroup({ ...editingGroup, is_active: e.target.checked })}
              className="rounded"
            />
            Active
          </label>
          <div className="flex gap-2">
            <button
              onClick={saveGroup}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded flex items-center justify-center gap-2"
            >
              <Save size={16} />
              {loading ? 'Saving...' : 'Save'}
            </button>
            <button
              onClick={() => {
                setShowForm(false);
                setEditingGroup({});
              }}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {groups.map((group) => (
          <div
            key={group.id}
            className={`bg-purple-950 rounded-lg p-6 border-2 ${
              group.is_active ? 'border-purple-700' : 'border-gray-700 opacity-60'
            }`}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <h4 className="text-white font-semibold text-lg mb-1">{group.name}</h4>
                {!group.is_active && (
                  <span className="text-xs px-2 py-1 bg-gray-700 text-gray-300 rounded">
                    Inactive
                  </span>
                )}
              </div>
              {canEditGroup(group) && (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditingGroup(group);
                      setShowForm(true);
                    }}
                    className="p-2 text-amber-400 hover:bg-purple-900 rounded"
                  >
                    <Edit size={16} />
                  </button>
                  {profile?.role === 'admin' && (
                    <button
                      onClick={() => deleteGroup(group.id)}
                      className="p-2 text-red-400 hover:bg-purple-900 rounded"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              )}
            </div>

            <p className="text-purple-300 text-sm mb-4">
              {group.description || 'No description'}
            </p>

            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-purple-300">
                <UsersIcon size={16} />
                <span>{group.memberCount} members</span>
              </div>
              {group.meeting_schedule && (
                <div className="text-purple-400">{group.meeting_schedule}</div>
              )}
              {group.leader && (
                <div className="text-purple-400">
                  Leader: {group.leader.full_name}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {groups.length === 0 && (
        <div className="text-center py-12">
          <UsersIcon className="mx-auto text-purple-400 mb-4" size={64} />
          <h3 className="text-xl text-white mb-2">No Groups Yet</h3>
          <p className="text-purple-400">Create your first group to get started</p>
        </div>
      )}
    </div>
  );
}
