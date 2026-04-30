'use client';

import { useEffect, useMemo, useState } from 'react';
import { useEmployeeSession } from '../hooks/useEmployeeSession';
import { useRouter } from 'next/navigation';

interface Department {
  department_id: number;
  department_name: string;
}

interface EmployeeForm {
  employee_id: number | null;
  department_id: string;
  employee_number: string;
  employee_first_name: string;
  employee_last_name: string;
  employee_short_name: string;
  employee_email: string;
  employee_dob: string;
  employee_contact_number: string;
  employee_designation: string;
  employee_reporting_to: string;
  employee_date_of_reliving: string;
  employee_photo: string;
  employee_digital_signature: string;
}

const emptyForm: EmployeeForm = {
  employee_id: null,
  department_id: '',
  employee_number: '',
  employee_first_name: '',
  employee_last_name: '',
  employee_short_name: '',
  employee_email: '',
  employee_dob: '',
  employee_contact_number: '',
  employee_designation: '',
  employee_reporting_to: '',
  employee_date_of_reliving: '',
  employee_photo: '',
  employee_digital_signature: '',
};

const departmentDesignations: Record<number, string[]> = {
  1: ["Manager", "Software Engineer", "Tester", "Developer"],
  2: ["Manager", "HR Manager","HR Executive","Internal Sales Representative","Senior - ISR","Senior Manager - BD"],
  3: ["Manager","Chief Manager - BD", "Business Head","Branch Head", "Sales Manager","Product Engineer","Senior Product Engineer","Sales Executive","Pre-Sales Manager"],
  4: ["Manager", "R&D","Tech Lead","Software Engineer","Senior Engineer","Senior Software Engineer","Associate Manager","Layout Engineer","Project Manager","Director"],
  5: ["CEO","Managing Director"],
  6: ["Manager", "Application Engineer","Associate Director", "Senior Application Engineer","Senior RF Engineer"],
};

const normalizeDateForInput = (value: string) => {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = value.split(/[\/\-]/);
  if (parts.length === 3) {
    const [first, second, third] = parts;
    if (third.length === 4) {
      const dayFirst = Number(first) > 12;
      if (dayFirst) {
        return `${third}-${second.padStart(2, '0')}-${first.padStart(2, '0')}`;
      }
      return `${third}-${first.padStart(2, '0')}-${second.padStart(2, '0')}`;
    }
  }
  const date = new Date(value);
  if (!isNaN(date.getTime())) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
};

