//app/fsn/approval/view/[fsnId]/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../../../hooks/useEmployeeSession';
import {
  Calendar,
  Building,
  User,
  Package,
  FileText,
  ArrowLeft,
  Mail,
  Phone,
  Target,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  Send,
  RefreshCw,
  DollarSign
} from 'lucide-react';

interface FSNRecord {
  fsn_id: number;
  enquiry_id: number;
  enquiry_date: string;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_contact_email?: string;
  fsn_contact_phone?: string;
  fsn_target_date: string;
  fsn_required_delivery_schedules: string;
  fsn_test_procedures: string;
  fsn_special_instructions?: string;
  fsn_notes?: string;
  fsn_status: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for tech approval' | 'waiting for approval' | 'approved' | 'technical approved' | 'rejected';
  fsn_flag_status: number | null;
  fsn_created_on: string;
  fsn_modified_on: string;
  crm_enquiry_number: string;
  crm_opportunity_name: string;
  crm_contact_name: string;
  crm_organization_name: string;
  crm_type: string;
  crm_lead_source: string;
  crm_assigned_to: string;
  crm_amount: number;
  crm_expected_close_date: string;
  crm_sales_stage: string;
  crm_description: string;
}

interface FSNProduct {
  fsn_product_id: number;
  fsn_id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  product_description: string;
  product_category: string;
  product_price: number;
  quantity: number;
  specifications?: string;
  special_requirements?: string;
  fsn_hod_comment?: string | null;
  fsn_department_id?: number;
  fsn_product_assign_to?: number;
  fsn_status?: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for tech approval' | 'waiting for approval' | 'approved' | 'technical approved' | 'rejected';
  department_name?: string;
  assigned_employee_name?: string;
  fsn_proposal_price?: number | null;
  fsn_proposal_price_comments?: string | null;
  fsn_product_qty?: number;
  fsn_product_bom_cost?: number;
  fsn_product_comments?: string;
  fsn_product_feasibility?: string;
}

interface FSNAttachment {
  fsn_attachment_id: number;
  fsn_id: number;
  attachment_name: string;
  attachment_path: string;
  attachment_size: number;
  attachment_type: string;
  attachment_created_on: string;
}

interface FSNData {
  fsn: FSNRecord;
  products: FSNProduct[];
  attachments: FSNAttachment[];
}

interface Props {
  params: Promise<{ fsnId: string }>;
}

