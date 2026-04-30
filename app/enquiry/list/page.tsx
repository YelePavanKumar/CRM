//app/enquiry/list/page.tsx
'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { saveAs } from 'file-saver';
import { 
  Search, 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  Calendar,
  Building2,
  User,
  Package,
  Paperclip,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  AlertCircle,
  Download,
  FileText,
  Printer
} from 'lucide-react';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

import Link from 'next/link';

type Lead = {
  enquiryNumber: string;
  enquiryId: number;
  opportunityName: string;
  contactName?: string;
  type?: string;
  leadSource?: string;
  assignedToName?: string;
  campaignSource?: string;
  weightedRevenue?: number;
  organizationName?: string;
  amount?: number;
  expectedCloseDate?: string;
  nextStep?: string;
  salesStage?: string;
  probability?: number;
  description?: string;
  comments?: string;
  products?: string;
  productNames?: string[]; // Array of product names
  attachments?: string;
  attachmentsCount?: number;
  productsCount?: number;
  branchName?: string;
  hasProposal?: boolean; // true if proposal exists for this enquiry
};

export default function LeadListPage() {
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [currentPath, setCurrentPath] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [sortBy, setSortBy] = useState('enquiryId');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<{
  isOpen: boolean;
  enquiryId: number | null;
  enquiryNumber: string;
}>({
  isOpen: false,
  enquiryId: null,
  enquiryNumber: ''
});
  const router = useRouter();
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [unauthorizedMessage, setUnauthorizedMessage] = useState<string>('Unauthorized access');

  // Access control is handled by the API
  // All employees can access the page, but the API will filter enquiries
  // based on their role (they see only their own unless they have special permissions)
  useEffect(() => {
    if (!sessionLoading && !employee) {
      router.push('/login');
    } else if (!sessionLoading && employee) {
      setCheckingAccess(false);
    }
  }, [employee, sessionLoading, router]);

  useEffect(() => {
    setCurrentPath(window.location.pathname);
  }, []);

  const renderBreadcrumb = () => {
    const isLeadList = currentPath.includes('/enquiry/list');
    const isLeadForm = currentPath === '/enquiry/add/' || (currentPath.includes('/enquiry/add/') && !currentPath.includes('/enquiry/list/'));

    if (isLeadList) {
      return (
        <div className="mb-2">
          <Link href="/enquiry/list" className="text-blue-600 hover:underline text-sm">
            All
          </Link>
        </div>
      );
    } else if (isLeadForm) {
      return (
        <div className="mb-2 text-sm">
          <Link href="/enquiry/list" className="text-blue-600 hover:underline">
            All
          </Link>
          <span className="mx-2">→</span>
          <Link href="/enquiry/add" className="text-blue-600 hover:underline">
            Form
          </Link>
        </div>
      );
    }
    return null;
  };

  useEffect(() => {
    if (checkingAccess || isUnauthorized || !employee) {
      return;
    }

    const fetchLeads = async () => {
      try {
        setLoading(true);
        const res = await fetch('/api/enquiry/list');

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

        const data = await res.json();
        const list = Array.isArray(data) ? data : data?.leads || [];

        // Process products and attachments
        const processedList = list.map((lead: Lead) => {
          const productNames = lead.products 
            ? lead.products.split(',').map(p => p.trim()).filter(p => p)
            : [];
          const attachmentsList = lead.attachments 
            ? lead.attachments.split(',').map(a => a.trim()).filter(a => a)
            : [];
          
          return {
            ...lead,
            productNames,
            productsCount: productNames.length,
            attachmentsCount: attachmentsList.length
          };
        });

        setLeads(processedList);
      } catch (error) {
        console.error('Failed to fetch leads:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchLeads();
  }, [checkingAccess, isUnauthorized, employee]);

  useEffect(() => {
    setSearchInput(searchTerm);
    setCurrentPage(1);
  }, [searchTerm]);

  // Sorting and filtering
  const sortedAndFilteredLeads = useMemo(() => {
    let filtered = leads;
    
    // Apply search filter
    if (searchTerm) {
    const lower = searchTerm.toLowerCase();
      filtered = leads.filter(lead =>
        Object.values(lead).some(value => {
          if (Array.isArray(value)) {
            return value.some(v => v?.toString().toLowerCase().includes(lower));
          }
          return value?.toString().toLowerCase().includes(lower);
        })
      );
    }

    // Apply sorting
    const sorted = [...filtered].sort((a, b) => {
      let aVal: any = a[sortBy as keyof Lead];
      let bVal: any = b[sortBy as keyof Lead];
      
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
  }, [leads, searchTerm, sortBy, sortOrder]);

  // Pagination
  const paginatedLeads = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    return sortedAndFilteredLeads.slice(start, end);
  }, [sortedAndFilteredLeads, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedAndFilteredLeads.length / itemsPerPage);
  const totalRecords = sortedAndFilteredLeads.length;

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

  // Format currency
  const formatCurrency = (amount?: number) => {
    if (!amount) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  // Format currency for PDF (simple format without special characters)
  const formatCurrencyForPDF = (amount?: number) => {
    if (!amount || amount === 0) return 'Rs. 0';
    const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount);
    if (isNaN(num)) return 'Rs. 0';
    // Simple formatting with commas, using "Rs." instead of ₹ symbol for better PDF compatibility
    const formatted = Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return 'Rs. ' + formatted;
  };

  // Format date
  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('en-IN');
  };

  const handleEdit = useCallback(
    (enquiryId: number) => {
      router.push(`/enquiry/edit/${enquiryId}`);
    },
    [router]
  );

  const handleDelete = useCallback(
  async (enquiryId: number) => {
    try {
      const response = await fetch(`/api/enquiry/${enquiryId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (response.ok && data.success) {
        const updatedLeads = leads.filter(lead => lead.enquiryId !== enquiryId);
        setLeads(updatedLeads);
        setDeleteModal({ isOpen: false, enquiryId: null, enquiryNumber: '' });
        alert('Enquiry deleted successfully');
      } else {
        const errorMessage = data.error || data.message || 'Failed to delete enquiry';
        console.error('Failed to delete enquiry:', errorMessage);
        alert(`Error: ${errorMessage}`);
      }
    } catch (error) {
      console.error('Error deleting enquiry:', error);
      alert(`Error: ${error instanceof Error ? error.message : 'Failed to delete enquiry'}`);
    }
  },
  [leads]
);

  const handleExportExcel = () => {
    if (sortedAndFilteredLeads.length === 0) {
      alert('No data to export');
      return;
    }

    // Format data for Excel export
    const excelData = sortedAndFilteredLeads.map(lead => ({
      'Enquiry Number': lead.enquiryNumber || '—',
      'Opportunity Name': lead.opportunityName || '—',
      'Organization': lead.organizationName || '—',
      'Contact Name': lead.contactName || '—',
      'Branch': lead.branchName || '—',
      'Amount': lead.amount ? formatCurrency(lead.amount) : '—',
      'Sales Stage': lead.salesStage || '—',
      'Expected Close Date': lead.expectedCloseDate ? formatDate(lead.expectedCloseDate) : '—',
      'Products Count': lead.productsCount || 0,
      'Attachments Count': lead.attachmentsCount || 0,
      'Products': lead.productNames ? lead.productNames.join(', ') : '—',
      'Type': lead.type || '—',
      'Lead Source': lead.leadSource || '—',
      'Assigned To': lead.assignedToName || '—',
      'Campaign': lead.campaignSource || '—',
      'Probability': lead.probability || '—',
      'Next Step': lead.nextStep || '—',
      'Description': lead.description || '—',
      'Comments': lead.comments || '—'
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Enquiries');
    
    // Auto-size columns
    if (excelData.length > 0) {
      const maxWidth = 50;
      const wscols = Object.keys(excelData[0]).map(() => ({ wch: maxWidth }));
      worksheet['!cols'] = wscols;
    }
    
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], { type: 'application/octet-stream' });
    saveAs(data, `enquiries_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleExportPDF = () => {
    if (sortedAndFilteredLeads.length === 0) {
      alert('No data to export');
      return;
    }

    const doc = new jsPDF('l', 'mm', 'a4'); // landscape orientation for better fit
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Add title
    doc.setFontSize(16);
    doc.text('Enquiries Report', pageWidth / 2, 15, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')} | Total Records: ${sortedAndFilteredLeads.length}`, pageWidth / 2, 22, { align: 'center' });
    
    const columns = [
      'Enquiry #',
      'Opportunity',
      'Organization',
      'Contact',
      'Amount',
      'Sales Stage',
      'Close Date',
      'Products',
      'Attachments'
    ];
    
    const rows = sortedAndFilteredLeads.map(lead => [
      lead.enquiryNumber || '—',
      (lead.opportunityName || '—').substring(0, 30),
      (lead.organizationName || '—').substring(0, 25),
      (lead.contactName || '—').substring(0, 20),
      lead.amount ? formatCurrencyForPDF(lead.amount) : '—',
      (lead.salesStage || '—').substring(0, 15),
      lead.expectedCloseDate ? formatDate(lead.expectedCloseDate) : '—',
      String(lead.productsCount || 0),
      String(lead.attachmentsCount || 0)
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
    
    doc.save(`enquiries_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const handlePrint = () => {
    const printContent = document.getElementById('print-table')?.innerHTML;
    const printWindow = window.open('', '_blank');
    if (printWindow && printContent) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Enquiries Report</title>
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
              .text-right {
                text-align: right;
              }
              .text-center {
                text-align: center;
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
      // Wait a bit for content to load before printing
      setTimeout(() => {
      printWindow.print();
      }, 250);
    }
  };

  const DeleteConfirmationModal = () => {
  if (!deleteModal.isOpen) return null;

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Close modal if clicking on the overlay, not the modal content
    if (e.target === e.currentTarget) {
      setDeleteModal({ isOpen: false, enquiryId: null, enquiryNumber: '' });
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-200"
      onClick={handleOverlayClick}
    >
      <div
        className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 transform transition-all duration-300 ease-out relative z-10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Section */}
        <div className="bg-gradient-to-r from-red-50 to-orange-50 px-6 py-5 rounded-t-xl border-b border-red-100">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="flex items-center justify-center w-12 h-12 bg-red-100 rounded-full">
                <svg
                  className="h-6 w-6 text-red-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth="2"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                  />
                </svg>
              </div>
            </div>
            <div className="ml-4">
              <h3 className="text-xl font-bold text-gray-900">
                Delete Enquiry
              </h3>
              {/* <p className="text-sm text-gray-600 mt-0.5">
                This action cannot be undone
              </p> */}
            </div>
          </div>
        </div>
       
        {/* Content Section */}
        <div className="px-6 py-6">
          <p className="text-base text-gray-700 leading-relaxed">
            Are you sure you want to delete enquiry{' '}
            <span className="font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
              #{deleteModal.enquiryNumber}
            </span>?
          </p>
          {/* <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-sm text-amber-800 flex items-start">
              <svg className="h-5 w-5 text-amber-600 mr-2 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
              <span>All associated data, including comments, attachments, and products, will be permanently removed.</span>
            </p>
          </div> */}
        </div>
       
        {/* Footer Section */}
        <div className="bg-gray-50 px-6 py-4 rounded-b-xl border-t border-gray-200">
          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={() => setDeleteModal({ isOpen: false, enquiryId: null, enquiryNumber: '' })}
              className="px-5 py-2.5 text-sm font-semibold text-gray-700 bg-white border-2 border-gray-300 rounded-lg hover:bg-gray-50 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-all duration-200 shadow-sm hover:shadow"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (deleteModal.enquiryId) {
                  handleDelete(deleteModal.enquiryId);
                }
              }}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-red-600 to-red-700 border border-red-700 rounded-lg hover:from-red-700 hover:to-red-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all duration-200 shadow-md hover:shadow-lg transform hover:scale-105"
            >
              Delete Enquiry
            </button>
          </div>
        </div>
      </div>
     

    </div>
  );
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

  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">
      {renderBreadcrumb()}

      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Enquiries</h1>
          </div>
        <button
          onClick={() => router.push('/enquiry/add')}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
        >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Enquiry</span>
            <span className="sm:hidden">Add</span>
        </button>
      </div>

        {/* Search and Records Info */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4 mt-4">
          <div className="flex flex-col gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:max-w-xs">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
        <input
          type="text"
                placeholder="Search..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm sm:text-base"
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
      <div className="mb-4 sm:mb-6 flex w-full justify-end gap-1">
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

      {/* Enquiries Table */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('enquiryNumber')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Enquiry
                    {renderSortIndicator('enquiryNumber')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('organizationName')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Organization
                    {renderSortIndicator('organizationName')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('amount')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Amount
                    {renderSortIndicator('amount')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('salesStage')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Sales Stage
                    {renderSortIndicator('salesStage')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('expectedCloseDate')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Dates
                    {renderSortIndicator('expectedCloseDate')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  Details
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedLeads.map((lead) => (
                <tr 
                  key={lead.enquiryId} 
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => router.push(`/enquiry/view/${lead.enquiryId}`)}
                >
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                    <div className="flex flex-col min-w-0">
                      <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                        {lead.enquiryNumber}
      </div>
                      <div className="text-xs sm:text-sm text-gray-500 truncate">
                        {lead.opportunityName}
                      </div>
                    </div>
                  </td>
                  
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                    <div className="flex flex-col">
                      <div className="text-xs sm:text-sm font-medium text-gray-900 flex items-center gap-2">
                        <Building2 className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                        <span className="truncate">{lead.organizationName || 'N/A'}</span>
                      </div>
                      {lead.contactName && (
                        <div className="text-xs sm:text-sm text-gray-500 flex items-center gap-2">
                          <User className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                          <span className="truncate">{lead.contactName}</span>
                        </div>
                      )}
                      {lead.branchName && (
                        <div className="text-xs text-gray-400 mt-1 truncate">
                          {lead.branchName}
                        </div>
                      )}
                    </div>
                  </td>
                  
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                    <div className="text-xs sm:text-sm font-medium text-gray-900">
                      {formatCurrency(lead.amount)}
                    </div>
                  </td>
                  
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        {lead.salesStage || '—'}
                      </span>
                    </div>
                  </td>
                  
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 hidden xl:table-cell">
                    <div className="flex flex-col gap-1">
                      {lead.expectedCloseDate && (
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3 h-3 sm:w-4 sm:h-4" />
                          {formatDate(lead.expectedCloseDate)}
                        </div>
                      )}
                    </div>
                  </td>
                  
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-xs sm:text-sm text-gray-500 min-w-0 hidden lg:table-cell">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2 sm:gap-4">
                        <div className="flex items-center gap-1">
                          <Package className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                          <span>{lead.productsCount || 0} products</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Paperclip className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                          <span>{lead.attachmentsCount || 0} files</span>
                        </div>
                      </div>
                      {lead.productNames && lead.productNames.length > 0 && (
                        <div className="text-xs text-gray-600">
                          <div className="max-w-xs truncate">
                            {lead.productNames.length <= 3 ? (
                              lead.productNames.join(', ')
                            ) : (
                              <>
                                {lead.productNames.slice(0, 2).join(', ')}
                                <span className="text-blue-600 cursor-help" title={lead.productNames.join(', ')}>
                                  {' '}and {lead.productNames.length - 2} more...
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </td>
                  
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-center text-xs sm:text-sm font-medium">
                    <div className="flex items-center justify-center gap-1 sm:gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => router.push(`/enquiry/view/${lead.enquiryId}`)}
                        className="text-blue-600 hover:text-blue-900 p-1"
                        title="View"
                      >
                        <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                      </button>
                      <button
                        onClick={() => handleEdit(lead.enquiryId)}
                        className="text-gray-600 hover:text-gray-900 p-1"
                        title="Edit"
                      >
                        <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                      </button>
                      {!lead.hasProposal && (
                        <button
                          onClick={() => {
                            setDeleteModal({
                              isOpen: true,
                              enquiryId: lead.enquiryId,
                              enquiryNumber: lead.enquiryNumber
                            });
                          }}
                          className="text-red-600 hover:text-red-900 p-1"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {paginatedLeads.length === 0 && !loading && (
          <div className="text-center py-12">
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No enquiries found</h3>
            <p className="text-gray-500">
              {searchTerm
                ? 'Try adjusting your search'
                : 'Create your first enquiry to get started'
              }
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
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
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
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && paginatedLeads.length > 0 && (
        <div className="text-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      )}

      {/* Print table (hidden) */}
      <div id="print-table" style={{ display: 'none' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '10px' }}>Enquiries Report</h1>
          <p style={{ fontSize: '12px', color: '#666' }}>
            Generated on: {new Date().toLocaleDateString('en-IN')} | Total Records: {sortedAndFilteredLeads.length}
          </p>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#f5f5f5' }}>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Enquiry Number</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Opportunity</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Organization</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Contact</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'right' }}>Amount</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Sales Stage</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'left' }}>Expected Close Date</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'center' }}>Products</th>
              <th style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'center' }}>Attachments</th>
            </tr>
          </thead>
          <tbody>
            {sortedAndFilteredLeads.map((lead) => (
              <tr key={lead.enquiryId}>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{lead.enquiryNumber || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{lead.opportunityName || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{lead.organizationName || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{lead.contactName || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'right' }}>{formatCurrency(lead.amount)}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{lead.salesStage || '—'}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px' }}>{formatDate(lead.expectedCloseDate)}</td>
                <td style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'center' }}>
                  {lead.productsCount || 0} {lead.productNames && lead.productNames.length > 0 ? `(${lead.productNames.slice(0, 2).join(', ')}${lead.productNames.length > 2 ? '...' : ''})` : ''}
                </td>
                <td style={{ border: '1px solid #ccc', padding: '8px', textAlign: 'center' }}>{lead.attachmentsCount || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DeleteConfirmationModal />
    </div>
  );
}