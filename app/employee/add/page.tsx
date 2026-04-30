"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

type Department = {
  department_id: number;
  department_name: string;
};

const departmentDesignations: Record<number, string[]> = {
  1: ["Director","Manager", "Software Engineer", "Tester", "Developer"],
  2: ["Manager", "HR Manager","HR Executive","ISR","Senior - ISR","Senior Manager - BD"],
  3: ["Manager","Chief Manager - BD", "Business Head","Branch Head", "Sales Manager","Product Engineer","Senior Product Engineer","Sales Executive","Pre-Sales Manager"],
  4: ["Manager", "R&D","Tech Lead","Software Engineer","Senior Engineer","Senior Software Engineer","Associate Manager","Layout Engineer","Project Manager","Director"],
  5: ["CEO","Managing Director"],
  6: ["Manager", "Application Engineer","Associate Director", "Senior Application Engineer","Senior RF Engineer"],
};

export default function EmployeeRegister() {
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [form, setForm] = useState({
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
  });

  const [digitalSignatureFile, setDigitalSignatureFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [confirmPassword, setConfirmPassword] = useState("");
  const digitalSignatureInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Fetch departments from database - accessible to all users
  useEffect(() => {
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
        setErrorMsg('Failed to load departments. Please refresh the page.');
      } finally {
        setLoadingDepartments(false);
      }
    };

    fetchDepartments();
  }, []);

  const designations = form.department_id
    ? departmentDesignations[Number(form.department_id)] || []
    : [];

  const resetForm = () => {
    setForm({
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
    });
    setDigitalSignatureFile(null);
    setPhotoFile(null);
    setConfirmPassword("");
    setErrorMsg("");
    setSuccessMsg("");
  };

  const handleCancel = () => {
    if (window.confirm("Are you sure you want to cancel? All unsaved changes will be lost.")) {
      resetForm();
    }
  };

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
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
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    // Validate password match
    if (form.employee_password !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please try again.");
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

      setSuccessMsg("Employee registered successfully!");
      
      // Reset form fields but keep success message visible
      setForm({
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
      });
      setDigitalSignatureFile(null);
      setPhotoFile(null);
      setConfirmPassword("");
      setErrorMsg("");
      
      // Reset file input elements
      if (digitalSignatureInputRef.current) {
        digitalSignatureInputRef.current.value = "";
      }
      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }
      
      // Clear success message after 8 seconds
      setTimeout(() => {
        setSuccessMsg("");
      }, 8000);
    } catch (error: unknown) {
      if (error instanceof Error) setErrorMsg(error.message);
      else setErrorMsg("An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 flex items-center justify-center p-4 overflow-hidden relative">
      {/* Background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-slate-800/30 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-800/20 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 right-1/4 w-64 h-64 bg-slate-700/20 rounded-full blur-2xl"></div>
      </div>

      <div className="relative w-full max-w-xl">
        {/* Registration card */}
        <div className="bg-white rounded-lg shadow-xl overflow-hidden">
          {/* Header */}
          <div className="p-3 text-center border-b border-gray-100">
            {/* Company Logo */}
            <div className="mb-2">
              <img 
                src="/company_logo.png" 
                alt="Company Logo" 
                className="h-10 w-auto mx-auto object-contain"
                onError={(e) => {
                  // Fallback to a simple text logo if image fails to load
                  e.currentTarget.style.display = 'none';
                  const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                  if (fallback) {
                    fallback.style.display = 'flex';
                  }
                }}
              />
              <div className="hidden h-10 flex items-center justify-center">
                <div className="bg-blue-600 rounded-lg px-3 py-1.5">
                  <span className="text-white font-bold text-base">CRM</span>
                </div>
              </div>
            </div>
            
            <h1 className="text-xl font-bold text-gray-800 mb-1">Employee Registration</h1>
            <p className="text-gray-600 text-xs">Join our team and start your journey</p>
          </div>
          
          {/* Form Content */}
          <form onSubmit={handleSubmit} className="px-3 pb-3">
            {errorMsg && (
              <div className="bg-red-50 border-l-4 border-red-500 p-2 mb-2 rounded-r-lg">
                <p className="text-xs text-red-700 font-medium">{errorMsg}</p>
              </div>
            )}
            
            {successMsg && (
              <div className="bg-green-50 border-l-4 border-green-500 p-2 mb-2 rounded-r-lg">
                <p className="text-xs text-green-700 font-medium">{successMsg}</p>
              </div>
            )}

            <div className="space-y-2">
              {/* Form Fields in Two Columns */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {/* First Name */}
                <div>
                  <label htmlFor="employee_first_name" className="block text-xs font-semibold text-gray-700 mb-1">
                    First Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      name="employee_first_name"
                      id="employee_first_name"
                      value={form.employee_first_name}
                      onChange={handleChange}
                      required
                      placeholder="Enter first name"
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Last Name */}
                <div>
                  <label htmlFor="employee_last_name" className="block text-xs font-semibold text-gray-700 mb-1">
                    Last Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      name="employee_last_name"
                      id="employee_last_name"
                      value={form.employee_last_name}
                      onChange={handleChange}
                      required
                      placeholder="Enter last name"
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label htmlFor="employee_email" className="block text-xs font-semibold text-gray-700 mb-1">
                    Email Address *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <input
                      type="email"
                      name="employee_email"
                      id="employee_email"
                      value={form.employee_email}
                      onChange={handleChange}
                      required
                      placeholder="Enter email address"
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Phone */}
                <div>
                  <label htmlFor="employee_contact_number" className="block text-xs font-semibold text-gray-700 mb-1">
                    Phone Number *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                    </div>
                    <input
                      type="tel"
                      name="employee_contact_number"
                      id="employee_contact_number"
                      value={form.employee_contact_number}
                      onChange={handleChange}
                      pattern="[0-9]{10}"
                      placeholder="10 digits"
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Department */}
                <div>
                  <label htmlFor="department_id" className="block text-xs font-semibold text-gray-700 mb-1">
                    Department *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </div>
                    <select
                      name="department_id"
                      id="department_id"
                      value={form.department_id}
                      onChange={handleChange}
                      required
                      disabled={loadingDepartments}
                      className="block w-full pl-7 pr-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors duration-200"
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
                </div>

                {/* Designation */}
                <div>
                  <label htmlFor="employee_designation" className="block text-xs font-semibold text-gray-700 mb-1">
                    Designation *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2-2v2m8 0V6a2 2 0 012 2v6a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2V6" />
                      </svg>
                    </div>
                    <select
                      name="employee_designation"
                      id="employee_designation"
                      value={form.employee_designation || ""}
                      onChange={handleChange}
                      required={designations.length > 0}
                      disabled={designations.length === 0}
                      className="block w-full pl-7 pr-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors duration-200"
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

                {/* Employee Number */}
                <div>
                  <label htmlFor="employee_number" className="block text-xs font-semibold text-gray-700 mb-1">
                    Employee Number *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      name="employee_number"
                      id="employee_number"
                      value={form.employee_number}
                      onChange={handleChange}
                      required
                      placeholder="Enter employee number"
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Short Name */}
                <div>
                  <label htmlFor="employee_short_name" className="block text-xs font-semibold text-gray-700 mb-1">
                    Short Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      name="employee_short_name"
                      id="employee_short_name"
                      value={form.employee_short_name}
                      onChange={handleChange}
                      required
                      placeholder="Enter short name"
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>

            </div>

              {/* Additional Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {/* Date of Birth */}
                <div>
                  <label htmlFor="employee_dob" className="block text-xs font-semibold text-gray-700 mb-1">
                    Date of Birth
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <input
                      type="date"
                      name="employee_dob"
                      id="employee_dob"
                      value={form.employee_dob}
                      onChange={handleChange}
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Reporting To */}
                <div>
                  <label htmlFor="employee_reporting_to" className="block text-xs font-semibold text-gray-700 mb-1">
                    Reporting To
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      name="employee_reporting_to"
                      id="employee_reporting_to"
                      value={form.employee_reporting_to}
                      onChange={handleChange}
                      placeholder="Enter reporting manager"
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label htmlFor="employee_password" className="block text-xs font-semibold text-gray-700 mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      type="password"
                      name="employee_password"
                      id="employee_password"
                      value={form.employee_password}
                      onChange={handleChange}
                      required
                      placeholder="Enter password"
                      minLength={6}
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label htmlFor="confirm_password" className="block text-xs font-semibold text-gray-700 mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                      <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      type="password"
                      name="confirm_password"
                      id="confirm_password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      placeholder="Confirm password"
                      minLength={6}
                      className="block w-full pl-7 pr-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white placeholder-gray-500 transition-colors duration-200"
                    />
                  </div>
                </div>
              </div>

              {/* File Upload Section */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-gray-700">File Uploads</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {/* Employee Photo */}
                  <div>
                    <label htmlFor="employee_photo" className="block text-xs font-semibold text-gray-700 mb-1">
                      Employee Photo
                    </label>
                    <input
                      ref={photoInputRef}
                      type="file"
                      name="employee_photo"
                      id="employee_photo"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setPhotoFile(file);
                      }}
                      className="block w-full px-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white file:mr-3 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 transition-colors duration-200"
                    />
                    {photoFile && (
                      <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded flex items-center gap-2">
                        <svg className="w-3 h-3 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-xs text-green-700 font-medium">{photoFile.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Digital Signature */}
                  <div>
                    <label htmlFor="employee_digital_signature" className="block text-xs font-semibold text-gray-700 mb-1">
                      Digital Signature
                    </label>
                    <input
                      ref={digitalSignatureInputRef}
                      type="file"
                      name="employee_digital_signature"
                      id="employee_digital_signature"
                      accept="image/*,application/pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setDigitalSignatureFile(file);
                      }}
                      className="block w-full px-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 text-xs bg-white file:mr-3 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 transition-colors duration-200"
                    />
                    {digitalSignatureFile && (
                      <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded flex items-center gap-2">
                        <svg className="w-3 h-3 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-xs text-green-700 font-medium">{digitalSignatureFile.name}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => window.location.href = "/login"}
                    className="flex-1 bg-white border-2 border-blue-600 text-blue-600 py-1.5 rounded-md font-medium hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all duration-200 text-xs"
                >
                  Login
                </button>
                <button
                  type="submit"
                  disabled={submitting || loadingDepartments}
                  className="flex-1 bg-blue-600 text-white py-1.5 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 transition-all duration-200 text-xs"
                >
                  {submitting ? (
                    <>
                      <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                      <span>Registering...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018  menuM3 20a6 6 0 0112 0v1H3v-1z" />
                      </svg>
                      <span>Register</span>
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