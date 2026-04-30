//app/fsn/technical-approval/view/[fsnId]/page.tsx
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
  RefreshCw
} from 'lucide-react';
import { toast } from 'react-hot-toast';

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
  fsn_technical_comments?: string;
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

export default function FSNTechnicalApprovalViewPage({ params }: Props) {
  const [fsnData, setFsnData] = useState<FSNData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fsnId, setFsnId] = useState<string>('');
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  
  // Approval state
  const [processing, setProcessing] = useState(false);
  const [processingProductId, setProcessingProductId] = useState<number | null>(null);
  const [showSendBackModal, setShowSendBackModal] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [sendBackComments, setSendBackComments] = useState('');
  const [departmentName, setDepartmentName] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [actualDepartmentId, setActualDepartmentId] = useState<number | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);

  // Fetch department name and check authorization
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
        const deptId = data.employee?.department_id ? Number(data.employee.department_id) : null;
        const deptName = data.employee?.department_name || '';
        const designation = data.employee?.employee_designation || '';
        
        setDepartmentName(deptName);
        setDepartmentId(deptId);

        const normalizedDesignation = designation.toLowerCase().trim();
        const normalizedDeptName = deptName.toLowerCase().trim();

        // Handle special case: Associate Director in Application department
        // They might have department_id = 6 (Top Management) but should see Application department products
        let actualDeptId = deptId;
        if (normalizedDeptName === 'application' && normalizedDesignation === 'associate director') {
          // Fetch Application department ID from all departments
          try {
            const deptRes = await fetch('/api/department', { cache: 'no-store' });
            if (deptRes.ok) {
              const deptData = await deptRes.json();
              const appDept = deptData.find((d: any) => d.department_name?.toLowerCase() === 'application');
              if (appDept?.department_id) {
                actualDeptId = Number(appDept.department_id);
              }
            }
          } catch (error) {
            console.error('Error fetching Application department ID:', error);
          }
        }
        setActualDepartmentId(actualDeptId);

        // Check authorization - same as technical approval list page
        const isAssociateDirectorInApplication = normalizedDeptName === 'application' && 
                                               normalizedDesignation === 'associate director';
        const isRDDirector = deptId === 4 && (normalizedDesignation === 'director' || normalizedDesignation.includes('director'));
        const isRDManager = deptId === 4 && (normalizedDesignation === 'manager' || normalizedDesignation.includes('manager'));
        const isSoftwareDevDirector = deptId === 1 && (normalizedDesignation === 'director' || normalizedDesignation.includes('director'));
        const isSoftwareDevManager = deptId === 1 && (normalizedDesignation === 'manager' || normalizedDesignation.includes('manager'));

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
    }
  }, [employee, sessionLoading, employee?.employee_number]);

  useEffect(() => {
    const getParams = async () => {
      const resolvedParams = await params;
      setFsnId(resolvedParams.fsnId);
    };
    getParams();
  }, [params]);

  useEffect(() => {
    if (!fsnId || sessionLoading || checkingAccess) return;
    fetchFSNData();
  }, [fsnId, sessionLoading, checkingAccess, actualDepartmentId]);

  const fetchFSNData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Build query params with departmentId if available
      const params = new URLSearchParams();
      if (actualDepartmentId !== null) {
        params.append('departmentId', actualDepartmentId.toString());
      }
      
      const url = `/api/fsn/view/${fsnId}${params.toString() ? '?' + params.toString() : ''}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();

      if (result.success) {
        const data = {
          ...result.data,
          products: Array.isArray(result.data.products) ? result.data.products : []
        };
        // Debug: Log products to check their status
        console.log('FSN Products:', data.products.map((p: any) => ({
          id: p.fsn_product_id,
          name: p.product_name,
          status: p.fsn_status,
          department_id: p.fsn_department_id
        })));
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

  const handleApprove = async (productId: number) => {
    if (!fsnId || !employee?.employee_id) {
      toast.error('Missing required information');
      return;
    }

    try {
      setProcessingProductId(productId);
      const response = await fetch('/api/fsn/approval/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fsn_id: parseInt(fsnId),
          action: 'approve',
          hod_employee_id: employee.employee_id,
          send_to_creator: true, // Set to true to mark as technical approved and send back to creator
          products: [{ fsn_product_id: productId }] // Approve specific product using products array format
        })
      });

      const result = await response.json();
      if (result.success) {
        toast.success(result.message || 'Product approved successfully');
        // Refresh the FSN data
        await fetchFSNData();
      } else {
        toast.error(result.error || 'Failed to approve product');
      }
    } catch (error) {
      console.error('Error approving product:', error);
      toast.error('Error approving product');
    } finally {
      setProcessingProductId(null);
    }
  };

  const handleSendBack = async () => {
    if (!fsnId || !selectedProductId || !sendBackComments.trim() || !employee?.employee_id) {
      toast.error('Please provide comments');
      return;
    }

    try {
      setProcessingProductId(selectedProductId);
      const response = await fetch('/api/fsn/approval/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fsn_id: parseInt(fsnId),
          action: 'send_back',
          comments: sendBackComments.trim(),
          hod_employee_id: employee.employee_id,
          products: [{ fsn_product_id: selectedProductId }] // Send back specific product using products array format
        })
      });

      const result = await response.json();
      if (result.success) {
        toast.success(result.message || 'Product sent back successfully');
        setShowSendBackModal(false);
        setSelectedProductId(null);
        setSendBackComments('');
        // Refresh the FSN data
        await fetchFSNData();
      } else {
        toast.error(result.error || 'Failed to send back product');
      }
    } catch (error) {
      console.error('Error sending back product:', error);
      toast.error('Error sending back product');
    } finally {
      setProcessingProductId(null);
    }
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

  if (loading || sessionLoading || checkingAccess) {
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

  if (isUnauthorized) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col justify-center items-center min-h-64">
            <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center max-w-md">
              <h2 className="text-2xl font-bold text-red-800 mb-4">Unauthorized Access</h2>
              <p className="text-red-600 mb-6">
                You do not have permission to access the Technical Approval FSN View page. This page is restricted to:
                <ul className="list-disc list-inside mt-3 text-left text-sm">
                  <li>Application department - Associate Director</li>
                  <li>R&D department - Director and Manager</li>
                  <li>Software Development department - Director and Manager</li>
                </ul>
              </p>
              <button
                onClick={() => router.push('/fsn/technical-approval/list')}
                className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition-colors"
              >
                Go to Technical Approval List
              </button>
            </div>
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
  
  // Debug: Log all products and their statuses
  console.log('=== FSN Products Debug ===');
  console.log('Total products received:', products.length);
  console.log('User department ID:', actualDepartmentId);
  console.log('All products:', products.map((p: any) => ({
    id: p.fsn_product_id,
    name: p.product_name,
    status: p.fsn_status,
    statusType: typeof p.fsn_status,
    department_id: p.fsn_department_id,
    department_name: p.department_name
  })));
  
  // Filter products to show only those waiting for tech approval
  // Database stores it as 'waiting for Tech Approval' (with capital T)
  const waitingProducts = products.filter(p => {
    const status = (p.fsn_status || '').toString().trim();
    const statusLower = status.toLowerCase();
    
    // Check for 'waiting for Tech Approval' status (case-insensitive)
    // Database uses: 'waiting for Tech Approval' (exact match with capital T)
    const isWaitingForTechApproval = 
      status === 'waiting for Tech Approval' ||
      statusLower === 'waiting for tech approval' ||
      (statusLower.includes('waiting') && statusLower.includes('tech') && statusLower.includes('approval'));
    
    console.log(`[FILTER] Product: "${p.product_name}", Status: "${status}", IsWaiting: ${isWaitingForTechApproval}, Dept: ${p.fsn_department_id}, UserDept: ${actualDepartmentId}`);
    
    if (!isWaitingForTechApproval) {
      return false;
    }
    
    // TEMPORARILY: Show all products with this status regardless of department for debugging
    // TODO: Re-enable department filtering once we confirm products are showing
    return true;
    
    // Original department filtering (commented out for debugging):
    // If user has a department, show products matching that department OR products with no department
    // if (actualDepartmentId !== null) {
    //   const matchesDepartment = p.fsn_department_id === actualDepartmentId || p.fsn_department_id === null;
    //   return matchesDepartment;
    // }
    // return true;
  });
  
  console.log('=== Filtering Results ===');
  console.log('Filtered waiting products:', waitingProducts.length, 'out of', products.length, 'total products');
  console.log('Waiting products:', waitingProducts.map((p: any) => ({
    name: p.product_name,
    status: p.fsn_status,
    department_id: p.fsn_department_id
  })));
  
  // Filter out draft products - don't show them
  const allProducts = products.filter(p => p.fsn_status && p.fsn_status.toLowerCase() !== 'draft');

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/fsn/technical-approval/list')}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{fsn.fsn_num}</h1>
              <p className="text-gray-600">Technical Approval View</p>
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

            

            {/* Products Waiting for Tech Approval */}
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Package className="w-5 h-5 text-purple-600" />
                Products Waiting for Tech Approval ({waitingProducts.length})
              </h2>
             
              {waitingProducts.length > 0 ? (
                <div className="space-y-4">
                  {waitingProducts.map((product) => (
                    <div key={product.fsn_product_id} className="border border-orange-200 rounded-lg p-4 bg-orange-50">
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="font-semibold text-gray-900">{product.product_name}</h3>
                        {getStatusBadge(product.fsn_status || 'waiting for tech approval')}
                      </div>
                      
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

                      {product.fsn_product_comments && (
                        <div className="mb-3 p-2 bg-white rounded border border-gray-200">
                          <label className="text-xs font-medium text-gray-500">Comments</label>
                          <p className="text-sm text-gray-900 mt-1">{product.fsn_product_comments}</p>
                        </div>
                      )}

                      {product.fsn_technical_comments && (
                        <div className="mb-3 p-2 bg-white rounded border border-gray-200">
                          <label className="text-xs font-medium text-gray-500">Technical Comments</label>
                          <p className="text-sm text-gray-900 mt-1">{product.fsn_technical_comments}</p>
                        </div>
                      )}

                      {product.fsn_hod_comment && (
                        <div className="mb-3 p-2 bg-blue-50 rounded border border-blue-200">
                          <label className="text-xs font-medium text-gray-500">HOD Comment</label>
                          <p className="text-sm text-gray-900 mt-1">{product.fsn_hod_comment}</p>
                        </div>
                      )}

                      {/* Product Action Buttons */}
                      <div className="mt-4 flex gap-3 pt-3 border-t border-orange-300">
                        <button
                          onClick={() => handleApprove(product.fsn_product_id)}
                          disabled={processingProductId === product.fsn_product_id || processingProductId !== null}
                          className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm font-medium"
                        >
                          {processingProductId === product.fsn_product_id ? (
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
                        <button
                          onClick={() => {
                            setSelectedProductId(product.fsn_product_id);
                            setSendBackComments('');
                            setShowSendBackModal(true);
                          }}
                          disabled={processingProductId !== null}
                          className="flex-1 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm font-medium"
                        >
                          <ArrowLeft className="w-4 h-4" />
                          Send Back
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Package className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p>No products waiting for tech approval</p>
                </div>
              )}
            </div>

            {/* All Products (for reference) */}
            {/* {allProducts.length > waitingProducts.length && (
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
            )} */}

            {/* Attachments */}
            {attachments.length > 0 && (
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  Attachments ({attachments.length})
                </h2>
                <div className="space-y-2">
                  {attachments.map((attachment) => (
                    <a
                      key={attachment.fsn_attachment_id}
                      href={attachment.attachment_path}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <span className="text-sm text-gray-900">{attachment.attachment_name}</span>
                      <span className="text-xs text-gray-500">
                        {(attachment.attachment_size / 1024).toFixed(2)} KB
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* FSN Summary */}
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Total Products:</span>
                  <span className="font-medium">{allProducts.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Waiting for Tech Approval:</span>
                  <span className="font-medium text-orange-600">{waitingProducts.length}</span>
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
                Please provide comments for sending back this FSN for additional feasibility analysis.
              </p>
            </div>
            <div className="p-6 space-y-4">
              {selectedProductId && (
                <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm text-blue-900">
                    <span className="font-medium">Product:</span>{' '}
                    {waitingProducts.find(p => p.fsn_product_id === selectedProductId)?.product_name || 'Unknown'}
                  </p>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Comments <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={sendBackComments}
                  onChange={(e) => setSendBackComments(e.target.value)}
                  placeholder="Enter your comments here..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm resize-none"
                  rows={4}
                  disabled={processingProductId !== null}
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => {
                  setShowSendBackModal(false);
                  setSelectedProductId(null);
                  setSendBackComments('');
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                disabled={processingProductId !== null}
              >
                Cancel
              </button>
              <button
                onClick={handleSendBack}
                disabled={processingProductId !== null || !sendBackComments.trim()}
                className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {processingProductId !== null ? (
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

