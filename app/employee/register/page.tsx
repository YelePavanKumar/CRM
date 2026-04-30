'use client';

import { useState, ChangeEvent, FormEvent, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { FaChevronRight, FaCheckCircle, FaExclamationCircle, FaUser, FaUserTag, FaEnvelope, FaPhone, FaIdCard, FaBuilding, FaTag, FaUsers, FaCalendarAlt, FaBriefcase, FaKey, FaImage, FaSignature } from 'react-icons/fa';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

type Department = {
  department_id: number;
  department_name: string;
};

type EmployeeForm = {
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
  employee_password: string;
};

const departmentDesignations: Record<number, string[]> = {
  1: ["Director","Manager", "Software Engineer", "Tester", "Developer"],
  2: ["Manager", "HR Manager","HR Executive","ISR","Senior - ISR","Senior Manager - BD"],
  3: ["Manager","Chief Manager - BD", "Business Head","Branch Head", "Sales Manager","Product Engineer","Senior Product Engineer","Sales Executive","Pre-Sales Manager"],
  4: ["Manager", "R&D","Tech Lead","Software Engineer","Senior Engineer","Senior Software Engineer","Associate Manager","Layout Engineer","Project Manager","Director"],
  5: ["CEO","Managing Director"],
  6: ["Manager", "Application Engineer","Associate Director", "Senior Application Engineer","Senior RF Engineer"],
};

// Breadcrumb Component
const Breadcrumb = () => {
  const pathname = usePathname();

  const breadcrumbItems = [
    { label: 'All', href: '/employee/list' },
  ];

  if (pathname === '/employee/register' || pathname === '/employee/register/') {
    breadcrumbItems.push({ label: 'Form', href: '/employee/register/' });
  }

  return (
    <nav className="flex items-center space-x-2 text-sm text-gray-600">
      {breadcrumbItems.map((item, index) => (
        <div key={index} className="flex items-center">
          {index > 0 && (
            <FaChevronRight className="mx-2 text-gray-400" size={12} />
          )}
          <Link
            href={item.href}
            className="text-blue-600 hover:text-blue-800 transition-colors"
          >
            {item.label}
          </Link>
        </div>
      ))}
    </nav>
  );
};

const initialForm: EmployeeForm = {
  department_id: "",
  employee_number: "",
  employee_first_name: "",
  employee_last_name: "",
  employee_short_name: "",
  employee_email: "",
  employee_dob: "",
  employee_contact_number: "",
  employee_designation: "",
  employee_reporting_to: "",
  employee_password: "",
};

export default function EmployeeRegisterPage() {
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [form, setForm] = useState<EmployeeForm>(initialForm);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [digitalSignatureFile, setDigitalSignatureFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const digitalSignatureInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [unauthorizedMessage, setUnauthorizedMessage] = useState<string>('Unauthorized access');

  // Check if employee is from HR or Top Management
  useEffect(() => {
    if (!sessionLoading && employee) {
      if (employee.department_id === undefined || employee.department_id === null) {
        return;
      }
     
      const departmentId =
        employee.department_id !== undefined && employee.department_id !== null
          ? Number(employee.department_id)
          : undefined;

      // HR department has department_id = 2, Top Management = 5 or 6
      if (departmentId !== 2 && departmentId !== 5 && departmentId !== 6) {
        setIsUnauthorized(true);
        setUnauthorizedMessage('Unauthorized access. Only HR and Top Management can access employee registration.');
        setCheckingAccess(false);
        return;
      }
     
      setCheckingAccess(false);
    } else if (!sessionLoading && !employee) {
      router.push('/login');
    }
  }, [employee, sessionLoading, router]);

  // Fetch departments from database - only after authorization check
  useEffect(() => {
    if (checkingAccess || isUnauthorized || !employee) {
      return;
    }

    const fetchDepartments = async () => {
      try {
        setLoadingDepartments(true);
        const response = await fetch('/api/employee/department_dropdown');
        if (!response.ok) {
          throw new Error('Failed to fetch departments');
        }
        const data = await response.json();
        setDepartments(data);
      } catch (error) {
        console.error('Error fetching departments:', error);
        setError('Failed to load departments. Please refresh the page.');
      } finally {
        setLoadingDepartments(false);
      }
    };

    fetchDepartments();
  }, [checkingAccess, isUnauthorized, employee]);

  const designations = form.department_id
    ? departmentDesignations[Number(form.department_id)] || []
    : [];

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === "department_id") {
      setForm((prev) => ({
        ...prev,
        department_id: value,
        employee_designation: "",
      }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccess("");
    setError("");

    // Validate password match
    if (form.employee_password !== confirmPassword) {
      setError("Passwords do not match. Please try again.");
      setSubmitting(false);
      return;
    }

    // Validate required fields
    if (!form.department_id || !form.employee_number || !form.employee_first_name || 
        !form.employee_last_name || !form.employee_email || !form.employee_contact_number || 
        !form.employee_password) {
      setError("Please fill in all required fields.");
      setSubmitting(false);
      return;
    }

    try {
      const formDataToSend = new FormData();

      // Append all text fields
      Object.entries(form).forEach(([key, value]) => {
        formDataToSend.append(key, value);
      });

      // Append files if selected
      if (digitalSignatureFile) {
        formDataToSend.append("employee_digital_signature", digitalSignatureFile);
      }
      if (photoFile) {
        formDataToSend.append("employee_photo", photoFile);
      }

      const res = await fetch("/api/employee/add", {
        method: "POST",
        body: formDataToSend,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to register employee");
      }

      setSuccess("Employee registered successfully!");
      setForm(initialForm);
      setConfirmPassword("");
      setDigitalSignatureFile(null);
      setPhotoFile(null);
      if (digitalSignatureInputRef.current) {
        digitalSignatureInputRef.current.value = "";
      }
      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }
      setTimeout(() => router.push("/employee/list"), 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  if (sessionLoading || checkingAccess) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (isUnauthorized) {
    return (
      <div className="container max-w-4xl mx-auto px-4 py-6">
        <div className="flex justify-center items-center min-h-[60vh]">
          <div className="text-center max-w-md mx-auto p-6">
            <div className="bg-red-50 border-2 border-red-200 rounded-lg p-8">
              <div className="mb-4">
                <FaExclamationCircle className="h-16 w-16 text-red-600 mx-auto" />
              </div>
              <h2 className="text-2xl font-bold text-red-800 mb-2">Unauthorized Access</h2>
              <p className="text-red-600 mb-6">
                {unauthorizedMessage}
              </p>
              <Button
                onClick={() => router.push('/')}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                Go to Home
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-4xl mx-auto px-4 py-6">
      <Breadcrumb />

      <div className="mt-6 mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          <FaUser className="text-blue-600" />
          Employee Registration
        </h1>
        <p className="text-gray-600">Fill in the details below to register a new employee in the system</p>
      </div>

      {/* Alert Messages */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg flex items-start gap-3 animate-in slide-in-from-top-2 duration-300">
          <FaExclamationCircle className="text-red-500 mt-0.5 flex-shrink-0" />
          <p className="text-red-700 font-medium">{error}</p>
        </div>
      )}
      {success && (
        <div className="mb-6 p-4 bg-green-50 border-l-4 border-green-500 rounded-r-lg flex items-start gap-3 animate-in slide-in-from-top-2 duration-300">
          <FaCheckCircle className="text-green-500 mt-0.5 flex-shrink-0" />
          <p className="text-green-700 font-medium">{success}</p>
        </div>
      )}

      <Card className="shadow-lg border-0 mb-6">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
          <CardTitle className="text-2xl text-gray-800">Employee Information</CardTitle>
          <CardDescription className="text-gray-600">
            Enter the employee details. Fields marked with * are required.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Row 1: First Name & Last Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="employee_first_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaUser className="text-blue-600 text-xs" />
                  First Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="employee_first_name"
                  type="text"
                  name="employee_first_name"
                  value={form.employee_first_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter first name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="employee_last_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaUser className="text-blue-600 text-xs" />
                  Last Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="employee_last_name"
                  type="text"
                  name="employee_last_name"
                  value={form.employee_last_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter last name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 2: Email & Phone */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="employee_email" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaEnvelope className="text-blue-600 text-xs" />
                  Email Address <span className="text-red-500">*</span>
                </label>
                <Input
                  id="employee_email"
                  type="email"
                  name="employee_email"
                  value={form.employee_email}
                  onChange={handleChange}
                  required
                  placeholder="employee@example.com"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="employee_contact_number" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaPhone className="text-blue-600 text-xs" />
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <Input
                  id="employee_contact_number"
                  type="tel"
                  name="employee_contact_number"
                  value={form.employee_contact_number}
                  onChange={handleChange}
                  pattern="[0-9]{10,15}"
                  placeholder="10-15 digits"
                  required
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 3: Department & Designation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="department_id" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaBuilding className="text-blue-600 text-xs" />
                  Department <span className="text-red-500">*</span>
                </label>
                <select
                  id="department_id"
                  name="department_id"
                  value={form.department_id}
                  onChange={handleChange}
                  required
                  disabled={loadingDepartments}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300 disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {loadingDepartments ? "Loading departments..." : "Select Department"}
                  </option>
                  {departments.map((d) => (
                    <option key={d.department_id} value={d.department_id}>
                      {d.department_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="employee_designation" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaBriefcase className="text-blue-600 text-xs" />
                  Designation <span className="text-red-500">*</span>
                </label>
                <select
                  id="employee_designation"
                  name="employee_designation"
                  value={form.employee_designation}
                  onChange={handleChange}
                  required={designations.length > 0}
                  disabled={designations.length === 0}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300 disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="">Select Designation</option>
                  {designations.map((desig) => (
                    <option key={desig} value={desig}>
                      {desig}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 4: Employee Number & Short Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="employee_number" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaIdCard className="text-blue-600 text-xs" />
                  Employee Number <span className="text-red-500">*</span>
                </label>
                <Input
                  id="employee_number"
                  type="text"
                  name="employee_number"
                  value={form.employee_number}
                  onChange={handleChange}
                  required
                  placeholder="Enter employee number"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="employee_short_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaTag className="text-blue-600 text-xs" />
                  Short Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="employee_short_name"
                  type="text"
                  name="employee_short_name"
                  value={form.employee_short_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter short name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 5: Date of Birth & Reporting To */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="employee_dob" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaCalendarAlt className="text-blue-600 text-xs" />
                  Date of Birth
                </label>
                <Input
                  id="employee_dob"
                  type="date"
                  name="employee_dob"
                  value={form.employee_dob}
                  onChange={handleChange}
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="employee_reporting_to" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaUserTag className="text-blue-600 text-xs" />
                  Reporting To
                </label>
                <Input
                  id="employee_reporting_to"
                  type="text"
                  name="employee_reporting_to"
                  value={form.employee_reporting_to}
                  onChange={handleChange}
                  placeholder="Enter reporting manager"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 6: Password & Confirm Password */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="employee_password" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaKey className="text-blue-600 text-xs" />
                  Password <span className="text-red-500">*</span>
                </label>
                <Input
                  id="employee_password"
                  type="password"
                  name="employee_password"
                  value={form.employee_password}
                  onChange={handleChange}
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="confirm_password" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaKey className="text-blue-600 text-xs" />
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <Input
                  id="confirm_password"
                  type="password"
                  name="confirm_password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Confirm password"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 7: File Uploads */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="employee_photo" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaImage className="text-blue-600 text-xs" />
                  Employee Photo
                </label>
                <div>
                  <Input
                    ref={photoInputRef}
                    id="employee_photo"
                    type="file"
                    name="employee_photo"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setPhotoFile(file);
                    }}
                    className="transition-all duration-200 hover:border-blue-300"
                  />
                  {photoFile && (
                    <p className="mt-2 text-xs text-gray-600">{photoFile.name}</p>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="employee_digital_signature" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaSignature className="text-blue-600 text-xs" />
                  Digital Signature
                </label>
                <div>
                  <Input
                    ref={digitalSignatureInputRef}
                    id="employee_digital_signature"
                    type="file"
                    name="employee_digital_signature"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setDigitalSignatureFile(file);
                    }}
                    className="transition-all duration-200 hover:border-blue-300"
                  />
                  {digitalSignatureFile && (
                    <p className="mt-2 text-xs text-gray-600">{digitalSignatureFile.name}</p>
                  )}
                </div>
              </div>
            </div>

            <CardFooter className="px-0 pt-4 pb-0 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => router.push('/employee/list')}
                className="min-w-[100px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || loadingDepartments}
                className="min-w-[100px] bg-blue-600 hover:bg-blue-700 text-white"
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Registering...
                  </span>
                ) : (
                  'Register'
                )}
              </Button>
            </CardFooter>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
