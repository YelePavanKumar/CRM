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
  Download, 
  Edit, 
  ArrowLeft,
  Mail,
  Phone,
  Target,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  DollarSign,
  Settings,
  Flag,
  Save,
  Wrench,
  Send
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
  fsn_status: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for tech approval' | 'waiting for approval' | 'approved' | 'rejected';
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
  product_short_name: string;
  product_uom: string;
  product_price: number;
  quantity: number;
  specifications?: string;
  special_requirements?: string;
  fsn_hod_comment?: string | null;
  fsn_product_feasibility: 'feasible' | 'feasible_with_deviations' | 'regretted';
  fsn_product_bom_cost: number;
  fsn_product_flag_status: number | null;
}

interface FSNAttachment {
  fsn_attachment_id: number;
  fsn_id: number;
  fsn_product_id?: number;
  attachment_name: string;
  attachment_path: string;
  attachment_size: number;
  attachment_type: string;
  attachment_created_on: string;
  fsn_attachment_uploaded_by: number;
}

interface FSNData {
  fsn: FSNRecord;
  products: FSNProduct[];
  attachments: FSNAttachment[];
}

interface Props {
  params: Promise<{ fsnId: string }>;
}

const TechnicalFSNViewPage = ({ params }: Props) => {
  const { employee } = useEmployeeSession();
  const [fsnData, setFsnData] = useState<FSNData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fsnId, setFsnId] = useState<string>('');
  const [editMode, setEditMode] = useState(false);
  const [updatedProducts, setUpdatedProducts] = useState<FSNProduct[]>([]);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const getParams = async () => {
      const resolvedParams = await params;
      setFsnId(resolvedParams.fsnId);
    };
    getParams();
  }, [params]);

  useEffect(() => {
    if (fsnId) {
      fetchFSNData();
    }
  }, [fsnId]);

  const fetchFSNData = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/fsn/technical/view/${fsnId}`);
      const result = await response.json();

      if (result.success) {
        setFsnData(result.data);
        setUpdatedProducts(result.data.products);
      } else {
        setError(result.error || 'Failed to fetch FSN record');
      }
    } catch (err) {
      setError('Failed to fetch FSN record');
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleProductUpdate = (productId: number, field: string, value: any) => {
    setUpdatedProducts(prev => 
      prev.map(product => 
        product.fsn_product_id === productId 
          ? { ...product, [field]: value }
          : product
      )
    );
  };

  const saveTechnicalDetails = async () => {
    try {
      setSaving(true);
      const response = await fetch(`/api/fsn/technical/view/${fsnId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          products: updatedProducts.map(product => ({
            fsn_product_id: product.fsn_product_id,
            fsn_product_feasibility: product.fsn_product_feasibility,
            fsn_product_bom_cost: product.fsn_product_bom_cost,
            fsn_product_comments: product.special_requirements,
            fsn_product_flag_status: product.fsn_product_flag_status
          }))
        })
      });

      const result = await response.json();
      if (result.success) {
        setEditMode(false);
        fetchFSNData(); // Refresh data
        alert('Technical details saved successfully!');
      } else {
        alert(`Error saving: ${result.error}`);
      }
    } catch (error) {
      console.error('Error saving:', error);
      alert('Error saving technical details');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitAssessment = async () => {
    if (!employee?.employee_id) {
      alert('Employee session not found');
      return;
    }

    if (!confirm('Are you sure you want to submit this FSN assessment? Once submitted, it will go to Tech FSN approval.')) {
      return;
    }

    try {
      setSubmitting(true);
      const response = await fetch('/api/fsn/technical/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fsn_id: parseInt(fsnId),
          employee_id: employee.employee_id
        })
      });

      const result = await response.json();
      if (result.success) {
        alert(result.message || 'FSN assessment submitted successfully!');
        fetchFSNData(); // Refresh to show updated status
      } else {
        alert(result.error || 'Failed to submit FSN assessment');
      }
    } catch (error) {
      console.error('Error submitting assessment:', error);
      alert('Error submitting FSN assessment');
    } finally {
      setSubmitting(false);
    }
  };

  // Filter products to show only assigned to this employee
  const assignedProducts = fsnData?.products.filter(p => 
    (p as any).fsn_product_assign_to === employee?.employee_id
  ) || [];

  // Check if employee has any assigned products
  const hasAssignedProducts = assignedProducts.length > 0;
  
  // Check if all assigned products are in draft status (can submit)
  const canSubmit = hasAssignedProducts && 
    assignedProducts.every(p => (p as any).product_status === 'feasibility analysis') &&
    fsnData?.fsn.fsn_status === 'feasibility analysis';

  const getStatusBadge = (status: string) => {
    const configs: Record<string, { bg: string; text: string; label: string; icon: any }> = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft', icon: Clock },
      'submitted to technical': { bg: 'bg-sky-100', text: 'text-sky-800', label: 'Submitted to Technical', icon: AlertCircle },
      'assign employee': { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Assign Employee', icon: AlertCircle },
      'feasibility analysis': { bg: 'bg-indigo-100', text: 'text-indigo-800', label: 'Feasibility Analysis', icon: Clock },
      'waiting for tech approval': { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Waiting for Tech Approval', icon: AlertCircle },
      'waiting for approval': { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Waiting for Approval', icon: AlertCircle },
      approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved', icon: CheckCircle },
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

  const getFeasibilityBadge = (feasibility: string) => {
    const configs = {
      feasible: { bg: 'bg-green-100', text: 'text-green-800', label: 'Feasible' },
      feasible_with_deviations: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Feasible with Deviations' },
      regretted: { bg: 'bg-red-100', text: 'text-red-800', label: 'Regretted' }
    };
    
    const config = configs[feasibility as keyof typeof configs] || configs.feasible;
    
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
          Technical Review
        </span>
      );
    }
    if (flagStatus === 2) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
          <Flag className="w-3 h-3 mr-1" />
          Engineering Review
        </span>
      );
    }
    return null;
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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount || 0);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDownloadAttachment = (attachment: FSNAttachment) => {
    const link = document.createElement('a');
    link.href = attachment.attachment_path;
    link.download = attachment.attachment_name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center min-h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-2 text-gray-600">Loading technical FSN view...</span>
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

  const { fsn, attachments } = fsnData;
  
  // Use assigned products for display (filtered by employee assignment)
  const displayProducts = hasAssignedProducts ? assignedProducts : [];

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Wrench className="w-6 h-6 text-blue-600" />
              {fsn.fsn_num} - Technical Review
            </h1>
            <p className="text-gray-600">Technical Analysis & Feasibility Assessment</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {getFlagStatusBadge(fsn.fsn_flag_status)}
          {getStatusBadge(fsn.fsn_status)}
          {editMode ? (
            <div className="flex gap-2">
              <button
                onClick={() => setEditMode(false)}
                className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                onClick={saveTechnicalDetails}
                disabled={saving}
                className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          ) : (
            <>
              {hasAssignedProducts && (
                <button
                  onClick={() => setEditMode(true)}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center gap-2"
                >
                  <Edit className="w-4 h-4" />
                  Edit Assessment
                </button>
              )}
              {canSubmit && (
                <button
                  onClick={handleSubmitAssessment}
                  disabled={submitting}
                  className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 flex items-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Submitting...' : 'Submit Assessment'}
                </button>
              )}
            </>
          )}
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
                <label className="text-sm font-medium text-gray-500">Status</label>
                <div className="mt-1">{getStatusBadge(fsn.fsn_status)}</div>
              </div>
            </div>

            {fsn.fsn_test_procedures && (
              <div className="mt-4">
                <label className="text-sm font-medium text-gray-500">Test Procedures</label>
                <div className="mt-1 bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-gray-900 whitespace-pre-wrap">{fsn.fsn_test_procedures}</p>
                </div>
              </div>
            )}

            {fsn.fsn_required_delivery_schedules && (
              <div className="mt-4">
                <label className="text-sm font-medium text-gray-500">Required Delivery Schedules</label>
                <div className="mt-1 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <p className="text-gray-900">{fsn.fsn_required_delivery_schedules}</p>
                </div>
              </div>
            )}
          </div>

          {/* Products - Technical Details */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-purple-600" />
              Products - Technical Analysis ({displayProducts.length})
            </h2>
            
            {!hasAssignedProducts ? (
              <div className="text-center py-8 text-gray-500">
                <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p className="text-sm">No products assigned to you for this FSN.</p>
              </div>
            ) : displayProducts.length > 0 ? (
              <div className="space-y-6">
                {(editMode ? updatedProducts.filter(p => 
                  (p as any).fsn_product_assign_to === employee?.employee_id
                ) : displayProducts).map((product, index) => (
                  <div key={product.fsn_product_id} className="border rounded-lg p-4 bg-gray-50">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="font-semibold text-gray-900">{product.product_name}</h3>
                        <p className="text-sm text-gray-500">Code: {product.product_code || 'N/A'} • Qty: {product.quantity}</p>
                      </div>
                      <span className="text-sm text-gray-500">#{index + 1}</span>
                    </div>
                    
                    {/* Technical Details */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="text-sm font-medium text-gray-500">Feasibility Status</label>
                        {editMode ? (
                          <select
                            value={product.fsn_product_feasibility}
                            onChange={(e) => handleProductUpdate(product.fsn_product_id, 'fsn_product_feasibility', e.target.value)}
                            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                          >
                            <option value="feasible">Feasible</option>
                            <option value="feasible_with_deviations">Feasible with Deviations</option>
                            <option value="regretted">Regretted</option>
                          </select>
                        ) : (
                          <div className="mt-1">{getFeasibilityBadge(product.fsn_product_feasibility)}</div>
                        )}
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-gray-500">BOM Cost</label>
                        {editMode ? (
                          <input
                            type="number"
                            step="0.01"
                            value={product.fsn_product_bom_cost || ''}
                            onChange={(e) => handleProductUpdate(product.fsn_product_id, 'fsn_product_bom_cost', parseFloat(e.target.value) || 0)}
                            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                            placeholder="0.00"
                          />
                        ) : (
                          <p className="text-gray-900 mt-1 flex items-center gap-1">
                            <DollarSign className="w-4 h-4 text-green-500" />
                            {formatCurrency(product.fsn_product_bom_cost)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Technical Comments */}
                    {/* <div className="mb-4">
                      <label className="text-sm font-medium text-gray-500">Technical Comments</label>
                      {editMode ? (
                        <textarea
                          value={product.special_requirements || ''}
                          onChange={(e) => handleProductUpdate(product.fsn_product_id, 'special_requirements', e.target.value)}
                          rows={3}
                          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                          placeholder="Enter technical comments, deviations, or notes..."
                        />
                      ) : (
                        <div className="mt-1">
                          {product.special_requirements ? (
                            <div className="bg-white border border-gray-200 rounded p-3">
                              <p className="text-gray-900 whitespace-pre-wrap">{product.special_requirements}</p>
                            </div>
                          ) : (
                            <p className="text-gray-500 italic">No technical comments</p>
                          )}
                        </div>
                      )}
                    </div> */}

                    {/* Product Flag Status */}
                    {/* <div>
                      <label className="text-sm font-medium text-gray-500">Product Flag Status</label>
                      {editMode ? (
                        <select
                          value={product.fsn_product_flag_status || ''}
                          onChange={(e) => handleProductUpdate(product.fsn_product_id, 'fsn_product_flag_status', e.target.value ? parseInt(e.target.value) : null)}
                          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                          <option value="">No Flag</option>
                          <option value="1">Flag for Engineering Review</option>
                          <option value="2">Flag for Management Review</option>
                        </select>
                      ) : (
                        <div className="mt-1">
                          {product.fsn_product_flag_status ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              <Flag className="w-3 h-3 mr-1" />
                              Flag {product.fsn_product_flag_status}
                            </span>
                          ) : (
                            <span className="text-gray-500">No Flag</span>
                          )}
                        </div>
                      )}
                    </div> */}

                    {/* Product Specifications */}
                    {/* {product.specifications && (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <label className="text-sm font-medium text-gray-500">Specifications</label>
                        <p className="text-sm text-gray-900 mt-1">{product.specifications}</p>
                      </div>
                    )} */}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Package className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>No products in this FSN</p>
              </div>
            )}
          </div>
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
                {fsn.crm_amount && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Enquiry Amount</label>
                    <p className="text-gray-900 font-semibold flex items-center gap-1">
                      <DollarSign className="w-4 h-4 text-green-500" />
                      {formatCurrency(fsn.crm_amount)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Organization Information */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Building className="w-5 h-5 text-green-600" />
              Organization Details
            </h2>
            
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-500">Organization</label>
                <p className="text-gray-900 font-semibold">{fsn.fsn_organization_name || 'N/A'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Contact Person</label>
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
                    <a href={`mailto:${fsn.fsn_contact_email}`} className="text-blue-600 hover:underline text-sm">
                      {fsn.fsn_contact_email}
                    </a>
                  </p>
                </div>
              )}
              {fsn.fsn_contact_phone && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Phone</label>
                  <p className="text-gray-900 flex items-center gap-1">
                    <Phone className="w-4 h-4 text-green-500" />
                    <a href={`tel:${fsn.fsn_contact_phone}`} className="text-blue-600 hover:underline text-sm">
                      {fsn.fsn_contact_phone}
                    </a>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Technical Summary */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-indigo-600" />
              Technical Summary
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">Total Products</label>
                <p className="text-2xl font-bold text-gray-900">{fsnData.products.length}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-green-50 p-3 rounded-lg">
                  <div className="text-green-800 font-semibold">
                    {fsnData.products.filter((p: FSNProduct) => p.fsn_product_feasibility === 'feasible').length}
                  </div>
                  <div className="text-green-600">Feasible</div>
                </div>
                
                <div className="bg-yellow-50 p-3 rounded-lg">
                  <div className="text-yellow-800 font-semibold">
                    {fsnData.products.filter((p: FSNProduct) => p.fsn_product_feasibility === 'feasible_with_deviations').length}
                  </div>
                  <div className="text-yellow-600">With Deviations</div>
                </div>
                
                <div className="bg-red-50 p-3 rounded-lg">
                  <div className="text-red-800 font-semibold">
                    {fsnData.products.filter((p: FSNProduct) => p.fsn_product_feasibility === 'regretted').length}
                  </div>
                  <div className="text-red-600">Regretted</div>
                </div>
                
                {/* <div className="bg-blue-50 p-3 rounded-lg">
                  <div className="text-blue-800 font-semibold">
                    {formatCurrency(products.reduce((sum, p) => sum + (p.fsn_product_bom_cost || 0), 0))}
                  </div>
                  <div className="text-blue-600">Total BOM</div>
                </div> */}
              </div>
            </div>
          </div>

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
                        {attachment.fsn_product_id && (
                          <>
                            <span>•</span>
                            <span>Product Specific</span>
                          </>
                        )}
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
              {fsn.fsn_flag_status && (
                <div>
                  <label className="text-gray-500">Review Status</label>
                  <div className="mt-1">
                    {getFlagStatusBadge(fsn.fsn_flag_status)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TechnicalFSNViewPage;