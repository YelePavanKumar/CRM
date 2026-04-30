'use client';

import { useState, ChangeEvent, FormEvent, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { FaChevronRight, FaCheckCircle, FaExclamationCircle, FaUser, FaUserTag, FaEnvelope, FaPhone, FaMapMarkerAlt, FaGlobe, FaIdCard, FaBuilding, FaTag, FaUsers, FaMapPin } from 'react-icons/fa';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type CustomerForm = {
  customer_name: string;
  customer_short_name: string;
  customer_contact_person: string;
  customer_address: string;
  customer_pin_code: string;
  customer_mail_id: string;
  customer_contact_number: string;
  customer_gst_num: string;
  customer_country: string;
  customer_active: string;
  customer_type: string;
  customer_department?: string; // New field for department
};

// Breadcrumb Component
const Breadcrumb = () => {
  const pathname = usePathname();

  const breadcrumbItems = [
    { label: 'All', href: '/customer/list' },
  ];

  if (pathname === '/customer/add' || pathname === '/customer/add/') {
    breadcrumbItems.push({ label: 'Form', href: '/customer/add/' });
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

const initialForm: CustomerForm = {
  customer_name: "",
  customer_short_name: "",
  customer_contact_person: "",
  customer_address: "",
  customer_pin_code: "",
  customer_mail_id: "",
  customer_contact_number: "",
  customer_gst_num: "",
  customer_country: "",
  customer_active: "1",
  customer_type: "",
  customer_department: "",
};

export default function CustomerFormPage() {
  const router = useRouter();
  const [form, setForm] = useState<CustomerForm>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [loggedInUser, setLoggedInUser] = useState("");

  useEffect(() => {
    // Fetch logged-in user information from sessionStorage
    const fetchUserInfo = () => {
      try {
        const employeeData = sessionStorage.getItem('loggedInEmployee');
        if (employeeData) {
          const employee = JSON.parse(employeeData);
          // Use employee number or email as the identifier
          setLoggedInUser(employee.employee_number || employee.employee_email || 
            `${employee.employee_first_name || ''} ${employee.employee_last_name || ''}`.trim() || "");
        }
      } catch (err) {
        console.error("Failed to fetch user info:", err);
      }
    };

    fetchUserInfo();
    
    // Also listen for session updates
    const handleSessionUpdate = () => {
      fetchUserInfo();
    };
    window.addEventListener('employee-session-updated', handleSessionUpdate);
    
    return () => {
      window.removeEventListener('employee-session-updated', handleSessionUpdate);
    };
  }, []);

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm(prev => {
      const newForm = { ...prev, [name]: value };
      
      // Clear department if customer type is not Academic
      if (name === 'customer_type' && value !== 'A') {
        newForm.customer_department = '';
      }
      
      return newForm;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccess("");
    setError("");

    // Validate required fields before submission
    if (!loggedInUser) {
      setError("User session not found. Please log in again.");
      setSubmitting(false);
      return;
    }

    if (!form.customer_name || !form.customer_mail_id || !form.customer_contact_number || !form.customer_type) {
      setError("Please fill in all required fields: Name, Email, Phone Number, and Customer Type.");
      setSubmitting(false);
      return;
    }

    // Validate department for Academic customers
    if (form.customer_type === 'A' && !form.customer_department) {
      setError("Please select a department for Academic customers.");
      setSubmitting(false);
      return;
    }

    // Validate pin code if provided
    if (form.customer_pin_code && !/^\d{5,10}$/.test(form.customer_pin_code)) {
      setError("Pin Code must be 5 to 10 digits.");
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/customer/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          customer_created_by: loggedInUser,
          customer_modified_by: loggedInUser,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to register customer");
      }

      setSuccess("Customer registered successfully!");
      setForm(initialForm);
      setTimeout(() => router.push("/customer/list"), 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-6">
      <Breadcrumb />

      <div className="mt-6 mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          <FaUser className="text-blue-600" />
          Add Customer
        </h1>
        <p className="text-gray-600">Fill in the details below to add a new customer to the system</p>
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
          <CardTitle className="text-2xl text-gray-800">Customer Information</CardTitle>
          <CardDescription className="text-gray-600">
            Enter the customer details. Fields marked with * are required.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Row 1: Customer Name & Short Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="customer_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaUser className="text-blue-600 text-xs" />
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="customer_name"
                  type="text"
                  name="customer_name"
                  value={form.customer_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter customer name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="customer_short_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaTag className="text-blue-600 text-xs" />
                  Short Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="customer_short_name"
                  type="text"
                  name="customer_short_name"
                  value={form.customer_short_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter short name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 2: Contact Person & Customer Type */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="customer_contact_person" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaUserTag className="text-blue-600 text-xs" />
                  Contact Person
                </label>
                <Input
                  id="customer_contact_person"
                  type="text"
                  name="customer_contact_person"
                  value={form.customer_contact_person}
                  onChange={handleChange}
                  placeholder="Enter contact person name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="customer_type" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaBuilding className="text-blue-600 text-xs" />
                  Customer Type <span className="text-red-500">*</span>
                </label>
                <select
                  id="customer_type"
                  name="customer_type"
                  value={form.customer_type}
                  onChange={handleChange}
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300"
                >
                  <option value="">Select Type</option>
                  <option value="PB">PB (Corporate)</option>
                  <option value="BQ">BQ (Defence)</option>
                  <option value="A">A (Academic)</option>
                </select>
              </div>
            </div>

            {/* Department dropdown only when Academic is selected */}
            {form.customer_type === 'A' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="customer_department" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                    <FaUsers className="text-blue-600 text-xs" />
                    Department <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="customer_department"
                    name="customer_department"
                    value={form.customer_department}
                    onChange={handleChange}
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300"
                  >
                    <option value="">Select Department</option>
                    <option value="EEE">EEE (Electrical & Electronics Engineering)</option>
                    <option value="ECE">ECE (Electronics & Communication Engineering)</option>
                    <option value="CSE">CSE (Computer Science Engineering)</option>
                    <option value="MECH">MECH (Mechanical Engineering)</option>
                  </select>
                </div>
              </div>
            )}

            {/* Row 3: Email & Phone */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="customer_mail_id" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaEnvelope className="text-blue-600 text-xs" />
                  Email Address <span className="text-red-500">*</span>
                </label>
                <Input
                  id="customer_mail_id"
                  type="email"
                  name="customer_mail_id"
                  value={form.customer_mail_id}
                  onChange={handleChange}
                  required
                  placeholder="customer@example.com"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="customer_contact_number" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaPhone className="text-blue-600 text-xs" />
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <Input
                  id="customer_contact_number"
                  type="tel"
                  name="customer_contact_number"
                  value={form.customer_contact_number}
                  onChange={handleChange}
                  pattern="[0-9]{10,15}"
                  placeholder="10-15 digits"
                  required
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 4: Address */}
            <div className="space-y-2">
              <label htmlFor="customer_address" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <FaMapMarkerAlt className="text-blue-600 text-xs" />
                Address <span className="text-red-500">*</span>
              </label>
              <textarea
                id="customer_address"
                name="customer_address"
                value={form.customer_address}
                onChange={handleChange}
                required
                rows={3}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300"
                placeholder="Enter complete address"
              />
            </div>

            {/* Row 5: Country & Pin Code */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="customer_country" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaGlobe className="text-blue-600 text-xs" />
                  Country <span className="text-red-500">*</span>
                </label>
                <Input
                  id="customer_country"
                  type="text"
                  name="customer_country"
                  value={form.customer_country}
                  onChange={handleChange}
                  required
                  placeholder="Enter country"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="customer_pin_code" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaMapPin className="text-blue-600 text-xs" />
                  Pin Code
                </label>
                <Input
                  id="customer_pin_code"
                  type="text"
                  inputMode="numeric"
                  name="customer_pin_code"
                  value={form.customer_pin_code}
                  onChange={handleChange}
                  pattern="[0-9]{5,10}"
                  maxLength={10}
                  placeholder="e.g. 560001"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 6: GST */}
            <div className="space-y-2">
              <label htmlFor="customer_gst_num" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <FaIdCard className="text-blue-600 text-xs" />
                GST Number
              </label>
              <Input
                id="customer_gst_num"
                type="text"
                name="customer_gst_num"
                value={form.customer_gst_num}
                onChange={handleChange}
                placeholder="Enter GST number"
                className="transition-all duration-200 hover:border-blue-300"
              />
            </div>

            {/* Row 7: Customer Status */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <FaUser className="text-blue-600 text-xs" />
                Customer Status
              </label>
              <div className="flex items-center gap-6 mt-2">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="radio"
                    name="customer_active"
                    value="1"
                    checked={form.customer_active === "1"}
                    onChange={() => setForm(prev => ({ ...prev, customer_active: "1" }))}
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500 focus:ring-2"
                  />
                  <span className="text-sm text-gray-700 group-hover:text-blue-600 transition-colors">
                    Active
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="radio"
                    name="customer_active"
                    value="0"
                    checked={form.customer_active === "0"}
                    onChange={() => setForm(prev => ({ ...prev, customer_active: "0" }))}
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500 focus:ring-2"
                  />
                  <span className="text-sm text-gray-700 group-hover:text-blue-600 transition-colors">
                    Inactive
                  </span>
                </label>
              </div>
            </div>

            <CardFooter className="px-0 pt-4 pb-0 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => router.push('/customer/list')}
                className="min-w-[100px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="min-w-[100px] bg-blue-600 hover:bg-blue-700 text-white"
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Submitting...
                  </span>
                ) : (
                  'Submit'
                )}
              </Button>
            </CardFooter>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}