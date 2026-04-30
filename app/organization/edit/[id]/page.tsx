"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Building, Save, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

interface EditForm {
  organization_company_name: string;
  branch_id: string;
  branch_short_name: string;
  branch_address_line1: string;
  branch_address_line2: string;
  branch_city: string;
  branch_state: string;
  branch_postal_code: string;
  branch_country: string;
  branch_phone: string;
  branch_email: string;
  branch_gst_number: string;
}

const emptyForm: EditForm = {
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
};

export default function EditOrganizationPage() {
  const params = useParams();
  const router = useRouter();

  const organizationId = useMemo(() => {
    const idParam = params?.id;
    if (typeof idParam === "string") {
      const parsed = Number(idParam);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  }, [params]);

  const [branches, setBranches] = useState<Branch[]>([]);
  const [formData, setFormData] = useState<EditForm>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const loadBranches = async () => {
      try {
        const res = await fetch("/api/organization/branch/list");
        const data = await res.json();
        if (data.success && Array.isArray(data.branches)) {
          setBranches(data.branches);
        }
      } catch (err) {
        console.error("Failed to load branches", err);
      }
    };
    loadBranches();
  }, []);

  useEffect(() => {
    if (!organizationId) {
      setFetchError("Missing organization identifier. Please open this page from the organization list.");
      return;
    }

    const loadOrganization = async () => {
      try {
        const res = await fetch(`/api/organization/edit/${organizationId}`);
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          throw new Error(payload.error || "Failed to fetch organization details");
        }
        const data = await res.json();
        const organization = data.organization;
        const branch = organization.branch;

        setFormData({
          organization_company_name: organization.organization_company_name ?? "",
          branch_id: organization.branch_id ? String(organization.branch_id) : "",
          branch_short_name: branch?.branch_short_name ?? "",
          branch_address_line1: branch?.branch_address_line1 ?? "",
          branch_address_line2: branch?.branch_address_line2 ?? "",
          branch_city: branch?.branch_city ?? "",
          branch_state: branch?.branch_state ?? "",
          branch_postal_code: branch?.branch_postal_code ?? "",
          branch_country: branch?.branch_country ?? "",
          branch_phone: branch?.branch_phone ?? "",
          branch_email: branch?.branch_email ?? "",
          branch_gst_number: branch?.branch_gst_number ?? "",
        });
      } catch (err: any) {
        console.error(err);
        setFetchError(err.message || "Failed to load organization details");
      }
    };

    loadOrganization();
  }, [organizationId]);

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;

    if (name === "branch_id") {
      const selectedBranch = branches.find((branch) => branch.branch_id === Number(value));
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
        setFormData({ ...formData, branch_id: "", branch_short_name: "" });
      }
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!organizationId) return;

    setLoading(true);
    setError(null);

    try {
      const payload = {
        organization_company_name: formData.organization_company_name,
        branch_id: formData.branch_id ? Number(formData.branch_id) : null,
      };

      const res = await fetch(`/api/organization/edit/${organizationId}` , {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || "Something went wrong");
      }

      setSuccess("Organization updated successfully!");
      setTimeout(() => router.push("/organization/list"), 1500);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Unable to update organization");
    } finally {
      setLoading(false);
    }
  };

  if (fetchError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-xl shadow-lg border border-red-200 p-8">
            <div className="text-center mb-6">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <X className="text-red-600" size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Error</h2>
              <p className="text-red-600 font-medium">{fetchError}</p>
            </div>
            <Link 
              href="/organization/list" 
              className="block w-full text-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold shadow-md hover:shadow-lg"
            >
              ← Back to Organizations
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
            href="/organization/list" 
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 transition-all duration-200 group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
            <span className="font-medium">Back to Organizations</span>
          </Link>
          
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Building className="text-blue-600" size={24} />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Edit Organization</h1>
                <p className="text-sm text-gray-500 mt-1">Organization #{organizationId}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Success Message */}
        {success && (
          <div className="mb-6 p-4 bg-green-50 border-l-4 border-green-500 rounded-r-lg flex items-start gap-3 animate-in slide-in-from-top-2 duration-300">
            <svg className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <p className="text-green-700 font-medium">{success}</p>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg flex items-start gap-3 animate-in slide-in-from-top-2 duration-300">
            <svg className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <p className="text-red-700 font-medium">{error}</p>
          </div>
        )}

        <Card className="border-gray-200 shadow-md">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
            <CardTitle className="text-xl">Organization Details</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Row 1: Company Name & Branch */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Company Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="organization_company_name"
                    value={formData.organization_company_name}
                    onChange={handleChange}
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter company name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Branch
                  </label>
                  <select
                    name="branch_id"
                    value={formData.branch_id}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
                  >
                    <option value="">-- Select Branch --</option>
                    {branches.map((branch) => (
                      <option key={branch.branch_id} value={branch.branch_id}>
                        {branch.branch_short_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Branch Short Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Branch Short Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="branch_short_name"
                    value={formData.branch_short_name}
                    onChange={handleChange}
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter branch short name"
                  />
                </div>
              </div>

              {/* Row 3: Address Line 1 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Address Line 1
                </label>
                <input
                  type="text"
                  name="branch_address_line1"
                  value={formData.branch_address_line1}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Enter address line 1"
                />
              </div>

              {/* Row 4: Address Line 2 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Address Line 2
                </label>
                <input
                  type="text"
                  name="branch_address_line2"
                  value={formData.branch_address_line2}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Enter address line 2"
                />
              </div>

              {/* Row 5: City & State */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    City
                  </label>
                  <input
                    type="text"
                    name="branch_city"
                    value={formData.branch_city}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter city"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    State
                  </label>
                  <input
                    type="text"
                    name="branch_state"
                    value={formData.branch_state}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter state"
                  />
                </div>
              </div>

              {/* Row 6: Postal Code & Country */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    name="branch_postal_code"
                    value={formData.branch_postal_code}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter postal code"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Country
                  </label>
                  <input
                    type="text"
                    name="branch_country"
                    value={formData.branch_country}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter country"
                  />
                </div>
              </div>

              {/* Row 7: Phone & Email */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone
                  </label>
                  <input
                    type="text"
                    name="branch_phone"
                    value={formData.branch_phone}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter phone number"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    name="branch_email"
                    value={formData.branch_email}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter email address"
                  />
                </div>
              </div>

              {/* Row 8: GST Number */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    GST Number
                  </label>
                  <input
                    type="text"
                    name="branch_gst_number"
                    value={formData.branch_gst_number}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter GST number"
                  />
                </div>
              </div>

              {/* Submit / Cancel buttons */}
              <div className="flex gap-4 pt-4 border-t border-gray-200 mb-6">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-lg hover:from-blue-700 hover:to-blue-800 disabled:from-blue-400 disabled:to-blue-500 transition-all duration-200 font-semibold shadow-md hover:shadow-lg transform hover:-translate-y-0.5 disabled:transform-none flex items-center justify-center gap-2"
                >
                  <Save size={18} />
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => router.push('/organization/list')}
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
