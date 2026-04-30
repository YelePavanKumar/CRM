//app/invoice/list/page.tsx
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
  Receipt,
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

interface Invoice {
  invoice_id: number;
  invoice_num: string;
  invoice_date: string;
  invoice_due_date: string;
  invoice_subtotal: number;
  invoice_total_gst: number;
  invoice_grand_total: number;
  invoice_status: string;
  customerorder_id: number;
  customer_name: string;
  customer_short_name: string;
  organization_name: string;
  branch_name: string;
  invoice_created_on: string;
  product_count: number;
}

export default function InvoiceList() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState('invoice_created_on');
  const [sortOrder, setSortOrder] = useState('desc');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [schedulesModalOpen, setSchedulesModalOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
  const [deliverySchedules, setDeliverySchedules] = useState<any[]>([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [showAddScheduleForm, setShowAddScheduleForm] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({ schedule_amount: '', due_date: '' });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [invoiceGrandTotal, setInvoiceGrandTotal] = useState(0);

  useEffect(() => {
    if (sessionLoading) return;

    if (!employee) {
      router.replace('/login');
      return;
    }

    fetchInvoices();
  }, [page, search, itemsPerPage, sortBy, sortOrder, employee, sessionLoading, router]);

  useEffect(() => {
    setSearchInput(search);
    setPage(1);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [itemsPerPage, sortBy, sortOrder]);

  if (sessionLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh] text-gray-500">
        Loading...
      </div>
    );
  }

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: itemsPerPage.toString(),
        search,
        sortBy,
        sortOrder,
      });

      const response = await fetch(`/api/invoice/list?${params}`);
      const result = await response.json();

      if (result.success) {
        setInvoices(result.data);
        setTotalPages(result.pagination.totalPages);
        setTotal(result.pagination.total);
      }
    } catch (error) {
      console.error("Error fetching invoices:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClick = (invoice: Invoice, e: React.MouseEvent) => {
    e.stopPropagation();
    setInvoiceToDelete(invoice);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!invoiceToDelete) return;

    setDeleting(true);
    try {
      const response = await fetch(`/api/invoice/delete/${invoiceToDelete.invoice_id}`, {
        method: "DELETE",
      });
      const result = await response.json();

      if (result.success) {
        setDeleteDialogOpen(false);
        setInvoiceToDelete(null);
        fetchInvoices();
      } else {
        alert(result.message || "Failed to delete invoice");
      }
    } catch (error) {
      console.error("Error deleting invoice:", error);
      alert("Failed to delete invoice");
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteCancel = () => {
    setDeleteDialogOpen(false);
    setInvoiceToDelete(null);
  };

  const handleViewSchedules = async (invoiceId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedInvoiceId(invoiceId);
    setSchedulesModalOpen(true);
    setLoadingSchedules(true);
    setShowAddScheduleForm(false);
    setScheduleForm({ schedule_amount: '', due_date: '' });
    
    try {
      const response = await fetch(`/api/invoice/${invoiceId}`);
      const result = await response.json();
      
      if (result.success) {
        setDeliverySchedules(result.delivery_schedules || []);
        setInvoiceGrandTotal(result.invoice?.invoice_grand_total || 0);
      } else {
        setDeliverySchedules([]);
        setInvoiceGrandTotal(0);
      }
    } catch (error) {
      console.error('Error fetching delivery schedules:', error);
      setDeliverySchedules([]);
      setInvoiceGrandTotal(0);
    } finally {
      setLoadingSchedules(false);
    }
  };

  const handleAddSchedule = async () => {
    if (!selectedInvoiceId) return;

    if (!scheduleForm.schedule_amount || !scheduleForm.due_date) {
      alert('Please fill in all fields');
      return;
    }

    const amount = parseFloat(scheduleForm.schedule_amount);
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    const currentTotal = deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0);
    if (currentTotal + amount > invoiceGrandTotal) {
      alert(`Total scheduled amount cannot exceed invoice grand total (${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(invoiceGrandTotal)})`);
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch('/api/invoice/delivery-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoice_id: selectedInvoiceId,
          schedule_amount: amount,
          due_date: scheduleForm.due_date,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules([...deliverySchedules, result.schedule]);
        setScheduleForm({ schedule_amount: '', due_date: '' });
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

  const handleDeleteSchedule = async (scheduleId: number) => {
    if (!confirm('Are you sure you want to delete this delivery schedule?')) {
      return;
    }

    try {
      const response = await fetch(`/api/invoice/delivery-schedules?id=${scheduleId}`, {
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
      paid: { bg: "bg-green-50 border-green-200", text: "text-green-700", icon: CheckCircle },
      overdue: { bg: "bg-red-50 border-red-200", text: "text-red-700", icon: XCircle },
      cancelled: { bg: "bg-gray-50 border-gray-200", text: "text-gray-700", icon: XCircle },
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
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Invoices</h1>
          </div>
          <button
            onClick={() => router.push("/invoice/add")}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Invoice</span>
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

        {/* Invoices Table */}
        {loading && invoices.length === 0 ? (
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
                        onClick={() => handleSort('invoice_num')}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Invoice Details
                        {renderSortIndicator('invoice_num')}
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
                        onClick={() => handleSort('invoice_date')}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Dates
                        {renderSortIndicator('invoice_date')}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      <button
                        type="button"
                        onClick={() => handleSort('invoice_grand_total')}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Amount
                        {renderSortIndicator('invoice_grand_total')}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort('invoice_status')}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Status
                        {renderSortIndicator('invoice_status')}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {invoices.map((invoice) => (
                    <tr key={invoice.invoice_id} className="hover:bg-gray-50 cursor-pointer" onClick={() => router.push(`/invoice/view/${invoice.invoice_id}`)}>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                          <div className="flex-shrink-0 h-8 w-8 sm:h-10 sm:w-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md">
                            <Receipt className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                              {invoice.invoice_num}
                            </div>
                            <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                              <FileText className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{invoice.product_count} item{invoice.product_count !== 1 ? "s" : ""}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                        <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                          {invoice.customer_name}
                        </div>
                        {invoice.customer_short_name && (
                          <div className="text-xs text-gray-500 mt-0.5 truncate">
                            {invoice.customer_short_name}
                          </div>
                        )}
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                        <div className="text-xs sm:text-sm text-gray-900 font-medium">
                          {formatDate(invoice.invoice_date)}
                        </div>
                        {invoice.invoice_due_date && (
                          <div className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                            <Calendar className="w-3 h-3 flex-shrink-0" />
                            <span>Due: {formatDate(invoice.invoice_due_date)}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                        <div className="text-xs sm:text-sm font-medium text-gray-900">
                          {formatCurrency(invoice.invoice_grand_total)}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          Tax: {formatCurrency(invoice.invoice_total_gst)}
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                        {getStatusBadge(invoice.invoice_status)}
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-center text-xs sm:text-sm font-medium">
                        <div className="flex items-center justify-center gap-1 sm:gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => router.push(`/invoice/view/${invoice.invoice_id}`)}
                            className="p-1 text-blue-600 hover:text-blue-900"
                            title="View Details"
                          >
                            <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                          </button>
                          <button
                            onClick={() => router.push(`/invoice/edit/${invoice.invoice_id}`)}
                            className="p-1 text-gray-600 hover:text-gray-900"
                            title="Edit Invoice"
                          >
                            <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteClick(invoice, e)}
                            className="p-1 text-red-600 hover:text-red-900"
                            title="Delete Invoice"
                          >
                            <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {invoices.length === 0 && !loading && (
              <div className="text-center py-12">
                <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No invoices found</h3>
                <p className="text-gray-500">
                  {search
                    ? "Try adjusting your search"
                    : "Create your first invoice to get started"}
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

      {/* Delivery Schedules Modal */}
      {schedulesModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6">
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
                    Invoice ID: {selectedInvoiceId}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setSchedulesModalOpen(false);
                  setSelectedInvoiceId(null);
                  setDeliverySchedules([]);
                  setShowAddScheduleForm(false);
                  setScheduleForm({ schedule_amount: '', due_date: '' });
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
                  <h4 className="text-sm font-semibold text-gray-700">Add Delivery Schedule</h4>
                  <button
                    onClick={() => {
                      setShowAddScheduleForm(false);
                      setScheduleForm({ schedule_amount: '', due_date: '' });
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Amount (₹) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={scheduleForm.schedule_amount}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, schedule_amount: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter amount"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Due Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={scheduleForm.due_date}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, due_date: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      onClick={handleAddSchedule}
                      disabled={savingSchedule}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                    >
                      {savingSchedule ? 'Saving...' : 'Add'}
                    </button>
                    <button
                      onClick={() => {
                        setShowAddScheduleForm(false);
                        setScheduleForm({ schedule_amount: '', due_date: '' });
                      }}
                      className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 text-sm font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
                {invoiceGrandTotal > 0 && (
                  <p className="text-xs text-gray-500 mt-2">
                    Grand Total: {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(invoiceGrandTotal)} | 
                    Scheduled: {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
                      deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0)
                    )} | 
                    Remaining: {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
                      invoiceGrandTotal - deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0)
                    )}
                  </p>
                )}
              </div>
            )}

            {loadingSchedules ? (
              <div className="flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              </div>
            ) : deliverySchedules.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase border">Sl. No</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase border">Amount (₹)</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase border">Due Date</th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase border">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {deliverySchedules.map((schedule, index) => (
                      <tr key={schedule.delivery_schedule_id || index}>
                        <td className="px-4 py-3 text-center border">{index + 1}</td>
                        <td className="px-4 py-3 text-right font-medium border">
                          {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(schedule.schedule_amount) || 0)}
                        </td>
                        <td className="px-4 py-3 border">
                          {formatDate(schedule.due_date)}
                        </td>
                        <td className="px-4 py-3 text-center border">
                          <button
                            onClick={() => handleDeleteSchedule(schedule.delivery_schedule_id)}
                            className="p-1 text-red-600 hover:text-red-900 hover:bg-red-50 rounded"
                            title="Delete Schedule"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={1} className="px-4 py-3 text-right font-semibold border border-gray-300">
                        Total:
                      </td>
                      <td className="px-4 py-3 text-right font-bold border border-gray-300">
                        {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
                          deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0)
                        )}
                      </td>
                      <td colSpan={2} className="px-4 py-3 border border-gray-300"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="text-center py-12">
                <CalendarDays className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No delivery schedules</h3>
                <p className="text-gray-500 mb-4">
                  This invoice doesn't have any delivery schedules configured.
                </p>
                {!showAddScheduleForm && (
                  <button
                    onClick={() => setShowAddScheduleForm(true)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
                  >
                    Add First Schedule
                  </button>
                )}
              </div>
            )}

            <div className="flex justify-between items-center mt-6">
              {!showAddScheduleForm && (
                <button
                  onClick={() => setShowAddScheduleForm(true)}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Schedule
                </button>
              )}
              <div className="flex gap-3 ml-auto">
                <button
                  onClick={() => {
                    setSchedulesModalOpen(false);
                    setSelectedInvoiceId(null);
                    setDeliverySchedules([]);
                    setShowAddScheduleForm(false);
                    setScheduleForm({ schedule_amount: '', due_date: '' });
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Close
                </button>
                {selectedInvoiceId && (
                  <button
                    onClick={() => {
                      router.push(`/invoice/view/${selectedInvoiceId}`);
                      setSchedulesModalOpen(false);
                    }}
                    className="px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 flex items-center gap-2"
                  >
                    <Eye className="w-4 h-4" />
                    View Full Invoice
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteDialogOpen && invoiceToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="flex-shrink-0 w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900">
                  Delete Invoice
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  This action cannot be undone
                </p>
              </div>
            </div>

            <div className="mb-6">
              <p className="text-sm text-gray-700">
                Are you sure you want to delete invoice{' '}
                <span className="font-semibold text-gray-900">
                  {invoiceToDelete.invoice_num}
                </span>
                ?
              </p>
              {invoiceToDelete.customer_name && (
                <p className="text-sm text-gray-600 mt-2">
                  Customer: <span className="font-medium">{invoiceToDelete.customer_name}</span>
                </p>
              )}
              <p className="text-sm text-gray-600 mt-1">
                Amount: <span className="font-medium">{formatCurrency(invoiceToDelete.invoice_grand_total)}</span>
              </p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={handleDeleteCancel}
                disabled={deleting}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {deleting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete Invoice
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
