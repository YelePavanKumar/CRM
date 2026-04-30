// app/customerorder/technical-review/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEmployeeSession } from "../../hooks/useEmployeeSession";
import ComparisonModal from "../../components/ComparisonModal";
import {
  FileText,
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Calendar,
  Package,
  Clock,
  AlertCircle,
  CheckSquare,
  Building,
  GitCompare,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
} from "lucide-react";

const TECHNICAL_CHECKLIST_ITEMS = [
  { key: "order_received_logged", label: "Customer order received and logged for technical review" },
  { key: "source_department_identified", label: "Originating department identified" },
  { key: "destination_department_assigned", label: "Receiving department assigned" },
  { key: "reference_document_date_recorded", label: "Reference document / receipt date recorded" },
  { key: "final_confirmation_date_recorded", label: "Final confirmation date captured" },
  { key: "technical_target_date_defined", label: "Technical target completion date defined" },
  { key: "technical_hod_assigned", label: "Technical HOD assigned for review" },
  { key: "technical_hod_approval_date_recorded", label: "Technical HOD approval date recorded" },
  { key: "marketing_remarks_provided", label: "Marketing remarks provided" },
  { key: "marketing_hod_reviewed", label: "Marketing HOD involvement confirmed" },
  { key: "forwarded_date_recorded", label: "Order forwarded date recorded" },
  { key: "hod_remarks_captured", label: "HOD remarks captured" },
  { key: "final_approver_identified", label: "Final approver identified" },
  { key: "final_approval_date_recorded", label: "Final approval date recorded" },
  { key: "approval_remarks_captured", label: "Final approval remarks captured" },
  { key: "approval_status_updated", label: "Approval status updated in system" },
  { key: "review_number_generated", label: "Technical review number generated" },
  { key: "technical_hod_remarks_documented", label: "Technical HOD remarks documented" },
  { key: "sequence_number_updated", label: "Technical review running number updated" },
] as const;

type TechnicalChecklistKey = typeof TECHNICAL_CHECKLIST_ITEMS[number]["key"];
type ChecklistStatus = "compliance" | "non_compliance" | null;

interface ChecklistItemState {
  status: ChecklistStatus;
  comments: string;
}

type TechnicalChecklist = Record<TechnicalChecklistKey, ChecklistItemState>;

interface CustomerOrderReview {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_date: string;
  customerorder_expected_delivery_date: string;
  customerorder_subtotal: number;
  customerorder_tax_amount: number;
  customerorder_grand_total: number;
  customerorder_status: string;
  customerorder_payment_status: string;
  proposal_id: number;
  enquiry_id: number;
  customer_name: string;
  customer_short_name: string;
  organization_name: string;
  branch_name: string;
  customerorder_created_on: string;
  employee_first_name: string;
  employee_last_name: string;
  product_count: number;
  technical_review_approved: boolean;
  technical_review_date: string | null;
  technical_review_by: number | null;
}

const createEmptyTechnicalChecklist = (): TechnicalChecklist => {
  const checklist: Partial<TechnicalChecklist> = {};
  TECHNICAL_CHECKLIST_ITEMS.forEach((item) => {
    checklist[item.key] = {
      status: null,
      comments: "",
    };
  });
  return checklist as TechnicalChecklist;
};

const mergeChecklistWithDefaults = (existing?: TechnicalChecklist): TechnicalChecklist => {
  const technical = createEmptyTechnicalChecklist();

  if (existing) {
    TECHNICAL_CHECKLIST_ITEMS.forEach(({ key }) => {
      const item = existing?.[key];
      if (item) {
        technical[key] = {
          status: typeof item.status !== "undefined" ? item.status : null,
          comments: item.comments ?? "",
        };
      }
    });
  }

  return technical;
};

