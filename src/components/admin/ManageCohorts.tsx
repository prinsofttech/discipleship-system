import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Plus, Users, UserCog, X, Trash2, UserPlus, Edit2, Eye, CheckCircle, AlertCircle, Search } from 'lucide-react';

interface Person {
  id: string;
  full_name: string;
  division_id: string;
}

interface Cohort {
  id: string;
  name: string;
  description: string;
  leader_id: string | null;
  deputy_leader_id: string | null;
  created_at: string;
  leader?: Person;
  deputy_leader?: Person;
  member_count?: number;
}

interface CohortMember {
  id: string;
  person_id: string;
  person?: Person;
}

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export function ManageCohorts() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [filteredCohorts, setFilteredCohorts] = useState<Cohort[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [leaders, setLeaders] = useState<Person[]>([]);
  const [disciples, setDisciples] = useState<Person[]>([]);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCohort, setEditingCohort] = useState<Cohort | null>(null);
  const [showMembersModal, setShowMembersModal] = useState<Cohort | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Cohort | null>(null);
  const [cohortMembers, setCohortMembers] = useState<CohortMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    leader_id: '',
    deputy_leader_id: '',
  });

  useEffect(() => {
    fetchCohorts();
    fetchLeaders();
    fetchDisciples();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredCohorts(cohorts);
    } else {
      const filtered = cohorts.filter(cohort =>
        cohort.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (cohort.description && cohort.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        cohort.leader?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cohort.deputy_leader?.full_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredCohorts(filtered);
    }
  }, [searchQuery, cohorts]);

  const addToast = (message: string, type: 'success' | 'error') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3000);
  };

  const fetchCohorts = async () => {
    const { data } = await supabase
      .from('cohorts')
      .select(`
        *,
        leader:people!leader_id(id, full_name, division_id),
        deputy_leader:people!deputy_leader_id(id, full_name, division_id)
      `)
      .order('name', { ascending: true });

    if (data) {
      const cohortsWithCounts = await Promise.all(
        data.map(async (cohort) => {
          const { count } = await supabase
            .from('cohort_members')
            .select('*', { count: 'exact', head: true })
            .eq('cohort_id', cohort.id);

          return { ...cohort, member_count: count || 0 };
        })
      );
      setCohorts(cohortsWithCounts);
    }
  };

  const fetchLeaders = async () => {
    const { data: disciplersDept } = await supabase
      .from('departments')
      .select('id')
      .eq('name', 'Disciplers')
      .maybeSingle();

    if (!disciplersDept) {
      setLeaders([]);
      return;
    }

    const { data } = await supabase
      .from('people')
      .select('id, full_name, division_id')
      .eq('department_id', disciplersDept.id)
      .order('full_name', { ascending: true });

    setLeaders(data || []);
  };

  const fetchDisciples = async () => {
    const { data: departments } = await supabase
      .from('departments')
      .select('id')
      .in('name', ['Disciples', 'Disciplers']);

    if (!departments || departments.length === 0) {
      setDisciples([]);
      return;
    }

    const departmentIds = departments.map(d => d.id);

    const { data } = await supabase
      .from('people')
      .select('id, full_name, division_id')
      .in('department_id', departmentIds)
      .order('full_name', { ascending: true });

    setDisciples(data || []);
  };

  const fetchCohortMembers = async (cohortId: string) => {
    const { data } = await supabase
      .from('cohort_members')
      .select(`
        id,
        person_id,
        person:people(id, full_name, division_id)
      `)
      .eq('cohort_id', cohortId);

    setCohortMembers(data || []);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editingCohort) {
        const { error } = await supabase
          .from('cohorts')
          .update({ ...formData, updated_at: new Date().toISOString() })
          .eq('id', editingCohort.id);

        if (error) throw error;
        addToast('Cohort updated successfully!', 'success');
      } else {
        const { error } = await supabase.from('cohorts').insert([formData]);
        if (error) throw error;
        addToast('Cohort created successfully!', 'success');
      }

      setFormData({ name: '', description: '', leader_id: '', deputy_leader_id: '' });
      setShowFormModal(false);
      setEditingCohort(null);
      fetchCohorts();
    } catch (error: any) {
      addToast(error.message || 'Error saving cohort', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (cohort: Cohort) => {
    setFormData({
      name: cohort.name,
      description: cohort.description || '',
      leader_id: cohort.leader_id || '',
      deputy_leader_id: cohort.deputy_leader_id || '',
    });
    setEditingCohort(cohort);
    setShowFormModal(true);
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('cohorts').delete().eq('id', showDeleteConfirm.id);
      if (error) throw error;

      addToast('Cohort deleted successfully!', 'success');
      fetchCohorts();
      setShowDeleteConfirm(null);
    } catch (error: any) {
      addToast(error.message || 'Error deleting cohort', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddMember = async (cohortId: string, personId: string) => {
    setLoading(true);
    try {
      const { error } = await supabase.from('cohort_members').insert([{ cohort_id: cohortId, person_id: personId }]);
      if (error) throw error;

      addToast('Member added successfully!', 'success');
      fetchCohortMembers(cohortId);
      fetchCohorts();
    } catch (error: any) {
      addToast(error.message || 'Error adding member', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveMember = async (memberId: string, cohortId: string) => {
    if (!confirm('Remove this member from the cohort?')) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('cohort_members').delete().eq('id', memberId);
      if (error) throw error;

      addToast('Member removed successfully!', 'success');
      fetchCohortMembers(cohortId);
      fetchCohorts();
    } catch (error: any) {
      addToast(error.message || 'Error removing member', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openMembersModal = (cohort: Cohort) => {
    setShowMembersModal(cohort);
    fetchCohortMembers(cohort.id);
  };

  const availableDisciples = disciples.filter(
    (person) => !cohortMembers.some((member) => member.person_id === person.id)
  );

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-ministry-purple-700 via-ministry-purple-600 to-ministry-purple-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <Users className="text-ministry-gold-400" size={40} />
              Cohorts & Family
            </h1>
            <p className="text-ministry-purple-100 text-lg">
              Manage discipleship cohorts and family groups
            </p>
          </div>
          <button
            onClick={() => {
              setFormData({ name: '', description: '', leader_id: '', deputy_leader_id: '' });
              setEditingCohort(null);
              setShowFormModal(true);
            }}
            className="px-6 py-3 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
          >
            <Plus size={22} />
            New Cohort
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Total Cohorts</p>
            <p className="text-3xl font-bold text-white mt-1">{cohorts.length}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Total Members</p>
            <p className="text-3xl font-bold text-white mt-1">
              {cohorts.reduce((sum, c) => sum + (c.member_count || 0), 0)}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">With Leaders</p>
            <p className="text-3xl font-bold text-white mt-1">
              {cohorts.filter(c => c.leader_id).length}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Average Size</p>
            <p className="text-3xl font-bold text-white mt-1">
              {cohorts.length > 0 ? Math.round(cohorts.reduce((sum, c) => sum + (c.member_count || 0), 0) / cohorts.length) : 0}
            </p>
          </div>
        </div>
      </div>

      {cohorts.length > 0 && (
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-lg">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cohorts by name, description, or leader..."
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X size={20} />
              </button>
            )}
          </div>
        </div>
      )}

      {cohorts.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border-2 border-dashed border-gray-300 shadow-lg">
          <div className="text-center">
            <Users className="mx-auto text-gray-400 mb-4" size={64} />
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Cohorts Yet</h3>
            <p className="text-gray-600 mb-6">Create your first cohort to organize disciples into family groups</p>
            <button
              onClick={() => {
                setFormData({ name: '', description: '', leader_id: '', deputy_leader_id: '' });
                setEditingCohort(null);
                setShowFormModal(true);
              }}
              className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
            >
              <Plus size={20} />
              Create Cohort
            </button>
          </div>
        </div>
      ) : filteredCohorts.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border-2 border-dashed border-gray-300 shadow-lg">
          <div className="text-center">
            <Search className="mx-auto text-gray-400 mb-4" size={64} />
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Cohorts Found</h3>
            <p className="text-gray-600 mb-6">No cohorts match your search criteria</p>
            <button
              onClick={() => setSearchQuery('')}
              className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
            >
              Clear Search
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCohorts.map((cohort) => (
            <div
              key={cohort.id}
              className="group bg-white rounded-2xl border-2 border-gray-200 hover:border-ministry-purple-400 shadow-lg hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col"
            >
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex items-start justify-between mb-4">
                  <div className="p-4 bg-ministry-purple-100 rounded-xl group-hover:bg-ministry-purple-200 transition-colors flex-shrink-0">
                    <Users className="text-ministry-purple-600" size={32} />
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleEdit(cohort)}
                      className="p-2.5 text-ministry-purple-600 hover:bg-ministry-purple-100 rounded-lg transition-colors"
                      title="Edit Cohort"
                    >
                      <Edit2 size={20} />
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(cohort)}
                      className="p-2.5 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                      title="Delete Cohort"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>

                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3 group-hover:text-ministry-purple-600 transition-colors leading-tight">
                    {cohort.name}
                  </h3>

                  <div className="min-h-[3rem] mb-4">
                    {cohort.description && (
                      <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">{cohort.description}</p>
                    )}
                  </div>

                  <div className="space-y-2 mb-4">
                    {cohort.leader && (
                      <div className="flex items-center gap-2 text-sm">
                        <UserCog size={16} className="text-ministry-gold-600 flex-shrink-0" />
                        <span className="text-gray-700 truncate">
                          <span className="font-semibold">Leader:</span> {cohort.leader.full_name}
                        </span>
                      </div>
                    )}
                    {cohort.deputy_leader && (
                      <div className="flex items-center gap-2 text-sm">
                        <UserCog size={16} className="text-ministry-gold-500 flex-shrink-0" />
                        <span className="text-gray-700 truncate">
                          <span className="font-semibold">Deputy:</span> {cohort.deputy_leader.full_name}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-6 pb-6 pt-4 bg-gradient-to-b from-gray-50 to-white border-t border-gray-200">
                <div className="flex items-center gap-2 mb-4">
                  <Users size={20} className="text-ministry-purple-600 flex-shrink-0" />
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-gray-900">
                      {cohort.member_count || 0}
                    </span>
                    <span className="text-sm font-medium text-gray-600">
                      {cohort.member_count === 1 ? 'Member' : 'Members'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => openMembersModal(cohort)}
                  className="w-full px-4 py-3 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl font-semibold transition-all duration-200 inline-flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
                >
                  <Eye size={20} />
                  Manage Members
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showFormModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-8 pb-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-purple-100 rounded-xl">
                  <Users size={28} className="text-ministry-purple-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {editingCohort ? 'Edit Cohort' : 'New Cohort'}
                  </h3>
                  <p className="text-sm text-gray-500">Fill in the cohort details</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowFormModal(false);
                  setEditingCohort(null);
                }}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="overflow-y-auto px-8 py-6 space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Cohort Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder="Enter cohort name"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all resize-none"
                    rows={3}
                    placeholder="Describe the cohort's purpose and focus"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Leader
                    </label>
                    <select
                      value={formData.leader_id}
                      onChange={(e) => setFormData({ ...formData, leader_id: e.target.value })}
                      className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    >
                      <option value="">Select leader (optional)</option>
                      {leaders.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.full_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Deputy Leader
                    </label>
                    <select
                      value={formData.deputy_leader_id}
                      onChange={(e) => setFormData({ ...formData, deputy_leader_id: e.target.value })}
                      className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    >
                      <option value="">Select deputy (optional)</option>
                      {leaders.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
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
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={20} />
                      {editingCohort ? 'Update' : 'Create'} Cohort
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowFormModal(false);
                    setEditingCohort(null);
                  }}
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

      {showMembersModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-8 pb-6 border-b border-gray-200">
              <div className="flex items-center gap-4">
                <div className="p-4 bg-ministry-gold-100 rounded-2xl">
                  <Users size={36} className="text-ministry-gold-600" />
                </div>
                <div>
                  <h3 className="text-3xl font-bold text-gray-900">{showMembersModal.name}</h3>
                  <p className="text-gray-600 mt-1">Manage cohort members</p>
                </div>
              </div>
              <button
                onClick={() => setShowMembersModal(null)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8">
              <div className="mb-8 bg-ministry-purple-50 rounded-xl p-6 border border-ministry-purple-200">
                <div className="flex items-center gap-3 mb-4">
                  <UserPlus className="text-ministry-purple-600" size={24} />
                  <h4 className="text-lg font-bold text-gray-900">Add New Member</h4>
                </div>
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      handleAddMember(showMembersModal.id, e.target.value);
                      e.target.value = '';
                    }
                  }}
                  disabled={availableDisciples.length === 0}
                  className="w-full px-4 py-3 bg-white border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {availableDisciples.length === 0 ? 'No available disciples to add' : 'Select disciple to add...'}
                  </option>
                  {availableDisciples.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-bold text-gray-900">
                    Current Members
                  </h4>
                  <span className="px-3 py-1 bg-ministry-purple-100 text-ministry-purple-700 rounded-full text-sm font-semibold">
                    {cohortMembers.length} {cohortMembers.length === 1 ? 'Member' : 'Members'}
                  </span>
                </div>

                {cohortMembers.length === 0 ? (
                  <div className="text-center py-12 bg-gray-50 rounded-xl border-2 border-dashed border-gray-300">
                    <Users className="mx-auto text-gray-300 mb-3" size={64} />
                    <p className="text-gray-500 text-lg mb-2">No members yet</p>
                    <p className="text-gray-400 text-sm">Add members to this cohort using the selector above</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cohortMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between p-5 bg-gray-50 border-2 border-gray-200 rounded-xl hover:border-ministry-purple-300 hover:shadow-md transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-ministry-purple-100 rounded-lg">
                            <Users size={20} className="text-ministry-purple-600" />
                          </div>
                          <span className="text-lg font-semibold text-gray-900">{member.person?.full_name}</span>
                        </div>
                        <button
                          onClick={() => handleRemoveMember(member.id, showMembersModal.id)}
                          disabled={loading}
                          className="p-2.5 text-red-600 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-50"
                          title="Remove member"
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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
                <h3 className="text-2xl font-bold text-gray-900">Delete Cohort?</h3>
                <p className="text-sm text-gray-500">This action cannot be undone</p>
              </div>
            </div>

            <p className="text-gray-600 mb-6">
              Are you sure you want to delete <span className="font-semibold">{showDeleteConfirm.name}</span>?
              This will also remove all member associations.
            </p>

            <div className="flex gap-3">
              <button
                onClick={handleDelete}
                disabled={loading}
                className="flex-1 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Trash2 size={20} />
                Delete Cohort
              </button>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                disabled={loading}
                className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-all duration-200 font-bold disabled:opacity-50"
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
              toast.type === 'success'
                ? 'bg-green-600 text-white'
                : 'bg-red-600 text-white'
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
