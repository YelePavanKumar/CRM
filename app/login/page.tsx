//app/login/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { User, Lock, LogIn } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    employee_short_name: '',
    employee_password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');

      if (data.employee) {
        sessionStorage.setItem('loggedInEmployee', JSON.stringify(data.employee));
        // Notify the app that session is ready so header updates without refresh
        try {
          window.dispatchEvent(new Event('employee-session-updated'));
        } catch {}
      }

      router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 flex items-center justify-center p-4 overflow-hidden relative">
      {/* Background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-slate-800/30 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-800/20 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 right-1/4 w-64 h-64 bg-slate-700/20 rounded-full blur-2xl"></div>
      </div>

      <div className="relative w-full max-w-sm">
        {/* Login card */}
        <div className="bg-white rounded-xl shadow-xl overflow-hidden">
          {/* Header */}
          <div className="p-6 text-center">
            {/* Company Logo */}
            <div className="mb-4">
              <img 
                src="/company_logo.png" 
                alt="Company Logo" 
                className="h-12 w-auto mx-auto object-contain"
                onError={(e) => {
                  // Fallback to a simple text logo if image fails to load
                  e.currentTarget.style.display = 'none';
                  const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                  if (fallback) {
                    fallback.style.display = 'flex';
                  }
                }}
              />
              <div className="hidden h-12 flex items-center justify-center">
                <div className="bg-blue-600 rounded-lg px-3 py-1.5">
                  <span className="text-white font-bold text-lg">CRM</span>
                </div>
              </div>
            </div>
            
            <p className="text-gray-600 text-sm font-semibold">Customer Relationship Management</p>
          </div>

          {/* Form */}
          <form className="px-6 pb-6" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-red-50 border-l-4 border-red-500 p-3 mb-4 rounded-r-lg">
                <p className="text-sm text-red-700 font-medium">{error}</p>
              </div>
            )}

            <div className="space-y-4">
              {/* Employee Short Name */}
              <div>
                <label htmlFor="employee_short_name" className="block text-sm font-semibold text-gray-700 mb-2">
                  Employee Short Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-4 w-4 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    name="employee_short_name"
                    id="employee_short_name"
                    value={formData.employee_short_name}
                    onChange={handleChange}
                    className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-sm bg-white placeholder-gray-500 transition-colors duration-200"
                    placeholder="Enter employee short name"
                    required
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label htmlFor="employee_password" className="block text-sm font-semibold text-gray-700 mb-2">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-gray-400" />
                  </div>
                  <input
                    type="password"
                    name="employee_password"
                    id="employee_password"
                    value={formData.employee_password}
                    onChange={handleChange}
                    className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-sm bg-white placeholder-gray-500 transition-colors duration-200"
                    placeholder="Enter password"
                    required
                  />
                </div>
                {/* Forgot Password Link */}
                <div className="mt-2 text-right">
                  <Link 
                    href="/forgot-password" 
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors hover:underline"
                  >
                    Forgot Password?
                  </Link>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => router.push("/employee/add")}
                  className="flex-1 bg-white border-2 border-blue-600 text-blue-600 py-2.5 rounded-lg font-medium hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all duration-200 text-sm"
                >
                  Register
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 transition-all duration-200 text-sm"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-3 h-3" />
                      <span>Login</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}