//app/fsn/list/page.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Eye, Edit, Trash2, Plus, Download, Calendar, Building, User, Package, FileText, Printer, ArrowUpDown, ChevronLeft, ChevronRight, ArrowRight, RefreshCw } from 'lucide-react';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

interface FSNRecord {
  fsn_id: number;
  enquiry_id: number;
  crm_enquiry_number?: string;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  status: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for tech approval' | 'waiting for approval' | 'approved' | 'technical approved' | 'rejected';
  fsn_flag_status: number | null; // Added flag status field
  products_count: number;
  product_names: string | null;
  fsn_created_by: number | null; // Added created by field
}

const FSNListPage = () => {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [accessState, setAccessState] = useState<'unknown' | 'allowed' | 'denied'>('unknown');
  const [unauthorizedMessage, setUnauthorizedMessage] = useState<string>('Unauthorized access');
  const [fsnRecords, setFsnRecords] = useState<FSNRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalRecords, setTotalRecords] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [sortKey, setSortKey] = useState<keyof FSNRecord>('fsn_date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [showProposalPriceModal, setShowProposalPriceModal] = useState(false);
  const [showSendToNishanthShamModal, setShowSendToNishanthShamModal] = useState(false);
  const [selectedFsnId, setSelectedFsnId] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const [fsnProducts, setFsnProducts] = useState<Array<{fsn_product_id: number, product_name: string, proposal_price: string, proposal_comments: string}>>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  
  const fetchFSNRecords = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
        ...(searchTerm && { search: searchTerm }),
        sortBy: sortKey.toString(),
        sortDirection,
      });

      const response = await fetch(`/api/fsn/list?${params}`);

      if (response.status === 401 || response.status === 403) {
        setAccessState('denied');
        try {
          const body = await response.json();
          setUnauthorizedMessage(body?.message || 'Unauthorized access');
        } catch {
          setUnauthorizedMessage('Unauthorized access');
        }
        return;
      }

      const result = await response.json();

      if (result.success) {
        setFsnRecords(result.data);
        setTotalRecords(result.pagination.total);
        setTotalPages(result.pagination.totalPages);
      } else {
        console.error('Error:', result.error);
      }
    } catch (error) {
      console.error('Error fetching FSN records:', error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchTerm, sortKey, sortDirection, itemsPerPage]);

  useEffect(() => {
    if (accessState === 'allowed') {
      fetchFSNRecords();
    }
  }, [fetchFSNRecords, accessState]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  useEffect(() => {
    setSearchInput(searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    if (sessionLoading) return;

    if (!employee) {
      router.replace('/login');
      setLoading(false);
      return;
    }

    const restrictedDepartmentIds = new Set<number>([1, 4]);
    const deptId =
      employee.department_id !== undefined && employee.department_id !== null
        ? Number(employee.department_id)
        : undefined;

    if (deptId && restrictedDepartmentIds.has(deptId)) {
      setAccessState('denied');
      setUnauthorizedMessage('Unauthorized access');
      setLoading(false);
      return;
    }

    setAccessState('allowed');
  }, [employee, sessionLoading, router]);

  const clearSearch = () => {
    setSearchInput('');
    setSearchTerm('');
    setCurrentPage(1);
  };

  const isRecordDeletable = (record: FSNRecord) => record.status === 'draft';
  const isRecordEditable = (record: FSNRecord) => record.status === 'draft';

  // Export functions
  const exportToPDF = async () => {
    try {
      const response = await fetch('/api/fsn/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          records: fsnRecords,
          searchTerm: searchTerm 
        })
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fsn-records-${new Date().toISOString().split('T')[0]}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        alert('Error exporting to PDF');
      }
    } catch (error) {
      console.error('Error exporting to PDF:', error);
      alert('Error exporting to PDF');
    }
  };

  const exportToExcel = async () => {
    try {
      const response = await fetch('/api/fsn/export-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          records: fsnRecords,
          searchTerm: searchTerm 
        })
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fsn-records-${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        alert('Error exporting to Excel');
      }
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel');
    }
  };

  const printRecords = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>FSN Records</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { color: #333; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f5f5f5; font-weight: bold; }
            .status-draft { background-color: #f3f4f6; color: #374151; }
            .status-submitted { background-color: #dbeafe; color: #1e40af; }
            .status-approved { background-color: #dcfce7; color: #166534; }
            .status-rejected { background-color: #fee2e2; color: #dc2626; }
            @media print {
              body { margin: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <h1>FSN Records Report</h1>
          <p>Generated on: ${new Date().toLocaleDateString()}</p>
          ${searchTerm ? `<p>Search Term: ${searchTerm}</p>` : ''}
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
              ${fsnRecords.map(record => `
                <tr>
                  <td>${record.fsn_num}</td>
                  <td>${record.crm_enquiry_number || 'N/A'}</td>
                  <td>${record.fsn_organization_name || 'N/A'}</td>
                  <td>${record.fsn_contact_name || 'N/A'}</td>
                  <td>${formatDate(record.fsn_date)}</td>
                  <td>${formatDate(record.fsn_target_date)}</td>
                  <td><span class="status-${record.status}">${record.status}</span></td>
                  <td>${record.product_names || 'No Products'} (${record.products_count} items)</td>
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

  // Fixed individual record deletion
  const handleDeleteRecord = async (recordId: number) => {
    const record = fsnRecords.find(r => r.fsn_id === recordId);
    if (!record || !isRecordDeletable(record)) {
      alert('Only draft FSNs can be deleted.');
      return;
    }

    if (!confirm('Delete this record?')) return;

    try {
      const response = await fetch('/api/fsn/list', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [recordId] })
      });

      const result = await response.json();
      if (result.success) {
        fetchFSNRecords();
        alert('Record deleted successfully');
      } else {
        alert(`Error deleting record: ${result.error}`);
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error deleting record');
    }
  };

  const statusMap: Record<string, { bg: string; text: string; label: string }> = {
    draft: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Draft' },
    'submitted to technical': { bg: 'bg-sky-100', text: 'text-sky-800', label: 'Submitted to Technical' },
    'assign employee': { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Assign Employee' },
    'feasibility analysis': { bg: 'bg-indigo-100', text: 'text-indigo-800', label: 'Feasibility Analysis' },
    'waiting for tech approval': { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Waiting for Tech Approval' },
    'waiting for approval': { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Waiting for Approval' },
    approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved' },
    'technical approved': { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Technical Approved' },
    rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected' },
  };

  const getStatusBadge = (status: string) => {
    const config = statusMap[status] || { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Unknown' };
    
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleSort = (key: keyof FSNRecord) => {
    setCurrentPage(1);
    if (sortKey === key) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const renderSortIndicator = (key: keyof FSNRecord) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3 h-3 ml-1 text-gray-300 group-hover:text-gray-400" />;
    }

    return (
      <span className="ml-1 text-gray-500">
        {sortDirection === 'asc' ? '▲' : '▼'}
      </span>
    );
  };

  const handleProposalPriceClick = async (fsnId: number) => {
    setSelectedFsnId(fsnId);
    setFsnProducts([]);
    setLoadingProducts(true);
    setShowProposalPriceModal(true);
    
    try {
      const response = await fetch(`/api/fsn/view/${fsnId}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to fetch FSN products');
      }
      const data = await response.json();
      
      if (data.success && data.data && data.data.products) {
        // Filter products to only show those with fsn_status of "technical approved" or "waiting for approval"
        const filteredProducts = data.data.products.filter((p: any) => 
          p.fsn_status === 'technical approved' || p.fsn_status === 'waiting for approval'
        );
        
        if (filteredProducts.length === 0) {
          alert('No products with status "technical approved" or "waiting for approval" found for this FSN.');
          setShowProposalPriceModal(false);
          return;
        }
        
        const products = filteredProducts.map((p: any) => ({
          fsn_product_id: p.fsn_product_id,
          product_name: p.product_name || 'Unnamed Product',
          proposal_price: p.fsn_proposal_price ? p.fsn_proposal_price.toString() : '',
          proposal_comments: p.fsn_proposal_price_comments || ''
        }));
        setFsnProducts(products);
      } else {
        console.error('API response structure:', data);
        alert(data.error || 'Failed to load products. No products found for this FSN.');
        setShowProposalPriceModal(false);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
      alert(error instanceof Error ? error.message : 'Error loading products');
      setShowProposalPriceModal(false);
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleProposalPriceSend = () => {
    // Validate that all products have proposal prices
    const productsWithoutPrice = fsnProducts.filter(p => !p.proposal_price || !p.proposal_price.trim());
    if (productsWithoutPrice.length > 0) {
      alert(`Please enter proposal price for all products. Missing for: ${productsWithoutPrice.map(p => p.product_name).join(', ')}`);
      return;
    }
    setShowProposalPriceModal(false);
    setShowSendToNishanthShamModal(true);
  };

  const handleProductProposalPriceChange = (fsnProductId: number, value: string) => {
    setFsnProducts(prev => prev.map(p => 
      p.fsn_product_id === fsnProductId 
        ? { ...p, proposal_price: value }
        : p
    ));
  };

  const handleProductProposalCommentsChange = (fsnProductId: number, value: string) => {
    setFsnProducts(prev => prev.map(p => 
      p.fsn_product_id === fsnProductId 
        ? { ...p, proposal_comments: value }
        : p
    ));
  };

  const handleSendToNishanthSham = async (send: boolean) => {
    if (!selectedFsnId || fsnProducts.length === 0) {
      return;
    }

    if (!send) {
      // User clicked "No" - just close the modal
      setShowSendToNishanthShamModal(false);
      setSelectedFsnId(null);
      setFsnProducts([]);
      return;
    }

    try {
      setProcessing(true);
      const response = await fetch('/api/fsn/submit-proposal-price', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fsn_id: selectedFsnId,
          products: fsnProducts.map(p => ({
            fsn_product_id: p.fsn_product_id,
            proposal_price: p.proposal_price.trim(),
            proposal_comments: p.proposal_comments.trim()
          })),
          send_to_nishanth_sham: true
        })
      });

      const result = await response.json();
      if (result.success) {
        alert(result.message || 'Proposal price submitted successfully');
        setShowSendToNishanthShamModal(false);
        setSelectedFsnId(null);
        setFsnProducts([]);
        fetchFSNRecords();
      } else {
        alert(result.error || 'Failed to submit proposal price');
      }
    } catch (error) {
      console.error('Error submitting proposal price:', error);
      alert('Error submitting proposal price');
    } finally {
      setProcessing(false);
    }
  };

  if (accessState === 'denied' || (sessionLoading === false && accessState === 'allowed' && loading)) {
    if (accessState === 'denied') {
      return (
        <div className="mx-auto max-w-3xl py-16 px-4 text-center">
          <h1 className="text-2xl font-semibold text-gray-900">Unauthorized Access</h1>
          <p className="mt-3 text-sm text-gray-600">
            {unauthorizedMessage || 'You do not have permission to view FSN records. If you believe this is an error, please contact the administrator.'}
          </p>
          <button
            onClick={() => router.push('/')}
            className="mt-6 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Back to Dashboard
          </button>
          <p className="mt-4 text-xs text-gray-400">Reason: {unauthorizedMessage}</p>
        </div>
      );
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center min-h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-2 text-gray-600">Loading...</span>
        </div>
      </div>
    );
  }

  if (sessionLoading || accessState === 'unknown') {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-gray-500">
        Loading...
      </div>
    );
  }

  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">
      {/* Breadcrumb */}
      <div className="mb-4 sm:mb-6">
        <nav className="flex items-center space-x-2 text-sm text-gray-600">
          <Link
            href="/fsn/list"
            className="text-blue-600 hover:text-blue-800 transition-colors font-medium"
          >
            All
          </Link>
        </nav>
      </div>

      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">FSN Records</h1>
          </div>
          <button
            onClick={() => window.location.href = '/fsn/add'}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New FSN</span>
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
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    setSearchTerm(searchInput.trim());
                    setCurrentPage(1);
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
          onClick={printRecords}
          className="px-2 py-1 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 transition-colors"
          title="Print"
        >
          <Printer className="w-3 h-3" />
          <span className="hidden sm:inline">Print</span>
        </button>
      </div>

      {/* FSN Table */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_num')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    FSN
                    {renderSortIndicator('fsn_num')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_organization_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Organization
                    {renderSortIndicator('fsn_organization_name')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('fsn_date')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Dates
                    {renderSortIndicator('fsn_date')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Status
                    {renderSortIndicator('status')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('products_count')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Products
                    {renderSortIndicator('products_count')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {fsnRecords.map((record) => (
                <tr key={record.fsn_id} className="hover:bg-gray-50 cursor-pointer" onClick={() => window.location.href = `/fsn/view/${record.fsn_id}`}>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                    <div className="flex flex-col min-w-0">
                      <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                        {record.fsn_num}
                      </div>
                      <div className="text-xs sm:text-sm text-gray-500 truncate">
                        {record.crm_enquiry_number || 'N/A'}
                      </div>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                    <div className="flex flex-col">
                      <div className="text-xs sm:text-sm font-medium text-gray-900 flex items-center gap-2">
                        <Building className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                        <span className="truncate">{record.fsn_organization_name || 'N/A'}</span>
                      </div>
                      <div className="text-xs sm:text-sm text-gray-500 flex items-center gap-2">
                        <User className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                        <span className="truncate">{record.fsn_contact_name || 'N/A'}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                    <div className="flex flex-col gap-1">
                      <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                        <Calendar className="w-3 h-3 sm:w-4 sm:h-4" />
                        {formatDate(record.fsn_date)}
                      </div>
                      <div className="text-xs sm:text-sm text-gray-500">
                        Target: {formatDate(record.fsn_target_date)}
                      </div>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 hidden lg:table-cell">
                    {getStatusBadge(record.status)}
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-xs sm:text-sm text-gray-500 min-w-0 hidden lg:table-cell">
                    <div className="flex flex-col gap-1">
                      <div className="text-xs sm:text-sm text-gray-900">
                        {record.product_names ? record.product_names : "No Products"}
                      </div>
                      <div className="text-xs text-gray-500">
                        ({record.products_count} items)
                      </div>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-center text-xs sm:text-sm font-medium">
                    <div className="flex items-center justify-center gap-1 sm:gap-2" onClick={(e) => e.stopPropagation()}>
                      <button 
                        onClick={() => window.location.href = `/fsn/view/${record.fsn_id}`}
                        className="text-blue-600 hover:text-blue-900 p-1"
                        title="View"
                      >
                        <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                      </button>
                      {record.status === 'technical approved' && employee && record.fsn_created_by && employee.employee_id === record.fsn_created_by && (
                        <button 
                          onClick={() => handleProposalPriceClick(record.fsn_id)}
                          className="text-green-600 hover:text-green-900 p-1"
                          title="Enter Proposal Price"
                        >
                          <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                      )}
                      <button 
                        onClick={() => isRecordEditable(record) && (window.location.href = `/fsn/edit/${record.fsn_id}`)}
                        disabled={!isRecordEditable(record)}
                        className={`p-1 ${
                          isRecordEditable(record)
                            ? 'text-gray-600 hover:text-gray-900'
                            : 'text-gray-400 cursor-not-allowed'
                        }`}
                        title={isRecordEditable(record) ? 'Edit' : 'Editing only allowed for draft FSNs'}
                      >
                        <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                      </button>
                      {isRecordDeletable(record) && (
                        <button 
                          onClick={() => handleDeleteRecord(record.fsn_id)}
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
        
        {fsnRecords.length === 0 && !loading && (
          <div className="text-center py-12">
            <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No FSN records found</h3>
            <p className="text-gray-500">
              {searchTerm
                ? 'Try adjusting your search'
                : 'Create your first FSN to get started'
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

      {/* Proposal Price Modal */}
      {showProposalPriceModal && selectedFsnId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Enter Proposal Price for Each Product</h2>
            </div>
            <div className="p-6">
              {loadingProducts ? (
                <div className="text-center py-8">Loading products...</div>
              ) : fsnProducts.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-base">No products available for this FSN.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {fsnProducts.map((product, index) => (
                    <div key={product.fsn_product_id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                      <div className="mb-3 pb-2 border-b border-gray-300">
                        <h4 className="font-semibold text-gray-900 text-base">
                          Product {index + 1}: {product.product_name}
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Proposal Price <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={product.proposal_price}
                            onChange={(e) => handleProductProposalPriceChange(product.fsn_product_id, e.target.value)}
                            placeholder="Enter proposal price"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                            disabled={loadingProducts}
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Comments
                          </label>
                          <textarea
                            value={product.proposal_comments}
                            onChange={(e) => handleProductProposalCommentsChange(product.fsn_product_id, e.target.value)}
                            placeholder="Enter comments (optional)"
                            rows={3}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm resize-none"
                            disabled={loadingProducts}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => {
                  setShowProposalPriceModal(false);
                  setSelectedFsnId(null);
                  setFsnProducts([]);
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleProposalPriceSend}
                disabled={loadingProducts || fsnProducts.length === 0 || !fsnProducts.every(p => p.proposal_price && p.proposal_price.trim())}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send to CEO (Sham) for approval modal */}
      {showSendToNishanthShamModal && selectedFsnId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Send FSN</h2>
              <p className="text-sm text-gray-600 mt-2">
                send it to Sham (CEO) for approval
              </p>
            </div>
            <div className="flex justify-center gap-3 p-6">
              <button
                onClick={() => handleSendToNishanthSham(true)}
                disabled={processing}
                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-medium"
              >
                {processing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  'Yes'
                )}
              </button>
              <button
                onClick={() => handleSendToNishanthSham(false)}
                disabled={processing}
                className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-medium"
              >
                {processing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  'No'
                )}
              </button>
              <button
                onClick={() => {
                  setShowSendToNishanthShamModal(false);
                  setSelectedFsnId(null);
                  setFsnProducts([]);
                }}
                disabled={processing}
                className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FSNListPage;