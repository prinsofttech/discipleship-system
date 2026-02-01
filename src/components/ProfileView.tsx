import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { User, Mail, Phone, Calendar, Save } from 'lucide-react';

export function ProfileView() {
  const { profile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const handleSave = async () => {
    if (!profile) return;

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('user_profiles')
        .update({
          full_name: fullName,
          phone: phone || null,
          bio: bio || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', profile.id);

      if (error) throw error;

      setMessage('Profile updated successfully!');
      setEditing(false);
      setTimeout(() => setMessage(''), 3000);
    } catch (error: any) {
      setMessage(error.message || 'Error updating profile');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFullName(profile?.full_name || '');
    setPhone(profile?.phone || '');
    setBio(profile?.bio || '');
    setEditing(false);
    setMessage('');
  };

  if (!profile) {
    return <div className="text-ministry-purple-600 font-medium">Loading profile...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 rounded-2xl p-8 shadow-lg">
        <h2 className="text-2xl font-bold text-white mb-2">My Profile</h2>
        <p className="text-white/90 text-lg">
          Manage your account information and preferences
        </p>
      </div>

      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold text-gray-900">Personal Information</h3>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="px-4 py-2 bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 hover:from-ministry-purple-700 hover:to-ministry-gold-600 text-white rounded-lg transition-all duration-200 shadow-md hover:shadow-lg font-medium"
            >
              Edit Profile
            </button>
          )}
        </div>

        {message && (
          <div className={`mb-4 px-4 py-3 rounded-lg ${
            message.includes('success')
              ? 'bg-green-50 border border-green-300 text-green-800'
              : 'bg-red-50 border border-red-300 text-red-800'
          }`}>
            {message}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <User className="inline mr-2 text-ministry-purple-600" size={16} />
              Full Name
            </label>
            {editing ? (
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
              />
            ) : (
              <p className="text-gray-900 px-4 py-3 bg-gray-50 rounded-lg border border-gray-200 font-medium">
                {profile.full_name}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Mail className="inline mr-2 text-ministry-purple-600" size={16} />
              Email (cannot be changed)
            </label>
            <p className="text-gray-600 px-4 py-3 bg-gray-50 rounded-lg border border-gray-200 font-medium">
              {profile.id}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Phone className="inline mr-2 text-ministry-purple-600" size={16} />
              Phone Number
            </label>
            {editing ? (
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter your phone number"
                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
              />
            ) : (
              <p className="text-gray-900 px-4 py-3 bg-gray-50 rounded-lg border border-gray-200 font-medium">
                {profile.phone || 'Not provided'}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Bio
            </label>
            {editing ? (
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell us about yourself"
                rows={4}
                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-ministry-purple-500 focus:border-transparent transition-all"
              />
            ) : (
              <p className="text-gray-900 px-4 py-3 bg-gray-50 rounded-lg border border-gray-200 min-h-[100px]">
                {profile.bio || 'No bio provided'}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Calendar className="inline mr-2 text-ministry-purple-600" size={16} />
              Member Since
            </label>
            <p className="text-gray-900 px-4 py-3 bg-gray-50 rounded-lg border border-gray-200 font-medium">
              {new Date(profile.joined_at).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Role
            </label>
            <p className="text-gray-900 px-4 py-3 bg-gray-50 rounded-lg border border-gray-200 capitalize font-medium">
              {profile.role}
            </p>
          </div>
        </div>

        {editing && (
          <div className="flex gap-3 mt-6">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 px-4 py-3 bg-gradient-to-r from-ministry-purple-600 to-ministry-gold-500 hover:from-ministry-purple-700 hover:to-ministry-gold-600 text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              <Save size={16} />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              onClick={handleCancel}
              disabled={saving}
              className="flex-1 px-4 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