const SettingsPage = () => {
  const { employee, loading } = useEmployeeSession();
  const router = useRouter();
  const [form, setForm] = useState<EmployeeForm>(emptyForm);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [signaturePreview, setSignaturePreview] = useState<string>('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);

  useEffect(() => {
    if (!loading && !employee) {
      router.push('/login');
    }
  }, [employee, loading, router]);

  useEffect(() => {
    const loadDepartments = async () => {
      try {
        const res = await fetch('/api/employee/department_dropdown');
        if (!res.ok) throw new Error('Failed to fetch departments');
        const data = await res.json();
        setDepartments(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Department load error:', error);
        setDepartments([]);
      }
    };
    loadDepartments();
  }, []);

  useEffect(() => {
    const loadEmployee = async (identifier: { number?: string; id?: number }) => {
      setIsFetching(true);
      try {
        const params = new URLSearchParams();
        if (identifier.number) {
          params.append('employee_number', identifier.number);
        } else if (identifier.id) {
          params.append('employee_id', String(identifier.id));
        } else {
          throw new Error('Missing employee identifier');
        }

        const res = await fetch(`/api/settings?${params.toString()}`);
        const data = await res.json();

        if (!res.ok || !data.success || !data.employee) {
          throw new Error(data.message || 'Unable to load employee details');
        }

        const sanitize = (value: any) => {
          if (value === null || value === undefined) return '';
          const str = String(value).trim();
          if (!str || str.toLowerCase() === 'null' || str.toLowerCase() === 'undefined') return '';

          // Normalize stored filesystem paths to public URLs
          const normalized = str.replace(/\\/g, '/');
          const uploadsIndex = normalized.lastIndexOf('/uploads/');
          if (uploadsIndex !== -1) {
            return normalized.slice(uploadsIndex);
          }
          const publicUploadsIndex = normalized.lastIndexOf('/public/uploads/');
          if (publicUploadsIndex !== -1) {
            return normalized.slice(publicUploadsIndex + '/public'.length);
          }

          // Ignore fake browser paths
          if (normalized.toLowerCase().includes('fakepath')) {
            return '';
          }

          return normalized;
        };

        const updatedForm: EmployeeForm = {
          employee_id: data.employee.employee_id ?? null,
          department_id: data.employee.department_id ? String(data.employee.department_id) : '',
          employee_number: data.employee.employee_number ?? '',
          employee_first_name: data.employee.employee_first_name ?? '',
          employee_last_name: data.employee.employee_last_name ?? '',
          employee_short_name: data.employee.employee_short_name ?? '',
          employee_email: data.employee.employee_email ?? '',
          employee_dob: normalizeDateForInput(data.employee.employee_dob ?? ''),
          employee_contact_number: data.employee.employee_contact_number ?? '',
          employee_designation: data.employee.employee_designation ?? '',
          employee_reporting_to: data.employee.employee_reporting_to ?? '',
          employee_date_of_reliving: normalizeDateForInput(data.employee.employee_date_of_reliving ?? ''),
          employee_photo: sanitize(data.employee.employee_photo),
          employee_digital_signature: sanitize(data.employee.employee_digital_signature),
        };

        setForm(updatedForm);
        setPhotoPreview(updatedForm.employee_photo ? resolveAssetSrc(updatedForm.employee_photo) : '');
        setSignaturePreview(updatedForm.employee_digital_signature ? resolveAssetSrc(updatedForm.employee_digital_signature) : '');
        setPhotoFile(null);
        setSignatureFile(null);
        setStatusMessage(null);
        setIsSuccess(false);
      } catch (error) {
        console.error('Employee fetch error:', error);
        setStatusMessage(error instanceof Error ? error.message : 'Failed to load employee details');
        setIsSuccess(false);
      } finally {
        setIsFetching(false);
      }
    };

    if (employee?.employee_number) {
      loadEmployee({ number: employee.employee_number });
    } else if (employee?.employee_id) {
      loadEmployee({ id: employee.employee_id });
    } else {
      try {
        if (typeof window !== 'undefined') {
          const stored = sessionStorage.getItem('loggedInEmployee');
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed?.employee_number) {
              loadEmployee({ number: parsed.employee_number });
            } else if (parsed?.employee_id) {
              loadEmployee({ id: parsed.employee_id });
            }
          }
        }
      } catch (err) {
        console.error('Unable to read employee from session storage:', err);
      }
    }
  }, [employee?.employee_number, employee?.employee_id]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.employee_id) {
      setStatusMessage('Unable to update employee: missing identifier');
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);
    setIsSuccess(false);

    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, String(value));
        }
      });

      if (photoFile) {
        formData.append('employee_photo_file', photoFile);
      }

      if (signatureFile) {
        formData.append('employee_digital_signature_file', signatureFile);
      }

      const res = await fetch('/api/settings', {
        method: 'PUT',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update employee');
      }

      setStatusMessage('Employee updated successfully');
      setIsSuccess(true);

      if ('employee_photo' in data) {
        setForm((prev) => ({ ...prev, employee_photo: data.employee_photo || '' }));
        setPhotoPreview(resolveAssetSrc(data.employee_photo || ''));
        setPhotoFile(null);
      }

      if ('employee_digital_signature' in data) {
        setForm((prev) => ({ ...prev, employee_digital_signature: data.employee_digital_signature || '' }));
        setSignaturePreview(resolveAssetSrc(data.employee_digital_signature || ''));
        setSignatureFile(null);
      }
    } catch (error) {
      console.error('Save error:', error);
      setStatusMessage(error instanceof Error ? error.message : 'Failed to update employee');
      setIsSuccess(false);
    } finally {
      setIsSaving(false);
    }
  };

  const designationOptions = useMemo(() => {
    if (!form.department_id) return [];
    return departmentDesignations[Number(form.department_id)] || [];
  }, [form.department_id]);

  const resolveAssetSrc = (value: string) => {
    if (!value) return '';
    const normalized = value.replace(/\\/g, '/');
    if (normalized.startsWith('data:image/')) return normalized;
    if (normalized.startsWith('http')) return normalized;
    const publicUploadsIndex = normalized.lastIndexOf('/public/uploads/');
    if (publicUploadsIndex !== -1) {
      const segment = normalized.slice(publicUploadsIndex + '/public'.length);
      return segment.startsWith('/') ? segment : `/${segment}`;
    }
    const uploadsIndex = normalized.lastIndexOf('/uploads/');
    const pathSegment = uploadsIndex !== -1 ? normalized.slice(uploadsIndex) : normalized;
    if (pathSegment.startsWith('/')) return pathSegment;
    return `/${pathSegment.replace(/^\/\/?/, '')}`;
  };

  const handleImageSelect = (
    event: React.ChangeEvent<HTMLInputElement>,
    type: 'photo' | 'signature'
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setStatusMessage(null);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (type === 'photo') {
          setPhotoPreview(reader.result);
          setPhotoFile(file);
        } else {
          setSignaturePreview(reader.result);
          setSignatureFile(file);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  if (loading || !employee) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-gray-500">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-gray-50">
      <h1 className="text-2xl font-semibold text-gray-900 mb-1">Employee Profile</h1>
      <p className="text-sm text-gray-600 mb-3">Update your personal and professional details.</p>

      {statusMessage && (
        <div className={`mb-3 rounded-md border px-4 py-3 text-sm font-medium ${
          isSuccess 
            ? 'border-green-500 bg-green-100 text-green-800' 
            : 'border-red-500 bg-red-100 text-red-800'
        }`}>
          {statusMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Employee Number</label>
              <input
                name="employee_number"
                value={form.employee_number}
                onChange={handleChange}
                disabled
                className="w-full rounded border border-gray-200 bg-gray-100 px-3 py-2 text-sm cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">First Name</label>
              <input
                name="employee_first_name"
                value={form.employee_first_name}
                onChange={handleChange}
                required
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Last Name</label>
              <input
                name="employee_last_name"
                value={form.employee_last_name}
                onChange={handleChange}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Short Name</label>
              <input
                name="employee_short_name"
                value={form.employee_short_name}
                onChange={handleChange}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date of Birth</label>
              <input
                type="date"
                name="employee_dob"
                value={form.employee_dob}
                onChange={handleChange}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Contact Number</label>
              <input
                name="employee_contact_number"
                value={form.employee_contact_number}
                onChange={handleChange}
                maxLength={10}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
              <input
                type="email"
                name="employee_email"
                value={form.employee_email}
                onChange={handleChange}
                required
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Department</label>
              <select
                name="department_id"
                value={form.department_id}
                onChange={handleChange}
                disabled={isFetching}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              >
                <option value="">Select Department</option>
                {departments.map((dept) => (
                  <option key={dept.department_id} value={dept.department_id}>
                    {dept.department_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Designation</label>
              <select
                name="employee_designation"
                value={form.employee_designation}
                onChange={handleChange}
                disabled={!form.department_id}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              >
                <option value="">Select designation</option>
                {designationOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Reporting To</label>
              <input
                name="employee_reporting_to"
                value={form.employee_reporting_to}
                onChange={handleChange}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date of Relieving</label>
              <input
                type="date"
                name="employee_date_of_reliving"
                value={form.employee_date_of_reliving}
                onChange={handleChange}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700">Photo</label>
              <input
                id="employee-photo-input"
                type="file"
                accept="image/*"
                onChange={(e) => handleImageSelect(e, 'photo')}
                className="block w-full rounded border border-gray-300 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              {photoPreview ? (
                <div className="h-20 w-20 overflow-hidden rounded border bg-gray-50">
                  <img
                    src={photoPreview}
                    alt="Employee photo preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : form.employee_photo ? (
                <div className="h-20 w-20 overflow-hidden rounded border bg-gray-50">
                  <img
                    src={resolveAssetSrc(form.employee_photo)}
                    alt="Employee photo preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <span className="text-xs text-gray-500">No photo selected</span>
              )}
            </div>
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700">Digital Signature</label>
              <input
                id="employee-signature-input"
                type="file"
                accept="image/*"
                onChange={(e) => handleImageSelect(e, 'signature')}
                className="block w-full rounded border border-gray-300 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              {signaturePreview ? (
                <div className="h-16 overflow-hidden rounded border bg-white">
                  <img
                    src={signaturePreview}
                    alt="Digital signature preview"
                    className="max-h-full w-full object-contain p-1"
                  />
                </div>
              ) : form.employee_digital_signature ? (
                <div className="h-16 overflow-hidden rounded border bg-white">
                  <img
                    src={resolveAssetSrc(form.employee_digital_signature)}
                    alt="Digital signature preview"
                    className="max-h-full w-full object-contain p-1"
                  />
                </div>
              ) : (
                <span className="text-xs text-gray-500">No signature selected</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
        <button
            type="button"
            onClick={() => router.push('/')}
            className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Cancel
          </button>          
          <button
            type="submit"
            disabled={isSaving || isFetching || !form.employee_id}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default SettingsPage;