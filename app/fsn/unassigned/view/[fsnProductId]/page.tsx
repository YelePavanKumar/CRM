// app/fsn/unassigned/view/[fsnProductId]/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../../../hooks/useEmployeeSession';
import {
  ArrowLeft,
  Calendar,
  Building,
  User,
  Package,
  FileText,
  Download,
  UserCheck,
  Mail,
  Phone,
  Target,
  AlertCircle,
  File,
  Eye
} from 'lucide-react';

interface UnassignedFSNProduct {
  fsn_product_id: number;
  fsn_id: number;
  product_id: number;
  fsn_product_qty: number;
  fsn_product_feasibility: string | null;
  fsn_product_bom_cost: number | null;
  fsn_product_comments: string | null;
  fsn_status: string | null;
  fsn_department_id: number | null;
  fsn_proposal_price: number | null;
  fsn_proposal_price_comments: string | null;
  fsn_technical_comments: string | null;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string | null;
  fsn_required_delivery_schedules: string | null;
  fsn_test_procedures: string | null;
  enquiry_contact_email: string | null;
  enquiry_contact_phone: string | null;
  product_name: string;
  product_code: string;
  product_type: string | null;
  product_model_number: string | null;
  product_uom: string | null;
  department_name: string | null;
  enquiry_number: string | null;
  enquiry_name: string | null;
  enquiry_organization_name: string | null;
  enquiry_contact_name: string | null;
  enquiry_type: string | null;
  enquiry_source: string | null;
  enquiry_amount: number | null;
  enquiry_expected_close_date: string | null;
  enquiry_sales_stage: string | null;
  attachments?: Array<{
    fsn_attachment_id: number;
    fsn_attachment_file_name: string;
    fsn_attachment_file_path: string | null;
    fsn_attachment_file_url: string | null;
    fsn_attachment_file_size: number | null;
    fsn_attachment_file_type: string | null;
    fsn_attachment_uploaded_at: string;
  }>;
}

interface Employee {
  employee_id: number;
  employee_first_name: string;
  employee_last_name: string;
  employee_designation: string;
}

interface Props {
  params: Promise<{ fsnProductId: string }>;
}

