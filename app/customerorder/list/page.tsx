//app/customerorder/list/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEmployeeSession } from "../../hooks/useEmployeeSession";
import {
  FileText,
  Search,
  Plus,
  Eye,
  Edit,
  Trash2,
  Calendar,
  CheckCircle,
  Clock,
  XCircle,
  TrendingUp,
  Package,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Building2,
  User,
  AlertCircle,
  CalendarDays,
  X
} from "lucide-react";

interface CustomerOrder {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_date: string;
  customerorder_expected_delivery_date: string;
  customerorder_subtotal: number;
  customerorder_total_gst: number;
  customerorder_grand_total: number;
  customerorder_status: string;
  proposal_id: number;
  enquiry_id: number;
  customer_name: string;
  customer_short_name: string;
  organization_name: string;
  branch_name: string;
  customerorder_created_on: string;
  product_count: number;
}

export default function CustomerOrderList() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState('customerorder_created_on');
  const [sortOrder, setSortOrder] = useState('desc');
  const [schedulesModalOpen, setSchedulesModalOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [deliverySchedules, setDeliverySchedules] = useState<any[]>([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [showAddScheduleForm, setShowAddScheduleForm] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<number | null>(null);
  const [scheduleForm, setScheduleForm] = useState({ schedule_quantity: '', delivery_date: '' });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [totalOrderQuantity, setTotalOrderQuantity] = useState(0);

  const [accessState, setAccessState] = useState<'checking' | 'allowed' | 'denied'>('checking');

  useEffect(() => {
    if (sessionLoading) return;

    if (!employee) {
      router.replace('/login');
      return;
    }

    const checkAccess = async () => {
      let departmentId =
        employee.department_id !== undefined && employee.department_id !== null
          ? Number(employee.department_id)
          : null;

      // FIRST CHECK: Top Management (department_id = 5 or 6) ALWAYS has access
      // Also check by department_name as fallback (more reliable)
      const deptNameFromEmployee = employee.department_name || '';
      const isTopManagementByName = deptNameFromEmployee.toLowerCase().includes('top management');

      if (departmentId === 5 || departmentId === 6 || isTopManagementByName) {
        console.log('✅ Top Management detected (ID:', departmentId, 'Name:', deptNameFromEmployee, ') - ALLOWING ACCESS');
        setAccessState('allowed');
        return;
      }

      const isHR = departmentId === 2;
      const isMarketing = departmentId === 3;

      // ALWAYS fetch from API to check Top Management
      let isAssociateDirector = false;
      try {
        if (employee.employee_number) {
          const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            const fetchedDeptId = data.employee?.department_id ? Number(data.employee.department_id) : null;
            const deptName = data.employee?.department_name || '';
            const designation = data.employee?.employee_designation || '';

            // PRIORITY CHECK: Top Management from API (by ID or name)
            const isTopManagementByName = deptName.toLowerCase().includes('top management');

            if (fetchedDeptId === 5 || fetchedDeptId === 6 || isTopManagementByName) {
              console.log('✅ Top Management detected from API (ID:', fetchedDeptId, 'Name:', deptName, ') - ALLOWING ACCESS');
              setAccessState('allowed');
              return;
            }

            if (fetchedDeptId !== null) {
              departmentId = fetchedDeptId;
            }

            isAssociateDirector = deptName?.toLowerCase() === 'application' &&
              designation?.toLowerCase() === 'associate director';
          }
        }
      } catch (error) {
        console.error('Error checking access:', error);
      }

      // Check HR and Marketing
      const finalIsHR = departmentId === 2;
      const finalIsMarketing = departmentId === 3;
      const finalIsTopManagement = departmentId === 5 || departmentId === 6;

      if (finalIsHR || finalIsMarketing || finalIsTopManagement || isAssociateDirector) {
        setAccessState('allowed');
      } else {
        setAccessState('denied');
        setLoading(false);
      }
    };

    checkAccess();
  }, [employee, sessionLoading, router, employee?.department_id]);

  useEffect(() => {
    if (accessState !== 'allowed') return;
    fetchOrders();
  }, [page, search, itemsPerPage, sortBy, sortOrder, accessState]);

  useEffect(() => {
    setSearchInput(search);
    setPage(1);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [itemsPerPage, sortBy, sortOrder]);

  if (sessionLoading || accessState === 'checking') {
    return (
      <div className="flex justify-center items-center min-h-[60vh] text-gray-500">
        Loading...
      </div>
    );
  }

  if (accessState === 'denied') {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="bg-red-50 border-2 border-red-200 rounded-lg p-8">
            <h2 className="text-2xl font-bold text-red-800 mb-2">Unauthorized Access</h2>
            <p className="text-red-600 mb-6">
              This page is only accessible to employees from HR, Marketing, or Top Management departments, or Associate Directors in the Application department.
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

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: itemsPerPage.toString(),
        search,
        sortBy,
        sortOrder,
      });

      const response = await fetch(`/api/customerorder/list?${params}`);
      const result = await response.json();

      if (result.success) {
        setOrders(result.data);
        setTotalPages(result.pagination.totalPages);
        setTotal(result.pagination.total);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this order?")) return;

    try {
      const response = await fetch(`/api/customerorder/delete/${id}`, {
        method: "DELETE",
      });
      const result = await response.json();

      if (result.success) {
        fetchOrders();
      } else {
        alert(result.message || "Failed to delete order");
      }
    } catch (error) {
      console.error("Error deleting order:", error);
      alert("Failed to delete order");
    }
  };

  const handleViewSchedules = async (orderId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedOrderId(orderId);
    setSchedulesModalOpen(true);
    setLoadingSchedules(true);
    setShowAddScheduleForm(false);
    setEditingScheduleId(null);
    setScheduleForm({ schedule_quantity: '', delivery_date: '' });
    
    try {
      const response = await fetch(`/api/customerorder/view/${orderId}`);
      const result = await response.json();
      
      if (response.ok) {
        setDeliverySchedules(result.delivery_schedules || []);
        // Calculate total order quantity from products
        const totalQty = (result.products || []).reduce((sum: number, p: any) => 
          sum + (parseFloat(p.customerorder_product_qty) || 0), 0
        );
        setTotalOrderQuantity(totalQty);
      } else {
        setDeliverySchedules([]);
        setTotalOrderQuantity(0);
      }
    } catch (error) {
      console.error('Error fetching delivery schedules:', error);
      setDeliverySchedules([]);
      setTotalOrderQuantity(0);
    } finally {
      setLoadingSchedules(false);
    }
  };

  const handleAddSchedule = async () => {
    if (!selectedOrderId) return;

    if (!scheduleForm.schedule_quantity || !scheduleForm.delivery_date) {
      alert('Please fill in all fields');
      return;
    }

    const quantity = parseFloat(scheduleForm.schedule_quantity);
    if (isNaN(quantity) || quantity <= 0) {
      alert('Please enter a valid quantity');
      return;
    }

    const currentTotal = deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0);
    if (currentTotal + quantity > totalOrderQuantity) {
      alert(`Total scheduled quantity cannot exceed order total quantity (${totalOrderQuantity})`);
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch('/api/customerorder/delivery-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerorder_id: selectedOrderId,
          schedule_quantity: quantity,
          delivery_date: scheduleForm.delivery_date,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules([...deliverySchedules, result.schedule]);
        setScheduleForm({ schedule_quantity: '', delivery_date: '' });
        setShowAddScheduleForm(false);
        alert('Delivery schedule added successfully');
      } else {
        alert(result.message || 'Failed to add delivery schedule');
      }
    } catch (error) {
      console.error('Error adding delivery schedule:', error);
      alert('Failed to add delivery schedule');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleEditSchedule = (schedule: any) => {
    setEditingScheduleId(schedule.delivery_schedule_id);
    setScheduleForm({
      schedule_quantity: schedule.schedule_quantity.toString(),
      delivery_date: schedule.delivery_date,
    });
    setShowAddScheduleForm(true);
  };

  const handleUpdateSchedule = async () => {
    if (!selectedOrderId || !editingScheduleId) return;

    if (!scheduleForm.schedule_quantity || !scheduleForm.delivery_date) {
      alert('Please fill in all fields');
      return;
    }

    const quantity = parseFloat(scheduleForm.schedule_quantity);
    if (isNaN(quantity) || quantity <= 0) {
      alert('Please enter a valid quantity');
      return;
    }

    const otherSchedulesTotal = deliverySchedules
      .filter(s => s.delivery_schedule_id !== editingScheduleId)
      .reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0);
    
    if (otherSchedulesTotal + quantity > totalOrderQuantity) {
      alert(`Total scheduled quantity cannot exceed order total quantity (${totalOrderQuantity})`);
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch('/api/customerorder/delivery-schedules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delivery_schedule_id: editingScheduleId,
          schedule_quantity: quantity,
          delivery_date: scheduleForm.delivery_date,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules(deliverySchedules.map(s => 
          s.delivery_schedule_id === editingScheduleId ? result.schedule : s
        ));
        setScheduleForm({ schedule_quantity: '', delivery_date: '' });
        setEditingScheduleId(null);
        setShowAddScheduleForm(false);
        alert('Delivery schedule updated successfully');
      } else {
        alert(result.message || 'Failed to update delivery schedule');
      }
    } catch (error) {
      console.error('Error updating delivery schedule:', error);
      alert('Failed to update delivery schedule');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleDeleteSchedule = async (scheduleId: number) => {
    if (!confirm('Are you sure you want to delete this delivery schedule?')) {
      return;
    }

    try {
      const response = await fetch(`/api/customerorder/delivery-schedules?id=${scheduleId}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules(deliverySchedules.filter(s => s.delivery_schedule_id !== scheduleId));
        alert('Delivery schedule deleted successfully');
      } else {
        alert(result.message || 'Failed to delete delivery schedule');
      }
    } catch (error) {
      console.error('Error deleting delivery schedule:', error);
      alert('Failed to delete delivery schedule');
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string; icon: any }> = {
      pending: { bg: "bg-yellow-50 border-yellow-200", text: "text-yellow-700", icon: Clock },
      closed: { bg: "bg-green-50 border-green-200", text: "text-green-700", icon: CheckCircle },
    };

    const badge = badges[status] || badges.pending;
    const Icon = badge.icon;

    return (
      <span className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md text-xs font-medium border ${badge.bg} ${badge.text}`}>
        <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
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

  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">
      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Customer Orders</h1>
          </div>
          <button
            onClick={() => router.push("/customerorder/add")}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Order</span>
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
            // Export to Excel - you can implement this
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
            // Export to PDF - you can implement this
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
                  <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('customerorder_date')}
                      className="group flex items-center gap-1 hover:text-gray-700"
                    >
                      Dates
                      {renderSortIndicator('customerorder_date')}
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
                  <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('customerorder_status')}
                      className="group flex items-center gap-1 hover:text-gray-700"
                    >
                      Status
                      {renderSortIndicator('customerorder_status')}
                    </button>
                  </th>
                  <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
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
                          <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                            {order.customerorder_num}
                          </div>
                          <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Package className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{order.product_count} item{order.product_count !== 1 ? "s" : ""}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                      <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                        {order.customer_name}
                      </div>
                      {order.customer_short_name && (
                        <div className="text-xs text-gray-500 mt-0.5 truncate">
                          {order.customer_short_name}
                        </div>
                      )}
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                      <div className="text-xs sm:text-sm text-gray-900 font-medium">
                        {formatDate(order.customerorder_date)}
                      </div>
                      {order.customerorder_expected_delivery_date && (
                        <div className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                          <Calendar className="w-3 h-3 flex-shrink-0" />
                          <span>{formatDate(order.customerorder_expected_delivery_date)}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                      <div className="text-xs sm:text-sm font-medium text-gray-900">
                        {formatCurrency(order.customerorder_grand_total)}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Tax: {formatCurrency(order.customerorder_total_gst)}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                      {getStatusBadge(order.customerorder_status)}
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-center text-xs sm:text-sm font-medium">
                      <div className="flex items-center justify-center gap-1 sm:gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => router.push(`/customerorder/view/${order.customerorder_id}`)}
                          className="p-1 text-blue-600 hover:text-blue-900"
                          title="View Details"
                        >
                          <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                        <button
                          onClick={() => router.push(`/customerorder/edit/${order.customerorder_id}`)}
                          className="p-1 text-gray-600 hover:text-gray-900"
                          title="Edit Order"
                        >
                          <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                        {order.customerorder_status === 'pending' && (
                          <button
                            onClick={() => handleDelete(order.customerorder_id)}
                            className="p-1 text-red-600 hover:text-red-900"
                            title="Delete Order"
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

          {orders.length === 0 && !loading && (
            <div className="text-center py-12">
              <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No orders found</h3>
              <p className="text-gray-500">
                {search
                  ? "Try adjusting your search"
                  : "Create your first customer order to get started"}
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

                {/* Page Numbers */}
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
                      className={`px-2 sm:px-3 py-2 border rounded-md text-xs sm:text-sm ${pageNum === page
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

      {/* Delivery Schedules Modal */}
      {schedulesModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                  <CalendarDays className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Delivery Schedules
                  </h3>
                  <p className="text-sm text-gray-500">
                    Order ID: {selectedOrderId}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setSchedulesModalOpen(false);
                  setSelectedOrderId(null);
                  setDeliverySchedules([]);
                  setShowAddScheduleForm(false);
                  setEditingScheduleId(null);
                  setScheduleForm({ schedule_quantity: '', delivery_date: '' });
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Add Schedule Form */}
            {showAddScheduleForm && (
              <div className="mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="text-sm font-semibold text-gray-700">
                    {editingScheduleId ? 'Edit Delivery Schedule' : 'Add Delivery Schedule'}
                  </h4>
                  <button
                    onClick={() => {
                      setShowAddScheduleForm(false);
                      setEditingScheduleId(null);
                      setScheduleForm({ schedule_quantity: '', delivery_date: '' });
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Quantity <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={scheduleForm.schedule_quantity}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, schedule_quantity: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter quantity"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Delivery Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={scheduleForm.delivery_date}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, delivery_date: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      onClick={editingScheduleId ? handleUpdateSchedule : handleAddSchedule}
                      disabled={savingSchedule}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                    >
                      {savingSchedule ? 'Saving...' : editingScheduleId ? 'Update' : 'Add'}
                    </button>
                    <button
                      onClick={() => {
                        setShowAddScheduleForm(false);
                        setEditingScheduleId(null);
                        setScheduleForm({ schedule_quantity: '', delivery_date: '' });
                      }}
                      className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 text-sm font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
                {totalOrderQuantity > 0 && (
                  <p className="text-xs text-gray-500 mt-2">
                    Total Order Quantity: {totalOrderQuantity} | 
                    Scheduled: {deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0)} | 
                    Remaining: {totalOrderQuantity - deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0)}
                  </p>
                )}
              </div>
            )}

            {/* Delivery Schedules Table */}
            {loadingSchedules ? (
              <div className="flex justify-center items-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : deliverySchedules.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase border">Sl. No</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase border">Quantity</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase border">Delivery Date</th>
                      <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {deliverySchedules.map((schedule, index) => (
                      <tr key={schedule.delivery_schedule_id || index}>
                        <td className="px-3 py-2 text-center border">{index + 1}</td>
                        <td className="px-3 py-2 text-right font-medium border">
                          {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(schedule.schedule_quantity) || 0)}
                        </td>
                        <td className="px-3 py-2 border">
                          {schedule.delivery_date ? formatDate(schedule.delivery_date) : 'N/A'}
                        </td>
                        <td className="px-3 py-2 text-center border">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleEditSchedule(schedule)}
                              className="p-1 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded"
                              title="Edit Schedule"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteSchedule(schedule.delivery_schedule_id)}
                              className="p-1 text-red-600 hover:text-red-900 hover:bg-red-50 rounded"
                              title="Delete Schedule"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={1} className="px-3 py-2 text-right font-semibold border border-gray-300">
                        Total:
                      </td>
                      <td className="px-3 py-2 text-right font-bold border border-gray-300">
                        {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
                          deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0)
                        )}
                      </td>
                      <td colSpan={2} className="px-3 py-2 border border-gray-300"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <CalendarDays className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                <p className="text-sm">No delivery schedules added yet</p>
                {!showAddScheduleForm && (
                  <button
                    onClick={() => setShowAddScheduleForm(true)}
                    className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
                  >
                    Add First Schedule
                  </button>
                )}
              </div>
            )}

            {/* Add Schedule Button (when form is not shown) */}
            {!showAddScheduleForm && deliverySchedules.length > 0 && (
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setShowAddScheduleForm(true)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  Add Schedule
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}