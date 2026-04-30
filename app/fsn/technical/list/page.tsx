'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveAs } from 'file-saver';
import {
  Search,
  Eye,
  Edit,
  Calendar,
  Building,
  User,
  Flag,
  FileSpreadsheet,
  FileText,
  Printer,
  ArrowUpDown
} from 'lucide-react';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';

type StatusVariant =
  | 'draft'
  | 'submitted to technical'
  | 'assign employee'
  | 'feasibility analysis'
  | 'waiting for tech approval'
  | 'waiting for approval'
  | 'approved'
  | 'rejected';

interface FSNRecord {
  fsn_id: number;
  fsn_enquiry_id: number;
  crm_enquiry_number: string;
  fsn_enquiry_date: string;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  fsn_required_delivery_schedules: string;
  fsn_test_procedures: string;
  created_on: string;
  modified_on: string;
  status: StatusVariant;
  fsn_flag_status: number | null;
  products_count: number;
  product_names: string | null;
  assigned_products_count: number;
}

const rowsPerPageOptions = [5, 10, 25, 50, 100];

const FSNListPage = () => {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();

  const [fsnRecords, setFsnRecords] = useState<FSNRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalRecords, setTotalRecords] = useState(0);
  const [recordsPerPage, setRecordsPerPage] = useState(rowsPerPageOptions[0]);
  const [isExporting, setIsExporting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [sortConfig, setSortConfig] = useState<{ key: keyof FSNRecord; direction: 'asc' | 'desc' }>({
    key: 'created_on',
    direction: 'desc'
  });

  const buildQueryString = useCallback(
    (overrides: Partial<{
      page: number;
      limit: number;
      search: string;
      sortBy: keyof FSNRecord;
      sortDirection: 'asc' | 'desc';
    }> = {}) => {
      const params = new URLSearchParams({
        page: String(overrides.page ?? currentPage),
        limit: String(overrides.limit ?? recordsPerPage)
      });

      const searchValue = overrides.search ?? searchTerm;
      if (searchValue) params.set('search', searchValue);

      const sortKey = overrides.sortBy ?? sortConfig.key;
      if (sortKey) params.set('sortBy', String(sortKey));

      const direction = overrides.sortDirection ?? sortConfig.direction;
      if (direction) params.set('sortDirection', direction);

      if (employee?.employee_id) {
        params.set('employee_id', String(employee.employee_id));
      }

      if (employee?.department_id) {
        params.set('departmentId', String(employee.department_id));
      }

      if (employee?.employee_designation) {
        params.set('designation', employee.employee_designation);
      }

      return params.toString();
    },
    [
      currentPage,
      recordsPerPage,
      searchTerm,
      sortConfig.key,
      sortConfig.direction,
      employee?.employee_id,
      employee?.department_id,
      employee?.employee_designation
    ]
  );

  const fetchFSNRecords = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/fsn/technical/list?${buildQueryString()}`);
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error ?? 'Failed to fetch FSN records');
      }

      const records: FSNRecord[] = Array.isArray(result.data) ? result.data : [];
      setFsnRecords(records);
      setTotalRecords(result.pagination?.total ?? records.length);
      setTotalPages(result.pagination?.totalPages ?? Math.ceil(records.length / recordsPerPage));
    } catch (error) {
      console.error('Error fetching FSN records:', error);
      setFsnRecords([]);
      setTotalRecords(0);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  }, [buildQueryString, recordsPerPage]);

  useEffect(() => {
    if (!sessionLoading) {
      fetchFSNRecords();
    }
  }, [fetchFSNRecords, sessionLoading]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, recordsPerPage, sortConfig.key, sortConfig.direction]);

  useEffect(() => {
    if (!sessionLoading) {
      fetchFSNRecords();
    }
  }, [currentPage, fetchFSNRecords, sessionLoading]);

  const handleSort = (key: keyof FSNRecord) => {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: 'asc' };
    });
  };

  const fetchAllRecordsForExport = useCallback(async () => {
    const exportLimit = totalRecords > 0 ? totalRecords : recordsPerPage;
    const params = buildQueryString({
      page: 1,
      limit: exportLimit
    });

    const response = await fetch(`/api/fsn/technical/list?${params}`);
    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error ?? 'Failed to prepare records for export');
    }

    return Array.isArray(result.data) ? (result.data as FSNRecord[]) : [];
  }, [buildQueryString, recordsPerPage, totalRecords]);

  const handleExport = async (type: 'excel' | 'pdf') => {
    try {
      setIsExporting(true);
      const records = await fetchAllRecordsForExport();

      if (!records.length) {
        alert('No records available to export.');
        return;
      }

      const endpoint = type === 'excel' ? '/api/fsn/export-excel' : '/api/fsn/export-pdf';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records, searchTerm })
      });

      if (!response.ok) {
        throw new Error('Failed to generate file. Please try again.');
      }

      const blob = await response.blob();
      const extension = type === 'excel' ? 'xlsx' : 'pdf';
      const filename = `fsn-records-${new Date().toISOString().split('T')[0]}.${extension}`;
      saveAs(blob, filename);
    } catch (error) {
      console.error('Export error:', error);
      alert(error instanceof Error ? error.message : 'Unable to export records.');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = async () => {
    if (typeof window === 'undefined') return;

    try {
      setIsPrinting(true);
      const records = await fetchAllRecordsForExport();

      if (!records.length) {
        alert('No records available to print.');
        return;
      }

      const printWindow = window.open('', '', 'width=1200,height=800');
      if (!printWindow) {
        alert('Unable to open print window. Please allow pop-ups and try again.');
        return;
      }

      const tableRows = records
        .map(
          (record) => `
            <tr>
              <td>${record.fsn_num || 'N/A'}</td>
              <td>${record.crm_enquiry_number || 'N/A'}</td>
              <td>${record.fsn_organization_name || 'N/A'}</td>
              <td>${record.fsn_contact_name || 'N/A'}</td>
              <td>${record.fsn_date ? new Date(record.fsn_date).toLocaleDateString() : 'N/A'}</td>
              <td>${record.fsn_target_date ? new Date(record.fsn_target_date).toLocaleDateString() : 'N/A'}</td>
              <td>${record.status || 'N/A'}</td>
              <td>${record.product_names || 'No Products'}</td>
            </tr>
          `
        )
        .join('');

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>FSN Records</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 24px; }
              h1 { text-align: center; margin-bottom: 16px; }
              table { width: 100%; border-collapse: collapse; }
              th, td { border: 1px solid #ccc; padding: 8px; font-size: 12px; }
              th { background-color: #f3f4f6; }
              tr:nth-child(even) { background-color: #fafafa; }
            </style>
          </head>
          <body>
            <h1>FSN Records</h1>
            <p>Generated on ${new Date().toLocaleString()}</p>
            <table>
              <thead>
                <tr>
                  <th>FSN Number</th>
                  <th>Enquiry Number</th>
                  <th>Organization</th>
                  <th>Contact Name</th>
                  <th>FSN Date</th>
                  <th>Target Date</th>
                  <th>Status</th>
                  <th>Products</th>
                </tr>
              </thead>
              <tbody>
                ${tableRows}
              </tbody>
            </table>
          </body>
        </html>
      `);

      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    } catch (error) {
      console.error('Print error:', error);
      alert('Unable to print records. Please try again.');
    } finally {
      setIsPrinting(false);
    }
  };

  const displayRange = useMemo(() => {
    if (!totalRecords) {
      return { start: 0, end: 0 };
    }
    const start = (currentPage - 1) * recordsPerPage + 1;
    const end = Math.min(start + fsnRecords.length - 1, totalRecords);
    return { start, end };
  }, [currentPage, fsnRecords.length, recordsPerPage, totalRecords]);

  const renderSortIndicator = (key: keyof FSNRecord) => {
    if (sortConfig.key !== key) {
      return <ArrowUpDown className="w-3 h-3 ml-1 text-gray-300 group-hover:text-gray-400" />;
    }

    return (
      <span className="ml-1 text-gray-500">
        {sortConfig.direction === 'asc' ? '▲' : '▼'}
      </span>
    );
  };

  const handleViewFSN = (record: FSNRecord) => {
    router.push(`/fsn/view/${record.fsn_id}`);
  };

  const getStatusBadge = (status: StatusVariant) => {
    const statusConfig: Record<StatusVariant, { bg: string; text: string; label: string }> = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft' },
      'submitted to technical': { bg: 'bg-sky-100', text: 'text-sky-800', label: 'Submitted to Technical' },
      'assign employee': { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Assign Employee' },
      'feasibility analysis': { bg: 'bg-indigo-100', text: 'text-indigo-800', label: 'Feasibility Analysis' },
      'waiting for tech approval': { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Waiting for Tech Approval' },
      'waiting for approval': { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Waiting for Approval' },
      approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved' },
      rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected' }
    };

    const config = statusConfig[status] ?? statusConfig.draft;

    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  const getFlagStatusBadge = (flagStatus: number | null) => {
    if (flagStatus === 1) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
          <Flag className="w-3 h-3 mr-1" />
          Flag 1
        </span>
      );
    }
    if (flagStatus === 2) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
          <Flag className="w-3 h-3 mr-1" />
          Flag 2
        </span>
      );
    }
    return null;
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading || sessionLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center min-h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          <span className="ml-2 text-gray-600">Loading...</span>
        </div>
      </div>
    );
  }

  // Check if user is from Marketing department (department_id = 3)
  if (employee?.department_id === 3) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col justify-center items-center min-h-64">
          <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center max-w-md">
            <h2 className="text-2xl font-bold text-red-800 mb-4">Access Denied</h2>
            <p className="text-red-600 mb-6">
              You do not have permission to access the FSN Technical List. This page is restricted to authorized departments only.
            </p>
            <button
              onClick={() => router.push('/fsn/list')}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition-colors"
            >
              Go to FSN List
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex justify-between flex-wrap items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold text-gray-900">FSN Records</h1>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport('excel')}
            disabled={isExporting}
            className="flex items-center gap-2 bg-emerald-600 text-white px-3 py-2 rounded-md hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed transition"
            title="Export to Excel"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {isExporting ? 'Exporting...' : 'Excel'}
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={isExporting}
            className="flex items-center gap-2 bg-amber-600 text-white px-3 py-2 rounded-md hover:bg-amber-700 disabled:opacity-60 disabled:cursor-not-allowed transition"
            title="Export to PDF"
          >
            <FileText className="w-4 h-4" />
            {isExporting ? 'Exporting...' : 'PDF'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={isPrinting}
            className="flex items-center gap-2 bg-slate-600 text-white px-3 py-2 rounded-md hover:bg-slate-700 disabled:opacity-60 disabled:cursor-not-allowed transition"
            title="Print Records"
          >
            <Printer className="w-4 h-4" />
            {isPrinting ? 'Preparing...' : 'Print'}
          </button>
        </div>
      </div>

      <div className="relative max-w-xs mb-6">
        <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search FSN records..."
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
        <div className="text-sm text-gray-600">
          Showing {displayRange.start} to {displayRange.end} of {totalRecords} records
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-gray-600">Rows per page</span>
          <select
            value={recordsPerPage}
            onChange={(event) => setRecordsPerPage(Number(event.target.value))}
            className="px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
          >
            {rowsPerPageOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_num')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    FSN Details
                    {renderSortIndicator('fsn_num')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_organization_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Organization
                    {renderSortIndicator('fsn_organization_name')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_date')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Dates
                    {renderSortIndicator('fsn_date')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  <button
                    type="button"
                    onClick={() => handleSort('products_count')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Products
                    {renderSortIndicator('products_count')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {fsnRecords.map((record) => (
                <tr key={record.fsn_id} className="hover:bg-gray-50">
                  <td className="px-4 py-4">
                    <div className="text-sm">
                      <div className="font-medium text-gray-900">{record.fsn_num}</div>
                      <div className="text-gray-500">Enquiry: {record.crm_enquiry_number || 'N/A'}</div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="text-sm">
                      <div className="font-medium text-gray-900 flex items-center gap-1">
                        <Building className="w-4 h-4 text-gray-400" />
                        {record.fsn_organization_name || 'N/A'}
                      </div>
                      <div className="text-gray-500 flex items-center gap-1">
                        <User className="w-4 h-4 text-gray-400" />
                        {record.fsn_contact_name || 'N/A'}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="text-sm">
                      <div className="text-gray-900 flex items-center gap-1">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        FSN: {formatDate(record.fsn_date)}
                      </div>
                      <div className="text-gray-500">Target: {formatDate(record.fsn_target_date)}</div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="text-sm text-gray-900">
                      {record.product_names || 'No Products'}
                    </div>
                    <div className="text-xs text-gray-500">
                      ({record.products_count} items)
                    </div>
                    {record.assigned_products_count > 0 && (
                      <div className="text-xs text-indigo-600 mt-1">
                        Assigned to you: {record.assigned_products_count}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-4">{getStatusBadge(record.status)}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleViewFSN(record)}
                        className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 rounded"
                        title="View FSN"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => router.push(`/fsn/technical/edit/${record.fsn_id}`)}
                        className="text-green-600 hover:text-green-800 p-1 hover:bg-green-50 rounded"
                        title="Edit FSN"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!fsnRecords.length && (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg">No FSN records found</div>
            <p className="text-gray-400 mt-2">Try adjusting your search criteria or create a new FSN.</p>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-6">
          <div className="text-sm text-gray-600">
            Page {currentPage} of {totalPages}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Previous
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
              const startPage = Math.max(1, currentPage - 2);
              const pageNum = startPage + index;

              if (pageNum > totalPages) return null;

              return (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`px-3 py-2 border rounded-md ${
                    currentPage === pageNum ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FSNListPage;

