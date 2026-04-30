//app/fsn/view/[fsnId]/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';
import {
  Calendar,
  Building,
  User,
  Package,
  FileText,
  Download,
  ArrowLeft,
  Mail,
  Phone,
  Target,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  UserCheck,
  ChevronRight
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
  fsn_status: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for Tech Approval' | 'waiting for tech approval' | 'technical approved' | 'waiting for approval' | 'approved' | 'rejected';
  fsn_flag_status: number | null;
  fsn_created_on: string;
  fsn_modified_on: string;
  // Enquiry details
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
  fsn_status?: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for Tech Approval' | 'waiting for tech approval' | 'technical approved' | 'waiting for approval' | 'approved' | 'rejected';
  department_name?: string;
  assigned_employee_name?: string;
  fsn_proposal_price?: number | null;
  fsn_proposal_price_comments?: string | null;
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

interface Employee {
  employee_id: number;
  employee_first_name: string;
  employee_last_name: string;
  employee_designation: string;
}

const FSNViewPage = ({ params }: Props) => {
  const [fsnData, setFsnData] = useState<FSNData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fsnId, setFsnId] = useState<string>('');
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
 
  // Assignment modal state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<FSNProduct | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [assigning, setAssigning] = useState(false);
 
  // Approval state
  const [approvalComments, setApprovalComments] = useState('');
  const [processing, setProcessing] = useState(false);
  const [showSendBackModal, setShowSendBackModal] = useState(false);
  const [productComments, setProductComments] = useState<Record<number, string>>({});
  
  // Proposal price state
  const [proposalPrices, setProposalPrices] = useState<Record<number, string>>({});
  const [proposalPriceComments, setProposalPriceComments] = useState<Record<number, string>>({});
  const [savingProposalPrice, setSavingProposalPrice] = useState<Record<number, boolean>>({});
  
  // Confirmation modal state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingProductId, setPendingProductId] = useState<number | null>(null);
  const [pendingPrice, setPendingPrice] = useState<string>('');
  const [pendingComments, setPendingComments] = useState<string>('');
 
  // Check if user is HOD
  const isHOD = employee?.employee_designation === 'Manager';

  useEffect(() => {
    const getParams = async () => {
      const resolvedParams = await params;
      setFsnId(resolvedParams.fsnId);
    };
    getParams();
  }, [params]);

  useEffect(() => {
    if (!fsnId || sessionLoading) return;
    fetchFSNData(undefined);
  }, [fsnId, sessionLoading]);

  const fetchFSNData = async (departmentId?: number) => {
    try {
      setLoading(true);
      setError(null);
      const query = departmentId ? `?departmentId=${departmentId}` : '';
      const response = await fetch(`/api/fsn/view/${fsnId}${query}`);
      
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

  const fetchEmployees = async (departmentId: number) => {
    try {
      const response = await fetch(`/api/fsn/employees?departmentId=${departmentId}`);
      const data = await response.json();
      setEmployees(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching employees:', error);
      setEmployees([]);
    }
  };

  const handleAssignClick = (product: FSNProduct) => {
    if (!product.fsn_department_id) return;
    setSelectedProduct(product);
    setSelectedEmployeeId('');
    setShowAssignModal(true);
    fetchEmployees(product.fsn_department_id);
  };

  const handleAssign = async () => {
    if (!selectedProduct || !selectedEmployeeId || !employee?.department_id) {
      alert('Please select an employee');
      return;
    }

    try {
      setAssigning(true);
      const response = await fetch('/api/fsn/unassigned/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fsn_product_id: selectedProduct.fsn_product_id,
          employee_id: parseInt(selectedEmployeeId),
          hod_department_id: employee.department_id,
        }),
      });

      const result = await response.json();

      if (result.success) {
        alert('FSN assigned successfully');
        setShowAssignModal(false);
        setSelectedProduct(null);
        setSelectedEmployeeId('');
        fetchFSNData(undefined);
      } else {
        alert(result.error || 'Failed to assign FSN');
      }
    } catch (error) {
      console.error('Error assigning FSN:', error);
      alert('Failed to assign FSN');
    } finally {
      setAssigning(false);
    }
  };

  const handleApprove = async () => {
    if (!fsnId || !employee?.employee_id) {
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
          fsn_id: parseInt(fsnId),
          action: 'approve',
          comments: approvalComments.trim() || undefined,
          hod_employee_id: employee.employee_id
        })
      });

      const result = await response.json();
      if (result.success) {
        alert(result.message || 'FSN approved successfully');
        setApprovalComments('');
        fetchFSNData(undefined);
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
    if (!fsnId || !approvalComments.trim() || !employee?.employee_id) {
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
          comments: approvalComments.trim(),
          hod_employee_id: employee.employee_id
        })
      });

      const result = await response.json();
      if (result.success) {
        alert(result.message || 'FSN sent back successfully');
        setApprovalComments('');
        fetchFSNData(undefined);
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

  const handleConfirmSave = async () => {
    if (!pendingProductId) return;

    try {
      setSavingProposalPrice(prev => ({ ...prev, [pendingProductId]: true }));
      const response = await fetch('/api/fsn/product-proposal-price', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fsn_product_id: pendingProductId,
          proposal_price: pendingPrice.trim(),
          proposal_comments: pendingComments.trim() || null
        })
      });

      const result = await response.json();
      if (result.success) {
        alert('Proposal price and comments saved successfully');
        setShowConfirmModal(false);
        setPendingProductId(null);
        setPendingPrice('');
        setPendingComments('');
        fetchFSNData(undefined);
      } else {
        alert(result.error || 'Failed to save proposal price and comments');
      }
    } catch (error) {
      console.error('Error saving proposal price and comments:', error);
      alert('Failed to save proposal price and comments');
    } finally {
      setSavingProposalPrice(prev => ({ ...prev, [pendingProductId]: false }));
    }
  };

  const getStatusBadge = (status: string) => {
    const normalizedStatus = status?.toLowerCase().trim() || '';
    
    const configs: Record<string, { bg: string; text: string; label: string; icon: any }> = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft', icon: Clock },
      'submitted to technical': { bg: 'bg-sky-100', text: 'text-sky-800', label: 'Submitted to Technical', icon: AlertCircle },
      'assign employee': { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Assign Employee', icon: AlertCircle },
      'feasibility analysis': { bg: 'bg-indigo-100', text: 'text-indigo-800', label: 'Feasibility Analysis', icon: Clock },
      'waiting for tech approval': { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Waiting for Tech Approval', icon: AlertCircle },
      'technical approved': { bg: 'bg-teal-100', text: 'text-teal-800', label: 'Technical Approved', icon: CheckCircle },
      'waiting for approval': { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Waiting for Approval', icon: AlertCircle },
      approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved', icon: CheckCircle },
      rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected', icon: XCircle }
    };

    const config = configs[normalizedStatus] || configs.draft;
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

  const formatDateTime = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getProductStatusBadge = (status?: string) => {
    if (!status) return null;
    const normalizedStatus = status.toLowerCase().trim();
    
    const configs: Record<string, { label: string; bg: string; text: string }> = {
      draft: { label: 'Draft', bg: 'bg-gray-100', text: 'text-gray-800' },
      'submitted to technical': { label: 'Submitted to Technical', bg: 'bg-sky-100', text: 'text-sky-800' },
      'assign employee': { label: 'Assign Employee', bg: 'bg-amber-100', text: 'text-amber-800' },
      'feasibility analysis': { label: 'Feasibility Analysis', bg: 'bg-indigo-100', text: 'text-indigo-800' },
      'waiting for tech approval': { label: 'Waiting for Tech Approval', bg: 'bg-orange-100', text: 'text-orange-800' },
      'technical approved': { label: 'Technical Approved', bg: 'bg-teal-100', text: 'text-teal-800' },
      'waiting for approval': { label: 'Waiting for Approval', bg: 'bg-blue-100', text: 'text-blue-800' },
      approved: { label: 'Approved', bg: 'bg-green-100', text: 'text-green-800' },
      rejected: { label: 'Rejected', bg: 'bg-red-100', text: 'text-red-800' }
    };

    const config = configs[normalizedStatus] || configs.draft;
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  const handleDownloadAttachment = (attachment: FSNAttachment) => {
    const link = document.createElement('a');
    link.href = attachment.attachment_path;
    link.download = attachment.attachment_name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading || sessionLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center min-h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-2 text-gray-600">Loading FSN record...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-red-800 mb-2">Error</h2>
          <p className="text-red-600">{error}</p>
          <button
            onClick={() => router.back()}
            className="mt-4 bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (!fsnData) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center">
          <p className="text-gray-500">FSN record not found</p>
        </div>
      </div>
    );
  }

  const { fsn, products, attachments } = fsnData;
  // Only show proposal price and comments when FSN status is exactly 'technical approved'
  // Hide for all other statuses: draft, submitted to technical, assign employee, 
  // feasibility analysis, waiting for tech approval, waiting for approval, approved, rejected
  const normalizedStatus = fsn.fsn_status ? fsn.fsn_status.toLowerCase().trim() : '';
  const isTechnicalApproved = normalizedStatus === 'technical approved';

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Breadcrumb */}
      <div className="mb-6">
        <nav className="flex items-center space-x-2 text-sm text-gray-600">
          <Link
            href="/fsn/list"
            className="text-blue-600 hover:text-blue-800 transition-colors font-medium"
          >
            All
          </Link>
          {fsn && (
            <>
              <ChevronRight size={16} className="text-gray-400" />
              <span className="text-gray-900 font-semibold truncate max-w-md">
                {fsn.fsn_num}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{fsn.fsn_num}</h1>
          </div>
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

            {fsn.fsn_notes && (
              <div className="mt-4">
                <label className="text-sm font-medium text-gray-500">Notes</label>
                <p className="text-gray-900 mt-1 whitespace-pre-wrap">{fsn.fsn_notes}</p>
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

          {/* Products */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-purple-600" />
              Products ({products.length})
            </h2>
           
            {products.length > 0 ? (
              <div className="space-y-4">
                {products.map((product, index) => {
                    const isUnassigned = !product.fsn_product_assign_to;
                    const belongsToHODDept = isHOD && product.fsn_department_id === employee?.department_id;
                    const canAssign = isUnassigned && belongsToHODDept;
                   
                    return (
                      <div key={product.fsn_product_id} className="border rounded-lg p-4 bg-gray-50">
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="font-semibold text-gray-900">{product.product_name}</h3>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-500">#{index + 1}</span>
                            {getProductStatusBadge(product.fsn_status)}
                            {canAssign && (
                              <button
                                onClick={() => handleAssignClick(product)}
                                className="px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1"
                              >
                                <UserCheck className="w-3 h-3" />
                                Assign
                              </button>
                            )}
                            {!isUnassigned && product.assigned_employee_name && (
                              <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-lg">
                                Assigned to: {product.assigned_employee_name}
                              </span>
                            )}
                          </div>
                        </div>
                       
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm mb-2">
                          <div>
                            <span className="text-gray-500">Code:</span>
                            <span className="ml-1 text-gray-900">{product.product_code || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Category:</span>
                            <span className="ml-1 text-gray-900">{product.product_category || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Quantity:</span>
                            <span className="ml-1 text-gray-900 font-semibold">{product.quantity || 'N/A'}</span>
                          </div>
                        </div>
                       
                        {product.department_name && (
                          <div className="text-xs text-gray-500 mt-2">
                            Department: {product.department_name}
                          </div>
                        )}

                        {/* Proposal Price and Comments Section - ONLY show when FSN status is EXACTLY 'technical approved' */}
                        {/* Hidden for ALL other statuses: draft, submitted to technical, assign employee, feasibility analysis, waiting for tech approval, waiting for approval, approved, rejected */}
                        {isTechnicalApproved ? (
                          <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                            <label className="block text-sm font-medium text-green-800 mb-3">
                              Proposal Price
                            </label>
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-600">₹</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={proposalPrices[product.fsn_product_id] !== undefined 
                                    ? proposalPrices[product.fsn_product_id] 
                                    : (product.fsn_proposal_price !== null && product.fsn_proposal_price !== undefined 
                                        ? product.fsn_proposal_price.toString() 
                                        : '')}
                                  onChange={(e) => setProposalPrices(prev => ({
                                    ...prev,
                                    [product.fsn_product_id]: e.target.value
                                  }))}
                                  placeholder="Enter proposal price"
                                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                  Comments
                                </label>
                                <textarea
                                  value={proposalPriceComments[product.fsn_product_id] !== undefined 
                                    ? proposalPriceComments[product.fsn_product_id] 
                                    : (product.fsn_proposal_price_comments || '')}
                                  onChange={(e) => setProposalPriceComments(prev => ({
                                    ...prev,
                                    [product.fsn_product_id]: e.target.value
                                  }))}
                                  placeholder="Enter comments..."
                                  rows={3}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm resize-none"
                                />
                              </div>
                              <button
                                onClick={() => {
                                  const price = proposalPrices[product.fsn_product_id] !== undefined 
                                    ? proposalPrices[product.fsn_product_id] 
                                    : (product.fsn_proposal_price !== null && product.fsn_proposal_price !== undefined 
                                        ? product.fsn_proposal_price.toString() 
                                        : '');
                                  const comments = proposalPriceComments[product.fsn_product_id] !== undefined 
                                    ? proposalPriceComments[product.fsn_product_id] 
                                    : (product.fsn_proposal_price_comments || '');
                                  
                                  if (!price || price.trim() === '') {
                                    alert('Please enter a proposal price');
                                    return;
                                  }

                                  // Show confirmation modal
                                  setPendingProductId(product.fsn_product_id);
                                  setPendingPrice(price);
                                  setPendingComments(comments);
                                  setShowConfirmModal(true);
                                }}
                                disabled={savingProposalPrice[product.fsn_product_id]}
                                className="w-full px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                              >
                                {savingProposalPrice[product.fsn_product_id] ? (
                                  <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                                    Saving...
                                  </>
                                ) : (
                                  'Save Proposal Price & Comments'
                                )}
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Package className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>No products added to this FSN</p>
                </div>
              )}
          </div>

          {/* Approval Section - Show only if FSN is waiting for approval */}
          {/* {(fsn.fsn_status?.toLowerCase() === 'waiting for approval' || 
            fsn.fsn_status?.toLowerCase() === 'waiting for tech approval') && (
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                Approval Actions
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Comments (required for Send Back)
                  </label>
                  <textarea
                    value={approvalComments}
                    onChange={(e) => setApprovalComments(e.target.value)}
                    placeholder="Enter your comments here..."
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm resize-none"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleApprove}
                    disabled={processing}
                    className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-medium"
                  >
                    <CheckCircle className="w-4 h-4" />
                    {processing ? 'Processing...' : 'Approve'}
                  </button>
                  <button
                    onClick={handleSendBack}
                    disabled={processing || !approvalComments.trim()}
                    className="px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-medium"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {processing ? 'Processing...' : 'Send Back'}
                  </button>
                </div>
              </div>
            </div>
          )} */}
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">
          {/* Enquiry Information */}
          {fsn.crm_enquiry_number && (
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Related Enquiry</h2>
             
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-gray-500">Enquiry Number</label>
                  <p className="text-blue-600 font-semibold">{fsn.crm_enquiry_number}</p>
                </div>
                {fsn.crm_opportunity_name && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Enquiry Name</label>
                    <p className="text-gray-900">{fsn.crm_opportunity_name}</p>
                  </div>
                )}
                {fsn.crm_assigned_to && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Assigned To</label>
                    <p className="text-gray-900">{fsn.crm_assigned_to}</p>
                  </div>
                )}
                {fsn.crm_sales_stage && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Sales Stage</label>
                    <p className="text-gray-900">{fsn.crm_sales_stage}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Attachments */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              Attachments ({attachments.length})
            </h2>
           
            {attachments.length > 0 ? (
              <div className="space-y-3">
                {attachments.map((attachment) => (
                  <div key={attachment.fsn_attachment_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {attachment.attachment_name}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span>{formatFileSize(attachment.attachment_size)}</span>
                        <span>•</span>
                        <span>{attachment.attachment_type}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDownloadAttachment(attachment)}
                      className="ml-2 p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
                      title="Download"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-gray-500">
                <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                <p className="text-sm">No attachments</p>
              </div>
            )}
          </div>

          {/* Record Information */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Record Information</h2>
           
            <div className="space-y-3 text-sm">
              <div>
                <label className="text-gray-500">Created On</label>
                <p className="text-gray-900 flex items-center gap-1">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  {formatDateTime(fsn.fsn_created_on)}
                </p>
              </div>
              <div>
                <label className="text-gray-500">Last Modified</label>
                <p className="text-gray-900 flex items-center gap-1">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  {formatDateTime(fsn.fsn_modified_on)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Assign Modal */}
      {showAssignModal && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Assign FSN Product to Employee</h2>
              <p className="text-sm text-gray-600 mt-1">
                Product: {selectedProduct.product_name}
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Employee <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                >
                  <option value="">Select an employee...</option>
                  {employees.map((emp) => (
                    <option key={emp.employee_id} value={emp.employee_id}>
                      {emp.employee_first_name} {emp.employee_last_name} ({emp.employee_designation})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => {
                  setShowAssignModal(false);
                  setSelectedProduct(null);
                  setSelectedEmployeeId('');
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                disabled={assigning}
              >
                Cancel
              </button>
              <button
                onClick={handleAssign}
                disabled={assigning || !selectedEmployeeId}
                className="px-4 py-2 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transition-all shadow-md font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {assigning ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    Assigning...
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    Assign
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Proposal Price */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Confirm Save</h2>
            </div>

            <div className="p-6">
              <p className="text-gray-700 mb-4">
                Do you want to send it to Sham (CEO) for approval?
              </p>
            </div>

            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => {
                  setShowConfirmModal(false);
                  setPendingProductId(null);
                  setPendingPrice('');
                  setPendingComments('');
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                disabled={savingProposalPrice[pendingProductId || 0]}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSave}
                disabled={savingProposalPrice[pendingProductId || 0]}
                className="px-4 py-2 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transition-all shadow-md font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {savingProposalPrice[pendingProductId || 0] ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Yes, Send
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FSNViewPage;

