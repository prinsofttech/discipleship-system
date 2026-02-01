import { useState, useEffect } from 'react';
import { supabase, Person, Department, ProfileType, Division } from '../lib/supabase';
import { Search, UserPlus, X, Edit2, Trash2, Filter } from 'lucide-react';

export function MinistersView() {
  const [people, setPeople] = useState<any[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [selectedProfileType, setSelectedProfileType] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const [personForm, setPersonForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    department_id: '',
    division_id: '',
    profile_type: 'Individual' as ProfileType,
    profile_details: '',
    notes: '',
  });

  const [selectedDivisions, setSelectedDivisions] = useState<string[]>([]);

  const profileTypes: ProfileType[] = ['Individual', 'Company', 'Organisation', 'Politician', 'Minister', 'Ministry'];

  useEffect(() => {
    fetchDepartments();
    fetchDivisions();
    fetchPeople();
  }, []);

  useEffect(() => {
    fetchPeople();
  }, [selectedDept, selectedProfileType, searchQuery]);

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

  const fetchPeople = async () => {
    try {
      let query = supabase
        .from('people')
        .select('*, departments(*), divisions(*)')
        .order('full_name');

      if (selectedDept !== 'all') {
        query = query.eq('department_id', selectedDept);
      }

      if (selectedProfileType !== 'all') {
        query = query.eq('profile_type', selectedProfileType);
      }

      if (searchQuery) {
        query = query.or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%,phone.ilike.%${searchQuery}%`);
      }

      const { data } = await query;

      if (data) {
        const peopleWithDivisions = await Promise.all(
          data.map(async (person) => {
            const { data: profileDivisions } = await supabase
              .from('profile_divisions')
              .select('division_id, divisions(*)')
              .eq('person_id', person.id);

            return {
              ...person,
              profile_divisions: profileDivisions || []
            };
          })
        );
        setPeople(peopleWithDivisions);
      } else {
        setPeople([]);
      }
    } catch (error) {
      console.error('Error fetching people:', error);
    }
  };

  const handleSavePerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personForm.full_name.trim()) return;

    setLoading(true);
    setMessage('');

    try {
      let personId: string;

      if (editingPerson) {
        const { error } = await supabase
          .from('people')
          .update({
            full_name: personForm.full_name,
            email: personForm.email || null,
            phone: personForm.phone || null,
            department_id: personForm.department_id || null,
            division_id: personForm.division_id || null,
            profile_type: personForm.profile_type,
            profile_details: personForm.profile_details || null,
            notes: personForm.notes || '',
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingPerson.id);

        if (error) throw error;
        personId = editingPerson.id;

        await supabase
          .from('profile_divisions')
          .delete()
          .eq('person_id', personId);

        setMessage('Profile updated successfully!');
      } else {
        const { data, error } = await supabase.from('people').insert({
          full_name: personForm.full_name,
          email: personForm.email || null,
          phone: personForm.phone || null,
          department_id: personForm.department_id || null,
          division_id: personForm.division_id || null,
          profile_type: personForm.profile_type,
          profile_details: personForm.profile_details || null,
          notes: personForm.notes || '',
        }).select().single();

        if (error) throw error;
        if (!data) throw new Error('Failed to create profile');
        personId = data.id;
        setMessage('Profile added successfully!');
      }

      if (selectedDivisions.length > 0) {
        const divisionInserts = selectedDivisions.map(divisionId => ({
          person_id: personId,
          division_id: divisionId
        }));

        const { error: divisionsError } = await supabase
          .from('profile_divisions')
          .insert(divisionInserts);

        if (divisionsError) throw divisionsError;
      }

      setShowForm(false);
      setEditingPerson(null);
      setPersonForm({ full_name: '', email: '', phone: '', department_id: '', division_id: '', profile_type: 'Individual', profile_details: '', notes: '' });
      setSelectedDivisions([]);
      fetchPeople();
      setTimeout(() => setMessage(''), 3000);
    } catch (error: any) {
      setMessage(error.message || 'Error saving profile');
    } finally {
      setLoading(false);
    }
  };

  const handleEditPerson = (person: any) => {
    setEditingPerson(person);
    setPersonForm({
      full_name: person.full_name,
      email: person.email || '',
      phone: person.phone || '',
      department_id: person.department_id || '',
      division_id: person.division_id || '',
      profile_type: person.profile_type || 'Individual',
      profile_details: person.profile_details || '',
      notes: person.notes || '',
    });
    const divisionIds = person.profile_divisions?.map((pd: any) => pd.division_id) || [];
    setSelectedDivisions(divisionIds);
    setShowForm(true);
  };

  const handleDeletePerson = async (id: string) => {
    if (!confirm('Are you sure you want to delete this profile?')) return;

    try {
      const { error } = await supabase.from('people').delete().eq('id', id);
      if (error) throw error;

      setMessage('Profile deleted successfully!');
      fetchPeople();
      setTimeout(() => setMessage(''), 3000);
    } catch (error: any) {
      setMessage(error.message || 'Error deleting profile');
    }
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingPerson(null);
    setPersonForm({ full_name: '', email: '', phone: '', department_id: '', division_id: '', profile_type: 'Individual', profile_details: '', notes: '' });
    setSelectedDivisions([]);
  };

  return (
    <div className="space-y-6">
      <div className="bg-ministry-purple-700 rounded-xl p-8 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">
              Manage Profiles
            </h1>
            <p className="text-ministry-purple-100 text-lg">
              Manage all people in your discipleship system
            </p>
          </div>
          <button
            onClick={() => {
              setEditingPerson(null);
              setPersonForm({ full_name: '', email: '', phone: '', department_id: '', division_id: '', profile_type: 'Individual', profile_details: '', notes: '' });
              setSelectedDivisions([]);
              setShowForm(true);
            }}
            className="px-4 py-2 bg-ministry-gold-500 hover:bg-ministry-gold-600 text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200 inline-flex items-center gap-2 font-medium"
          >
            <UserPlus size={20} />
            Add Profile
          </button>
        </div>
      </div>

      {message && (
        <div className={`px-4 py-3 rounded-lg ${
          message.includes('successfully')
            ? 'bg-green-50 border border-green-300 text-green-800'
            : 'bg-red-50 border border-red-300 text-red-800'
        }`}>
          {message}
        </div>
      )}

      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email, or phone..."
              className="w-full pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full md:w-48 pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all appearance-none"
            >
              <option value="all">All Departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <select
              value={selectedProfileType}
              onChange={(e) => setSelectedProfileType(e.target.value)}
              className="w-full md:w-48 pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all appearance-none"
            >
              <option value="all">All Profile Types</option>
              {profileTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-sm text-gray-600 mb-4">
          Showing {people.length} profile{people.length !== 1 ? 's' : ''}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {people.map((person) => (
            <div
              key={person.id}
              className="bg-gray-50 border border-gray-200 rounded-lg p-4 hover:border-ministry-purple-300 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-gray-900 font-semibold text-lg">{person.full_name}</h3>
                    <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-md font-medium">
                      {person.profile_type}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {person.departments && (
                      <span className="text-xs px-2 py-1 bg-ministry-gold-100 text-ministry-gold-800 rounded-md font-medium">
                        {person.departments.name}
                      </span>
                    )}
                    {person.profile_divisions && person.profile_divisions.length > 0 && (
                      person.profile_divisions.map((pd: any) => (
                        <span key={pd.division_id} className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded-md font-medium">
                          {pd.divisions?.division || 'Unknown'}
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => handleEditPerson(person)}
                    className="p-1.5 text-ministry-purple-600 hover:bg-ministry-purple-100 rounded transition-colors"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => handleDeletePerson(person.id)}
                    className="p-1.5 text-red-600 hover:bg-red-100 rounded transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div className="space-y-1 text-sm text-gray-600">
                {person.email && (
                  <p className="truncate">
                    <span className="font-medium">Email:</span> {person.email}
                  </p>
                )}
                {person.phone && (
                  <p>
                    <span className="font-medium">Phone:</span> {person.phone}
                  </p>
                )}
                {person.notes && (
                  <p className="text-xs mt-2 text-gray-500 italic line-clamp-2">
                    {person.notes}
                  </p>
                )}
              </div>
            </div>
          ))}

          {people.length === 0 && (
            <div className="col-span-full text-center py-12">
              <p className="text-gray-500">
                {searchQuery || selectedDept !== 'all'
                  ? 'No profiles found matching your search'
                  : 'No profiles added yet'}
              </p>
            </div>
          )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full shadow-xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 pb-4 border-b border-gray-200">
              <h3 className="text-xl font-bold text-gray-900">
                {editingPerson ? 'Edit Profile' : 'Add Profile'}
              </h3>
              <button
                onClick={handleCloseForm}
                className="text-gray-600 hover:text-gray-900"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSavePerson} className="flex flex-col flex-1 overflow-hidden">
              <div className="overflow-y-auto px-6 py-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={personForm.full_name}
                  onChange={(e) => setPersonForm({ ...personForm, full_name: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Profile Type *
                </label>
                <select
                  value={personForm.profile_type}
                  onChange={(e) => setPersonForm({ ...personForm, profile_type: e.target.value as ProfileType })}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">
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
                    className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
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
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={personForm.email}
                  onChange={(e) => setPersonForm({ ...personForm, email: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phone
                </label>
                <input
                  type="tel"
                  value={personForm.phone}
                  onChange={(e) => setPersonForm({ ...personForm, phone: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Department
                </label>
                <select
                  value={personForm.department_id}
                  onChange={(e) => setPersonForm({ ...personForm, department_id: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
                >
                  <option value="">Select department</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Primary Division
                </label>
                <select
                  value={personForm.division_id}
                  onChange={(e) => setPersonForm({ ...personForm, division_id: e.target.value })}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
                >
                  <option value="">Select primary division</option>
                  {divisions.map((div) => (
                    <option key={div.id} value={div.id}>
                      {div.country} - {div.district} - {div.division}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Additional Divisions (select all that apply)
                </label>
                <div className="max-h-48 overflow-y-auto space-y-2 border border-gray-300 rounded-lg p-3 bg-gray-50">
                  {divisions.map((div) => (
                    <label key={div.id} className="flex items-center gap-2 cursor-pointer hover:bg-white px-2 py-1.5 rounded transition-colors">
                      <input
                        type="checkbox"
                        checked={selectedDivisions.includes(div.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDivisions([...selectedDivisions, div.id]);
                          } else {
                            setSelectedDivisions(selectedDivisions.filter(id => id !== div.id));
                          }
                        }}
                        className="w-4 h-4 text-ministry-purple-600 border-gray-300 rounded focus:ring-ministry-purple-500"
                      />
                      <span className="text-sm text-gray-700">
                        {div.country} - {div.district} - {div.division}
                      </span>
                    </label>
                  ))}
                </div>
                {selectedDivisions.length > 0 && (
                  <p className="text-xs text-gray-500 mt-2">
                    {selectedDivisions.length} division{selectedDivisions.length !== 1 ? 's' : ''} selected
                  </p>
                )}
              </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Notes
                  </label>
                  <textarea
                    value={personForm.notes}
                    onChange={(e) => setPersonForm({ ...personForm, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div className="flex gap-3 p-6 pt-4 border-t border-gray-200">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-3 bg-ministry-purple-600 hover:bg-ministry-purple-700 text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200 font-medium disabled:opacity-50"
                >
                  {loading ? 'Saving...' : editingPerson ? 'Update' : 'Add Profile'}
                </button>
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="flex-1 px-4 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-all duration-200 font-medium"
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
