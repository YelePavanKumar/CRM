'use client';

import { useEffect, useState, useMemo } from "react";
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  ArrowUpDown,
  AlertCircle,
  Download,
  FileText,
  Printer,
  User,
  Mail,
  Briefcase,
  Building2
} from "lucide-react";
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

type Employee = {
  employee_number: string;
  employee_first_name: string;
  employee_last_name: string;
  employee_email: string;
  employee_designation: string;
  department_name: string;
};

export default function EmployeeList() {
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const router = useRouter();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [sortBy, setSortBy] = useState('employee_number');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [unauthorizedMessage, setUnauthorizedMessage] = useState<string>('Unauthorized access');

  // Check if employee is from HR or Top Management
  useEffect(() => {
    if (!sessionLoading && employee) {
      // Wait for department_id to be loaded before checking
      if (employee.department_id === undefined || employee.department_id === null) {
        // Department not loaded yet, keep checking
        return;
      }
     
      const departmentId =
        employee.department_id !== undefined && employee.department_id !== null
          ? Number(employee.department_id)
          : undefined;

      // HR department has department_id = 2, Top Management = 5 or 6
      if (departmentId !== 2 && departmentId !== 5 && departmentId !== 6) {
        // Not HR or Top Management, show unauthorized message
        setIsUnauthorized(true);
        setUnauthorizedMessage('Unauthorized access. Only HR and Top Management can access employee management.');
        setCheckingAccess(false);
        return;
      }
     
      // Employee is from HR or Top Management, allow access
      setCheckingAccess(false);
    } else if (!sessionLoading && !employee) {
      router.push('/login');
    }
  }, [employee, sessionLoading, router]);

  // Fetch Employees
  useEffect(() => {
    if (checkingAccess || isUnauthorized || !employee) {
      return;
    }

    async function fetchEmployees() {
      try {
        setLoading(true);
        const res = await fetch("/api/employee/list");
        
        if (res.status === 401 || res.status === 403) {
          setIsUnauthorized(true);
          try {
            const body = await res.json();
            setUnauthorizedMessage(body?.message || 'Unauthorized access');
          } catch {
            setUnauthorizedMessage('Unauthorized access');
          }
          setLoading(false);
          return;
        }

        if (!res.ok) throw new Error("Failed to fetch employees");
        const data = await res.json();
        setEmployees(data.employees || []);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }
    fetchEmployees();
  }, [refresh, checkingAccess, isUnauthorized, employee]);

  useEffect(() => {
    setSearchInput(searchTerm);
    setCurrentPage(1);
  }, [searchTerm]);

  // Sorting and filtering
  const sortedAndFilteredEmployees = useMemo(() => {
    let filtered = employees;

    // Apply search filter
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = employees.filter(emp =>
        Object.values(emp).some(value =>
          value?.toString().toLowerCase().includes(lower)
        )
      );
    }

    // Apply sorting
    const sorted = [...filtered].sort((a, b) => {
      const aValue = a[sortBy as keyof Employee];
      const bValue = b[sortBy as keyof Employee];

      if (aValue === null || aValue === undefined) return 1;
      if (bValue === null || bValue === undefined) return -1;

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortOrder === 'asc' ? aValue - bValue : bValue - aValue;
      }

      const aStr = String(aValue).toLowerCase();
      const bStr = String(bValue).toLowerCase();

      if (sortOrder === 'asc') {
        return aStr.localeCompare(bStr);
      } else {
        return bStr.localeCompare(aStr);
      }
    });

    return sorted;
  }, [employees, searchTerm, sortBy, sortOrder]);

  // Pagination
  const totalRecords = sortedAndFilteredEmployees.length;
  const totalPages = Math.ceil(totalRecords / itemsPerPage);
  const paginatedEmployees = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedAndFilteredEmployees.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedAndFilteredEmployees, currentPage, itemsPerPage]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const renderSortIndicator = (field: string) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="w-3 h-3 ml-1 text-gray-300 group-hover:text-gray-400" />;
    }
    return (
      <span className="ml-1 text-gray-500">
        {sortOrder === 'asc' ? '▲' : '▼'}
      </span>
    );
  };

  // Delete handler
  const handleDelete = async (empNo: string) => {
    if (!confirm("Are you sure you want to delete this employee?")) return;
    try {
      const res = await fetch(`/api/employee/delete?employee_number=${empNo}`, {
        method: "DELETE",
      });
      const result = await res.json();
      if (!res.ok) {
        alert(result.message || "Failed to delete employee");
        return;
      }
      alert("Employee deleted successfully!");
      setRefresh(!refresh);
    } catch (err) {
      alert((err as Error).message);
    }
  };

  // Excel Export
  const handleExportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(sortedAndFilteredEmployees);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Employees");
    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });
    const data = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(data, `employees_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // PDF Export
  const handleExportPDF = () => {
    const doc = new jsPDF();
    const columns = [
      "Number",
      "First Name",
      "Last Name",
      "Email",
      "Designation",
      "Department",
    ];
    const rows = sortedAndFilteredEmployees.map((emp) => [
      emp.employee_number || '',
      emp.employee_first_name || '',
      emp.employee_last_name || '',
      emp.employee_email || '',
      emp.employee_designation || '',
      emp.department_name || '',
    ]);

    autoTable(doc, {
      startY: 30,
      head: [columns],
      body: rows,
      styles: {
        fontSize: 7,
        cellPadding: 2
      },
      headStyles: {
        fillColor: [59, 130, 246],
        textColor: 255,
        fontStyle: 'bold' as const
      },
      alternateRowStyles: {
        fillColor: [249, 250, 251]
      },
      margin: { top: 30, left: 5, right: 5 },
      tableWidth: 'wrap'
    });

    doc.save(`employees_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // Print
  const handlePrint = () => {
    const printContent = document.getElementById('print-table')?.innerHTML;
    const printWindow = window.open('', '_blank');
    if (printWindow && printContent) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Employees Report</title>
            <style>
              @media print {
                @page {
                  margin: 1cm;
                  size: A4 landscape;
                }
              }
              body {
                font-family: Arial, sans-serif;
                margin: 20px;
                font-size: 11px;
              }
              h1 {
                font-size: 24px;
                font-weight: bold;
                margin-bottom: 10px;
                text-align: center;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                font-size: 10px;
                margin-top: 10px;
              }
              th, td {
                border: 1px solid #ccc;
                padding: 6px 8px;
                text-align: left;
              }
              th {
                background-color: #3b82f6;
                color: white;
                font-weight: bold;
              }
              tr:nth-child(even) td {
                background-color: #f9fafb;
              }
            </style>
          </head>
          <body>
            ${printContent}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 250);
    }
  };

  // Show loading while checking access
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

  // Show unauthorized access message
  if (isUnauthorized) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="bg-red-50 border-2 border-red-200 rounded-lg p-8">
            <div className="mb-4">
              <svg
                className="h-16 w-16 text-red-600 mx-auto"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="1.5"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Unauthorized Access</h2>
            <p className="text-red-600 mb-6">
              {unauthorizedMessage || 'You do not have the required permissions to view this page.'}
            </p>
            <button
              onClick={() => router.push('/')}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition-colors"
            >
              Go to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading employees...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">
      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Employees</h1>
          </div>
          <button
            onClick={() => router.push('/employee/register')}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Employee</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>

        {/* Search and Records Info */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4 mt-4">
          <div className="flex flex-col gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search..."
                className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearchTerm(searchInput.trim());
                  }
                }}
              />
            </div>
            <div className="text-xs sm:text-sm text-gray-600">
              Showing {totalRecords > 0 ? (((currentPage - 1) * itemsPerPage) + 1) : 0} to{' '}
              {Math.min(currentPage * itemsPerPage, totalRecords)} of{' '}
              {totalRecords} records
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs sm:text-sm w-full sm:w-auto">
            <span className="text-gray-600 whitespace-nowrap">Rows per page</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm flex-1 sm:flex-none"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>

      {/* Export Buttons */}
      <div className="mb-4 sm:mb-6 flex justify-end gap-1">
        <button
          onClick={handleExportExcel}
          className="px-2 py-1 text-xs text-white bg-green-600 hover:bg-green-700 rounded flex items-center gap-1 transition-colors"
          title="Export to Excel"
        >
          <FileText className="w-3 h-3" />
          <span className="hidden sm:inline">Excel</span>
        </button>
        <button
          onClick={handleExportPDF}
          className="px-2 py-1 text-xs text-white bg-red-600 hover:bg-red-700 rounded flex items-center gap-1 transition-colors"
          title="Export to PDF"
        >
          <Download className="w-3 h-3" />
          <span className="hidden sm:inline">PDF</span>
        </button>
        <button
          onClick={handlePrint}
          className="px-2 py-1 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 transition-colors"
          title="Print"
        >
          <Printer className="w-3 h-3" />
          <span className="hidden sm:inline">Print</span>
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600 text-sm">{error}</p>
        </div>
      )}

      {/* Employees Table */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('employee_number')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Employee Number
                    {renderSortIndicator('employee_number')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('employee_first_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Name
                    {renderSortIndicator('employee_first_name')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('employee_email')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Email
                    {renderSortIndicator('employee_email')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('employee_designation')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Designation
                    {renderSortIndicator('employee_designation')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('department_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Department
                    {renderSortIndicator('department_name')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedEmployees.map((emp) => (
                <tr
                  key={emp.employee_number}
                  className="hover:bg-gray-50"
                >
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                    <div className="text-xs sm:text-sm font-medium text-gray-900">
                      {emp.employee_number}
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                    <div className="flex items-center gap-2 min-w-0">
                      <User className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                          {emp.employee_first_name} {emp.employee_last_name}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                    <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                      <Mail className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{emp.employee_email || '—'}</span>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden lg:table-cell">
                    <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                      <Briefcase className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{emp.employee_designation || '—'}</span>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                    <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                      <Building2 className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{emp.department_name || '—'}</span>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-right text-xs sm:text-sm font-medium">
                    <div className="flex items-center justify-end gap-1 sm:gap-2">
                      <Link
                        href={`/employee/edit/${emp.employee_number}`}
                        className="p-1 text-green-600 hover:text-green-900"
                        title="Edit Employee"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                      </Link>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(emp.employee_number);
                        }}
                        className="p-1 text-red-600 hover:text-red-900"
                        title="Delete Employee"
                      >
                        <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {paginatedEmployees.length === 0 && !loading && (
          <div className="text-center py-12">
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No employees found</h3>
            <p className="text-gray-500">
              {searchTerm
                ? "Try adjusting your search"
                : "No employees available"}
            </p>
          </div>
        )}
      </div>

      {/* Hidden Print Table */}
      <div id="print-table" style={{ display: 'none' }}>
        <h1>Employees List</h1>
        <table>
          <thead>
            <tr>
              <th>Number</th>
              <th>First Name</th>
              <th>Last Name</th>
              <th>Email</th>
              <th>Designation</th>
              <th>Department</th>
            </tr>
          </thead>
          <tbody>
            {sortedAndFilteredEmployees.map((emp) => (
              <tr key={emp.employee_number}>
                <td>{emp.employee_number}</td>
                <td>{emp.employee_first_name}</td>
                <td>{emp.employee_last_name}</td>
                <td>{emp.employee_email}</td>
                <td>{emp.employee_designation}</td>
                <td>{emp.department_name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
