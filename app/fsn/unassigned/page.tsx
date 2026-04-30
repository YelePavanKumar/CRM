// app/fsn/unassigned/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';
import { Search, Eye, UserCheck, Package, Calendar, Building, AlertCircle } from 'lucide-react';

interface UnassignedFSN {
  fsn_product_id: number;
  fsn_id: number;
  product_id: number;
  fsn_product_qty: number;
  fsn_product_feasibility: string;
  fsn_product_bom_cost: number;
  fsn_product_comments: string;
  fsn_department_id: number;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  product_name: string;
  product_code: string;
  department_name: string;
}

interface Employee {
  employee_id: number;
  employee_first_name: string;
  employee_last_name: string;
  employee_designation: string;
}

export default function UnassignedFSNPage() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [unassignedFSNs, setUnassignedFSNs] = useState<UnassignedFSN[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalRecords, setTotalRecords] = useState(0);
  const recordsPerPage = 10;
  
  const [assigningProductId, setAssigningProductId] = useState<number | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<UnassignedFSN | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [assigning, setAssigning] = useState(false);
  const [isAssociateDirector, setIsAssociateDirector] = useState(false);

  // Check if user is HOD (Manager), HR (2), Top Management (6), Associate Director in Application,
  // R&D Manager, Director (R&D), or Software Development Manager/Director
  useEffect(() => {
    if (!sessionLoading && employee) {
      const departmentId = employee.department_id ? Number(employee.department_id) : null;
      const designation = employee.employee_designation || '';
      const isHOD = designation === 'Manager';
      const isHR = departmentId === 2;
      const isTopManagement = departmentId === 6;
      const isRDManager = departmentId === 4 && designation === 'Manager';
      const isRDDirector = departmentId === 4 && designation === 'Director';
      const isSoftwareDevManager = departmentId === 1 && designation === 'Manager';
      const isSoftwareDevDirector = departmentId === 1 && designation === 'Director';
      
      // Check if Associate Director in Application department
      const checkAccess = async () => {
        let isAssociateDirector = false;
        try {
          if (employee.employee_number) {
            const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
            if (res.ok) {
              const data = await res.json();
              const deptName = data.employee?.department_name || '';
              const designation = data.employee?.employee_designation || '';
              isAssociateDirector = deptName?.toLowerCase() === 'application' && 
                                    designation?.toLowerCase() === 'associate director';
              setIsAssociateDirector(isAssociateDirector);
            }
          }
        } catch (error) {
          console.error('Error checking access:', error);
        }
        
        if (!isHOD && !isHR && !isTopManagement && !isAssociateDirector && !isRDManager && !isRDDirector && !isSoftwareDevManager && !isSoftwareDevDirector) {
          router.push('/');
        }
      };
      
      checkAccess();
    }
  }, [employee, sessionLoading, router]);

  const fetchUnassignedFSNs = async () => {
    if (!employee) return;

    try {
      setLoading(true);
      const departmentId = employee.department_id ? Number(employee.department_id) : null;
      const designation = employee.employee_designation || '';
      const isHOD = designation === 'Manager';
      const isHR = departmentId === 2;
      const isTopManagement = departmentId === 6;
      const isRDManager = departmentId === 4 && designation === 'Manager';
      const isRDDirector = departmentId === 4 && designation === 'Director';
      const isSoftwareDevManager = departmentId === 1 && designation === 'Manager';
      const isSoftwareDevDirector = departmentId === 1 && designation === 'Director';
      
      // Fetch employee data to get accurate department ID (especially important for Associate Directors)
      // Associate Directors may have department_id = 6 (Top Management) but work in Application department
      let actualDepartmentId = departmentId; // Use this to store the correct department ID
      let isAssociateDirector = false;
      let applicationDepartmentId: number | null = null;
      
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
            
            // If Associate Director, fetch the Application department ID from database
            if (isAssociateDirector) {
              try {
                const deptRes = await fetch('/api/department', { cache: 'no-store' });
                if (deptRes.ok) {
                  const deptData = await deptRes.json();
                  const appDept = deptData.find((d: any) => d.department_name?.toLowerCase() === 'application');
                  if (appDept) {
                    applicationDepartmentId = Number(appDept.department_id);
                    actualDepartmentId = applicationDepartmentId;
                    console.log('Associate Director - Using Application department ID:', applicationDepartmentId);
                  }
                }
              } catch (deptError) {
                console.error('Error fetching Application department ID:', deptError);
              }
            } else if (empDeptId) {
              // For other users, use the department ID from employee data
              actualDepartmentId = empDeptId;
            }
            
            console.log('Employee data fetched - Department:', deptName, 'ID:', empDeptId, 'Designation:', empDesignation, 'Is Associate Director:', isAssociateDirector, 'Actual Dept ID:', actualDepartmentId);
          }
        }
      } catch (error) {
        console.error('Error fetching employee data:', error);
      }
      
      // Only HR and Top Management (who are NOT Associate Directors) can see all departments
      // Associate Directors in Application should only see Application department products
      // All department managers/directors (including R&D, Software Dev, Associate Directors) see only their own department
      const isAdmin = (isHR || (isTopManagement && !isAssociateDirector));
      const hodDepartmentId = isAdmin ? null : (actualDepartmentId?.toString() || employee.department_id?.toString());
      
      console.log('Fetching unassigned FSNs - Department ID:', hodDepartmentId, 'Employee Dept ID:', employee.department_id, 'Actual Dept ID:', actualDepartmentId, 'Is Admin:', isAdmin);
      
      const params = new URLSearchParams({
        ...(hodDepartmentId && { hod_department_id: hodDepartmentId }),
        page: currentPage.toString(),
        limit: recordsPerPage.toString(),
        ...(searchTerm && { search: searchTerm }),
        // Only HR and Top Management (who are NOT Associate Directors) can see all departments
        ...(isAdmin && { show_all: 'true' }),
      });

      console.log('API Request URL:', `/api/fsn/unassigned/list?${params.toString()}`);
      const response = await fetch(`/api/fsn/unassigned/list?${params}`);
      const result = await response.json();
      console.log('API Response:', result);

      if (result.success) {
        const fsnData = result.data || [];
        setUnassignedFSNs(fsnData);
        setTotalRecords(result.pagination?.total || 0);
        setTotalPages(result.pagination?.totalPages || 0);
        
        // Mark all current FSN product IDs as seen
        if (employee?.employee_id && fsnData.length > 0) {
          const fsnProductIds = fsnData.map((fsn: UnassignedFSN) => fsn.fsn_product_id);
          const storageKey = `seen_unassigned_fsn_${employee.employee_id}`;
          try {
            // Get existing seen IDs and merge with new ones
            const existingSeenIdsStr = localStorage.getItem(storageKey);
            let existingSeenIds: number[] = [];
            if (existingSeenIdsStr) {
              try {
                existingSeenIds = JSON.parse(existingSeenIdsStr);
              } catch (err) {
                console.error('Error parsing existing seen FSN IDs:', err);
              }
            }
            // Merge and deduplicate
            const allSeenIds = [...new Set([...existingSeenIds, ...fsnProductIds])];
            localStorage.setItem(storageKey, JSON.stringify(allSeenIds));
          } catch (err) {
            console.error('Error saving seen FSN products:', err);
          }
        }
      } else {
        console.error('Error fetching unassigned FSNs:', result.error);
        setUnassignedFSNs([]);
      }
    } catch (error) {
      console.error('Error fetching unassigned FSNs:', error);
      setUnassignedFSNs([]);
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
    const isRDManager = departmentId === 4 && designation === 'Manager';
    const isRDDirector = departmentId === 4 && designation === 'Director';
    const isSoftwareDevManager = departmentId === 1 && designation === 'Manager';
    const isSoftwareDevDirector = departmentId === 1 && designation === 'Director';
    
    // Fetch employee data to get accurate department ID (especially important for Associate Directors)
    let isAssociateDirector = false;
    let actualDepartmentId = departmentId; // Use this to store the correct department ID
    let applicationDepartmentId: number | null = null;
    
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
          
          // If Associate Director, fetch the Application department ID from database
          if (isAssociateDirector) {
            try {
              const deptRes = await fetch('/api/department', { cache: 'no-store' });
              if (deptRes.ok) {
                const deptData = await deptRes.json();
                const appDept = deptData.find((d: any) => d.department_name?.toLowerCase() === 'application');
                if (appDept) {
                  applicationDepartmentId = Number(appDept.department_id);
                  actualDepartmentId = applicationDepartmentId;
                }
              }
            } catch (deptError) {
              console.error('Error fetching Application department ID:', deptError);
            }
          } else if (empDeptId) {
            // For other users, use the department ID from employee data
            actualDepartmentId = empDeptId;
          }
        }
      }
    } catch (error) {
      console.error('Error checking access:', error);
    }
    
    // Only HR and Top Management (who are NOT Associate Directors) can fetch employees from all departments
    // Associate Directors in Application should only see employees from Application department
    const isAdmin = (isHR || (isTopManagement && !isAssociateDirector));
    const targetDepartmentId = isAdmin ? null : (actualDepartmentId?.toString() || employee.department_id?.toString());

    try {
      const url = targetDepartmentId 
        ? `/api/fsn/employees?departmentId=${targetDepartmentId}`
        : '/api/fsn/employees'; // Get all employees if no department specified
      const response = await fetch(url);
      const data = await response.json();
      setEmployees(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching employees:', error);
      setEmployees([]);
    }
  };

  useEffect(() => {
    if (employee) {
      fetchUnassignedFSNs();
    }
  }, [employee, currentPage, searchTerm]);

  useEffect(() => {
    setSearchInput(searchTerm);
    setCurrentPage(1);
  }, [searchTerm]);

  const handleViewFSN = (fsnId: number) => {
    router.push(`/fsn/view/${fsnId}`);
  };

  const handleAssignClick = (product: UnassignedFSN) => {
    setSelectedProduct(product);
    setSelectedEmployeeId('');
    setShowAssignModal(true);
    fetchEmployees();
  };

  const handleAssign = async () => {
    if (!selectedProduct || !selectedEmployeeId || !employee) {
      alert('Please select an employee');
      return;
    }

    const departmentId = employee.department_id ? Number(employee.department_id) : null;
    const designation = employee.employee_designation || '';
    const isHOD = designation === 'Manager';
    const isHR = departmentId === 2;
    const isTopManagement = departmentId === 6;
    const isRDManager = departmentId === 4 && designation === 'Manager';
    const isRDDirector = departmentId === 4 && designation === 'Director';
    const isSoftwareDevManager = departmentId === 1 && designation === 'Manager';
    const isSoftwareDevDirector = departmentId === 1 && designation === 'Director';
    
    // Fetch employee data to get accurate department ID (especially important for Associate Directors)
    let isAssociateDirector = false;
    let actualDepartmentId = departmentId; // Use this to store the correct department ID
    let applicationDepartmentId: number | null = null;
    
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
          
          // If Associate Director, fetch the Application department ID from database
          if (isAssociateDirector) {
            try {
              const deptRes = await fetch('/api/department', { cache: 'no-store' });
              if (deptRes.ok) {
                const deptData = await deptRes.json();
                const appDept = deptData.find((d: any) => d.department_name?.toLowerCase() === 'application');
                if (appDept) {
                  applicationDepartmentId = Number(appDept.department_id);
                  actualDepartmentId = applicationDepartmentId;
                }
              }
            } catch (deptError) {
              console.error('Error fetching Application department ID:', deptError);
            }
          } else if (empDeptId) {
            // For other users, use the department ID from employee data
            actualDepartmentId = empDeptId;
          }
        }
      }
    } catch (error) {
      console.error('Error checking access:', error);
    }
    
    // Only HR and Top Management (who are NOT Associate Directors) are admins who can assign across departments
    // Associate Directors in Application should only assign within Application department
    const isAdmin = (isHR || (isTopManagement && !isAssociateDirector));

    try {
      setAssigning(true);
      const response = await fetch('/api/fsn/unassigned/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fsn_product_id: selectedProduct.fsn_product_id,
          employee_id: parseInt(selectedEmployeeId),
          // Use actualDepartmentId to ensure we have the correct department ID for Associate Directors
          ...(isAdmin ? {} : { 
            hod_department_id: actualDepartmentId 
              ? Number(actualDepartmentId) 
              : (employee.department_id ? Number(employee.department_id) : null) 
          }),
          is_hr_or_top_management: isAdmin,
        }),
      });

      const result = await response.json();

      if (result.success) {
        alert('FSN assigned successfully');
        setShowAssignModal(false);
        setSelectedProduct(null);
        setSelectedEmployeeId('');
        fetchUnassignedFSNs();
        router.push('/fsn/technical/list');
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

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  if (sessionLoading || !employee) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-14 w-14 border-4 border-purple-600 border-t-transparent"></div>
      </div>
    );
  }

  // Check if user has access (HOD/Manager, HR, Top Management, R&D Manager, Director, or Software Development Manager/Director)
  const departmentId = employee.department_id ? Number(employee.department_id) : null;
  const designation = employee.employee_designation || '';
  const isHOD = designation === 'Manager';
  const isHR = departmentId === 2;
  const isTopManagement = departmentId === 6;
  const isRDManager = departmentId === 4 && designation === 'Manager';
  const isRDDirector = departmentId === 4 && designation === 'Director';
  const isSoftwareDevManager = departmentId === 1 && designation === 'Manager';
  const isSoftwareDevDirector = departmentId === 1 && designation === 'Director';
  
  if (!isHOD && !isHR && !isTopManagement && !isRDManager && !isRDDirector && !isSoftwareDevManager && !isSoftwareDevDirector && !isAssociateDirector) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 text-lg font-semibold mb-2">Access Denied</p>
          <p className="text-gray-600">
            This page is only accessible to Managers (HODs), HR, Top Management, R&D Manager, Director, or Software Development Manager/Director.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="max-w-[1800px] mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl shadow-lg">
                <AlertCircle className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Unassigned FSN</h1>
                <p className="text-sm text-gray-600 mt-1">
                  Assign FSN products to employees in your department • <span className="font-semibold">{totalRecords}</span> unassigned
                </p>
              </div>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by FSN number, product name, organization, or product code..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setSearchTerm(searchInput.trim());
                }
              }}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-sm"
            />
          </div>
        </div>

        {/* FSN Table */}
        {loading ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-16 text-center">
            <div className="animate-spin rounded-full h-14 w-14 border-4 border-amber-600 border-t-transparent mx-auto"></div>
            <p className="mt-4 text-gray-600 font-medium">Loading unassigned FSNs...</p>
          </div>
        ) : unassignedFSNs.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-16 text-center">
            <div className="max-w-sm mx-auto">
              <div className="p-4 bg-gray-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
                <Package className="w-10 h-10 text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No unassigned FSNs</h3>
              <p className="text-gray-600">
                {searchTerm ? 'Try adjusting your search' : 'All FSNs have been assigned'}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      FSN Details
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Organization
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Quantity
                    </th>
                    <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {unassignedFSNs.map((fsn) => (
                    <tr key={fsn.fsn_product_id} className="hover:bg-amber-50/30 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="flex-shrink-0 h-11 w-11 bg-gradient-to-br from-amber-500 to-amber-600 rounded-lg flex items-center justify-center shadow-md">
                            <Package className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-gray-900">{fsn.fsn_num}</div>
                            <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3" />
                              {formatDate(fsn.fsn_date)}
                            </div>
                            <div className="text-xs text-gray-500 mt-0.5">
                              {fsn.department_name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-900">{fsn.product_name}</div>
                        <div className="text-xs text-gray-500 mt-0.5">Code: {fsn.product_code}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-900">{fsn.fsn_organization_name}</div>
                        {fsn.fsn_contact_name && (
                          <div className="text-xs text-gray-500 mt-0.5">{fsn.fsn_contact_name}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-gray-900">{fsn.fsn_product_qty}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => router.push(`/fsn/unassigned/view/${fsn.fsn_product_id}`)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleAssignClick(fsn)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Assign FSN"
                          >
                            <UserCheck className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  Showing page <span className="font-semibold text-gray-900">{currentPage}</span> of{' '}
                  <span className="font-semibold text-gray-900">{totalPages}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    Previous
                  </button>
                  <div className="flex items-center px-4 py-2 bg-amber-50 border border-amber-200 rounded-lg text-sm font-semibold text-amber-700">
                    {currentPage}
                  </div>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Assign Modal */}
        {showAssignModal && selectedProduct && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900">Assign FSN to Employee</h2>
                <p className="text-sm text-gray-600 mt-1">
                  FSN: {selectedProduct.fsn_num} • Product: {selectedProduct.product_name}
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

