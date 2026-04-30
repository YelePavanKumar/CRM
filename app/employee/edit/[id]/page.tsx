'use client';

import { useEffect, useState, FormEvent, use, ChangeEvent, SyntheticEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, User, Save, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';

type Employee = {
  employee_id: number;
  department_id: number | null;
  employee_number: string;
  employee_first_name: string;
  employee_last_name: string | null;
  employee_short_name: string | null;
  employee_email: string | null;
  employee_dob: string | null;
  employee_contact_number: string | null;
  employee_designation: string | null;
  employee_reporting_to: string | null;
  employee_date_of_reliving: string | null;
  employee_photo: string | File | null;
  employee_digital_signature: string | File | null;
};

const departmentDesignations: Record<number, string[]> = {
  1: ["Manager", "Software Engineer", "Tester", "Developer"],
  2: ["Manager", "HR Manager","HR Executive","Internal Sales Representative","Senior - ISR","Senior Manager - BD"],
  3: ["Manager","Chief Manager - BD", "Business Head","Branch Head", "Sales Manager","Product Engineer","Senior Product Engineer","Sales Executive","Pre-Sales Manager"],
  4: ["Manager", "R&D","Tech Lead","Software Engineer","Senior Engineer","Senior Software Engineer","Associate Manager","Layout Engineer","Project Manager","Director"],
  5: ["CEO","Managing Director"],
  6: ["Manager", "Application Engineer","Associate Director", "Senior Application Engineer","Senior RF Engineer"],
};

export default function EmployeeEditPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const employeeId = resolvedParams.id;
  const router = useRouter();
  const { employee: currentEmployee, loading: sessionLoading } = useEmployeeSession();

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [unauthorizedMessage, setUnauthorizedMessage] = useState<string>('Unauthorized access');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null);
  const [originalPhoto, setOriginalPhoto] = useState<string | null>(null);
  const [originalSignature, setOriginalSignature] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [signatureError, setSignatureError] = useState(false);

  // Check if employee is from HR or Top Management
  useEffect(() => {
    if (!sessionLoading && currentEmployee) {
      if (currentEmployee.department_id === undefined || currentEmployee.department_id === null) {
        return;
      }
     
      const departmentId =
        currentEmployee.department_id !== undefined && currentEmployee.department_id !== null
          ? Number(currentEmployee.department_id)
          : undefined;

      // HR department has department_id = 2, Top Management = 6
      if (departmentId !== 2 && departmentId !== 6) {
        setIsUnauthorized(true);
        setUnauthorizedMessage('Unauthorized access. Only HR and Top Management can edit employees.');
        setCheckingAccess(false);
        return;
      }
     
      setCheckingAccess(false);
    } else if (!sessionLoading && !currentEmployee) {
      router.push('/login');
    }
  }, [currentEmployee, sessionLoading, router]);

  // Fetch departments
  useEffect(() => {
    if (checkingAccess || isUnauthorized || !currentEmployee) {
      return;
    }

    async function fetchDepartments() {
      try {
        const res = await fetch('/api/employee/department_dropdown');
        const data = await res.json();
        setDepartments(data);
      } catch (err) {
        console.error('Error fetching departments:', err);
      }
    }
    fetchDepartments();
  }, [checkingAccess, isUnauthorized, currentEmployee]);

  // Fetch employee details
  useEffect(() => {
    if (checkingAccess || isUnauthorized || !currentEmployee || !employeeId) {
      return;
    }

    async function fetchEmployee() {
      try {
        const res = await fetch(`/api/employee/edit/${employeeId}`);
        
        if (res.status === 401 || res.status === 403) {
          setIsUnauthorized(true);
          try {
            const body = await res.json();
            setUnauthorizedMessage(body?.message || 'Unauthorized access');
          } catch {
            setUnauthorizedMessage('Unauthorized access');
          }
          return;
        }
        
        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`);
        }
        
        const data = await res.json();
        
        if (data.success && data.employee) {
          // Normalize employee data: convert null values to empty strings for string fields
          const normalizedEmployee: Employee = {
            ...data.employee,
            employee_number: data.employee.employee_number || '',
            employee_first_name: data.employee.employee_first_name || '',
            employee_last_name: data.employee.employee_last_name ?? '',
            employee_short_name: data.employee.employee_short_name ?? '',
            employee_email: data.employee.employee_email ?? '',
            employee_dob: data.employee.employee_dob ?? '',
            employee_contact_number: data.employee.employee_contact_number ?? '',
            employee_designation: data.employee.employee_designation ?? '',
            employee_reporting_to: data.employee.employee_reporting_to ?? '',
            employee_date_of_reliving: data.employee.employee_date_of_reliving ?? '',
          };
          
          setEmployee(normalizedEmployee);
          const photoPath = data.employee.employee_photo || null;
          const signaturePath = data.employee.employee_digital_signature || null;
          
          setOriginalPhoto(photoPath);
          setOriginalSignature(signaturePath);
          
          setPhotoPreview(photoPath);
          setSignaturePreview(signaturePath);
        } else {
          setError(data.message || 'Employee not found');
        }
      } catch (err) {
        console.error('Error fetching employee:', err);
        setError('Failed to fetch employee data');
      } finally {
        setLoading(false);
      }
    }
    
    fetchEmployee();
  }, [employeeId, checkingAccess, isUnauthorized, currentEmployee]);

  // Get designations based on selected department
  const designations = employee?.department_id
    ? departmentDesignations[Number(employee.department_id)] || []
    : [];

  // Helper function to format date for input field
  const formatDateForInput = (dateValue: string | Date | null | undefined): string => {
    if (!dateValue) return '';
    
    if (typeof dateValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
      return dateValue;
    }
    
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) return '';
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    return `${year}-${month}-${day}`;
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (!employee) return;
    const { name, value } = e.target;
    
    if (name === "department_id") {
      setEmployee({
        ...employee,
        department_id: value ? Number(value) : null,
        employee_designation: '', // Use empty string instead of null
      });
    } else {
      // For string fields, use empty string instead of null
      const stringFields = [
        'employee_number',
        'employee_first_name',
        'employee_last_name',
        'employee_short_name',
        'employee_email',
        'employee_dob',
        'employee_contact_number',
        'employee_designation',
        'employee_reporting_to',
        'employee_date_of_reliving'
      ];
      
      setEmployee({
        ...employee,
        [name]: stringFields.includes(name) ? (value || '') : value,
      });
    }
  };

  // Handle file changes (photo/signature)
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, files } = e.target;
    if (files && files[0]) {
      const file = files[0];
      const previewUrl = URL.createObjectURL(file);

      if (name === 'employee_photo') {
        setPhotoPreview(previewUrl);
        setPhotoError(false);
      }
      if (name === 'employee_digital_signature') {
        setSignaturePreview(previewUrl);
        setSignatureError(false);
      }

      setEmployee((prev: any) => ({ ...prev, [name]: file }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!employee) return;

    setSaving(true);
    try {
      const formData = new FormData();
      
      formData.append('employee_id', employee.employee_id.toString());
      
      Object.entries(employee).forEach(([key, value]) => {
        if (key === 'employee_photo' || key === 'employee_digital_signature') {
          const fileValue = value as string | File | null;
          if (fileValue instanceof File) {
            formData.append(key, fileValue);
          } else if (typeof fileValue === 'string') {
            formData.append(`old_${key}`, fileValue);
          }
        } else if (value !== undefined && value !== null && key !== 'employee_id' && key !== 'employee_password') {
          formData.append(key, value as any);
        }
      });

      const photoValue = employee.employee_photo as string | File | null;
      if (!(photoValue instanceof File) && originalPhoto) {
        formData.append('old_employee_photo', originalPhoto);
      }
      const signatureValue = employee.employee_digital_signature as string | File | null;
      if (!(signatureValue instanceof File) && originalSignature) {
        formData.append('old_employee_digital_signature', originalSignature);
      }

      const res = await fetch('/api/employee/edit', {
        method: 'PUT',
        body: formData,
      });

      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update employee');
      }

      router.push('/employee/list');
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // Show loading while checking access
  if (sessionLoading || checkingAccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <User className="text-blue-600" size={24} />
            </div>
          </div>
          <p className="mt-6 text-gray-600 font-medium text-lg">Loading employee...</p>
          <p className="mt-2 text-gray-400 text-sm">Please wait</p>
        </div>
      </div>
    );
  }

  // Show unauthorized access message
  if (isUnauthorized) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-xl shadow-lg border border-red-200 p-8">
            <div className="text-center mb-6">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <X className="text-red-600" size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Unauthorized Access</h2>
              <p className="text-red-600 font-medium">{unauthorizedMessage || 'You do not have the required permissions to view this page.'}</p>
            </div>
            <Link 
              href="/" 
              className="block w-full text-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold shadow-md hover:shadow-lg"
            >
              Go to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <User className="text-blue-600" size={24} />
            </div>
          </div>
          <p className="mt-6 text-gray-600 font-medium text-lg">Loading employee...</p>
          <p className="mt-2 text-gray-400 text-sm">Please wait</p>
        </div>
      </div>
    );
  }

  if (error || !employee) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-xl shadow-lg border border-red-200 p-8">
            <div className="text-center mb-6">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <X className="text-red-600" size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Error</h2>
              <p className="text-red-600 font-medium">{error || 'Employee not found.'}</p>
            </div>
            <Link 
              href="/employee/list" 
              className="block w-full text-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold shadow-md hover:shadow-lg"
            >
              ← Back to Employees
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <div className="p-6 max-w-4xl mx-auto mb-6">
        {/* Header with Back Button */}
        <div className="mb-8">
          <Link 
            href="/employee/list" 
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 transition-all duration-200 group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
            <span className="font-medium">Back to Employees</span>
          </Link>
          
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <User className="text-blue-600" size={24} />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Edit Employee</h1>
                <p className="text-sm text-gray-500 mt-1">Employee #{employee.employee_number}</p>
              </div>
            </div>
          </div>
        </div>

        <Card className="border-gray-200 shadow-md">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
            <CardTitle className="text-xl">Employee Details</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Row 1: Department & Employee Number */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Department <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="department_id"
                    value={employee.department_id || ''}
                    onChange={handleChange}
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
                  >
                    <option value="">Select Department</option>
                    {departments.map((dept: any) => (
                      <option key={dept.department_id} value={dept.department_id}>
                        {dept.department_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Employee Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="employee_number"
                    value={employee.employee_number || ''}
                    onChange={handleChange}
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Row 2: First Name & Last Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="employee_first_name"
                    value={employee.employee_first_name || ''}
                    onChange={handleChange}
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Last Name
                  </label>
                  <input
                    type="text"
                    name="employee_last_name"
                    value={employee.employee_last_name || ''}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Row 3: Short Name & Email */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Short Name
                  </label>
                  <input
                    type="text"
                    name="employee_short_name"
                    value={employee.employee_short_name || ''}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    name="employee_email"
                    value={employee.employee_email || ''}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Row 4: Date of Birth & Contact Number */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    name="employee_dob"
                    value={formatDateForInput(employee.employee_dob)}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    name="employee_contact_number"
                    value={employee.employee_contact_number || ''}
                    onChange={handleChange}
                    maxLength={10}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Row 5: Designation & Reporting To */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Designation
                  </label>
                  <select
                    name="employee_designation"
                    value={employee.employee_designation || ''}
                    onChange={handleChange}
                    disabled={designations.length === 0}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
                  >
                    <option value="">Select Designation</option>
                    {designations.map((desig) => (
                      <option key={desig} value={desig}>
                        {desig}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Reporting To
                  </label>
                  <input
                    type="text"
                    name="employee_reporting_to"
                    value={employee.employee_reporting_to || ''}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Row 6: Date of Relieving */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date of Relieving
                  </label>
                  <input
                    type="date"
                    name="employee_date_of_reliving"
                    value={formatDateForInput(employee.employee_date_of_reliving)}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Row 7: Photo and Digital Signature Upload */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Photo
                  </label>
                  <input 
                    type="file" 
                    name="employee_photo" 
                    onChange={handleFileChange}
                    accept="image/*"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                  {photoError ? (
                    <p className="mt-2 text-red-500 text-sm">Photo file not found. Please upload a new one.</p>
                  ) : photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Employee"
                      className="mt-2 w-24 h-24 object-cover rounded-full border"
                      onError={(e: SyntheticEvent<HTMLImageElement, Event>) => {
                        setPhotoError(true);
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <p className="mt-2 text-gray-500 text-sm">No photo uploaded</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Digital Signature
                  </label>
                  <input 
                    type="file" 
                    name="employee_digital_signature" 
                    onChange={handleFileChange}
                    accept="image/*"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                  {signatureError ? (
                    <p className="mt-2 text-red-500 text-sm">Signature file not found. Please upload a new one.</p>
                  ) : signaturePreview ? (
                    <img
                      src={signaturePreview}
                      alt="Signature"
                      className="mt-2 w-40 h-20 object-contain border"
                      onError={(e: SyntheticEvent<HTMLImageElement, Event>) => {
                        setSignatureError(true);
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <p className="mt-2 text-gray-500 text-sm">No signature uploaded</p>
                  )}
                </div>
              </div>

              {/* Submit / Cancel buttons */}
              <div className="flex gap-4 pt-4 border-t border-gray-200 mb-6">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-lg hover:from-blue-700 hover:to-blue-800 disabled:from-blue-400 disabled:to-blue-500 transition-all duration-200 font-semibold shadow-md hover:shadow-lg transform hover:-translate-y-0.5 disabled:transform-none flex items-center justify-center gap-2"
                >
                  <Save size={18} />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => router.push('/employee/list')}
                  className="flex-1 bg-gray-200 text-gray-800 px-6 py-3 rounded-lg hover:bg-gray-300 disabled:bg-gray-100 disabled:text-gray-400 transition-all duration-200 font-semibold flex items-center justify-center gap-2"
                >
                  <X size={18} />
                  Cancel
                </button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
