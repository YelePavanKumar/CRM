"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

interface Branch {
  branch_id: number;
  branch_short_name: string;
}

interface Organization {
  organization_id: number;
  organization_company_name: string;
  branch_id: number | "";
}

function EditOrganizationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const organizationIdParam = searchParams.get("organization_id") || searchParams.get("id");

  const [branches, setBranches] = useState<Branch[]>([]);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialFetchError, setInitialFetchError] = useState<string | null>(null);

  const organizationId = useMemo(() => {
    if (!organizationIdParam) return null;
    const parsed = Number(organizationIdParam);
    return Number.isFinite(parsed) ? parsed : null;
  }, [organizationIdParam]);

  useEffect(() => {
    if (!organizationId) {
      setInitialFetchError("Missing organization_id in query string");
      return;
    }

    const loadDetails = async () => {
      try {
        const [orgRes, branchRes] = await Promise.all([
          fetch(`/api/organization/edit?organization_id=${organizationId}`),
          fetch("/api/organization/branch/list"),
        ]);

        if (!orgRes.ok) {
          const payload = await orgRes.json().catch(() => ({}));
          throw new Error(payload.error || "Failed to load organization");
        }
        if (!branchRes.ok) {
          throw new Error("Failed to load branch list");
        }

        const orgData = await orgRes.json();
        const branchData = await branchRes.json();

        setOrganization({
          organization_id: orgData.organization.organization_id,
          organization_company_name: orgData.organization.organization_company_name,
          branch_id: orgData.organization.branch_id || "",
        });
        setBranches(branchData.branches || []);
      } catch (err: any) {
        console.error(err);
        setInitialFetchError(err.message || "Failed to load data");
      }
    };

    loadDetails();
  }, [organizationId]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (!organization) return;

    const { name, value } = event.target;
    if (name === "branch_id") {
      setOrganization({ ...organization, branch_id: value ? Number(value) : "" });
    } else {
      setOrganization({ ...organization, [name]: value });
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!organization) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/organization/edit", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organization_id: organization.organization_id,
          organization_company_name: organization.organization_company_name,
          branch_id: organization.branch_id || null,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.error || "Unable to update organization");
      }

      router.push("/organization/list");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (!organizationId) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4 p-8 text-center">
        <h1 className="text-2xl font-semibold text-red-600">Invalid request</h1>
        <p className="text-muted-foreground">Missing organization identifier. Please open this page from the organization list.</p>
        <button
          className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          onClick={() => router.push("/organization/list")}
        >
          Go back to list
        </button>
      </div>
    );
  }

  if (initialFetchError) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4 p-8 text-center">
        <h1 className="text-2xl font-semibold text-red-600">Unable to load organization</h1>
        <p className="text-muted-foreground">{initialFetchError}</p>
        <button
          className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          onClick={() => router.push("/organization/list")}
        >
          Back to list
        </button>
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-r-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-slate-900">Edit Organization</h1>
        <p className="text-sm text-slate-500">
          Update the organization details and assign the appropriate branch.
        </p>
      </header>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label htmlFor="organization_company_name" className="text-sm font-medium text-slate-700">
            Company Name <span className="text-red-500">*</span>
          </label>
          <input
            id="organization_company_name"
            name="organization_company_name"
            type="text"
            required
            value={organization.organization_company_name}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm shadow-sm transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="branch_id" className="text-sm font-medium text-slate-700">
            Branch
          </label>
          <select
            id="branch_id"
            name="branch_id"
            value={organization.branch_id === "" ? "" : String(organization.branch_id)}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm shadow-sm transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          >
            <option value="">-- Not Assigned --</option>
            {branches.map((branch) => (
              <option key={branch.branch_id} value={branch.branch_id}>
                {branch.branch_short_name}
              </option>
            ))}
          </select>
        </div>

        <footer className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-300 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-r-transparent" />
                Saving…
              </span>
            ) : (
              "Save Changes"
            )}
          </button>

          <button
            type="button"
            onClick={() => router.push("/organization/list")}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Cancel
          </button>
        </footer>
      </form>
    </div>
  );
}

export default function EditOrganizationPage() {
  return (
    <Suspense fallback={
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-r-transparent" />
      </div>
    }>
      <EditOrganizationContent />
    </Suspense>
  );
}
