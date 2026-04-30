'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { User, Lock, Mail, KeyRound, ArrowLeft } from 'lucide-react';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<'identify' | 'verify' | 'reset'>('identify');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [employeeInfo, setEmployeeInfo] = useState<{
    employee_id: number;
    employee_number: string;
    employee_short_name: string;
  } | null>(null);

  const [identifyData, setIdentifyData] = useState({
    identifier: '', // employee_short_name or employee_email
  });

  const [verifyData, setVerifyData] = useState({
    verification_code: '',
  });

  const [resetData, setResetData] = useState({
    new_password: '',
    confirm_password: '',
  });

  const handleIdentifyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIdentifyData({ ...identifyData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleVerifyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setVerifyData({ ...verifyData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleResetChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setResetData({ ...resetData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleIdentify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/forgot-password/verify-identity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifyData.identifier }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Failed to verify identity');
      }

      setEmployeeInfo({
        employee_id: data.employee_id,
        employee_number: data.employee_number,
        employee_short_name: data.employee_short_name,
      });
      setStep('verify');
      setSuccess(data.message || 'Verification code sent to your email address. Please check your inbox.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/forgot-password/verify-details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: employeeInfo?.employee_id,
          verification_code: verifyData.verification_code,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Verification failed');
      }

      setStep('reset');
      setSuccess('Verification successful! Please enter your new password.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    if (resetData.new_password !== resetData.confirm_password) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    if (resetData.new_password.length < 6) {
      setError('Password must be at least 6 characters long');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: employeeInfo?.employee_id,
          new_password: resetData.new_password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Failed to reset password');
      }

      setSuccess('Password reset successfully! Redirecting to login...');
      setTimeout(() => {
        router.push('/login');
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password');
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

      <div className="relative w-full max-w-md">
        {/* Back to Login */}
        <Link
          href="/login"
          className="absolute -top-12 left-0 flex items-center gap-2 text-white/80 hover:text-white transition-colors text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Login
        </Link>

        {/* Forgot Password card */}
        <div className="bg-white rounded-xl shadow-xl overflow-hidden">
          {/* Header */}
          <div className="p-6 text-center border-b border-gray-200">
            <div className="mb-4">
              <img 
                src="/company_logo.png" 
                alt="Company Logo" 
                className="h-12 w-auto mx-auto object-contain"
                onError={(e) => {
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
            <h1 className="text-2xl font-bold text-gray-900">Forgot Password</h1>
            <p className="text-sm text-gray-600 mt-1">
              {step === 'identify' && 'Enter your employee short name or email'}
              {step === 'verify' && 'Enter the verification code sent to your email'}
              {step === 'reset' && 'Enter your new password'}
            </p>
          </div>

          {/* Progress Steps */}
          <div className="px-6 pt-6 pb-4">
            <div className="flex items-center justify-between">
              <div className={`flex items-center ${step !== 'identify' ? 'text-blue-600' : 'text-gray-400'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step !== 'identify' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
                  {step !== 'identify' ? '✓' : '1'}
                </div>
                <span className="ml-2 text-xs font-medium hidden sm:inline">Identify</span>
              </div>
              <div className={`flex-1 h-0.5 mx-2 ${step === 'verify' || step === 'reset' ? 'bg-blue-600' : 'bg-gray-200'}`}></div>
              <div className={`flex items-center ${step === 'verify' || step === 'reset' ? 'text-blue-600' : 'text-gray-400'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step === 'verify' || step === 'reset' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
                  {step === 'reset' ? '✓' : '2'}
                </div>
                <span className="ml-2 text-xs font-medium hidden sm:inline">Verify</span>
              </div>
              <div className={`flex-1 h-0.5 mx-2 ${step === 'reset' ? 'bg-blue-600' : 'bg-gray-200'}`}></div>
              <div className={`flex items-center ${step === 'reset' ? 'text-blue-600' : 'text-gray-400'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step === 'reset' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
                  3
                </div>
                <span className="ml-2 text-xs font-medium hidden sm:inline">Reset</span>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="px-6 pb-6">
            {error && (
              <div className="bg-red-50 border-l-4 border-red-500 p-3 mb-4 rounded-r-lg">
                <p className="text-sm text-red-700 font-medium">{error}</p>
              </div>
            )}

            {success && (
              <div className="bg-green-50 border-l-4 border-green-500 p-3 mb-4 rounded-r-lg">
                <p className="text-sm text-green-700 font-medium">{success}</p>
              </div>
            )}

            {/* Step 1: Identify */}
            {step === 'identify' && (
              <form onSubmit={handleIdentify}>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="identifier" className="block text-sm font-semibold text-gray-700 mb-2">
                      Employee Short Name or Email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-4 w-4 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        name="identifier"
                        id="identifier"
                        value={identifyData.identifier}
                        onChange={handleIdentifyChange}
                        className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-sm bg-white placeholder-gray-500 transition-colors duration-200"
                        placeholder="Enter employee short name or email"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 transition-all duration-200 text-sm"
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        <User className="w-3 h-3" />
                        <span>Verify Identity</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Step 2: Verify */}
            {step === 'verify' && (
              <form onSubmit={handleVerify}>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="verification_code" className="block text-sm font-semibold text-gray-700 mb-2">
                      Verification Code
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-4 w-4 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        name="verification_code"
                        id="verification_code"
                        value={verifyData.verification_code}
                        onChange={handleVerifyChange}
                        className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-sm bg-white placeholder-gray-500 transition-colors duration-200 text-center text-2xl font-bold tracking-widest"
                        placeholder="000000"
                        maxLength={6}
                        pattern="[0-9]{6}"
                        required
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-500 text-center">
                      Enter the 6-digit code sent to your email address
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('identify');
                        setError('');
                        setSuccess('');
                        setVerifyData({ verification_code: '' });
                      }}
                      className="flex-1 bg-white border-2 border-gray-300 text-gray-700 py-2.5 rounded-lg font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300/50 transition-all duration-200 text-sm"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 transition-all duration-200 text-sm"
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                          <span>Verifying...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-3 h-3" />
                          <span>Verify Code</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Step 3: Reset */}
            {step === 'reset' && (
              <form onSubmit={handleReset}>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="new_password" className="block text-sm font-semibold text-gray-700 mb-2">
                      New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Lock className="h-4 w-4 text-gray-400" />
                      </div>
                      <input
                        type="password"
                        name="new_password"
                        id="new_password"
                        value={resetData.new_password}
                        onChange={handleResetChange}
                        className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-sm bg-white placeholder-gray-500 transition-colors duration-200"
                        placeholder="Enter new password (min 6 characters)"
                        required
                        minLength={6}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="confirm_password" className="block text-sm font-semibold text-gray-700 mb-2">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Lock className="h-4 w-4 text-gray-400" />
                      </div>
                      <input
                        type="password"
                        name="confirm_password"
                        id="confirm_password"
                        value={resetData.confirm_password}
                        onChange={handleResetChange}
                        className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-sm bg-white placeholder-gray-500 transition-colors duration-200"
                        placeholder="Confirm new password"
                        required
                        minLength={6}
                      />
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('verify');
                        setError('');
                        setSuccess('');
                        setResetData({ new_password: '', confirm_password: '' });
                      }}
                      className="flex-1 bg-white border-2 border-gray-300 text-gray-700 py-2.5 rounded-lg font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300/50 transition-all duration-200 text-sm"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 transition-all duration-200 text-sm"
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                          <span>Resetting...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-3 h-3" />
                          <span>Reset Password</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