export default function CustomerOrderTechnicalReviewList() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [orders, setOrders] = useState<CustomerOrderReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState('customerorder_created_on');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const [comparisonOrderId, setComparisonOrderId] = useState<number | null>(null);
  const [checklists, setChecklists] = useState<Record<number, TechnicalChecklist>>({});
  const [processing, setProcessing] = useState<number | null>(null);

  // Check access on mount and when employee/session changes
  useEffect(() => {
    const checkAuthorization = async () => {
      if (!sessionLoading && employee) {
        if (employee.employee_designation === undefined || employee.employee_designation === null) {
          return;
        }
        let departmentId = employee.department_id ? Number(employee.department_id) : null;
        
        const deptNameFromEmployee = employee.department_name || '';
        
        let fetchedDeptId: number | null = null;
        let fetchedDeptName = '';
        let fetchedDesignation = '';
        
        if (employee.employee_number) {
          try {
            const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
            if (res.ok) {
              const data = await res.json();
              fetchedDeptId = data.employee?.department_id ? Number(data.employee.department_id) : null;
              fetchedDeptName = data.employee?.department_name || '';
              fetchedDesignation = data.employee?.employee_designation || '';
              
              if (fetchedDeptId !== null) {
                departmentId = fetchedDeptId;
              }
            }
          } catch (error) {
            console.error('Error checking access:', error);
          }
        }
        
        const designation = fetchedDesignation || employee.employee_designation || '';
        const normalizedDesignation = designation.toLowerCase().trim();
        const deptName = fetchedDeptName || deptNameFromEmployee || '';
        const normalizedDeptName = deptName.toLowerCase().trim();
        
        // Check if user is from R&D, Software Development, or Application
        const isRD = departmentId === 4 || normalizedDeptName.includes('r&d') || normalizedDeptName.includes('research');
        const isSoftwareDev = departmentId === 1 || normalizedDeptName.includes('software development');
        const isApplication = normalizedDeptName === 'application' || departmentId === 6; // Application might be department_id 6
        
        const isAuthorized = isRD || isSoftwareDev || isApplication;
        
        if (!isAuthorized) {
          console.log('❌ Unauthorized: Only R&D, Software Development, and Application departments can access technical review');
          setError('Unauthorized: Only R&D, Software Development, and Application departments can access technical review page.');
          setCheckingAccess(false);
          return;
        }
        
        console.log('✅ Authorized for technical review:', {
          departmentId,
          departmentName: normalizedDeptName,
          isRD,
          isSoftwareDev,
          isApplication
        });
        
        setCheckingAccess(false);
      } else if (!sessionLoading && !employee) {
        router.push('/login');
      }
    };

    checkAuthorization();
  }, [employee, sessionLoading, router, employee?.department_id]);

  // Fetch orders when access is confirmed and page/search changes
  useEffect(() => {
    if (!checkingAccess && !sessionLoading && employee && !error) {
      fetchOrders();
    }
  }, [page, search, itemsPerPage, sortBy, sortOrder, checkingAccess, sessionLoading, employee, error]);

  useEffect(() => {
    setSearchInput(search);
    setPage(1);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [itemsPerPage, sortBy, sortOrder]);

  const fetchOrders = async () => {
    if (!employee?.employee_id) {
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        employee_id: employee.employee_id.toString(),
        page: page.toString(),
        limit: itemsPerPage.toString(),
        search,
        sortBy,
        sortOrder,
      });

      const response = await fetch(`/api/customerorder/review?${params}`);
      const result = await response.json();

      if (!response.ok) {
        if (response.status === 403) {
          setError(result.message || 'Unauthorized access');
          setLoading(false);
          setOrders([]);
          return;
        }
        setError(result.message || 'Failed to fetch orders');
        setLoading(false);
        setOrders([]);
        return;
      }

      if (result.success) {
        setOrders(result.data);
        setTotalPages(result.pagination.totalPages);
        setTotal(result.pagination.total);

        // Initialize checklists for all orders
        setChecklists((prev) => {
          const updated = { ...prev };
          result.data.forEach((order: CustomerOrderReview) => {
            updated[order.customerorder_id] = mergeChecklistWithDefaults(prev[order.customerorder_id]);
          });
          return updated;
        });
      }
    } catch (error: any) {
      console.error("Error fetching orders:", error);
      setError(error.message || 'Failed to fetch orders. Please try again.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  function handleChecklistStatusChange(
    orderId: number,
    field: TechnicalChecklistKey,
    status: ChecklistStatus
  ) {
    setChecklists((prev) => {
      const existing = mergeChecklistWithDefaults(prev[orderId]);
      const previousItem = existing[field];
      const updatedTechnical = {
        ...existing,
        [field]: {
          status,
          comments: status === "non_compliance" ? previousItem?.comments ?? "" : "",
        },
      };
      return {
        ...prev,
        [orderId]: updatedTechnical,
      };
    });
  }

  function handleChecklistCommentsChange(
    orderId: number,
    field: TechnicalChecklistKey,
    comments: string
  ) {
    setChecklists((prev) => {
      const existing = mergeChecklistWithDefaults(prev[orderId]);
      const updatedTechnical = {
        ...existing,
        [field]: {
          ...existing[field],
          comments,
        },
      };
      return {
        ...prev,
        [orderId]: updatedTechnical,
      };
    });
  }

  const allTechnicalChecked = (orderId: number) => {
    const checklist = checklists[orderId];
    if (!checklist) return false;
    return TECHNICAL_CHECKLIST_ITEMS.every(({ key }) => checklist[key]?.status !== null);
  };

  const isAllCompliance = (orderId: number) => {
    const orderChecklist = checklists[orderId];
    if (!orderChecklist) return false;
    const checklist = orderChecklist;
    return TECHNICAL_CHECKLIST_ITEMS.every(
      ({ key }) => checklist?.[key]?.status === "compliance"
    );
  };

  function handleToggleAllCompliance(
    orderId: number,
    checked: boolean
  ) {
    setChecklists((prev) => {
      const existing = mergeChecklistWithDefaults(prev[orderId]);
      const updatedEntries = TECHNICAL_CHECKLIST_ITEMS.reduce<Record<string, ChecklistItemState>>((acc, item) => {
        acc[item.key] = {
          status: checked ? "compliance" : null,
          comments: "",
        };
        return acc;
      }, {});

      return {
        ...prev,
        [orderId]: updatedEntries as TechnicalChecklist,
      };
    });
  }

  const handleSubmitReview = async (orderId: number) => {
    const order = orders.find((o) => o.customerorder_id === orderId);
    if (!order || !employee?.employee_id) {
      alert("Please login to submit review");
      return;
    }

    const technicalComplete = allTechnicalChecked(orderId);

    if (!technicalComplete) {
      alert("Please complete the technical review checklist before submitting");
      return;
    }

    setProcessing(orderId);

    try {
      const response = await fetch("/api/customerorder/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerorder_id: orderId,
          review_type: "technical",
          action: "approve",
          reviewed_by: employee.employee_id,
          comments: "",
          technical_checklist: checklists[orderId] ?? {},
        }),
      });

      const result = await response.json();
      if (result.success) {
        alert("Technical review submitted successfully");
        fetchOrders();
        closeReviewModal();
      } else {
        alert(result.message || "Failed to submit technical review");
      }
    } catch (error) {
      console.error("Error processing review:", error);
      alert("Failed to process review");
    } finally {
      setProcessing(null);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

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

  const openReviewModal = (orderId: number) => {
    setSelectedOrder(orderId);
    setShowReviewModal(true);
  };

  const closeReviewModal = () => {
    setSelectedOrder(null);
    setShowReviewModal(false);
  };

  const openComparisonModal = (orderId: number) => {
    setComparisonOrderId(orderId);
    setShowComparisonModal(true);
  };

  const closeComparisonModal = () => {
    setComparisonOrderId(null);
    setShowComparisonModal(false);
  };

  const currentOrder = selectedOrder ? orders.find((o) => o.customerorder_id === selectedOrder) : null;

  // Show loading or access denied message
  if (sessionLoading || checkingAccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-14 w-14 border-4 border-blue-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Show error message if there's an error
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="bg-red-50 border-2 border-red-200 rounded-lg p-8">
            <div className="mb-4">
              <AlertCircle className="h-16 w-16 text-red-600 mx-auto" />
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Access Denied</h2>
            <p className="text-red-600 mb-6">{error}</p>
            <button
              onClick={() => router.push('/customerorder/list')}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition-colors"
            >
              Go to Order List
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show loading state while fetching orders
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-14 w-14 border-4 border-blue-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Loading orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">
      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Customer Order Technical Review</h1>
            <p className="text-sm text-gray-600 mt-1">Review and approve customer orders from technical perspective</p>
          </div>
        </div>

        {/* Search and Records Info */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4 mt-4">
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
                    setSearch(searchInput.trim());
                  }
                }}
              />
            </div>
            <div className="text-xs sm:text-sm text-gray-600">
              Showing {total > 0 ? ((page - 1) * itemsPerPage) + 1 : 0} to{' '}
              {Math.min(page * itemsPerPage, total)} of {total} records
            </div>
          </div>
          
          <div className="flex items-center gap-2 text-xs sm:text-sm w-full sm:w-auto">
            <span className="text-gray-600 whitespace-nowrap">Rows per page</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setPage(1);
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
          onClick={() => {
            alert('Excel export coming soon');
          }}
          className="px-2 py-1 text-xs text-white bg-green-600 hover:bg-green-700 rounded flex items-center gap-1 transition-colors"
          title="Export to Excel"
        >
          <FileText className="w-3 h-3" />
          <span className="hidden sm:inline">Excel</span>
        </button>
        <button
          onClick={() => {
            alert('PDF export coming soon');
          }}
          className="px-2 py-1 text-xs text-white bg-red-600 hover:bg-red-700 rounded flex items-center gap-1 transition-colors"
          title="Export to PDF"
        >
          <Download className="w-3 h-3" />
          <span className="hidden sm:inline">PDF</span>
        </button>
        <button
          onClick={() => window.print()}
          className="px-2 py-1 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 transition-colors"
          title="Print"
        >
          <Printer className="w-3 h-3" />
          <span className="hidden sm:inline">Print</span>
        </button>
      </div>

      {/* Orders Table */}
      {loading && orders.length === 0 ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : (
        <div className="bg-white rounded-lg border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button
                      type="button"
                      onClick={() => handleSort('customerorder_num')}
                      className="group flex items-center gap-1 hover:text-gray-700"
                    >
                      Order Details
                      {renderSortIndicator('customerorder_num')}
                    </button>
                  </th>
                  <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('customer_name')}
                      className="group flex items-center gap-1 hover:text-gray-700"
                    >
                      Customer Info
                      {renderSortIndicator('customer_name')}
                    </button>
                  </th>
                  <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button
                      type="button"
                      onClick={() => handleSort('customerorder_grand_total')}
                      className="group flex items-center gap-1 hover:text-gray-700"
                    >
                      Amount
                      {renderSortIndicator('customerorder_grand_total')}
                    </button>
                  </th>
                  <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                    STATUS
                  </th>
                  <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ACTIONS
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {orders.map((order) => (
                  <tr key={order.customerorder_id} className="hover:bg-gray-50 cursor-pointer" onClick={() => router.push(`/customerorder/view/${order.customerorder_id}`)}>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <div className="flex-shrink-0 h-8 w-8 sm:h-10 sm:w-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center shadow-md">
                          <FileText className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">{order.customerorder_num}</div>
                          <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Package className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{order.product_count} item{order.product_count !== 1 ? "s" : ""}</span>
                          </div>
                          <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Calendar className="w-3 h-3 flex-shrink-0" />
                            <span>{formatDate(order.customerorder_date)}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                      <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">{order.customer_name}</div>
                      {order.organization_name && (
                        <div className="text-xs text-gray-500 mt-0.5 truncate">{order.organization_name}</div>
                      )}
                      {order.branch_name && (
                        <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <Building className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">{order.branch_name}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                      <div className="text-xs sm:text-sm font-medium text-gray-900">{formatCurrency(order.customerorder_grand_total)}</div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Tax: {formatCurrency(order.customerorder_tax_amount)}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-center hidden lg:table-cell">
                      <div className="flex flex-col items-center gap-1.5">
                        <div className="flex items-center gap-1 sm:gap-1.5">
                          {order.technical_review_approved ? (
                            <span className="inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded text-xs font-medium bg-green-50 border border-green-200 text-green-700">
                              <CheckCircle className="w-2.5 h-2.5" />
                              <span className="hidden sm:inline">Technical</span>
                              <span className="sm:hidden">T</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 border border-gray-300 text-gray-600">
                              <Clock className="w-2.5 h-2.5" />
                              <span className="hidden sm:inline">Technical</span>
                              <span className="sm:hidden">T</span>
                            </span>
                          )}
                        </div>
                        {!order.technical_review_approved && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openReviewModal(order.customerorder_id);
                            }}
                            className="text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded hover:from-blue-700 hover:to-blue-800 transition-all shadow-sm font-medium"
                          >
                            <span className="hidden sm:inline">Review & Submit</span>
                            <span className="sm:hidden">Review</span>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-right text-xs sm:text-sm font-medium">
                      <div className="flex items-center justify-end gap-1 sm:gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => router.push(`/customerorder/view/${order.customerorder_id}`)}
                          className="p-1 text-blue-600 hover:text-blue-900"
                          title="View Details"
                        >
                          <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                        <button
                          onClick={() => openComparisonModal(order.customerorder_id)}
                          className="p-1 text-green-600 hover:text-green-900"
                          title="Compare with Proposal"
                        >
                          <GitCompare className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                        <button
                          onClick={() => openReviewModal(order.customerorder_id)}
                          className="p-1 text-blue-600 hover:text-blue-900"
                          title="Review Order"
                        >
                          <CheckSquare className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {orders.length === 0 && !loading && (
            <div className="text-center py-12">
              <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No orders found</h3>
              <p className="text-gray-500">
                {search
                  ? "Try adjusting your search"
                  : "No customer orders available for technical review"}
              </p>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-white px-3 sm:px-6 py-3 border-t flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-gray-600">
                Page {page} of {totalPages}
              </div>
              
              <div className="flex items-center gap-1 sm:gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  <ChevronLeft className="w-3 h-3 sm:w-4 sm:h-4" />
                </button>
                
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (page <= 3) {
                    pageNum = i + 1;
                  } else if (page >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = page - 2 + i;
                  }
                  
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setPage(pageNum)}
                      className={`px-2 sm:px-3 py-2 border rounded-md text-xs sm:text-sm ${
                        pageNum === page
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Comparison Modal */}
      {showComparisonModal && comparisonOrderId && (
        <ComparisonModal
          orderId={comparisonOrderId}
          onClose={closeComparisonModal}
        />
      )}

      {/* Review Modal */}
      {showReviewModal && currentOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Technical Review: {currentOrder.customerorder_num}</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Customer: {currentOrder.customer_name} • Amount: {formatCurrency(currentOrder.customerorder_grand_total)}
                </p>
              </div>
              <button
                onClick={closeReviewModal}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Technical Review Checklist */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <CheckSquare className="w-5 h-5 text-blue-600" />
                    Technical Review Checklist
                  </h3>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-blue-700">
                      <input
                        type="checkbox"
                        checked={isAllCompliance(currentOrder.customerorder_id)}
                        onChange={(e) =>
                          handleToggleAllCompliance(
                            currentOrder.customerorder_id,
                            e.target.checked
                          )
                        }
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 rounded"
                      />
                      Compliance All
                    </label>
                    {allTechnicalChecked(currentOrder.customerorder_id) && (
                      <span className="text-xs font-medium text-green-700 bg-green-100 px-2 py-1 rounded">
                        Complete
                      </span>
                    )}
                  </div>
                </div>
                <div className="space-y-3">
                  {TECHNICAL_CHECKLIST_ITEMS.map((item) => {
                    const itemState = checklists[currentOrder.customerorder_id]?.[item.key];
                    const status = itemState?.status ?? null;
                    const comments = itemState?.comments ?? "";
                    return (
                      <div
                        key={item.key}
                        className="p-3 bg-white rounded-lg border border-gray-200 hover:border-blue-300 transition-colors"
                      >
                        <div className="flex flex-col gap-2">
                          <span className="text-sm font-medium text-gray-800">{item.label}</span>
                          <div className="flex flex-wrap items-center gap-4 text-sm">
                            <label className="inline-flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={status === "compliance"}
                                onChange={(e) =>
                                  handleChecklistStatusChange(
                                    currentOrder.customerorder_id,
                                    item.key,
                                    e.target.checked ? "compliance" : null
                                  )
                                }
                                className="h-4 w-4 text-blue-600 focus:ring-blue-500 rounded"
                              />
                              <span className="text-gray-700">Compliance</span>
                            </label>
                            <label className="inline-flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={status === "non_compliance"}
                                onChange={(e) =>
                                  handleChecklistStatusChange(
                                    currentOrder.customerorder_id,
                                    item.key,
                                    e.target.checked ? "non_compliance" : null
                                  )
                                }
                                className="h-4 w-4 text-blue-600 focus:ring-blue-500 rounded"
                              />
                              <span className="text-gray-700">Not Compliance</span>
                            </label>
                          </div>
                          {status === "non_compliance" && (
                            <textarea
                              value={comments}
                              onChange={(e) =>
                                handleChecklistCommentsChange(
                                  currentOrder.customerorder_id,
                                  item.key,
                                  e.target.value
                                )
                              }
                              placeholder="Add comments for non-compliance"
                              className="w-full mt-1 text-sm text-gray-700 border border-red-200 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                              rows={2}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end pt-4 border-t border-gray-200">
                <button
                  onClick={() => handleSubmitReview(currentOrder.customerorder_id)}
                  disabled={
                    processing === currentOrder.customerorder_id ||
                    currentOrder.technical_review_approved
                  }
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all shadow-md font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {processing === currentOrder.customerorder_id ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                      Processing...
                    </>
                  ) : currentOrder.technical_review_approved ? (
                    "Review Submitted"
                  ) : (
                    <>
                      <CheckSquare className="w-4 h-4" />
                      Submit Technical Review
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

