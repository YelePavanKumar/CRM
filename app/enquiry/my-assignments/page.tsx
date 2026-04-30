'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, FileText, Download, Printer, ArrowUpDown, ChevronLeft, ChevronRight, Building2, User, RefreshCcw } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

type Enquiry = {
  enquiryId: number;
  enquiryNumber: string;
  enquiryName: string;
  contactName: string;
  type: string;
  leadSource: string;
  salesStage: string;
  amount: number;
  expectedCloseDate: string;
  customerName: string;
  organizationName: string;
  branchName: string;
};

export default function MyAssignmentsPage() {
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [sortBy, setSortBy] = useState<keyof Enquiry>('enquiryId');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const router = useRouter();

  // Check department access
  useEffect(() => {
    if (sessionLoading) {
      return;
    }

    if (!employee) {
      router.push('/login');
      return;
    }

    const checkAccess = async () => {
      console.log('🔍 Checking authorization - Employee:', employee.employee_id, 'Employee Number:', employee.employee_number);
      
      if (!employee.employee_number) {
        console.error('❌ No employee number available');
        setIsUnauthorized(true);
        setCheckingAccess(false);
        return;
      }

      try {
        const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
        if (!res.ok) {
          console.error('❌ Failed to fetch employee data:', res.status);
          setIsUnauthorized(true);
          setCheckingAccess(false);
          return;
        }

        const data = await res.json();
        const departmentId = data.employee?.department_id ? Number(data.employee.department_id) : null;
        const deptName = data.employee?.department_name || '';
        const designation = data.employee?.employee_designation || '';
        
        console.log('📥 Fetched employee data - Department ID:', departmentId, 'Department Name:', deptName, 'Designation:', designation);

        const normalizedDesignation = designation.toLowerCase().trim();
        const normalizedDeptName = deptName.toLowerCase().trim();

        // FIRST CHECK: Top Management (department_id = 5 or 6) or by name
        const isTopManagement = departmentId === 5 || departmentId === 6 || normalizedDeptName.includes('top management');
        
        if (isTopManagement) {
          console.log('✅ Top Management detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }

        // SECOND CHECK: HR (department_id = 2)
        if (departmentId === 2) {
          console.log('✅ HR detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }

        // THIRD CHECK: Marketing (department_id = 3) - all Marketing employees have access
        if (departmentId === 3) {
          console.log('✅ Marketing department detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }

        // FOURTH CHECK: Branch Head in Marketing (even if department_id is not 3, check by name)
        const isBranchHeadInMarketing = (departmentId === 3 || normalizedDeptName.includes('marketing')) && 
                                       (normalizedDesignation.includes('branch head') || normalizedDesignation === 'branch head');
        
        if (isBranchHeadInMarketing) {
          console.log('✅ Branch Head in Marketing detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }

        // FIFTH CHECK: Associate Director in Application
        const isAssociateDirector = normalizedDeptName === 'application' && 
                                   normalizedDesignation === 'associate director';
        
        if (isAssociateDirector) {
          console.log('✅ Associate Director in Application detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }

        // Not authorized
        console.log('❌ Unauthorized - Department ID:', departmentId, 'Department Name:', deptName, 'Designation:', designation);
        setIsUnauthorized(true);
        setCheckingAccess(false);
      } catch (error) {
        console.error('❌ Error fetching employee data:', error);
        setIsUnauthorized(true);
        setCheckingAccess(false);
      }
    };
    
    checkAccess();
  }, [employee, sessionLoading, router]);

  // Fetch enquiries once access is confirmed
  useEffect(() => {
    if (checkingAccess || sessionLoading || !employee) {
      return;
    }

    // If unauthorized, don't fetch
    if (isUnauthorized) {
      setLoading(false);
      return;
    }

    // Fetch enquiries once employee is confirmed and authorized
    const fetchEnquiries = async () => {
      try {
        const res = await fetch('/api/enquiry/my-assignments');
        if (res.ok) {
          const data = await res.json();
          setEnquiries(data);
          
          // Mark all current enquiry IDs as seen
          if (employee?.employee_id && Array.isArray(data) && data.length > 0) {
            const enquiryIds = data.map((e: Enquiry) => e.enquiryId);
            const storageKey = `seen_assigned_enquiries_${employee.employee_id}`;
            try {
              localStorage.setItem(storageKey, JSON.stringify(enquiryIds));
            } catch (err) {
              console.error('Error saving seen enquiries:', err);
            }
          }
        } else if (res.status === 401) {
          router.push('/login');
        }
      } catch (error) {
        console.error('Failed to fetch enquiries:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchEnquiries();
  }, [checkingAccess, sessionLoading, employee, isUnauthorized, router]);

  // Filter and sort enquiries
  const sortedAndFilteredEnquiries = useMemo(() => {
    let filtered = enquiries;

    // Apply search filter
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = enquiries.filter(enquiry =>
        enquiry.enquiryNumber?.toLowerCase().includes(lower) ||
        enquiry.enquiryName?.toLowerCase().includes(lower) ||
        enquiry.customerName?.toLowerCase().includes(lower) ||
        enquiry.organizationName?.toLowerCase().includes(lower) ||
        enquiry.salesStage?.toLowerCase().includes(lower) ||
        enquiry.contactName?.toLowerCase().includes(lower)
      );
    }

    // Apply sorting
    const sorted = [...filtered].sort((a, b) => {
      const aValue = a[sortBy];
      const bValue = b[sortBy];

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
  }, [enquiries, searchTerm, sortBy, sortOrder]);

  // Pagination
  const totalRecords = sortedAndFilteredEnquiries.length;
  const totalPages = Math.ceil(totalRecords / itemsPerPage);
  const paginatedEnquiries = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedAndFilteredEnquiries.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedAndFilteredEnquiries, currentPage, itemsPerPage]);

  const handleSort = (field: keyof Enquiry) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const renderSortIndicator = (field: keyof Enquiry) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="w-3 h-3 ml-1 text-gray-300" />;
    }
    return (
      <span className="ml-1 text-gray-600">
        {sortOrder === 'asc' ? '▲' : '▼'}
      </span>
    );
  };

  // Export functions
  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(sortedAndFilteredEnquiries.map(e => ({
      'Enquiry Number': e.enquiryNumber,
      'Enquiry Name': e.enquiryName,
      'Customer Name': e.customerName,
      'Contact': e.contactName,
      'Sales Stage': e.salesStage,
      'Amount': e.amount,
      'Expected Close Date': e.expectedCloseDate !== '—' ? new Date(e.expectedCloseDate).toLocaleDateString('en-IN') : '—',
      'Type': e.type,
      'Lead Source': e.leadSource,
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Assigned Enquiries');
    XLSX.writeFile(workbook, `assigned_enquiries_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF('l', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Header
    doc.setFontSize(16);
    doc.text('Assigned Enquiries Report', pageWidth / 2, 15, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')} | Total Records: ${sortedAndFilteredEnquiries.length}`, pageWidth / 2, 22, { align: 'center' });
    
    const columns = [
      'Enquiry #',
      'Enquiry Name',
      'Customer Name',
      'Contact',
      'Sales Stage',
      'Amount',
      'Expected Close Date'
    ];
    
    const rows = sortedAndFilteredEnquiries.map(enquiry => [
      enquiry.enquiryNumber || '—',
      (enquiry.enquiryName || '—').substring(0, 30),
      (enquiry.customerName || '—').substring(0, 25),
      (enquiry.contactName || '—').substring(0, 20),
      enquiry.salesStage || '—',
      `Rs ${enquiry.amount.toLocaleString('en-IN')}`,
      enquiry.expectedCloseDate !== '—' ? new Date(enquiry.expectedCloseDate).toLocaleDateString('en-IN') : '—'
    ]);
    
    autoTable(doc, {
      startY: 30,
      head: [columns],
      body: rows,
      styles: { 
        fontSize: 8,
        cellPadding: 2
      },
      headStyles: { 
        fillColor: [59, 130, 246],
        textColor: 255,
        fontStyle: 'bold'
      },
      alternateRowStyles: {
        fillColor: [249, 250, 251]
      },
      margin: { top: 30, left: 5, right: 5 },
      tableWidth: 'wrap'
    });
    
    doc.save(`assigned_enquiries_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Assigned Enquiries Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { color: #333; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f5f5f5; font-weight: bold; }
            @media print {
              body { margin: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <h1>Assigned Enquiries Report</h1>
          <p>Generated on: ${new Date().toLocaleDateString('en-IN')}</p>
          <p>Total Records: ${sortedAndFilteredEnquiries.length}</p>
          <table>
            <thead>
              <tr>
                <th>Enquiry Number</th>
                <th>Enquiry Name</th>
                <th>Customer Name</th>
                <th>Contact</th>
                <th>Sales Stage</th>
                <th>Amount</th>
                <th>Expected Close Date</th>
              </tr>
            </thead>
            <tbody>
              ${sortedAndFilteredEnquiries.map(enquiry => `
                <tr>
                  <td>${enquiry.enquiryNumber || '—'}</td>
                  <td>${enquiry.enquiryName || '—'}</td>
                  <td>${enquiry.customerName || '—'}</td>
                  <td>${enquiry.contactName || '—'}</td>
                  <td>${enquiry.salesStage || '—'}</td>
                  <td>Rs ${enquiry.amount.toLocaleString('en-IN')}</td>
                  <td>${enquiry.expectedCloseDate !== '—' ? new Date(enquiry.expectedCloseDate).toLocaleDateString('en-IN') : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  useEffect(() => {
    setSearchInput(searchTerm);
    setCurrentPage(1);
  }, [searchTerm]);

  if (sessionLoading || checkingAccess || loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
          <p className="text-gray-600 text-xs">Loading your assignments...</p>
        </div>
      </div>
    );
  }

  // If no employee after loading, don't render anything (redirect is happening)
  if (!employee) {
    return null;
  }

  // Show unauthorized access message
  if (isUnauthorized) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center max-w-md mx-auto p-4">
          <div className="bg-red-50 border-2 border-red-200 rounded-lg p-6">
            <div className="mb-3">
              <svg
                className="h-12 w-12 text-red-600 mx-auto"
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
            <h2 className="text-base font-bold text-red-800 mb-2">Unauthorized Access</h2>
            <p className="text-red-600 mb-4 text-xs">
              This page is only accessible to employees from the HR, Marketing, or Top Management departments.
            </p>
            <button
              onClick={() => router.push('/')}
              className="bg-blue-600 text-white px-4 py-1.5 rounded hover:bg-blue-700 transition-colors text-xs"
            >
              Go to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2">
      <div className="mb-2 ml-4">
        <div className="text-xs">
          <Link href="/enquiry/my-assignments" className="text-blue-600 hover:underline">
          Assigned Enquiries
          </Link>
         
          
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-base sm:text-lg font-bold">Assigned Enquiries</h1>
          {employee && (
            <div className="text-xs text-gray-600">
              Assigned to: <span className="font-semibold">{employee.employee_first_name} {employee.employee_last_name}</span>
            </div>
          )}
        </div>

        {/* Search and Controls */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4">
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

        {/* Export Buttons */}
        <div className="mb-4 sm:mb-6 flex justify-end gap-1">
          <button
            onClick={exportToExcel}
            className="px-2 py-1 text-xs text-white bg-green-600 hover:bg-green-700 rounded flex items-center gap-1 transition-colors"
            title="Export to Excel"
          >
            <FileText className="w-3 h-3" />
            <span className="hidden sm:inline">Excel</span>
          </button>
          <button
            onClick={exportToPDF}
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

        {enquiries.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-6 text-center">
            <p className="text-gray-500 text-xs">No enquiries assigned to you.</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th 
                      className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 group"
                      onClick={() => handleSort('enquiryNumber')}
                    >
                      <div className="flex items-center">
                        Enquiry Number
                        {renderSortIndicator('enquiryNumber')}
                      </div>
                    </th>
                    <th 
                      className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 group"
                      onClick={() => handleSort('enquiryName')}
                    >
                      <div className="flex items-center">
                        Enquiry Name
                        {renderSortIndicator('enquiryName')}
                      </div>
                    </th>
                    <th 
                      className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 group"
                      onClick={() => handleSort('customerName')}
                    >
                      <div className="flex items-center">
                        Customer Name
                        {renderSortIndicator('customerName')}
                      </div>
                    </th>
                    <th 
                      className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 group"
                      onClick={() => handleSort('expectedCloseDate')}
                    >
                      <div className="flex items-center">
                        Expected Close Date
                        {renderSortIndicator('expectedCloseDate')}
                      </div>
                    </th>
                    <th 
                      className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 group"
                      onClick={() => handleSort('salesStage')}
                    >
                      <div className="flex items-center">
                        Status
                        {renderSortIndicator('salesStage')}
                      </div>
                    </th>
                    <th 
                      className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 group"
                      onClick={() => handleSort('amount')}
                    >
                      <div className="flex items-center">
                        Amount
                        {renderSortIndicator('amount')}
                      </div>
                    </th>
                    <th className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase tracking-wider">
                      ACTIONS
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {paginatedEnquiries.map((enquiry) => (
                    <tr key={enquiry.enquiryId} className="hover:bg-gray-50">
                      <td className="px-3 py-2 whitespace-nowrap text-xs font-medium text-gray-900">
                        {enquiry.enquiryNumber}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                        {enquiry.enquiryName}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3 h-3 text-gray-400" />
                          <span>{enquiry.customerName || '—'}</span>
                        </div>
                        {enquiry.contactName && (
                          <div className="flex items-center gap-1.5 mt-1">
                            <User className="w-3 h-3 text-gray-400" />
                            <span className="text-gray-400">{enquiry.contactName}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                        {enquiry.expectedCloseDate !== '—'
                          ? new Date(enquiry.expectedCloseDate).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })
                          : '—'}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className={`px-2 py-1 inline-flex text-[10px] leading-4 font-semibold rounded-full ${
                          enquiry.salesStage === 'Closed Won'
                            ? 'bg-green-100 text-green-800'
                            : enquiry.salesStage === 'Closed Lost'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {enquiry.salesStage}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                        Rs {enquiry.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs font-medium">
                        <Link
                          href={`/enquiry/update-status/${enquiry.enquiryId}`}
                          className="inline-flex items-center justify-center rounded-full border border-blue-100 bg-blue-50 p-1.5 text-blue-600 transition hover:bg-blue-100 hover:text-blue-800"
                          aria-label="Update status"
                        >
                          <RefreshCcw className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="ml-3 relative inline-flex items-center px-2 py-2 rounded-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Showing <span className="font-medium">{((currentPage - 1) * itemsPerPage) + 1}</span> to{' '}
                      <span className="font-medium">{Math.min(currentPage * itemsPerPage, totalRecords)}</span> of{' '}
                      <span className="font-medium">{totalRecords}</span> results
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                      <button
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(page => {
                          if (totalPages <= 7) return true;
                          if (page === 1 || page === totalPages) return true;
                          if (page >= currentPage - 1 && page <= currentPage + 1) return true;
                          return false;
                        })
                        .map((page, idx, arr) => (
                          <React.Fragment key={page}>
                            {idx > 0 && arr[idx - 1] !== page - 1 && (
                              <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                                ...
                              </span>
                            )}
                            <button
                              onClick={() => setCurrentPage(page)}
                              className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                                currentPage === page
                                  ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                                  : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                              }`}
                            >
                              {page}
                            </button>
                          </React.Fragment>
                        ))}
                      <button
                        onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                        className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
