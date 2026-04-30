'use client';

import { useState } from 'react';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock } from 'lucide-react';

export default function ChangePasswordPage() {
  const { employee, loading } = useEmployeeSession();
  const router = useRouter();

  const [formData, setFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [show, setShow] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [changing, setChanging] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setChanging(true);
    setError('');
    setSuccess('');

    if (!employee?.employee_id) {
      setError('Session expired');
      setChanging(false);
      return;
    }

    if (formData.newPassword !== formData.confirmPassword) {
      setError('Passwords do not match');
      setChanging(false);
      return;
    }

    try {
      const res = await fetch('/api/settings/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: Number(employee.employee_id),
          currentPassword: formData.currentPassword,
          newPassword: formData.newPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Failed to update password');
        setChanging(false);
        return;
      }

      setSuccess('Password updated successfully');
      setTimeout(() => router.push('/'), 1500);
    } catch {
      setError('Something went wrong');
    } finally {
      setChanging(false);
    }
  };

  if (loading || !employee) {
    return <div className="text-gray-500 p-6">Loading...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">

      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <Lock size={22} className="text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-900">Change Password</h1>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Current Password */}
        <div>
          <label className="block text-sm text-gray-700 mb-1">
            Current Password
          </label>
          <div className="relative max-w-sm">
            <input
              type={show.current ? 'text' : 'password'}
              name="currentPassword"
              value={formData.currentPassword}
              onChange={handleChange}
              required
              className="w-full px-3 py-1.5 pr-9 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
            <button
              type="button"
              onClick={() => setShow({ ...show, current: !show.current })}
              className="absolute inset-y-0 right-2 flex items-center text-gray-400"
            >
              {show.current ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* New Password */}
        <div>
          <label className="block text-sm text-gray-700 mb-1">
            New Password
          </label>
          <div className="relative max-w-sm">
            <input
              type={show.new ? 'text' : 'password'}
              name="newPassword"
              value={formData.newPassword}
              onChange={handleChange}
              required
              minLength={6}
              className="w-full px-3 py-1.5 pr-9 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
            <button
              type="button"
              onClick={() => setShow({ ...show, new: !show.new })}
              className="absolute inset-y-0 right-2 flex items-center text-gray-400"
            >
              {show.new ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* Confirm Password */}
        <div>
          <label className="block text-sm text-gray-700 mb-1">
            Confirm New Password
          </label>
          <div className="relative max-w-sm">
            <input
              type={show.confirm ? 'text' : 'password'}
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              className="w-full px-3 py-1.5 pr-9 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
            <button
              type="button"
              onClick={() => setShow({ ...show, confirm: !show.confirm })}
              className="absolute inset-y-0 right-2 flex items-center text-gray-400"
            >
              {show.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* Messages */}
        {error && <p className="text-xs text-red-600">{error}</p>}
        {success && <p className="text-xs text-green-600">{success}</p>}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={changing}
            className="px-5 py-1.5 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:bg-gray-400"
          >
            {changing ? 'Updating...' : 'Update'}
          </button>
          <button
  type="button"
  onClick={() => router.push('/settings')}
  className="px-4 py-1.5 text-sm text-white bg-red-600 rounded hover:bg-red-700 transition"
>
  Cancel
</button>

        </div>
      </form>
    </div>
  );
}