export default function FSNApprovalViewPage({ params }: Props) {
  const [fsnData, setFsnData] = useState<FSNData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fsnId, setFsnId] = useState<string>('');
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  
  // Approval state
  const [processing, setProcessing] = useState(false);
  const [showSendBackModal, setShowSendBackModal] = useState(false);
  const [sendBackComments, setSendBackComments] = useState('');
  const [departmentName, setDepartmentName] = useState<string | null>(null);
  
  // Product proposal prices and comments
  const [approvalProducts, setApprovalProducts] = useState<Array<{
    fsn_product_id: number;
    product_name: string;
    proposal_price: string;
    proposal_comments: string;
    fsn_status?: string;
  }>>([]);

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

  useEffect(() => {
    const getParams = async () => {
      const resolvedParams = await params;
      setFsnId(resolvedParams.fsnId);
    };
    getParams();
  }, [params]);

  useEffect(() => {
    if (!fsnId || sessionLoading) return;
    fetchFSNData();
  }, [fsnId, sessionLoading]);

  const fetchFSNData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/fsn/view/${fsnId}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();

      if (result.success) {
        const data = {
          ...result.data,
          products: Array.isArray(result.data.products) ? result.data.products : []
        };
        setFsnData(data);
        
        // Initialize approval products - focus on products waiting for approval
        const waitingProducts = data.products
          .filter((p: FSNProduct) => p.fsn_status === 'waiting for approval')
          .map((p: FSNProduct) => ({
            fsn_product_id: p.fsn_product_id,
            product_name: p.product_name || 'Unnamed Product',
            proposal_price: p.fsn_proposal_price ? p.fsn_proposal_price.toString() : '',
            proposal_comments: p.fsn_proposal_price_comments || '',
            fsn_status: p.fsn_status
          }));
        setApprovalProducts(waitingProducts);
      } else {
        setError(result.error || 'Failed to fetch FSN record');
      }
    } catch (err) {
      setError('Failed to fetch FSN record');
      console.error('Error fetching FSN data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!fsnId || !employee?.employee_id) {
      alert('Missing required information');
      return;
    }

    if (approvalProducts.length === 0) {
      alert('No products available for approval');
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
          fsn_id: parseInt(fsnId),
          action: 'approve',
          hod_employee_id: employee.employee_id,
          send_to_creator: false,
          products: approvalProducts.map(p => ({
            fsn_product_id: p.fsn_product_id,
            proposal_price: p.proposal_price ? parseFloat(p.proposal_price) : null,
            proposal_comments: p.proposal_comments || null
          }))
        })
      });

      const result = await response.json();
      if (result.success) {
        alert(result.message || 'FSN approved successfully');
        router.push('/fsn/approval/list');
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

  const handleSendBack = async () => {
    if (!fsnId || !sendBackComments.trim() || !employee?.employee_id) {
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
          fsn_id: parseInt(fsnId),
          action: 'send_back',
          comments: sendBackComments.trim(),
          hod_employee_id: employee.employee_id
        })
      });

      const result = await response.json();
      if (result.success) {
        alert(result.message || 'FSN sent back successfully');
        router.push('/fsn/approval/list');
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

  const getStatusBadge = (status: string) => {
    const configs: Record<string, { bg: string; text: string; label: string; icon: any }> = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft', icon: Clock },
      'submitted to technical': { bg: 'bg-sky-100', text: 'text-sky-800', label: 'Submitted to Technical', icon: AlertCircle },
      'assign employee': { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Assign Employee', icon: AlertCircle },
      'feasibility analysis': { bg: 'bg-indigo-100', text: 'text-indigo-800', label: 'Feasibility Analysis', icon: Clock },
      'waiting for tech approval': { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Waiting for Tech Approval', icon: AlertCircle },
      'waiting for approval': { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Waiting for Approval', icon: AlertCircle },
      approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved', icon: CheckCircle },
      'technical approved': { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Technical Approved', icon: CheckCircle },
      rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected', icon: XCircle }
    };

    const config = configs[status] || configs.draft;
    const Icon = config.icon;

    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${config.bg} ${config.text}`}>
        <Icon className="w-4 h-4" />
        {config.label}
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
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
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-gray-600">Loading FSN record...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-red-800 mb-2">Error</h2>
            <p className="text-red-600 mb-4">{error}</p>
            <button
              onClick={() => router.back()}
              className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700"
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!fsnData) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">
            <p className="text-gray-500">FSN record not found</p>
          </div>
        </div>
      </div>
    );
  }

  const { fsn, products, attachments } = fsnData;
  const waitingProducts = products.filter(p => p.fsn_status === 'waiting for approval');
  const allProducts = products;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/fsn/approval/list')}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{fsn.fsn_num}</h1>
              <p className="text-gray-600">FSN Approval View</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {getStatusBadge(fsn.fsn_status)}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content - Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* FSN Information */}
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                FSN Information
              </h2>
             
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">FSN Number</label>
                  <p className="text-gray-900 font-semibold">{fsn.fsn_num}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">FSN Date</label>
                  <p className="text-gray-900">{formatDate(fsn.fsn_date)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Target Date</label>
                  <p className="text-gray-900 flex items-center gap-1">
                    <Target className="w-4 h-4 text-orange-500" />
                    {formatDate(fsn.fsn_target_date)}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Enquiry Number</label>
                  <p className="text-gray-900">{fsn.crm_enquiry_number || 'N/A'}</p>
                </div>
              </div>

              {fsn.fsn_required_delivery_schedules && (
                <div className="mt-4">
                  <label className="text-sm font-medium text-gray-500">Required Delivery Schedules</label>
                  <p className="text-gray-900 mt-1">{fsn.fsn_required_delivery_schedules}</p>
                </div>
              )}

              {fsn.fsn_test_procedures && (
                <div className="mt-4">
                  <label className="text-sm font-medium text-gray-500">Test Procedures</label>
                  <p className="text-gray-900 mt-1 whitespace-pre-wrap">{fsn.fsn_test_procedures}</p>
                </div>
              )}
            </div>

            {/* Organization Information */}
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Building className="w-5 h-5 text-green-600" />
                Organization Details
              </h2>
             
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Organization Name</label>
                  <p className="text-gray-900 font-semibold">{fsn.fsn_organization_name || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Contact Name</label>
                  <p className="text-gray-900 flex items-center gap-1">
                    <User className="w-4 h-4 text-blue-500" />
                    {fsn.fsn_contact_name || 'N/A'}
                  </p>
                </div>
                {fsn.fsn_contact_email && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Email</label>
                    <p className="text-gray-900 flex items-center gap-1">
                      <Mail className="w-4 h-4 text-blue-500" />
                      <a href={`mailto:${fsn.fsn_contact_email}`} className="text-blue-600 hover:underline">
                        {fsn.fsn_contact_email}
                      </a>
                    </p>
                  </div>
                )}
                {fsn.fsn_contact_phone && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Contact Phone</label>
                    <p className="text-gray-900 flex items-center gap-1">
                      <Phone className="w-4 h-4 text-green-500" />
                      <a href={`tel:${fsn.fsn_contact_phone}`} className="text-blue-600 hover:underline">
                        {fsn.fsn_contact_phone}
                      </a>
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Products Waiting for Approval */}
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Package className="w-5 h-5 text-purple-600" />
                Products Waiting for Approval ({waitingProducts.length})
              </h2>
             
              {waitingProducts.length > 0 ? (
                <div className="space-y-4">
                  {approvalProducts.map((approvalProduct) => {
                    const product = allProducts.find(p => p.fsn_product_id === approvalProduct.fsn_product_id);
                    return (
                      <div key={approvalProduct.fsn_product_id} className="border border-blue-200 rounded-lg p-4 bg-blue-50">
                        <div className="flex justify-between items-start mb-3">
                          <h3 className="font-semibold text-gray-900">{approvalProduct.product_name}</h3>
                          {getStatusBadge(approvalProduct.fsn_status || 'waiting for approval')}
                        </div>
                        
                        {product && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm mb-3 text-gray-600">
                            <div>
                              <span className="font-medium">Code:</span> {product.product_code || 'N/A'}
                            </div>
                            <div>
                              <span className="font-medium">Category:</span> {product.product_category || 'N/A'}
                            </div>
                            <div>
                              <span className="font-medium">Quantity:</span> {product.fsn_product_qty || product.quantity || 'N/A'}
                            </div>
                            {product.fsn_product_bom_cost && (
                              <div>
                                <span className="font-medium">BOM Cost:</span> ₹{product.fsn_product_bom_cost.toLocaleString('en-IN')}
                              </div>
                            )}
                            {product.fsn_product_feasibility && (
                              <div>
                                <span className="font-medium">Feasibility:</span> {product.fsn_product_feasibility}
                              </div>
                            )}
                          </div>
                        )}

                        {product?.fsn_product_comments && (
                          <div className="mb-3 p-2 bg-white rounded border border-gray-200">
                            <label className="text-xs font-medium text-gray-500">Technical Comments</label>
                            <p className="text-sm text-gray-900 mt-1">{product.fsn_product_comments}</p>
                          </div>
                        )}

                        <div className="space-y-3">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Proposal Price <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                              <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                              <input
                                type="number"
                                step="0.01"
                                value={approvalProduct.proposal_price}
                                onChange={(e) => handleProductProposalPriceChange(approvalProduct.fsn_product_id, e.target.value)}
                                placeholder="Enter proposal price"
                                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                disabled={processing}
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Comments
                            </label>
                            <textarea
                              value={approvalProduct.proposal_comments}
                              onChange={(e) => handleProductProposalCommentsChange(approvalProduct.fsn_product_id, e.target.value)}
                              placeholder="Enter comments (optional)"
                              rows={3}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
                              disabled={processing}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Package className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p>No products waiting for approval</p>
                </div>
              )}
            </div>

            {/* All Products (for reference) */}
            {allProducts.length > waitingProducts.length && (
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Package className="w-5 h-5 text-gray-600" />
                  All Products ({allProducts.length})
                </h2>
                <div className="space-y-2">
                  {allProducts.map((product) => (
                    <div key={product.fsn_product_id} className="flex justify-between items-center p-2 border rounded">
                      <span className="text-sm font-medium">{product.product_name}</span>
                      {getStatusBadge(product.fsn_status || 'draft')}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* Action Panel */}
            <div className="bg-white rounded-lg shadow-sm border p-6 sticky top-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Actions</h2>
              
              <div className="space-y-3">
                {waitingProducts.length > 0 && (
                  <button
                    onClick={handleApprove}
                    disabled={processing || approvalProducts.length === 0}
                    className="w-full bg-green-600 text-white px-4 py-3 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
                  >
                    {processing ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        Approving...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-5 h-5" />
                        Approve FSN
                      </>
                    )}
                  </button>
                )}
                
                <button
                  onClick={() => setShowSendBackModal(true)}
                  disabled={processing}
                  className="w-full bg-orange-600 text-white px-4 py-3 rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Send Back
                </button>
              </div>
            </div>

            {/* FSN Summary */}
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Total Products:</span>
                  <span className="font-medium">{allProducts.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Waiting for Approval:</span>
                  <span className="font-medium text-blue-600">{waitingProducts.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Created On:</span>
                  <span className="font-medium">{formatDate(fsn.fsn_created_on)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Modified On:</span>
                  <span className="font-medium">{formatDate(fsn.fsn_modified_on)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Send Back Modal */}
      {showSendBackModal && (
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
    </div>
  );
}