export default function UnassignedFSNViewPage({ params }: Props) {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [fsnProduct, setFsnProduct] = useState<UnassignedFSNProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fsnProductId, setFsnProductId] = useState<string>('');

  // Assignment modal state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    const getParams = async () => {
      const resolvedParams = await params;
      setFsnProductId(resolvedParams.fsnProductId);
    };
    getParams();
  }, [params]);

  useEffect(() => {
    if (!fsnProductId || sessionLoading) return;
    fetchFSNProduct();
  }, [fsnProductId, sessionLoading]);

  const fetchFSNProduct = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/fsn/unassigned/view/${fsnProductId}`);
      const result = await response.json();

      if (result.success && result.data) {
        setFsnProduct(result.data);
      } else {
        setError(result.error || 'Failed to fetch FSN product');
      }
    } catch (err) {
      console.error('Error fetching FSN product:', err);
      setError('Failed to fetch FSN product');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    if (!employee) return;

    const departmentId = employee.department_id ? Number(employee.department_id) : null;
    const designation = employee.employee_designation || '';
    const isHOD = designation === 'Manager';
    const isHR = departmentId === 2;
    const isTopManagement = departmentId === 6;
    
    // Fetch employee data to get accurate department ID (especially important for Associate Directors)
    let isAssociateDirector = false;
    let actualDepartmentId = departmentId;
    
    try {
      if (employee.employee_number) {
        const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          const deptName = data.employee?.department_name || '';
          const empDesignation = data.employee?.employee_designation || '';
          const empDeptId = data.employee?.department_id ? Number(data.employee.department_id) : null;
          
          isAssociateDirector = deptName?.toLowerCase() === 'application' && 
                                empDesignation?.toLowerCase() === 'associate director';
          
          if (isAssociateDirector) {
            try {
              const deptRes = await fetch('/api/department', { cache: 'no-store' });
              if (deptRes.ok) {
                const deptData = await deptRes.json();
                const appDept = deptData.find((d: any) => d.department_name?.toLowerCase() === 'application');
                if (appDept) {
                  actualDepartmentId = Number(appDept.department_id);
                }
              }
            } catch (deptError) {
              console.error('Error fetching Application department ID:', deptError);
            }
          } else if (empDeptId) {
            actualDepartmentId = empDeptId;
          }
        }
      }
    } catch (error) {
      console.error('Error checking access:', error);
    }
    
    const isAdmin = (isHR || (isTopManagement && !isAssociateDirector));
    const targetDepartmentId = isAdmin ? null : (actualDepartmentId?.toString() || employee.department_id?.toString());

    try {
      const url = targetDepartmentId 
        ? `/api/fsn/employees?departmentId=${targetDepartmentId}`
        : '/api/fsn/employees';
      const response = await fetch(url);
      const data = await response.json();
      setEmployees(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching employees:', error);
      setEmployees([]);
    }
  };

  const handleAssign = async () => {
    if (!fsnProduct || !selectedEmployeeId || !employee) {
      alert('Please select an employee');
      return;
    }

    const departmentId = employee.department_id ? Number(employee.department_id) : null;
    const designation = employee.employee_designation || '';
    const isHOD = designation === 'Manager';
    const isHR = departmentId === 2;
    const isTopManagement = departmentId === 6;
    
    // Fetch employee data to get accurate department ID
    let isAssociateDirector = false;
    let actualDepartmentId = departmentId;
    
    try {
      if (employee.employee_number) {
        const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          const deptName = data.employee?.department_name || '';
          const empDesignation = data.employee?.employee_designation || '';
          const empDeptId = data.employee?.department_id ? Number(data.employee.department_id) : null;
          
          isAssociateDirector = deptName?.toLowerCase() === 'application' && 
                                empDesignation?.toLowerCase() === 'associate director';
          
          if (isAssociateDirector) {
            try {
              const deptRes = await fetch('/api/department', { cache: 'no-store' });
              if (deptRes.ok) {
                const deptData = await deptRes.json();
                const appDept = deptData.find((d: any) => d.department_name?.toLowerCase() === 'application');
                if (appDept) {
                  actualDepartmentId = Number(appDept.department_id);
                }
              }
            } catch (deptError) {
              console.error('Error fetching Application department ID:', deptError);
            }
          } else if (empDeptId) {
            actualDepartmentId = empDeptId;
          }
        }
      }
    } catch (error) {
      console.error('Error checking access:', error);
    }
    
    const isAdmin = (isHR || (isTopManagement && !isAssociateDirector));

    try {
      setAssigning(true);
      const response = await fetch('/api/fsn/unassigned/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fsn_product_id: fsnProduct.fsn_product_id,
          employee_id: parseInt(selectedEmployeeId),
          ...(isAdmin ? {} : { hod_department_id: actualDepartmentId || employee.department_id }),
          is_hr_or_top_management: isAdmin,
        }),
      });

      const result = await response.json();

      if (result.success) {
        alert('FSN assigned successfully');
        router.push('/fsn/unassigned');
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

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: number | null) => {
    if (!amount) return 'N/A';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return 'N/A';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  if (sessionLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-14 w-14 border-4 border-amber-600 border-t-transparent"></div>
      </div>
    );
  }

  if (error || !fsnProduct) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-6">
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-8 max-w-md w-full text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Error</h2>
          <p className="text-gray-600 mb-6">{error || 'FSN product not found'}</p>
          <button
            onClick={() => router.push('/fsn/unassigned')}
            className="px-6 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors"
          >
            Back to Unassigned FSNs
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/fsn/unassigned')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="p-3 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl shadow-lg">
                <AlertCircle className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Unassigned FSN Product</h1>
                <p className="text-sm text-gray-600 mt-1">FSN: {fsnProduct.fsn_num}</p>
              </div>
            </div>
            <button
              onClick={() => {
                setShowAssignModal(true);
                fetchEmployees();
              }}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-lg hover:from-amber-700 hover:to-amber-800 transition-all shadow-md font-medium"
            >
              <UserCheck className="w-5 h-5" />
              Assign to Employee
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Product Details */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-600" />
                Product Details
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-sm font-medium text-gray-500">Product Name</label>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.product_name}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Product Code</label>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.product_code}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Quantity</label>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.fsn_product_qty} {fsnProduct.product_uom || ''}</p>
                </div>
                {fsnProduct.department_name && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Department</label>
                    <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.department_name}</p>
                  </div>
                )}
                {fsnProduct.product_type && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Product Type</label>
                    <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.product_type}</p>
                  </div>
                )}
                {fsnProduct.product_model_number && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Model Number</label>
                    <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.product_model_number}</p>
                  </div>
                )}
                {fsnProduct.fsn_product_bom_cost && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">BOM Cost</label>
                    <p className="text-lg font-semibold text-gray-900 mt-1">{formatCurrency(fsnProduct.fsn_product_bom_cost)}</p>
                  </div>
                )}
                {fsnProduct.fsn_product_feasibility && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Feasibility</label>
                    <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.fsn_product_feasibility}</p>
                  </div>
                )}
              </div>
              {fsnProduct.fsn_product_comments && (
                <div className="mt-6">
                  <label className="text-sm font-medium text-gray-500">Comments</label>
                  <p className="text-gray-900 mt-1 bg-gray-50 p-4 rounded-lg">{fsnProduct.fsn_product_comments}</p>
                </div>
              )}
              {fsnProduct.fsn_technical_comments && (
                <div className="mt-6">
                  <label className="text-sm font-medium text-gray-500">Technical Comments</label>
                  <p className="text-gray-900 mt-1 bg-gray-50 p-4 rounded-lg">{fsnProduct.fsn_technical_comments}</p>
                </div>
              )}
            </div>

            {/* FSN Details */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-600" />
                FSN Information
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-sm font-medium text-gray-500">FSN Number</label>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.fsn_num}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    FSN Date
                  </label>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{formatDate(fsnProduct.fsn_date)}</p>
                </div>
                {fsnProduct.fsn_target_date && (
                  <div>
                    <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
                      <Target className="w-4 h-4" />
                      Target Date
                    </label>
                    <p className="text-lg font-semibold text-gray-900 mt-1">{formatDate(fsnProduct.fsn_target_date)}</p>
                  </div>
                )}
                {fsnProduct.enquiry_number && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Enquiry Number</label>
                    <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.enquiry_number}</p>
                  </div>
                )}
              </div>
              {fsnProduct.fsn_required_delivery_schedules && (
                <div className="mt-6">
                  <label className="text-sm font-medium text-gray-500">Required Delivery Schedules</label>
                  <p className="text-gray-900 mt-1 bg-gray-50 p-4 rounded-lg">{fsnProduct.fsn_required_delivery_schedules}</p>
                </div>
              )}
              {fsnProduct.fsn_test_procedures && (
                <div className="mt-6">
                  <label className="text-sm font-medium text-gray-500">Test Procedures</label>
                  <p className="text-gray-900 mt-1 bg-gray-50 p-4 rounded-lg">{fsnProduct.fsn_test_procedures}</p>
                </div>
              )}
            </div>

            {/* Attachments */}
            {fsnProduct.attachments && fsnProduct.attachments.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                  <File className="w-5 h-5 text-amber-600" />
                  Attachments
                </h2>
                <div className="space-y-3">
                  {fsnProduct.attachments.map((attachment) => (
                    <div key={attachment.fsn_attachment_id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-3">
                        <FileText className="w-5 h-5 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">{attachment.fsn_attachment_file_name}</p>
                          <p className="text-sm text-gray-500">{formatFileSize(attachment.fsn_attachment_file_size)}</p>
                        </div>
                      </div>
                      {attachment.fsn_attachment_file_url && (
                        <a
                          href={attachment.fsn_attachment_file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        >
                          <Download className="w-5 h-5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Organization & Contact */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Building className="w-5 h-5 text-amber-600" />
                Organization & Contact
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Organization</label>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.fsn_organization_name}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
                    <User className="w-4 h-4" />
                    Contact Name
                  </label>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{fsnProduct.fsn_contact_name}</p>
                </div>
                {fsnProduct.enquiry_contact_email && (
                  <div>
                    <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
                      <Mail className="w-4 h-4" />
                      Email
                    </label>
                    <a href={`mailto:${fsnProduct.enquiry_contact_email}`} className="text-lg font-semibold text-blue-600 hover:underline mt-1 block">
                      {fsnProduct.enquiry_contact_email}
                    </a>
                  </div>
                )}
                {fsnProduct.enquiry_contact_phone && (
                  <div>
                    <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
                      <Phone className="w-4 h-4" />
                      Phone
                    </label>
                    <a href={`tel:${fsnProduct.enquiry_contact_phone}`} className="text-lg font-semibold text-blue-600 hover:underline mt-1 block">
                      {fsnProduct.enquiry_contact_phone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            {/* <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-6">Quick Actions</h2>
              <div className="space-y-3">
                <button
                  onClick={() => router.push(`/fsn/view/${fsnProduct.fsn_id}`)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  <Eye className="w-5 h-5" />
                  View Full FSN
                </button>
                {fsnProduct.enquiry_number && (
                  <button
                    onClick={() => router.push(`/enquiry/view/${fsnProduct.enquiry_number}`)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                  >
                    <FileText className="w-5 h-5" />
                    View Enquiry
                  </button>
                )}
              </div>
            </div> */}
          </div>
        </div>

        {/* Assign Modal */}
        {showAssignModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900">Assign FSN to Employee</h2>
                <p className="text-sm text-gray-600 mt-1">
                  FSN: {fsnProduct.fsn_num} • Product: {fsnProduct.product_name}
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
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
                  className="px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-lg hover:from-amber-700 hover:to-amber-800 transition-all shadow-md font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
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
      </div>
    </div>
  );
}

