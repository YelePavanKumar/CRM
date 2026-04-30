'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { saveAs } from 'file-saver';
import { Search, Eye, Calendar, Building, User, Package, FileText, RefreshCw, CheckCircle, ArrowLeft, ArrowUpDown, Download, Printer } from 'lucide-react';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';
import { toast } from 'react-hot-toast';

interface FSNRecord {
  fsn_id: number;
  fsn_enquiry_id: number;
  crm_enquiry_number?: string;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  status: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for tech approval' | 'waiting for approval' | 'approved' | 'technical approved' | 'rejected';
  fsn_flag_status: number | null;
  products_count: number;
  product_names: string | null;
}

const FSNTechnicalApprovalListPage = () => {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [fsnRecords, setFsnRecords] = useState<FSNRecord[]>([]);
  const [allFsnRecords, setAllFsnRecords] = useState<FSNRecord[]>([]); // Store all records for client-side operations
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState('fsn_id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [processing, setProcessing] = useState(false);
  const [selectedFsnId, setSelectedFsnId] = useState<number | null>(null);
  const [showSendBackModal, setShowSendBackModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [sendBackComments, setSendBackComments] = useState('');
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);

  const fetchFSNRecords = useCallback(async () => {
    try {
      setLoading(true);
      // Fetch all records without pagination for client-side operations
      const params = new URLSearchParams({
        page: '1',
        limit: '10000' // Fetch all records
      });

      if (searchTerm) {
        params.append('search', searchTerm);
      }

      const response = await fetch(`/api/fsn/technical-approval/list?${params.toString()}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      
      if (result.success) {
        setAllFsnRecords(result.data || []);
      } else {
        console.error('Failed to fetch FSN records:', result.error);
        setAllFsnRecords([]);
      }
    } catch (error) {
      console.error('Error fetching FSN records:', error);
      setAllFsnRecords([]);
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  // Check authorization on mount and when employee/session changes
  useEffect(() => {
    const checkAuthorization = async () => {
      if (!employee?.employee_number) {
        setIsUnauthorized(true);
        setCheckingAccess(false);
        return;
      }

      try {
        const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
        if (!res.ok) {
          setIsUnauthorized(true);
          setCheckingAccess(false);
          return;
        }

        const data = await res.json();
        const departmentId = data.employee?.department_id ? Number(data.employee.department_id) : null;
        const deptName = data.employee?.department_name || '';
        const designation = data.employee?.employee_designation || '';

        const normalizedDesignation = designation.toLowerCase().trim();
        const normalizedDeptName = deptName.toLowerCase().trim();

        // Check authorization - Application department - Associate Director
        const isAssociateDirectorInApplication = normalizedDeptName === 'application' && 
                                                 normalizedDesignation === 'associate director';
        
        // R&D department (department_id = 4) - Director and Manager
        const isRDDirector = departmentId === 4 && (normalizedDesignation === 'director' || normalizedDesignation.includes('director'));
        const isRDManager = departmentId === 4 && (normalizedDesignation === 'manager' || normalizedDesignation.includes('manager'));
        
        // Software development (department_id = 1) - Director and Manager
        const isSoftwareDevDirector = departmentId === 1 && (normalizedDesignation === 'director' || normalizedDesignation.includes('director'));
        const isSoftwareDevManager = departmentId === 1 && (normalizedDesignation === 'manager' || normalizedDesignation.includes('manager'));
        
        const hasAccess = isAssociateDirectorInApplication || isRDDirector || isRDManager || isSoftwareDevDirector || isSoftwareDevManager;

        if (hasAccess) {
          setIsUnauthorized(false);
        } else {
          setIsUnauthorized(true);
        }
      } catch (error) {
        console.error('Error checking authorization:', error);
        setIsUnauthorized(true);
      } finally {
        setCheckingAccess(false);
      }
    };

    if (!sessionLoading && employee) {
      checkAuthorization();
    } else if (!sessionLoading && !employee) {
      setIsUnauthorized(true);
      setCheckingAccess(false);
    }
  }, [employee, sessionLoading, employee?.employee_number]);

  useEffect(() => {
    if (!sessionLoading && !checkingAccess) {
      if (!isUnauthorized) {
        fetchFSNRecords();
      } else {
        // If unauthorized, stop loading
        setLoading(false);
      }
    }
  }, [fetchFSNRecords, sessionLoading, checkingAccess, isUnauthorized]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, itemsPerPage]);

  // Auto-search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput);
    }, 300); // 300ms debounce

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Sorting and filtering
  const sortedAndFilteredRecords = useMemo(() => {
    let filtered = allFsnRecords;
    
    // Apply search filter (if not already filtered by API)
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = allFsnRecords.filter(record =>
        Object.values(record).some(value => {
          if (Array.isArray(value)) {
            return value.some(v => v?.toString().toLowerCase().includes(lower));
          }
          return value?.toString().toLowerCase().includes(lower);
        })
      );
    }

    // Apply sorting
    const sorted = [...filtered].sort((a, b) => {
      let aVal: any = a[sortBy as keyof FSNRecord];
      let bVal: any = b[sortBy as keyof FSNRecord];
      
      // Handle undefined/null values
      if (aVal === undefined || aVal === null) aVal = '';
      if (bVal === undefined || bVal === null) bVal = '';
      
      // Convert to string for comparison
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      
      if (sortOrder === 'asc') {
        return aStr > bStr ? 1 : aStr < bStr ? -1 : 0;
      } else {
        return aStr < bStr ? 1 : aStr > bStr ? -1 : 0;
      }
    });

    return sorted;
  }, [allFsnRecords, searchTerm, sortBy, sortOrder]);

  // Pagination
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    return sortedAndFilteredRecords.slice(start, end);
  }, [sortedAndFilteredRecords, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedAndFilteredRecords.length / itemsPerPage);
  const totalRecords = sortedAndFilteredRecords.length;

  // Handle sort
  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  // Render sort indicator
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

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateString;
    }
  };

  const handleExportExcel = () => {
    if (sortedAndFilteredRecords.length === 0) {
      toast.error('No data to export');
      return;
    }

    // Format data for Excel export
    const excelData = sortedAndFilteredRecords.map(record => ({
      'FSN Number': record.fsn_num || '—',
      'Enquiry Number': record.crm_enquiry_number || '—',
      'Organization': record.fsn_organization_name || '—',
      'Contact Name': record.fsn_contact_name || '—',
      'FSN Date': record.fsn_date ? formatDate(record.fsn_date) : '—',
      'Target Date': record.fsn_target_date ? formatDate(record.fsn_target_date) : '—',
      'Status': record.status || '—',
      'Products Count': record.products_count || 0,
      'Products': record.product_names || '—'
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Technical Approval FSNs');
    
    // Auto-size columns
    if (excelData.length > 0) {
      const maxWidth = 50;
      const wscols = Object.keys(excelData[0]).map(() => ({ wch: maxWidth }));
      worksheet['!cols'] = wscols;
    }
    
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], { type: 'application/octet-stream' });
    saveAs(data, `technical_approval_fsns_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleExportPDF = () => {
    if (sortedAndFilteredRecords.length === 0) {
      toast.error('No data to export');
      return;
    }

    const doc = new jsPDF('l', 'mm', 'a4'); // landscape orientation
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Add title
    doc.setFontSize(16);
    doc.text('Technical Approval FSNs Report', pageWidth / 2, 15, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')} | Total Records: ${sortedAndFilteredRecords.length}`, pageWidth / 2, 22, { align: 'center' });
    
    const columns = [
      'FSN #',
      'Enquiry #',
      'Organization',
      'Contact',
      'FSN Date',
      'Target Date',
      'Status',
      'Products'
    ];
    
    const rows = sortedAndFilteredRecords.map(record => [
      record.fsn_num || '—',
      record.crm_enquiry_number || '—',
      (record.fsn_organization_name || '—').substring(0, 25),
      (record.fsn_contact_name || '—').substring(0, 20),
      record.fsn_date ? formatDate(record.fsn_date) : '—',
      record.fsn_target_date ? formatDate(record.fsn_target_date) : '—',
      (record.status || '—').substring(0, 20),
      String(record.products_count || 0)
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
        fillColor: [59, 130, 246], // blue-500
        textColor: 255,
        fontStyle: 'bold'
      },
      alternateRowStyles: {
        fillColor: [249, 250, 251] // gray-50
      },
      margin: { top: 30, left: 5, right: 5 },
      tableWidth: 'wrap'
    });
    
    doc.save(`technical_approval_fsns_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const handlePrint = () => {
    const printContent = document.getElementById('print-table')?.innerHTML;
    const printWindow = window.open('', '_blank');
    if (printWindow && printContent) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Technical Approval FSNs Report</title>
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
              p {
                font-size: 12px;
                color: #666;
                text-align: center;
                margin-bottom: 20px;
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
                vertical-align: top;
              }
              th {
                background-color: #3b82f6;
                color: white;
                font-weight: bold;
                text-align: left;
              }
              td {
                background-color: white;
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

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
      'technical approved': { bg: 'bg-green-100', text: 'text-green-800', label: 'Technical Approved' },
      'approved': { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved' },
      'waiting for approval': { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Waiting for Approval' },
      'waiting for tech approval': { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Waiting for Tech Approval' },
      'feasibility analysis': { bg: 'bg-indigo-100', text: 'text-indigo-800', label: 'Feasibility Analysis' },
      'assign employee': { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Assign Employee' },
      'submitted to technical': { bg: 'bg-sky-100', text: 'text-sky-800', label: 'Submitted to Technical' },
      'draft': { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft' },
      'rejected': { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected' }
    };

    const config = statusConfig[status] || statusConfig['draft'];
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  const handleApprove = async () => {
    if (!selectedFsnId || !employee?.employee_id) {
      toast.error('Missing required information');
      return;
    }

    try {
      setProcessing(true);
      const response = await fetch('/api/fsn/approval/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fsn_id: selectedFsnId,
          action: 'approve',
          hod_employee_id: employee.employee_id,
          send_to_creator: true // Set to true to mark as technical approved and send back to creator
        })
      });

      const result = await response.json();
      if (result.success) {
        toast.success(result.message || 'FSN approved successfully');
        setShowApproveModal(false);
        setSelectedFsnId(null);
        fetchFSNRecords();
      } else {
        toast.error(result.error || 'Failed to approve FSN');
      }
    } catch (error) {
      console.error('Error approving FSN:', error);
      toast.error('Error approving FSN');
    } finally {
      setProcessing(false);
    }
  };

  const handleSendBack = async () => {
    if (!selectedFsnId || !sendBackComments.trim() || !employee?.employee_id) {
      toast.error('Please provide comments');
      return;
    }

    try {
      setProcessing(true);
      const response = await fetch('/api/fsn/approval/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fsn_id: selectedFsnId,
          action: 'send_back',
          comments: sendBackComments.trim(),
          hod_employee_id: employee.employee_id
        })
      });

      const result = await response.json();
      if (result.success) {
        toast.success(result.message || 'FSN sent back successfully');
        setShowSendBackModal(false);
        setSelectedFsnId(null);
        setSendBackComments('');
        fetchFSNRecords();
      } else {
        toast.error(result.error || 'Failed to send back FSN');
      }
    } catch (error) {
      console.error('Error sending back FSN:', error);
      toast.error('Error sending back FSN');
    } finally {
      setProcessing(false);
    }
  };

  if (loading || sessionLoading || checkingAccess) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center min-h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          <span className="ml-2 text-gray-600">Loading...</span>
        </div>
      </div>
    );
  }

  if (isUnauthorized) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col justify-center items-center min-h-64">
          <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center max-w-md">
            <h2 className="text-2xl font-bold text-red-800 mb-4">Unauthorized Access</h2>
            <p className="text-red-600 mb-6">
              You do not have permission to access the Technical Approval FSN List page. This page is restricted to:
              <ul className="list-disc list-inside mt-3 text-left text-sm">
                <li>Application department - Associate Director</li>
                <li>R&D department - Director and Manager</li>
                <li>Software Development department - Director and Manager</li>
              </ul>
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
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Technical Approval FSN List</h1>
          <p className="text-gray-600 mt-1">FSNs approved by Technical HODs - Ready for final approval</p>
        </div>
        
      </div>

      {/* Search Bar */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by FSN number, enquiry number, organization, or contact name..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Search and Records Info */}
      <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
        <div className="text-sm text-gray-600">
          Showing {totalRecords > 0 ? ((currentPage - 1) * itemsPerPage + 1) : 0} to {Math.min(currentPage * itemsPerPage, totalRecords)} of {totalRecords} records
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-gray-600">Rows per page</span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>

      {/* Export Buttons */}
      <div className="mb-4 flex justify-end gap-1">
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

      {/* FSN Table */}
      <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_num')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    FSN Details
                    {renderSortIndicator('fsn_num')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_organization_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Organization & Contact
                    {renderSortIndicator('fsn_organization_name')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_date')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Dates
                    {renderSortIndicator('fsn_date')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[200px]">
                  <button
                    type="button"
                    onClick={() => handleSort('products_count')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Products
                    {renderSortIndicator('products_count')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Status
                    {renderSortIndicator('status')}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedRecords.map((record) => (
                <tr key={record.fsn_id} className="hover:bg-gray-50">
                  <td className="px-4 py-4">
                    <div className="flex flex-col min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {record.fsn_num}
                      </div>
                      <div className="text-sm text-gray-500 truncate">
                        {record.crm_enquiry_number || 'N/A'}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 min-w-0 hidden md:table-cell">
                    <div className="flex flex-col">
                      <div className="text-sm font-medium text-gray-900 flex items-center gap-2">
                        <Building className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <span className="truncate">{record.fsn_organization_name || 'N/A'}</span>
                      </div>
                      <div className="text-sm text-gray-500 flex items-center gap-2">
                        <User className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <span className="truncate">{record.fsn_contact_name || 'N/A'}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="text-sm">
                      <div className="text-gray-900 flex items-center gap-1">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        {formatDate(record.fsn_date)}
                      </div>
                      {record.fsn_target_date && (
                        <div className="text-gray-500 text-xs mt-1">
                          Target: {formatDate(record.fsn_target_date)}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="text-sm min-w-0">
                      <div className="font-medium text-gray-900 flex items-center gap-1 mb-1">
                        <Package className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <span>{record.products_count || 0} product{record.products_count !== 1 ? 's' : ''}</span>
                      </div>
                      {record.product_names && (
                        <div className="text-xs text-gray-600 mt-1 max-w-sm">
                          <div 
                            className="line-clamp-4" 
                            title={record.product_names}
                            style={{ wordBreak: 'break-word' }}
                          >
                            {record.product_names}
                          </div>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    {getStatusBadge(record.status)}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => router.push(`/fsn/technical-approval/view/${record.fsn_id}`)}
                        className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 rounded transition"
                        title="View FSN Details"
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                      {record.status === 'waiting for tech approval' && (
                        <>
                          <button
                            onClick={() => {
                              setSelectedFsnId(record.fsn_id);
                              setShowApproveModal(true);
                            }}
                            disabled={processing}
                            className="text-green-600 hover:text-green-800 p-1 hover:bg-green-50 rounded transition disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Approve"
                          >
                            <CheckCircle className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedFsnId(record.fsn_id);
                              setSendBackComments('');
                              setShowSendBackModal(true);
                            }}
                            disabled={processing}
                            className="text-orange-600 hover:text-orange-800 p-1 hover:bg-orange-50 rounded transition disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Send Back"
                          >
                            <ArrowLeft className="w-5 h-5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {paginatedRecords.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <FileText className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-gray-600">No technical approval FSN records found</p>
                    <p className="text-gray-400 text-sm mt-2">
                      {searchTerm ? 'Try adjusting your search criteria' : 'No FSNs have been approved by Technical HODs yet'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white px-3 sm:px-6 py-3 border-t flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-gray-600">
            Page {currentPage} of {totalPages}
          </div>
          
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Previous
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
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Print table (hidden) */}
      <div id="print-table" style={{ display: 'none' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '10px' }}>Technical Approval FSNs Report</h1>
          <p style={{ fontSize: '12px', color: '#666' }}>
            Generated on: {new Date().toLocaleDateString('en-IN')} | Total Records: {sortedAndFilteredRecords.length}
          </p>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#f5f5f5' }}>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>FSN Number</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Enquiry Number</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Organization</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Contact</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>FSN Date</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Target Date</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Status</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'center' }}>Products</th>
            </tr>
          </thead>
          <tbody>
            {sortedAndFilteredRecords.map((record) => (
              <tr key={record.fsn_id}>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{record.fsn_num || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{record.crm_enquiry_number || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{record.fsn_organization_name || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{record.fsn_contact_name || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{formatDate(record.fsn_date)}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{formatDate(record.fsn_target_date)}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{record.status || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'center' }}>{record.products_count || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Send Back Modal */}
      {showSendBackModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md m-4">
            <div className="text-center">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Send Back FSN
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                Please provide comments for sending back this FSN for additional feasibility analysis.
              </p>
              <textarea
                value={sendBackComments}
                onChange={(e) => setSendBackComments(e.target.value)}
                placeholder="Enter your comments here..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 mb-4 min-h-[100px]"
                rows={4}
              />
              <div className="flex justify-center gap-4">
                <button
                  onClick={handleSendBack}
                  disabled={processing || !sendBackComments.trim()}
                  className="bg-orange-600 text-white px-6 py-2 rounded-md hover:bg-orange-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {processing ? 'Sending...' : 'Send Back'}
                </button>
                <button
                  onClick={() => {
                    setShowSendBackModal(false);
                    setSelectedFsnId(null);
                    setSendBackComments('');
                  }}
                  disabled={processing}
                  className="bg-gray-600 text-white px-6 py-2 rounded-md hover:bg-gray-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Approve Modal */}
      {showApproveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md m-4">
            <div className="text-center">
              <div className="mb-4">
                <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Approve FSN
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Are you sure you want to approve this FSN? This action will mark it as technically approved and send it back to the creator.
              </p>
              <div className="flex justify-center gap-4">
                <button
                  onClick={handleApprove}
                  disabled={processing}
                  className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {processing ? 'Approving...' : 'Confirm Approve'}
                </button>
                <button
                  onClick={() => {
                    setShowApproveModal(false);
                    setSelectedFsnId(null);
                  }}
                  disabled={processing}
                  className="bg-gray-600 text-white px-6 py-2 rounded-md hover:bg-gray-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FSNTechnicalApprovalListPage;

