import { useState, useEffect } from 'react';
import { supabase, Department, Person, ProfileType, Division } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Users, CreditCard as Edit2, Trash2, X, UserPlus, Building2, Eye, CheckCircle, AlertCircle, Mail, Phone, FileText, Search } from 'lucide-react';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export function DepartmentsView() {
  const { profile } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [filteredDepartments, setFilteredDepartments] = useState<Department[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [departmentCounts, setDepartmentCounts] = useState<{ [key: string]: number }>({});
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [showDeptForm, setShowDeptForm] = useState(false);
  const [showPersonForm, setShowPersonForm] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [departmentToDelete, setDepartmentToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [deptForm, setDeptForm] = useState({
    id: '',
    name: '',
    description: '',
  });

  const [personForm, setPersonForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    division_id: '',
    profile_type: 'Individual' as ProfileType,
    profile_details: '',
    notes: '',
  });

  const profileTypes: ProfileType[] = ['Individual', 'Company', 'Organisation', 'Politician', 'Minister', 'Ministry'];

  useEffect(() => {
    fetchDepartments();
    fetchDivisions();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredDepartments(departments);
    } else {
      const filtered = departments.filter(dept =>
        dept.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (dept.description && dept.description.toLowerCase().includes(searchQuery.toLowerCase()))
      );
      setFilteredDepartments(filtered);
    }
  }, [searchQuery, departments]);

  const addToast = (message: string, type: 'success' | 'error') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3000);
  };

  const fetchDepartments = async () => {
    const { data } = await supabase
      .from('departments')
      .select('*')
      .eq('is_active', true)
      .order('name');

    if (data) {
      // Fetch all counts in parallel
      const countPromises = data.map(dept =>
        supabase
          .from('people')
          .select('*', { count: 'exact', head: true })
          .eq('department_id', dept.id)
          .then(({ count }) => ({ id: dept.id, count: count || 0 }))
      );

      const countResults = await Promise.all(countPromises);
      const counts: { [key: string]: number } = {};
      countResults.forEach(result => {
        counts[result.id] = result.count;
      });

      setDepartmentCounts(counts);
      setDepartments(data);
    }
  };

  const fetchDepartmentPeople = async (deptId: string) => {
    const { data } = await supabase
      .from('people')
      .select('*')
      .eq('department_id', deptId)
      .order('full_name');
    setPeople(data || []);
  };

  const fetchDivisions = async () => {
    const { data } = await supabase
      .from('divisions')
      .select('*')
      .eq('is_active', true)
      .order('country, district, division');
    setDivisions(data || []);
  };

  const handleViewDetails = async (dept: Department) => {
    setSelectedDept(dept);
    await fetchDepartmentPeople(dept.id);
    setShowDetailsModal(true);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.name.trim() || !profile) return;

    setLoading(true);

    try {
      if (deptForm.id) {
        const { error } = await supabase
          .from('departments')
          .update({
            name: deptForm.name,
            description: deptForm.description,
            updated_at: new Date().toISOString(),
          })
          .eq('id', deptForm.id);

        if (error) throw error;
        addToast('Department updated successfully!', 'success');
      } else {
        const { error } = await supabase.from('departments').insert({
          name: deptForm.name,
          description: deptForm.description,
          created_by: profile.id,
        });

        if (error) throw error;
        addToast('Department created successfully!', 'success');
      }

      setShowDeptForm(false);
      setDeptForm({ id: '', name: '', description: '' });
      fetchDepartments();
    } catch (error: any) {
      addToast(error.message || 'Error saving department', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDepartment = async () => {
    if (!departmentToDelete) return;

    try {
      const { error } = await supabase
        .from('departments')
        .update({ is_active: false })
        .eq('id', departmentToDelete);

      if (error) throw error;

      addToast('Department deleted successfully!', 'success');
      fetchDepartments();
      if (selectedDept?.id === departmentToDelete) {
        setSelectedDept(null);
        setShowDetailsModal(false);
      }
      setShowDeleteConfirm(false);
      setDepartmentToDelete(null);
    } catch (error: any) {
      addToast(error.message || 'Error deleting department', 'error');
    }
  };

  const handleSavePerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personForm.full_name.trim() || !selectedDept) return;

    setLoading(true);

    try {
      const { error } = await supabase.from('people').insert({
        full_name: personForm.full_name,
        email: personForm.email || null,
        phone: personForm.phone || null,
        department_id: selectedDept.id,
        division_id: personForm.division_id || null,
        profile_type: personForm.profile_type,
        profile_details: personForm.profile_details || null,
        notes: personForm.notes || '',
      });

      if (error) throw error;

      addToast('Person added successfully!', 'success');
      setShowPersonForm(false);
      setPersonForm({ full_name: '', email: '', phone: '', division_id: '', profile_type: 'Individual', profile_details: '', notes: '' });
      fetchDepartmentPeople(selectedDept.id);

      const { count } = await supabase
        .from('people')
        .select('*', { count: 'exact', head: true })
        .eq('department_id', selectedDept.id);
      setDepartmentCounts(prev => ({ ...prev, [selectedDept.id]: count || 0 }));
    } catch (error: any) {
      addToast(error.message || 'Error adding person', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePerson = async (id: string) => {
    if (!confirm('Are you sure you want to remove this person from the department?')) return;

    try {
      const { error } = await supabase
        .from('people')
        .update({ department_id: null })
        .eq('id', id);

      if (error) throw error;

      addToast('Person removed successfully!', 'success');
      if (selectedDept) {
        fetchDepartmentPeople(selectedDept.id);

        const { count } = await supabase
          .from('people')
          .select('*', { count: 'exact', head: true })
          .eq('department_id', selectedDept.id);
        setDepartmentCounts(prev => ({ ...prev, [selectedDept.id]: count || 0 }));
      }
    } catch (error: any) {
      addToast(error.message || 'Error removing person', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-ministry-purple-700 via-ministry-purple-600 to-ministry-purple-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <Building2 className="text-ministry-gold-400" size={40} />
              Departments
            </h1>
            <p className="text-ministry-purple-100 text-lg">
              Organize and manage ministry departments
            </p>
          </div>
          <button
            onClick={() => {
              setDeptForm({ id: '', name: '', description: '' });
              setShowDeptForm(true);
            }}
            className="px-6 py-3 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
          >
            <Plus size={22} />
            New Department
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
            <p className="text-ministry-purple-100 text-sm font-medium">Total Departments</p>
            <p className="text-3xl font-bold text-white mt-1">{departments.length}</p>
          </div>
        </div>
      </div>

      {departments.length > 0 && (
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-lg">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search departments by name or description..."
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

      {departments.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border-2 border-dashed border-gray-300 shadow-lg">
          <div className="text-center">
            <Building2 className="mx-auto text-gray-400 mb-4" size={64} />
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Departments Yet</h3>
            <p className="text-gray-600 mb-6">Get started by creating your first department</p>
            <button
              onClick={() => {
                setDeptForm({ id: '', name: '', description: '' });
                setShowDeptForm(true);
              }}
              className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
            >
              <Plus size={20} />
              Create Department
            </button>
          </div>
        </div>
      ) : filteredDepartments.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border-2 border-dashed border-gray-300 shadow-lg">
          <div className="text-center">
            <Search className="mx-auto text-gray-400 mb-4" size={64} />
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Departments Found</h3>
            <p className="text-gray-600 mb-6">No departments match your search criteria</p>
            <button
              onClick={() => setSearchQuery('')}
              className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
            >
              Clear Search
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredDepartments.map((dept) => (
            <div
              key={dept.id}
              className="group bg-white rounded-2xl border-2 border-gray-200 hover:border-ministry-purple-400 shadow-lg hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col"
            >
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex items-start justify-between mb-6">
                  <div className="p-4 bg-ministry-purple-100 rounded-xl group-hover:bg-ministry-purple-200 transition-colors flex-shrink-0">
                    <Building2 className="text-ministry-purple-600" size={32} />
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeptForm({
                          id: dept.id,
                          name: dept.name,
                          description: dept.description,
                        });
                        setShowDeptForm(true);
                      }}
                      className="p-2.5 text-ministry-purple-600 hover:bg-ministry-purple-100 rounded-lg transition-colors"
                      title="Edit Department"
                    >
                      <Edit2 size={20} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDepartmentToDelete(dept.id);
                        setShowDeleteConfirm(true);
                      }}
                      className="p-2.5 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                      title="Delete Department"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>

                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3 group-hover:text-ministry-purple-600 transition-colors leading-tight">
                    {dept.name}
                  </h3>

                  <div className="min-h-[3rem] mb-6">
                    {dept.description && (
                      <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">{dept.description}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-6 pb-6 pt-5 bg-gradient-to-b from-gray-50 to-white border-t border-gray-200">
                <div className="flex items-center gap-2 mb-4">
                  <Users size={22} className="text-ministry-purple-600 flex-shrink-0" />
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-gray-900">
                      {departmentCounts[dept.id] || 0}
                    </span>
                    <span className="text-sm font-medium text-gray-600">
                      {departmentCounts[dept.id] === 1 ? 'Member' : 'Members'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleViewDetails(dept)}
                  className="w-full px-4 py-3.5 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-xl font-semibold transition-all duration-200 inline-flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
                >
                  <Eye size={20} />
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showDeptForm && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full shadow-2xl transform transition-all">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-purple-100 rounded-xl">
                  <Building2 size={28} className="text-ministry-purple-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {deptForm.id ? 'Edit Department' : 'New Department'}
                  </h3>
                  <p className="text-sm text-gray-500">Fill in the details below</p>
                </div>
              </div>
              <button
                onClick={() => setShowDeptForm(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSaveDepartment} className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Department Name *
                </label>
                <input
                  type="text"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                  placeholder="Enter department name"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all resize-none"
                  placeholder="Describe the department's purpose and responsibilities"
                />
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
                      {deptForm.id ? 'Update' : 'Create'} Department
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeptForm(false)}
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

      {showDetailsModal && selectedDept && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="p-4 bg-ministry-purple-100 rounded-2xl">
                  <Building2 size={36} className="text-ministry-purple-600" />
                </div>
                <div>
                  <h3 className="text-3xl font-bold text-gray-900">{selectedDept.name}</h3>
                  {selectedDept.description && (
                    <p className="text-gray-600 mt-1">{selectedDept.description}</p>
                  )}
                </div>
              </div>
              <button
                onClick={() => {
                  setShowDetailsModal(false);
                  setSelectedDept(null);
                }}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="mb-6 flex items-center justify-between bg-ministry-purple-50 rounded-xl p-4 border border-ministry-purple-200">
              <div className="flex items-center gap-3">
                <Users className="text-ministry-purple-600" size={24} />
                <div>
                  <p className="text-sm font-medium text-gray-600">Department Members</p>
                  <p className="text-2xl font-bold text-gray-900">{people.length}</p>
                </div>
              </div>
              <button
                onClick={() => setShowPersonForm(true)}
                className="px-4 py-2 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200 inline-flex items-center gap-2 font-semibold"
              >
                <UserPlus size={20} />
                Add Person
              </button>
            </div>

            <div className="space-y-3">
              {people.map((person) => (
                <div
                  key={person.id}
                  className="p-5 bg-gray-50 border-2 border-gray-200 rounded-xl hover:border-ministry-purple-300 hover:shadow-md transition-all"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="text-lg font-bold text-gray-900">{person.full_name}</h4>
                        <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-md font-medium">
                          {person.profile_type}
                        </span>
                      </div>
                      <div className="space-y-2 text-sm">
                        {person.email && (
                          <div className="flex items-center gap-2 text-gray-600">
                            <Mail size={16} />
                            <span>{person.email}</span>
                          </div>
                        )}
                        {person.phone && (
                          <div className="flex items-center gap-2 text-gray-600">
                            <Phone size={16} />
                            <span>{person.phone}</span>
                          </div>
                        )}
                        {person.notes && (
                          <div className="flex items-start gap-2 text-gray-600 mt-2">
                            <FileText size={16} className="mt-0.5 flex-shrink-0" />
                            <span className="text-xs italic">{person.notes}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeletePerson(person.id)}
                      className="p-2 text-red-600 hover:bg-red-100 rounded-lg ml-4 transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
              {people.length === 0 && (
                <div className="text-center py-12">
                  <Users className="mx-auto text-gray-300 mb-3" size={64} />
                  <p className="text-gray-500 text-lg mb-4">No members in this department yet</p>
                  <button
                    onClick={() => setShowPersonForm(true)}
                    className="px-6 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 inline-flex items-center gap-2 font-semibold"
                  >
                    <UserPlus size={20} />
                    Add First Member
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showPersonForm && selectedDept && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-8 pb-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-ministry-gold-100 rounded-xl">
                  <UserPlus size={28} className="text-ministry-gold-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">Add Person</h3>
                  <p className="text-sm text-gray-500">to {selectedDept.name}</p>
                </div>
              </div>
              <button
                onClick={() => setShowPersonForm(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSavePerson} className="flex flex-col flex-1 overflow-hidden">
              <div className="overflow-y-auto px-8 py-4 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={personForm.full_name}
                  onChange={(e) => setPersonForm({ ...personForm, full_name: e.target.value })}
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
                  value={personForm.profile_type}
                  onChange={(e) => setPersonForm({ ...personForm, profile_type: e.target.value as ProfileType })}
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

              {personForm.profile_type !== 'Individual' && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    {personForm.profile_type === 'Company' && 'Company Name'}
                    {personForm.profile_type === 'Minister' && 'Minister Type (e.g., Gospel Minister, Pastor)'}
                    {personForm.profile_type === 'Ministry' && 'Ministry Name'}
                    {personForm.profile_type === 'Organisation' && 'Organisation Name'}
                    {personForm.profile_type === 'Politician' && 'Political Details'}
                  </label>
                  <input
                    type="text"
                    value={personForm.profile_details}
                    onChange={(e) => setPersonForm({ ...personForm, profile_details: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder={
                      personForm.profile_type === 'Company' ? 'Enter company name' :
                      personForm.profile_type === 'Minister' ? 'e.g., Gospel Minister, Pastor, Evangelist' :
                      personForm.profile_type === 'Ministry' ? 'Enter ministry name' :
                      personForm.profile_type === 'Organisation' ? 'Enter organisation name' :
                      'Enter details'
                    }
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Division
                </label>
                <select
                  value={personForm.division_id}
                  onChange={(e) => setPersonForm({ ...personForm, division_id: e.target.value })}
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={personForm.email}
                    onChange={(e) => setPersonForm({ ...personForm, email: e.target.value })}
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
                    value={personForm.phone}
                    onChange={(e) => setPersonForm({ ...personForm, phone: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-ministry-purple-500 focus:bg-white transition-all"
                    placeholder="(123) 456-7890"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Notes
                </label>
                <textarea
                  value={personForm.notes}
                  onChange={(e) => setPersonForm({ ...personForm, notes: e.target.value })}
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
                      Add Person
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPersonForm(false)}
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

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-red-100 rounded-xl">
                <AlertCircle size={32} className="text-red-600" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-gray-900">Delete Department?</h3>
                <p className="text-sm text-gray-500">This action cannot be undone</p>
              </div>
            </div>

            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this department? All associated data will be preserved,
              but the department will no longer be active.
            </p>

            <div className="flex gap-3">
              <button
                onClick={handleDeleteDepartment}
                className="flex-1 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 font-bold inline-flex items-center justify-center gap-2"
              >
                <Trash2 size={20} />
                Delete
              </button>
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDepartmentToDelete(null);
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
