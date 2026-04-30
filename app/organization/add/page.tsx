//app/organization/add/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { FaChevronRight, FaCheckCircle, FaExclamationCircle, FaBuilding, FaMapMarkerAlt, FaCity, FaEnvelope, FaPhone, FaIdCard, FaGlobe, FaCode, FaTag } from 'react-icons/fa';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Branch {
  branch_id: number;
  branch_short_name: string;
  branch_address_line1?: string;
  branch_address_line2?: string;
  branch_city?: string;
  branch_state?: string;
  branch_postal_code?: string;
  branch_country?: string;
  branch_phone?: string;
  branch_email?: string;
  branch_gst_number?: string;
}

// Breadcrumb Component
const Breadcrumb = () => {
  const pathname = usePathname();

  const breadcrumbItems = [
    { label: 'All', href: '/organization/list' },
  ];

  if (pathname === '/organization/add' || pathname === '/organization/add/') {
    breadcrumbItems.push({ label: 'Form', href: '/organization/add/' });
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

export default function AddOrganization() {
  const router = useRouter();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [formData, setFormData] = useState({
    organization_company_name: "",
    branch_id: "",
    branch_short_name: "",
    branch_address_line1: "",
    branch_address_line2: "",
    branch_city: "",
    branch_state: "",
    branch_postal_code: "",
    branch_country: "",
    branch_phone: "",
    branch_email: "",
    branch_gst_number: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    // Fetch all branches
    const fetchBranches = async () => {
      try {
        const res = await fetch("/api/organization/branch/list");
        const data = await res.json();
        setBranches(data.branches || []);
      } catch (err) {
        console.error("Failed to fetch branches", err);
      }
    };
    fetchBranches();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    // If branch_id is changed, populate branch data
    if (name === "branch_id") {
      const selectedBranch = branches.find((b) => b.branch_id === Number(value));
      if (selectedBranch) {
        setFormData({
          ...formData,
          branch_id: value,
          branch_short_name: selectedBranch.branch_short_name || "",
          branch_address_line1: selectedBranch.branch_address_line1 || "",
          branch_address_line2: selectedBranch.branch_address_line2 || "",
          branch_city: selectedBranch.branch_city || "",
          branch_state: selectedBranch.branch_state || "",
          branch_postal_code: selectedBranch.branch_postal_code || "",
          branch_country: selectedBranch.branch_country || "",
          branch_phone: selectedBranch.branch_phone || "",
          branch_email: selectedBranch.branch_email || "",
          branch_gst_number: selectedBranch.branch_gst_number || "",
        });
      } else {
        // If "Select Branch" option chosen
        setFormData({ ...formData, branch_id: "", branch_short_name: "" });
      }
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/organization/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const result = await res.json();
      if (result.success) {
        setSuccess("Organization added successfully!");
        setTimeout(() => router.push("/organization/list"), 1500);
      } else {
        setError(result.error || "Something went wrong");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-6">
      <Breadcrumb />

      <div className="mt-6 mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          <FaBuilding className="text-blue-600" />
          Add Organization
        </h1>
        <p className="text-gray-600">Fill in the details below to add a new organization to the system</p>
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
          <CardTitle className="text-2xl text-gray-800">Organization Information</CardTitle>
          <CardDescription className="text-gray-600">
            Enter the organization details. Fields marked with * are required.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Row 1: Company Name & Branch */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="organization_company_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaBuilding className="text-blue-600 text-xs" />
                  Company Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="organization_company_name"
                  type="text"
                  name="organization_company_name"
                  value={formData.organization_company_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter company name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="branch_id" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaCode className="text-blue-600 text-xs" />
                  Select Branch
                </label>
                <select
                  id="branch_id"
                  name="branch_id"
                  value={formData.branch_id}
                  onChange={handleChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300"
                >
                  <option value="">-- Select Branch --</option>
                  {branches.map((b) => (
                    <option key={b.branch_id} value={b.branch_id}>
                      {b.branch_short_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Branch Short Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="branch_short_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaTag className="text-blue-600 text-xs" />
                  Branch Short Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="branch_short_name"
                  type="text"
                  name="branch_short_name"
                  value={formData.branch_short_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter branch short name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 3: Address Line 1 */}
            <div className="space-y-2">
              <label htmlFor="branch_address_line1" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <FaMapMarkerAlt className="text-blue-600 text-xs" />
                Address Line 1
              </label>
              <Input
                id="branch_address_line1"
                type="text"
                name="branch_address_line1"
                value={formData.branch_address_line1}
                onChange={handleChange}
                placeholder="Enter address line 1"
                className="transition-all duration-200 hover:border-blue-300"
              />
            </div>

            {/* Row 4: Address Line 2 */}
            <div className="space-y-2">
              <label htmlFor="branch_address_line2" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <FaMapMarkerAlt className="text-blue-600 text-xs" />
                Address Line 2
              </label>
              <Input
                id="branch_address_line2"
                type="text"
                name="branch_address_line2"
                value={formData.branch_address_line2}
                onChange={handleChange}
                placeholder="Enter address line 2"
                className="transition-all duration-200 hover:border-blue-300"
              />
            </div>

            {/* Row 5: City & State */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="branch_city" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaCity className="text-blue-600 text-xs" />
                  City
                </label>
                <Input
                  id="branch_city"
                  type="text"
                  name="branch_city"
                  value={formData.branch_city}
                  onChange={handleChange}
                  placeholder="Enter city"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="branch_state" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaMapMarkerAlt className="text-blue-600 text-xs" />
                  State
                </label>
                <Input
                  id="branch_state"
                  type="text"
                  name="branch_state"
                  value={formData.branch_state}
                  onChange={handleChange}
                  placeholder="Enter state"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 6: Postal Code & Country */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="branch_postal_code" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaCode className="text-blue-600 text-xs" />
                  Postal Code
                </label>
                <Input
                  id="branch_postal_code"
                  type="text"
                  name="branch_postal_code"
                  value={formData.branch_postal_code}
                  onChange={handleChange}
                  placeholder="Enter postal code"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="branch_country" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaGlobe className="text-blue-600 text-xs" />
                  Country
                </label>
                <Input
                  id="branch_country"
                  type="text"
                  name="branch_country"
                  value={formData.branch_country}
                  onChange={handleChange}
                  placeholder="Enter country"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 7: Phone & Email */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="branch_phone" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaPhone className="text-blue-600 text-xs" />
                  Phone
                </label>
                <Input
                  id="branch_phone"
                  type="text"
                  name="branch_phone"
                  value={formData.branch_phone}
                  onChange={handleChange}
                  placeholder="Enter phone number"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="branch_email" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaEnvelope className="text-blue-600 text-xs" />
                  Email
                </label>
                <Input
                  id="branch_email"
                  type="email"
                  name="branch_email"
                  value={formData.branch_email}
                  onChange={handleChange}
                  placeholder="Enter email address"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 8: GST Number */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="branch_gst_number" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaIdCard className="text-blue-600 text-xs" />
                  GST Number
                </label>
                <Input
                  id="branch_gst_number"
                  type="text"
                  name="branch_gst_number"
                  value={formData.branch_gst_number}
                  onChange={handleChange}
                  placeholder="Enter GST number"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            <CardFooter className="px-0 pt-4 pb-0 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={() => router.push('/organization/list')}
                className="min-w-[100px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="min-w-[100px] bg-blue-600 hover:bg-blue-700 text-white"
              >
                {loading ? (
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
