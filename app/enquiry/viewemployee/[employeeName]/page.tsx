//app/enquiry/viewemployee/[employeeName]/page.tsx
import React from "react";
import { notFound } from "next/navigation";

interface Props {
  params: Promise<{ employeeName: string }>; // ✅ Make params async
}

// Fetch employee data from API
async function getEmployee(employeeName: string) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const res = await fetch(
    `${baseUrl}/api/enquiry/viewemployee/${encodeURIComponent(employeeName)}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );
console.log("Fetch response status:", res.status);
  if (!res.ok) {
    return null;
  }

  return res.json();
}

export default async function EmployeeViewPage({ params }: Props) {
  // ✅ Await params here
  const { employeeName } = await params;

  const data = await getEmployee(employeeName);

  if (!data || !data.employee) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <h2 className="text-lg font-semibold text-red-800 mb-2">
            Employee Not Found
          </h2>
          <p className="text-red-600">
            The employee "{decodeURIComponent(employeeName)}" could not be found
            in the system.
          </p>
        </div>
      </div>
    );
  }

  const { employee, assignments } = data;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold text-gray-800 mb-4">
        Employee Details
      </h1>

      <div className="bg-white shadow rounded-lg p-6 space-y-4">
        <p>
          <strong>Employee Name:</strong> {employee.employee_first_name}{" "}
          {employee.employee_last_name}
        </p>
        <p>
          <strong>Employee Number:</strong> {employee.employee_number}
        </p>
        <p>
          <strong>Department:</strong> {employee.department_name}
        </p>
        <p>
          <strong>Designation:</strong> {employee.employee_designation}
        </p>
        <p>
          <strong>Email:</strong> {employee.employee_email}
        </p>
        <p>
          <strong>Contact:</strong> {employee.employee_contact_number}
        </p>
      </div>

      {assignments && assignments.length > 0 && (
        <div className="mt-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-3">
            Assigned Enquiries
          </h2>
          <ul className="list-disc pl-5 space-y-1">
            {assignments.map((enquiry: any) => (
              <li key={enquiry.crm_enquiry_id}>
                {enquiry.crm_enquiry_number} — {enquiry.crm_opportunity_name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
