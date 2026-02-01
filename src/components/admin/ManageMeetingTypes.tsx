import { useEffect, useState } from 'react';
import { supabase, MeetingType } from '../../lib/supabase';
import {
  Plus,
  Edit2,
  Trash2,
  X,
  CheckCircle,
  AlertCircle,
  Calendar,
  ToggleLeft,
  ToggleRight,
  List,
  Search,
  Filter,
} from 'lucide-react';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export function ManageMeetingTypes() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([]);
  const [filteredTypes, setFilteredTypes] = useState<MeetingType[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [typeToDelete, setTypeToDelete] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    description: '',
    display_order: 0,
  });

  useEffect(() => {
    fetchMeetingTypes();
  }, []);

  useEffect(() => {
    let filtered = meetingTypes;

    if (searchQuery.trim()) {
      filtered = filtered.filter(
        (type) =>
          type.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (type.description && type.description.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((type) =>
        statusFilter === 'active' ? type.is_active : !type.is_active
      );
    }

    setFilteredTypes(filtered);
  }, [searchQuery, statusFilter, meetingTypes]);

  const addToast = (message: string, type: 'success' | 'error') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3000);
  };

  const fetchMeetingTypes = async () => {
    try {
      const { data, error } = await supabase
        .from('meeting_types')
        .select('*')
        .order('display_order');

      if (error) throw error;
      setMeetingTypes(data || []);
    } catch (error: any) {
      addToast(error.message || 'Error fetching meeting types', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    try {
      if (formData.id) {
        const { error } = await supabase
          .from('meeting_types')
          .update({
            name: formData.name,
            description: formData.description,
            display_order: formData.display_order,
            updated_at: new Date().toISOString(),
          })
          .eq('id', formData.id);

        if (error) throw error;
        addToast('Meeting type updated successfully!', 'success');
      } else {
        const { error } = await supabase.from('meeting_types').insert([
          {
            name: formData.name,
            description: formData.description,
            display_order: formData.display_order || meetingTypes.length + 1,
          },
        ]);

        if (error) throw error;
        addToast('Meeting type created successfully!', 'success');
      }

      resetForm();
      fetchMeetingTypes();
    } catch (error: any) {
      addToast(error.message || 'Error saving meeting type', 'error');
    }
  };

  const handleDelete = async () => {
    if (!typeToDelete) return;

    try {
      const { error } = await supabase.from('meeting_types').delete().eq('id', typeToDelete);

      if (error) throw error;

      addToast('Meeting type deleted successfully!', 'success');
      fetchMeetingTypes();
      setShowDeleteConfirm(false);
      setTypeToDelete(null);
    } catch (error: any) {
      addToast(error.message || 'Error deleting meeting type', 'error');
    }
  };

  const handleToggleActive = async (id: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('meeting_types')
        .update({ is_active: !isActive, updated_at: new Date().toISOString() })
        .eq('id', id);

      if (error) throw error;
      addToast(`Meeting type ${!isActive ? 'activated' : 'deactivated'} successfully!`, 'success');
      fetchMeetingTypes();
    } catch (error: any) {
      addToast(error.message || 'Error toggling meeting type status', 'error');
    }
  };

  const startEdit = (meetingType: MeetingType) => {
    setFormData({
      id: meetingType.id,
      name: meetingType.name,
      description: meetingType.description || '',
      display_order: meetingType.display_order,
    });
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData({ id: '', name: '', description: '', display_order: 0 });
    setShowForm(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-ministry-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading meeting types...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-ministry-purple-600 via-ministry-purple-700 to-ministry-purple-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <Calendar className="text-ministry-gold-200" size={40} />
              Meeting Types
            </h1>
            <p className="text-ministry-purple-100 text-lg">Manage check-in meeting categories</p>
          </div>
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="px-6 py-3 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
          >
            <Plus size={22} />
            New Type
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Total Types</p>
            <p className="text-3xl font-bold text-white mt-1">{meetingTypes.length}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Active</p>
            <p className="text-3xl font-bold text-white mt-1">
              {meetingTypes.filter((t) => t.is_active).length}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Inactive</p>
            <p className="text-3xl font-bold text-white mt-1">
              {meetingTypes.filter((t) => !t.is_active).length}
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
              placeholder="Search meeting types..."
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
              className="pl-12 pr-10 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all appearance-none cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {filteredTypes.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border-2 border-dashed border-gray-300 shadow-lg">
          <div className="text-center">
            <List className="mx-auto text-gray-400 mb-4" size={64} />
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Meeting Types Found</h3>
            <p className="text-gray-600 mb-6">
              {meetingTypes.length === 0
                ? 'Get started by creating your first meeting type'
                : 'No meeting types match your search criteria'}
            </p>
            {meetingTypes.length === 0 && (
              <button
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
              >
                <Plus size={20} />
                Create Meeting Type
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredTypes.map((meetingType) => (
            <div
              key={meetingType.id}
              className={`bg-white rounded-2xl border-2 shadow-lg hover:shadow-xl transition-all duration-200 overflow-hidden ${
                meetingType.is_active
                  ? 'border-gray-200 hover:border-ministry-purple-400'
                  : 'border-gray-300 bg-gray-50'
              }`}
            >
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      <h3 className="text-xl font-bold text-gray-900">{meetingType.name}</h3>
                      <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold">
                        Order: {meetingType.display_order}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                          meetingType.is_active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {meetingType.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    {meetingType.description && (
                      <p className="text-gray-600 text-sm leading-relaxed">{meetingType.description}</p>
                    )}
                  </div>
                  <div className="flex gap-2 ml-4">
                    <button
                      onClick={() => handleToggleActive(meetingType.id, meetingType.is_active)}
                      className={`p-3 rounded-xl transition-all duration-200 ${
                        meetingType.is_active
                          ? 'text-red-600 hover:bg-red-50'
                          : 'text-green-600 hover:bg-green-50'
                      }`}
                      title={meetingType.is_active ? 'Deactivate' : 'Activate'}
                    >
                      {meetingType.is_active ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                    </button>
                    <button
                      onClick={() => startEdit(meetingType)}
                      className="p-3 text-ministry-purple-600 hover:bg-ministry-purple-50 rounded-xl transition-all duration-200"
                      title="Edit"
                    >
                      <Edit2 size={20} />
                    </button>
                    <button
                      onClick={() => {
                        setTypeToDelete(meetingType.id);
                        setShowDeleteConfirm(true);
                      }}
                      className="p-3 text-red-600 hover:bg-red-50 rounded-xl transition-all duration-200"
                      title="Delete"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl my-8">
            <div className="flex items-center justify-between p-8 pb-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-purple-100 rounded-xl">
                  <Calendar size={28} className="text-ministry-purple-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {formData.id ? 'Edit Meeting Type' : 'New Meeting Type'}
                  </h3>
                  <p className="text-sm text-gray-500">Fill in the meeting type details</p>
                </div>
              </div>
              <button
                onClick={resetForm}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-8 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Meeting Type Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  placeholder="e.g., Sunday Service, Bible Study"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all resize-none"
                  placeholder="Optional description of this meeting type"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Display Order
                </label>
                <input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) =>
                    setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })
                  }
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  placeholder="0"
                  min="0"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Lower numbers appear first in the list
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 px-6 py-4 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-bold inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle size={20} />
                  {formData.id ? 'Update' : 'Create'} Meeting Type
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-6 py-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-all duration-200 font-bold"
                >
                  Cancel
                </button>
              </div>
            </form>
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
                <h3 className="text-2xl font-bold text-gray-900">Delete Meeting Type?</h3>
                <p className="text-sm text-gray-500">This action cannot be undone</p>
              </div>
            </div>

            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this meeting type? This may affect existing check-in
              records.
            </p>

            <div className="flex gap-3">
              <button
                onClick={handleDelete}
                className="flex-1 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-bold inline-flex items-center justify-center gap-2"
              >
                <Trash2 size={20} />
                Delete
              </button>
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setTypeToDelete(null);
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
