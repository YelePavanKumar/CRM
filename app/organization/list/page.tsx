"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  AlertCircle,
  Download,
  FileText,
  Printer,
  Building2,
  MapPin,
  Globe,
  Hash
} from "lucide-react";

interface Branch {
  branch_id: number;
  branch_short_name: string;
  branch_address_line1: string | null;
  branch_address_line2: string | null;
  branch_city: string | null;
  branch_state: string | null;
  branch_postal_code: string | null;
  branch_country: string | null;
  branch_phone: string | null;
  branch_email: string | null;
  branch_gst_number: string | null;
}

interface Organization {
  organization_id: number;
  organization_company_name: string;
  branch: Branch | null;
}

export default function OrganizationList() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [sortBy, setSortBy] = useState('organization_id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch organizations
  useEffect(() => {
    const fetchOrganizations = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/organization/list");
        const data = await res.json();

        if (data.success && Array.isArray(data.organizations)) {
          setOrganizations(data.organizations);
        } else {
          setError("Failed to fetch organizations");
          console.error("Unexpected API response:", data);
        }
      } catch (err) {
        setError((err as Error).message);
        console.error("Failed to fetch organizations:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrganizations();
  }, []);

  useEffect(() => {
    setSearchInput(searchTerm);
    setCurrentPage(1);
  }, [searchTerm]);

  // Sorting and filtering
  const sortedAndFilteredOrganizations = useMemo(() => {
    let filtered = organizations;

    // Apply search filter
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = organizations.filter(org => {
        const companyName = org.organization_company_name?.toLowerCase() || '';
        const branchName = org.branch?.branch_short_name?.toLowerCase() || '';
        const city = org.branch?.branch_city?.toLowerCase() || '';
        const state = org.branch?.branch_state?.toLowerCase() || '';
        const country = org.branch?.branch_country?.toLowerCase() || '';
        const address = `${org.branch?.branch_address_line1 || ''} ${org.branch?.branch_address_line2 || ''}`.toLowerCase();
        
        return companyName.includes(lower) ||
               branchName.includes(lower) ||
               city.includes(lower) ||
               state.includes(lower) ||
               country.includes(lower) ||
               address.includes(lower);
      });
    }

    // Apply sorting
    const sorted = [...filtered].sort((a, b) => {
      let aValue: any;
      let bValue: any;

      if (sortBy === 'organization_company_name') {
        aValue = a.organization_company_name;
        bValue = b.organization_company_name;
      } else if (sortBy === 'branch_city') {
        aValue = a.branch?.branch_city || '';
        bValue = b.branch?.branch_city || '';
      } else if (sortBy === 'branch_state') {
        aValue = a.branch?.branch_state || '';
        bValue = b.branch?.branch_state || '';
      } else if (sortBy === 'branch_country') {
        aValue = a.branch?.branch_country || '';
        bValue = b.branch?.branch_country || '';
      } else if (sortBy === 'branch_short_name') {
        aValue = a.branch?.branch_short_name || '';
        bValue = b.branch?.branch_short_name || '';
      } else {
        aValue = a.organization_id;
        bValue = b.organization_id;
      }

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
  }, [organizations, searchTerm, sortBy, sortOrder]);

  // Pagination
  const totalRecords = sortedAndFilteredOrganizations.length;
  const totalPages = Math.ceil(totalRecords / itemsPerPage);
  const paginatedOrganizations = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedAndFilteredOrganizations.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedAndFilteredOrganizations, currentPage, itemsPerPage]);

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

  // Delete organization
  const handleDelete = async (orgId: number) => {
    if (!confirm("Are you sure you want to delete this organization?")) return;

    try {
      const res = await fetch(`/api/organization/list?organization_id=${orgId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to delete. Server response: ${text}`);
      }

      const data = await res.json();

      if (data.success) {
        alert("Organization deleted successfully");
        setOrganizations((prev) => prev.filter((o) => o.organization_id !== orgId));
      } else {
        alert("Delete failed: " + data.error);
      }
    } catch (err: any) {
      console.error(err);
      alert("Something went wrong while deleting: " + err.message);
    }
  };

  const handleExportExcel = () => {
    const data = sortedAndFilteredOrganizations.map((org, idx) => {
      const b = org.branch;
      return {
        'Sl No': idx + 1,
        'Company Name': org.organization_company_name,
        'Address': `${b?.branch_address_line1 || ''}${b?.branch_address_line2 ? `, ${b.branch_address_line2}` : ''}`,
        'City': b?.branch_city || '',
        'State': b?.branch_state || '',
        'Postal Code': b?.branch_postal_code || '',
        'Country': b?.branch_country || '',
        'Branch': b?.branch_short_name || '-',
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Organizations");
    const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, `organizations_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const columns = [
      "Sl No", "Company Name", "Address", "City", "State", "Postal Code", "Country", "Branch"
    ];
    const rows = sortedAndFilteredOrganizations.map((org, idx) => {
      const b = org.branch;
      return [
        (idx + 1).toString(),
        org.organization_company_name || '',
        `${b?.branch_address_line1 || ''}${b?.branch_address_line2 ? `, ${b.branch_address_line2}` : ''}`,
        b?.branch_city || '',
        b?.branch_state || '',
        b?.branch_postal_code || '',
        b?.branch_country || '',
        b?.branch_short_name || '-',
      ];
    });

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

    doc.save(`organizations_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const handlePrint = () => {
    const printContent = document.getElementById('print-table')?.innerHTML;
    const printWindow = window.open('', '_blank');
    if (printWindow && printContent) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Organizations Report</title>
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

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading organizations...</p>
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
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Organizations</h1>
          </div>
          <button
            onClick={() => router.push("/organization/add")}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Organization</span>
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

      {/* Organizations Table */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('organization_id')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Sl No
                    {renderSortIndicator('organization_id')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('organization_company_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Company Name
                    {renderSortIndicator('organization_company_name')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  Address
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('branch_city')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    City
                    {renderSortIndicator('branch_city')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('branch_state')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    State
                    {renderSortIndicator('branch_state')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                  Postal Code
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('branch_country')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Country
                    {renderSortIndicator('branch_country')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('branch_short_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Branch
                    {renderSortIndicator('branch_short_name')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedOrganizations.map((org, idx) => {
                const b = org.branch;
                const globalIndex = sortedAndFilteredOrganizations.findIndex(o => o.organization_id === org.organization_id);
                return (
                  <tr
                    key={org.organization_id}
                    className="hover:bg-gray-50"
                  >
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                      <div className="text-xs sm:text-sm font-medium text-gray-900">
                        {globalIndex + 1}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                            {org.organization_company_name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden lg:table-cell">
                      <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                        <MapPin className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                        <span className="truncate">
                          {b?.branch_address_line1 || ''}
                          {b?.branch_address_line2 ? `, ${b.branch_address_line2}` : ''}
                          {!b?.branch_address_line1 && !b?.branch_address_line2 ? '—' : ''}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                      <div className="text-xs sm:text-sm text-gray-900">
                        {b?.branch_city || '—'}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden lg:table-cell">
                      <div className="text-xs sm:text-sm text-gray-900">
                        {b?.branch_state || '—'}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden xl:table-cell">
                      <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                        <Hash className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                        <span>{b?.branch_postal_code || '—'}</span>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                      <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                        <Globe className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                        <span className="truncate">{b?.branch_country || '—'}</span>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden lg:table-cell">
                      <div className="text-xs sm:text-sm text-gray-900">
                        {b?.branch_short_name || '—'}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-right text-xs sm:text-sm font-medium">
                      <div className="flex items-center justify-end gap-1 sm:gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/organization/edit/${org.organization_id}`);
                          }}
                          className="p-1 text-green-600 hover:text-green-900"
                          title="Edit Organization"
                        >
                          <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(org.organization_id);
                          }}
                          className="p-1 text-red-600 hover:text-red-900"
                          title="Delete Organization"
                        >
                          <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {paginatedOrganizations.length === 0 && !loading && (
          <div className="text-center py-12">
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No organizations found</h3>
            <p className="text-gray-500">
              {searchTerm
                ? "Try adjusting your search"
                : "No organizations available"}
            </p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-3 sm:px-6 py-3 border-t flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-gray-600">
              Page {currentPage} of {totalPages}
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <ChevronLeft className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>

              {/* Page Numbers */}
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }

                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`px-2 sm:px-3 py-2 border rounded-md text-xs sm:text-sm ${
                      pageNum === currentPage
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hidden Print Table */}
      <div id="print-table" style={{ display: 'none' }}>
        <h1>Organizations List</h1>
        <table>
          <thead>
            <tr>
              <th>Sl No</th>
              <th>Company Name</th>
              <th>Address</th>
              <th>City</th>
              <th>State</th>
              <th>Postal Code</th>
              <th>Country</th>
              <th>Branch</th>
            </tr>
          </thead>
          <tbody>
            {sortedAndFilteredOrganizations.map((org, idx) => {
              const b = org.branch;
              return (
                <tr key={org.organization_id}>
                  <td>{idx + 1}</td>
                  <td>{org.organization_company_name}</td>
                  <td>
                    {b?.branch_address_line1 || ''}
                    {b?.branch_address_line2 ? `, ${b.branch_address_line2}` : ''}
                  </td>
                  <td>{b?.branch_city || ''}</td>
                  <td>{b?.branch_state || ''}</td>
                  <td>{b?.branch_postal_code || ''}</td>
                  <td>{b?.branch_country || ''}</td>
                  <td>{b?.branch_short_name || '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
