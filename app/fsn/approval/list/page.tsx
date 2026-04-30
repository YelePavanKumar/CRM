//app/fsn/approval/list/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Search, 
  Filter, 
  Eye, 
  CheckCircle, 
  XCircle, 
  Calendar,
  Building,
  User,
  FileText,
  ChevronDown,
  RefreshCw,
  ArrowLeft,
  Send
} from 'lucide-react';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';

interface FSNProduct {
  fsn_product_id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  fsn_product_qty: number;
  fsn_status: string;
  fsn_department_id: number | null;
  department_name: string | null;
}

interface FSNApprovalItem {
  fsn_id: number;
  fsn_num: string;
  fsn_date: string;
  enquiry_id: number;
  enquiry_number: string | null;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  fsn_status: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for tech approval' | 'waiting for approval' | 'technical approved' | 'approved' | 'rejected';
  fsn_created_on: string;
  fsn_created_by: number;
  created_by_name: string;
  product_count: number;
  pending_products: number;
  products?: FSNProduct[];
}

interface FilterState {
  status: string;
  dateFrom: string;
  dateTo: string;
  organization: string;
}

export default function FSNApprovalListPage() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [fsnList, setFsnList] = useState<FSNApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedItems, setSelectedItems] = useState<number[]>([]);
  const [filters, setFilters] = useState<FilterState>({
    status: 'waiting for approval',
    dateFrom: '',
    dateTo: '',
    organization: ''
  });
  const [showSendBackModal, setShowSendBackModal] = useState(false);
  const [selectedFsnId, setSelectedFsnId] = useState<number | null>(null);
  const [sendBackComments, setSendBackComments] = useState('');
  const [processing, setProcessing] = useState(false);
  const [departmentName, setDepartmentName] = useState<string | null>(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvingFsnId, setApprovingFsnId] = useState<number | null>(null);
  const [approvalProducts, setApprovalProducts] = useState<Array<{
    fsn_product_id: number;
    product_name: string;
    proposal_price: string;
    proposal_comments: string;
  }>>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Fetch department name for authorization check
  useEffect(() => {
    const fetchDepartmentInfo = async () => {
      if (!employee?.employee_number) {
        setDepartmentName(null);
        return;
      }

      try {
        const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setDepartmentName(data.employee?.department_name || null);
        }
      } catch (error) {
        console.error('Error fetching department info:', error);
      }
    };

    fetchDepartmentInfo();
  }, [employee?.employee_id, employee?.employee_number]);

  const fetchFSNList = async () => {
    if (sessionLoading) {
      return;
    }
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        search: searchTerm,
        status: filters.status,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        organization: filters.organization
      });

      if (employee?.department_id) {
        queryParams.append('departmentId', employee.department_id.toString());
      }

      const response = await fetch(`/api/fsn/approval/list?${queryParams}`);
      if (response.ok) {
        const data = await response.json();
        setFsnList(data.fsnList || []);
      } else {
        console.error('Failed to fetch FSN list');
      }
    } catch (error) {
      console.error('Error fetching FSN list:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (sessionLoading) return;
    fetchFSNList();
  }, [filters, sessionLoading, employee?.department_id]);

  const handleSearch = () => {
    fetchFSNList();
  };

  const handleOpenApproveModal = async (fsnId: number) => {
    setApprovingFsnId(fsnId);
    setShowApproveModal(true);
    setApprovalProducts([]);
    setLoadingProducts(true);

    try {
      const response = await fetch(`/api/fsn/view/${fsnId}`);
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data && data.data.products) {
          // Filter products with status 'waiting for approval'
          const waitingProducts = data.data.products
            .filter((p: any) => p.fsn_status === 'waiting for approval')
            .map((p: any) => ({
              fsn_product_id: p.fsn_product_id,
              product_name: p.product_name || 'Unnamed Product',
              proposal_price: p.fsn_proposal_price ? p.fsn_proposal_price.toString() : '',
              proposal_comments: p.fsn_proposal_price_comments || ''
            }));
          setApprovalProducts(waitingProducts);
        }
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleApprove = async () => {
    if (!approvingFsnId || !employee?.employee_id) {
      alert('Missing required information');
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
          fsn_id: approvingFsnId,
          action: 'approve',
          hod_employee_id: employee.employee_id,
          send_to_creator: false,
          products: approvalProducts.map(p => ({
            fsn_product_id: p.fsn_product_id,
            proposal_price: p.proposal_price || null,
            proposal_comments: p.proposal_comments || null
          }))
        })
      });

      const result = await response.json();
      if (result.success) {
        alert(result.message || 'FSN approved successfully');
        setShowApproveModal(false);
        setApprovingFsnId(null);
        setApprovalProducts([]);
        fetchFSNList();
      } else {
        alert(result.error || 'Failed to approve FSN');
      }
    } catch (error) {
      console.error('Error approving FSN:', error);
      alert('Error approving FSN');
    } finally {
      setProcessing(false);
    }
  };

  const handleProductProposalPriceChange = (fsnProductId: number, value: string) => {
    setApprovalProducts(prev => prev.map(p => 
      p.fsn_product_id === fsnProductId 
        ? { ...p, proposal_price: value }
        : p
    ));
  };

  const handleProductProposalCommentsChange = (fsnProductId: number, value: string) => {
    setApprovalProducts(prev => prev.map(p => 
      p.fsn_product_id === fsnProductId 
        ? { ...p, proposal_comments: value }
        : p
    ));
  };

  const handleSendBack = async () => {
    if (!selectedFsnId || !sendBackComments.trim() || !employee?.employee_id) {
      alert('Please provide comments');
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
        alert(result.message || 'FSN sent back successfully');
        setShowSendBackModal(false);
        setSelectedFsnId(null);
        setSendBackComments('');
        fetchFSNList();
      } else {
        alert(result.error || 'Failed to send back FSN');
      }
    } catch (error) {
      console.error('Error sending back FSN:', error);
      alert('Error sending back FSN');
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkApproval = async (action: 'approve' | 'reject') => {
    if (selectedItems.length === 0) {
      alert('Please select at least one FSN to process');
      return;
    }

    if (!employee?.employee_id) {
      alert('Employee session not found');
      return;
    }

    try {
      setProcessing(true);
      const results = [];
      for (const fsnId of selectedItems) {
        const response = await fetch('/api/fsn/approval/action', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fsn_id: fsnId,
            action: action === 'approve' ? 'approve' : 'send_back',
            comments: action === 'reject' ? 'Bulk rejected' : undefined,
            hod_employee_id: employee.employee_id
          })
        });
        const result = await response.json();
        results.push({ fsnId, success: result.success });
      }

      const successCount = results.filter(r => r.success).length;
      alert(`${successCount} of ${selectedItems.length} FSN(s) ${action === 'approve' ? 'approved' : 'sent back'} successfully`);
      setSelectedItems([]);
      fetchFSNList();
    } catch (error) {
      console.error(`Error ${action}ing FSNs:`, error);
      alert(`Error ${action}ing FSNs`);
    } finally {
      setProcessing(false);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedItems(fsnList.map(item => item.fsn_id));
    } else {
      setSelectedItems([]);
    }
  };

  const handleSelectItem = (fsnId: number, checked: boolean) => {
    if (checked) {
      setSelectedItems([...selectedItems, fsnId]);
    } else {
      setSelectedItems(selectedItems.filter(id => id !== fsnId));
    }
  };

  const statusConfig: Record<string, { color: string; label: string }> = {
    draft: { color: 'bg-gray-100 text-gray-800', label: 'Draft' },
    'submitted to technical': { color: 'bg-sky-100 text-sky-800', label: 'Submitted to Technical' },
    'assign employee': { color: 'bg-amber-100 text-amber-800', label: 'Assign Employee' },
    'feasibility analysis': { color: 'bg-indigo-100 text-indigo-800', label: 'Feasibility Analysis' },
    'waiting for tech approval': { color: 'bg-orange-100 text-orange-800', label: 'Waiting for Tech Approval' },
    'waiting for approval': { color: 'bg-blue-100 text-blue-800', label: 'Waiting for Approval' },
    'technical approved': { color: 'bg-purple-100 text-purple-800', label: 'Technical Approved' },
    approved: { color: 'bg-green-100 text-green-800', label: 'Approved' },
    rejected: { color: 'bg-red-100 text-red-800', label: 'Rejected' }
  };

  const getStatusBadge = (status: string) => {
    const config = statusConfig[status] || statusConfig['draft'];
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${config.color}`}>
        {config.label}
      </span>
    );
  };

  // Check if user has access - allow HR (department_id = 2), Top Management (department_id = 5 or 6), Managers (HODs), Software Development Manager/Director, R&D Manager/Director, Branch Head in Marketing, and Business Head
  const departmentId = employee?.department_id ? Number(employee.department_id) : null;
  const designation = (employee?.employee_designation || '').toLowerCase().trim();
  const normalizedDeptName = (departmentName || '').toLowerCase().trim();
  const isHR = departmentId === 2;
  const isTopManagement = departmentId === 5 || departmentId === 6;
  const isManager = designation === 'manager';
  const isSoftwareDevManager = departmentId === 1 && designation === 'manager';
  const isSoftwareDevDirector = departmentId === 1 && designation === 'director';
  const isRDManager = departmentId === 4 && designation === 'manager';
  const isRDDirector = departmentId === 4 && designation === 'director';
  const isBranchHeadInMarketing = (departmentId === 3 || normalizedDeptName.includes('marketing')) && 
                                 (designation.includes('branch head') || designation === 'branch head');
  const isBusinessHead = designation === 'business head' || designation.includes('business head');
  const hasAccess = isHR || isTopManagement || isManager || isSoftwareDevManager || isSoftwareDevDirector || isRDManager || isRDDirector || isBranchHeadInMarketing || isBusinessHead;

  if (!sessionLoading && employee && !hasAccess) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col justify-center items-center min-h-64">
            <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center max-w-md">
              <h2 className="text-2xl font-bold text-red-800 mb-4">Access Denied</h2>
              <p className="text-red-600 mb-6">
                You do not have permission to access the FSN Approval page. This page is restricted to HR, Top Management, Managers (HODs), Software Development Manager/Director, R&D Manager/Director, Branch Head in Marketing, and Business Head.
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
      </div>
    );
  }

  if (loading || sessionLoading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-center items-center min-h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            <span className="ml-2 text-gray-600">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">FSN Approval</h1>
              <p className="text-gray-600 mt-1">Review and approve feasibility study notes</p>
            </div>
            {/* <button
              onClick={fetchFSNList}
              disabled={loading}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button> */}
          </div>

          {/* Search and Filters */}
          <div className="bg-white rounded-lg shadow-sm border p-4">
            <div className="flex flex-col lg:flex-row gap-4">
              {/* Search */}
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search by FSN number, organization, or contact name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Filter Toggle */}
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                <Filter className="w-4 h-4" />
                Filters
                <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
              </button>

              <button
                onClick={handleSearch}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
              >
                Search
              </button>
            </div>

            {/* Expandable Filters */}
            {showFilters && (
              <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={filters.status}
                    onChange={(e) => setFilters({...filters, status: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">All Status</option>
                    <option value="waiting for tech approval">Waiting for Tech Approval</option>
                    <option value="waiting for approval">Waiting for Approval</option>
                    <option value="technical approved">Technical Approved</option>
                    <option value="completed">Ready for Approval</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date From</label>
                  <input
                    type="date"
                    value={filters.dateFrom}
                    onChange={(e) => setFilters({...filters, dateFrom: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date To</label>
                  <input
                    type="date"
                    value={filters.dateTo}
                    onChange={(e) => setFilters({...filters, dateTo: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Organization</label>
                  <input
                    type="text"
                    placeholder="Organization name"
                    value={filters.organization}
                    onChange={(e) => setFilters({...filters, organization: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bulk Actions */}
        {selectedItems.length > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <div className="flex items-center justify-between">
              <span className="text-blue-800 font-medium">
                {selectedItems.length} FSN(s) selected
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => handleBulkApproval('approve')}
                  className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                >
                  <CheckCircle className="w-4 h-4" />
                  Bulk Approve
                </button>
                <button
                  onClick={() => handleBulkApproval('reject')}
                  className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
                >
                  <XCircle className="w-4 h-4" />
                  Bulk Reject
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FSN List */}
        <div className="bg-white rounded-lg shadow-sm border">
          {loading ? (
            <div className="p-8 text-center">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-4" />
              <p className="text-gray-600">Loading FSN list...</p>
            </div>
          ) : fsnList.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="w-12 h-12 mx-auto text-gray-400 mb-4" />
              <p className="text-gray-600">No FSN records found</p>
            </div>
          ) : (
            <>
              {/* Table Header */}
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={selectedItems.length === fsnList.length}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="mr-4 h-4 w-4 text-blue-600 rounded"
                  />
                  <div className="grid grid-cols-12 gap-4 w-full text-sm font-medium text-gray-700">
                    <div className="col-span-2">FSN Details</div>
                    <div className="col-span-2">Organization</div>
                    <div className="col-span-2">Contact</div>
                    <div className="col-span-1">Products</div>
                    <div className="col-span-1">Status</div>
                    <div className="col-span-2">Dates</div>
                    <div className="col-span-1">Created By</div>
                    <div className="col-span-1">Actions</div>
                  </div>
                </div>
              </div>

              {/* Table Body */}
              <div className="divide-y divide-gray-200">
                {fsnList.map((fsn) => (
                  <div key={fsn.fsn_id} className="p-4 hover:bg-gray-50">
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        checked={selectedItems.includes(fsn.fsn_id)}
                        onChange={(e) => handleSelectItem(fsn.fsn_id, e.target.checked)}
                        className="mr-4 h-4 w-4 text-blue-600 rounded"
                      />
                      <div className="grid grid-cols-12 gap-4 w-full">
                        {/* FSN Details */}
                        <div className="col-span-2">
                          <div className="font-medium text-gray-900">{fsn.fsn_num}</div>
                          <div className="text-sm text-gray-500">
                            Enquiry: {fsn.enquiry_number || `#${fsn.enquiry_id}`}
                          </div>
                        </div>

                        {/* Organization */}
                        <div className="col-span-2">
                          <div className="flex items-center text-sm">
                            <Building className="w-4 h-4 mr-2 text-gray-400" />
                            <span className="truncate">{fsn.fsn_organization_name || 'N/A'}</span>
                          </div>
                        </div>

                        {/* Contact */}
                        <div className="col-span-2">
                          <div className="flex items-center text-sm">
                            <User className="w-4 h-4 mr-2 text-gray-400" />
                            <span className="truncate">{fsn.fsn_contact_name || 'N/A'}</span>
                          </div>
                        </div>

                        {/* Products */}
                        <div className="col-span-1">
                          <div className="text-sm">
                            {fsn.products && fsn.products.length > 0 ? (
                              <>
                                <div className="text-xs font-medium text-blue-700 mb-1">
                                  {fsn.products.length} product
                                </div>
                                <div className="max-h-32 overflow-y-auto space-y-0.5 pr-1">
                                  {fsn.products.map((product) => (
                                    <div key={product.fsn_product_id} className="text-xs text-blue-900 break-words" title={product.product_name}>
                                      {product.product_name}
                                    </div>
                                  ))}
                                </div>
                              </>
                            ) : (
                              <div className="text-sm">
                                <div className="font-medium text-gray-900">Total: {fsn.product_count || 0}</div>
                                <div className="text-xs text-gray-500">products</div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Status */}
                        <div className="col-span-1">
                          {getStatusBadge(
                            // If there are products waiting for approval, show "waiting for approval" status
                            // Otherwise show the overall FSN status
                            fsn.products && fsn.products.length > 0 
                              ? 'waiting for approval' 
                              : fsn.fsn_status
                          )}
                        </div>

                        {/* Dates */}
                        <div className="col-span-2">
                          <div className="text-sm">
                            <div className="flex items-center mb-1">
                              <Calendar className="w-3 h-3 mr-1 text-gray-400" />
                              <span className="text-xs text-gray-500">FSN:</span>
                              <span className="ml-1">{new Date(fsn.fsn_date).toLocaleDateString()}</span>
                            </div>
                            {fsn.fsn_target_date && (
                              <div className="flex items-center">
                                <Calendar className="w-3 h-3 mr-1 text-gray-400" />
                                <span className="text-xs text-gray-500">Target:</span>
                                <span className="ml-1">{new Date(fsn.fsn_target_date).toLocaleDateString()}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Created By */}
                        <div className="col-span-1">
                          <div className="text-sm">
                            <div className="font-medium">{fsn.created_by_name}</div>
                            <div className="text-xs text-gray-500">
                              {new Date(fsn.fsn_created_on).toLocaleDateString()}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="col-span-1">
                          <div className="flex gap-1">
                            <button
                              onClick={() => router.push(`/fsn/approval/view/${fsn.fsn_id}`)}
                              className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {((fsn.products && fsn.products.length > 0) || fsn.fsn_status === 'waiting for approval' || fsn.fsn_status === 'technical approved') && (
                              <button
                                onClick={() => handleOpenApproveModal(fsn.fsn_id)}
                                disabled={processing}
                                className="p-1 text-green-600 hover:bg-green-50 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Approve FSN"
                              >
                                <CheckCircle className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Send Back Modal */}
      {showSendBackModal && selectedFsnId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Send Back FSN</h2>
              <p className="text-sm text-gray-600 mt-1">
                Provide comments for the employee. The FSN will be sent back for reassessment.
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Comments <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={sendBackComments}
                  onChange={(e) => setSendBackComments(e.target.value)}
                  placeholder="Enter comments for the employee..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm resize-none"
                  rows={4}
                  disabled={processing}
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => {
                  setShowSendBackModal(false);
                  setSelectedFsnId(null);
                  setSendBackComments('');
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                disabled={processing}
              >
                Cancel
              </button>
              <button
                onClick={handleSendBack}
                disabled={processing || !sendBackComments.trim()}
                className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {processing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Sending Back...
                  </>
                ) : (
                  <>
                    <ArrowLeft className="w-4 h-4" />
                    Send Back
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approve Modal */}
      {showApproveModal && approvingFsnId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full my-8">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Approve FSN</h2>
              <p className="text-sm text-gray-600 mt-1">
                Review proposal prices and comments; Sham (CEO) approval moves products from waiting for approval to approved.
              </p>
            </div>
            
            <div className="p-6 max-h-96 overflow-y-auto">
              {loadingProducts ? (
                <div className="flex justify-center items-center py-8">
                  <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                  <span className="ml-2 text-gray-600">Loading products...</span>
                </div>
              ) : approvalProducts.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No products found for approval
                </div>
              ) : (
                <div className="space-y-4">
                  {approvalProducts.map((product) => (
                    <div key={product.fsn_product_id} className="border border-gray-200 rounded-lg p-4">
                      <h3 className="font-medium text-gray-900 mb-3">{product.product_name}</h3>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Proposal Price
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={product.proposal_price}
                            onChange={(e) => handleProductProposalPriceChange(product.fsn_product_id, e.target.value)}
                            placeholder="Enter proposal price"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                            disabled={processing}
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Comments
                          </label>
                          <textarea
                            value={product.proposal_comments}
                            onChange={(e) => handleProductProposalCommentsChange(product.fsn_product_id, e.target.value)}
                            placeholder="Enter comments (optional)"
                            rows={3}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
                            disabled={processing}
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
                  setShowApproveModal(false);
                  setApprovingFsnId(null);
                  setApprovalProducts([]);
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                disabled={processing}
              >
                Cancel
              </button>
              <button
                onClick={handleApprove}
                disabled={processing || loadingProducts}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {processing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Approving...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Approve
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}