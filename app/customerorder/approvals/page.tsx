// app/customerorder/approvals/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEmployeeSession } from "../../hooks/useEmployeeSession";
import {
  FileText,
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Calendar,
  Package,
  Clock,
  Building,
  DollarSign,
  UserCheck,
  AlertCircle,
  Download,
  FileDown,
  Printer,
  User,
} from "lucide-react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface PendingApproval {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_date: string;
  customerorder_expected_delivery_date: string;
  customerorder_subtotal: number;
  customerorder_total_gst: number;
  customerorder_grand_total: number;
  customer_name: string;
  customer_short_name: string;
  customer_contact_person: string | null;
  branch_name: string;
  customerorder_created_on: string;
  employee_first_name: string;
  employee_last_name: string;
  product_count: number;
  technical_submitted_on: string | null;
  commercial_submitted_on: string | null;
  technical_review_status: string | null;
  commercial_review_status: string | null;
}

export default function CustomerOrderApprovalsPage() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [orders, setOrders] = useState<PendingApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [processing, setProcessing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [orderToApprove, setOrderToApprove] = useState<PendingApproval | null>(null);

  const [accessState, setAccessState] = useState<"checking" | "allowed" | "denied">("checking");
  const [unauthorizedMessage, setUnauthorizedMessage] = useState("Unauthorized access");

  // Check access on mount and when employee/session changes
  useEffect(() => {
    const checkAuthorization = async () => {
      if (sessionLoading) {
        return;
      }

      if (!employee) {
        router.push("/login");
        return;
      }

      // ALWAYS fetch from API to ensure we have the latest employee data including designation
      let departmentId: number | null = null;
      let deptName = '';
      let designation = '';
      
      if (!employee.employee_number) {
        console.error('❌ No employee number available');
        setAccessState("denied");
        setUnauthorizedMessage("Unauthorized access");
        return;
      }

      try {
        const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
        if (!res.ok) {
          console.error('❌ Failed to fetch employee data:', res.status);
          setAccessState("denied");
          setUnauthorizedMessage("Unauthorized access");
          return;
        }

        const data = await res.json();
        departmentId = data.employee?.department_id ? Number(data.employee.department_id) : null;
        deptName = data.employee?.department_name || '';
        designation = data.employee?.employee_designation || '';
        
        console.log('📥 Fetched employee data - Department ID:', departmentId, 'Department Name:', deptName, 'Designation:', designation);

        const normalizedDesignation = designation.toLowerCase().trim();
        const normalizedDeptName = deptName.toLowerCase().trim();

        // FIRST CHECK: Top Management (department_id = 5 or 6) or by name
        const isTopManagement = departmentId === 5 || departmentId === 6 || normalizedDeptName.includes('top management');
        
        if (isTopManagement) {
          console.log('✅ Top Management detected - ALLOWING ACCESS');
          setAccessState("allowed");
          return;
        }

        // SECOND CHECK: HR (department_id = 2)
        if (departmentId === 2) {
          console.log('✅ HR detected - ALLOWING ACCESS');
          setAccessState("allowed");
          return;
        }

        // THIRD CHECK: Sales Leadership (Business Head or Sales Manager)
        const isSalesLeadership = normalizedDesignation === "business head" || normalizedDesignation === "sales manager";
        
        if (isSalesLeadership) {
          console.log('✅ Sales Leadership detected - ALLOWING ACCESS');
          setAccessState("allowed");
          return;
        }

        // FOURTH CHECK: Branch Head in Marketing (department_id = 3 or by name, and designation includes "branch head")
        const isBranchHeadInMarketing = (departmentId === 3 || normalizedDeptName.includes('marketing')) && 
                                       (normalizedDesignation.includes('branch head') || normalizedDesignation === 'branch head');
        
        if (isBranchHeadInMarketing) {
          console.log('✅ Branch Head in Marketing detected - ALLOWING ACCESS');
          setAccessState("allowed");
          return;
        }

        // Not authorized
        console.log('❌ Unauthorized - Department ID:', departmentId, 'Department Name:', deptName, 'Designation:', designation);
        setAccessState("denied");
        setUnauthorizedMessage("Unauthorized access");
      } catch (error) {
        console.error('❌ Error fetching employee data:', error);
        setAccessState("denied");
        setUnauthorizedMessage("Unauthorized access");
      }
    };

    checkAuthorization();
  }, [employee, sessionLoading, router, employee?.department_id]);

  // Fetch orders when access is confirmed and page/search changes
  useEffect(() => {
    if (accessState !== "allowed" || sessionLoading || !employee) {
      return;
    }
    fetchOrders();
  }, [page, limit, search, accessState, sessionLoading, employee]);

  const fetchOrders = async () => {
    if (!employee?.employee_id) return;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        employee_id: employee.employee_id.toString(),
        page: page.toString(),
        limit: limit.toString(),
        search,
      });

      const response = await fetch(`/api/customerorder/approvals?${params}`);
      const result = await response.json();

      if (result.success) {
        setOrders(result.data);
        setTotalPages(result.pagination.totalPages);
        setTotal(result.pagination.total);
      } else {
        setError(result.message || "Failed to fetch orders");
        if (result.message?.includes("Unauthorized")) {
          setTimeout(() => router.push("/"), 2000);
        }
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
      setError("Failed to fetch orders. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleApproveClick = (order: PendingApproval) => {
    setOrderToApprove(order);
    setShowConfirmModal(true);
  };

  const handleConfirmApprove = async () => {
    if (!orderToApprove || !employee?.employee_id) {
      return;
    }

    setShowConfirmModal(false);
    setProcessing(orderToApprove.customerorder_id);

    try {
      const response = await fetch("/api/customerorder/approvals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerorder_id: orderToApprove.customerorder_id,
          employee_id: employee.employee_id,
          action: "approve",
          comments: "",
        }),
      });

      const result = await response.json();

      if (result.success) {
        setOrderToApprove(null);
        fetchOrders();
        // Show success message briefly
        setTimeout(() => {
          alert("Order approved successfully!\n\nThe order status has been changed from 'pending' to 'approved'.");
        }, 100);
      } else {
        alert(result.message || "Failed to approve order");
      }
    } catch (error) {
      console.error("Error approving order:", error);
      alert("Failed to approve order");
    } finally {
      setProcessing(null);
      setOrderToApprove(null);
    }
  };

  const handleCancelApprove = () => {
    setShowConfirmModal(false);
    setOrderToApprove(null);
  };

  const formatDate = (dateString: string | null) => {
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

  // Export to Excel
  const exportToExcel = () => {
    const exportData = orders.map((order) => ({
      "Order Number": order.customerorder_num,
      "Order Date": formatDate(order.customerorder_date),
      "Customer Name": order.customer_name,
      "Contact Person": order.customer_contact_person || "",
      "Branch": order.branch_name || "",
      "Subtotal": order.customerorder_subtotal,
      "Tax Amount": order.customerorder_total_gst,
      "Grand Total": order.customerorder_grand_total,
      "Product Count": order.product_count,
      "Technical Review": order.technical_review_status || "Pending",
      "Commercial Review": order.commercial_review_status || "Pending",
      "Technical Submitted On": order.technical_submitted_on ? formatDate(order.technical_submitted_on) : "N/A",
      "Commercial Submitted On": order.commercial_submitted_on ? formatDate(order.commercial_submitted_on) : "N/A",
      "Created By": `${order.employee_first_name} ${order.employee_last_name}`,
      "Created On": formatDate(order.customerorder_created_on),
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Order Approvals");
    
    // Add metadata sheet
    const metadata = [
      { "Report Type": "Order Approvals Report" },
      { "Generated On": new Date().toLocaleString("en-IN") },
      { "Generated By": `${employee?.employee_first_name} ${employee?.employee_last_name}` },
      { "Total Orders": total },
      { "Search Term": search || "All" },
    ];
    const metadataSheet = XLSX.utils.json_to_sheet(metadata);
    XLSX.utils.book_append_sheet(workbook, metadataSheet, "Report Info");

    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });
    const data = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(data, `order_approvals_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  // Export to PDF
  const exportToPDF = () => {
    const doc = new jsPDF();
    
    // Title
    doc.setFontSize(18);
    doc.text("Order Approvals Report", 14, 15);
    
    // Metadata
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString("en-IN")}`, 14, 22);
    doc.text(`Generated by: ${employee?.employee_first_name} ${employee?.employee_last_name}`, 14, 27);
    doc.text(`Total Orders: ${total}`, 14, 32);
    if (search) {
      doc.text(`Search Term: ${search}`, 14, 37);
    }

    // Table columns
    const tableColumns = [
      "Order #",
      "Date",
      "Customer",
      "Amount",
      "Tech Review",
      "Commercial Review",
      "Status"
    ];

    // Table rows
    const tableRows = orders.map((order) => [
      order.customerorder_num,
      formatDate(order.customerorder_date),
      order.customer_name,
      formatCurrency(order.customerorder_grand_total),
      order.technical_review_status === 'submitted' || order.technical_review_status === 'approved' ? 'Complete' : 'Pending',
      order.commercial_review_status === 'submitted' || order.commercial_review_status === 'approved' ? 'Complete' : 'Pending',
      "Pending Approval"
    ]);

    // Add table
    autoTable(doc, {
      head: [tableColumns],
      body: tableRows,
      startY: search ? 42 : 37,
      styles: {
        fontSize: 8,
        cellPadding: 2,
      },
      headStyles: {
        fillColor: [34, 197, 94], // Green color
        textColor: 255,
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: [245, 245, 245],
      },
      columnStyles: {
        0: { cellWidth: 30 },
        1: { cellWidth: 25 },
        2: { cellWidth: 40 },
        3: { cellWidth: 25 },
        4: { cellWidth: 20 },
        5: { cellWidth: 25 },
        6: { cellWidth: 25 },
      },
    });

    doc.save(`order_approvals_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  // Print
  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const tableRows = orders.map(
      (order) => `
      <tr>
        <td>${order.customerorder_num}</td>
        <td>${formatDate(order.customerorder_date)}</td>
        <td>${order.customer_name}</td>
        <td>${order.customer_contact_person || ""}</td>
        <td>${formatCurrency(order.customerorder_grand_total)}</td>
        <td>${order.technical_review_status === 'submitted' || order.technical_review_status === 'approved' ? 'Complete' : 'Pending'}</td>
        <td>${order.commercial_review_status === 'submitted' || order.commercial_review_status === 'approved' ? 'Complete' : 'Pending'}</td>
        <td>Pending Approval</td>
      </tr>
    `
    ).join("");

    const html = `
      <html>
        <head>
          <title>Order Approvals Report</title>
          <style>
            @media print {
              @page { margin: 1cm; }
            }
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { color: #333; margin-bottom: 10px; }
            .metadata { margin-bottom: 20px; font-size: 12px; color: #666; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 11px; }
            th { background-color: #22c55e; color: white; font-weight: bold; }
            tr:nth-child(even) { background-color: #f5f5f5; }
            .footer { margin-top: 20px; font-size: 10px; color: #666; text-align: center; }
          </style>
        </head>
        <body>
          <h1>Order Approvals Report</h1>
          <div class="metadata">
            <p>Generated on: ${new Date().toLocaleString("en-IN")}</p>
            <p>Generated by: ${employee?.employee_first_name} ${employee?.employee_last_name}</p>
            <p>Total Orders: ${total}</p>
            ${search ? `<p>Search Term: ${search}</p>` : ""}
          </div>
          <table>
            <thead>
              <tr>
                <th>Order Number</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Contact Person</th>
                <th>Amount</th>
                <th>Technical Review</th>
                <th>Commercial Review</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
          <div class="footer">
            <p>Report generated from CRM System</p>
          </div>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  if (sessionLoading || accessState === "checking") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-14 w-14 border-4 border-purple-600 border-t-transparent"></div>
      </div>
    );
  }

  if (!employee) {
    return null;
  }

  if (accessState === "denied") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-gray-200 rounded-xl shadow-sm p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
            <AlertCircle className="h-6 w-6 text-red-500" />
          </div>
          <h1 className="text-lg font-semibold text-gray-900">Unauthorized Access</h1>
          <p className="text-sm text-gray-600">
            {unauthorizedMessage || "You do not have permission to view this page. If you believe this is an error, please contact the administrator."}
          </p>
          <button
            onClick={() => router.push("/")}
            className="mt-2 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-sm transition-all hover:bg-blue-700"
          >
            Back to Dashboard
          </button>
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
              <div className="p-3 bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg">
                <UserCheck className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Order Approvals</h1>
                <p className="text-xs text-gray-600 mt-1">
                  <span className="font-semibold text-green-700">Business Head / Sales Manager Approval</span> • Approve orders with <span className="font-semibold text-amber-600">'pending'</span> status after technical and commercial reviews
                </p>
                <div className="mt-2 flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></div>
                    <span className="text-xs font-semibold text-gray-900">
                      <span className="text-amber-600">{total}</span> orders with <span className="text-amber-700 uppercase">pending</span> status awaiting approval
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by order number, customer, contact person..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all text-xs"
              />
            </div>

            {/* Export Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={exportToExcel}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all shadow-sm font-medium text-xs"
                title="Export to Excel"
              >
                <FileDown className="w-3.5 h-3.5" />
                Excel
              </button>
              <button
                onClick={exportToPDF}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-all shadow-sm font-medium text-xs"
                title="Export to PDF"
              >
                <Download className="w-3.5 h-3.5" />
                PDF
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-all shadow-sm font-medium text-xs"
                title="Print"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 mb-4 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <p className="text-xs text-red-800">{error}</p>
          </div>
        )}

        {/* Orders Table */}
        {loading ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-16 text-center">
            <div className="animate-spin rounded-full h-14 w-14 border-4 border-green-600 border-t-transparent mx-auto"></div>
            <p className="mt-4 text-gray-600 font-medium">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-16 text-center">
            <div className="max-w-sm mx-auto">
              <div className="p-4 bg-gray-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-10 h-10 text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No Orders Pending Approval</h3>
              <p className="text-gray-600">
                {search 
                  ? "Try adjusting your search criteria" 
                  : "No orders with 'pending' status are awaiting Business Head/Sales Manager approval. All pending orders with completed reviews have been approved."}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-[10px] font-semibold text-gray-700 uppercase tracking-wider">
                      Order Details
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-semibold text-gray-700 uppercase tracking-wider">
                      Customer Info
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-semibold text-gray-700 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-center text-[10px] font-semibold text-gray-700 uppercase tracking-wider">
                      Order Status
                    </th>
                    <th className="px-4 py-3 text-center text-[10px] font-semibold text-gray-700 uppercase tracking-wider">
                      Review Status
                    </th>
                    <th className="px-4 py-3 text-center text-[10px] font-semibold text-gray-700 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {orders.map((order) => (
                    <tr key={order.customerorder_id} className="hover:bg-green-50/30 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="flex-shrink-0 h-8 w-8 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center shadow-md">
                            <FileText className="w-4 h-4 text-white" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-gray-900">{order.customerorder_num}</div>
                            <div className="text-[10px] text-gray-500 flex items-center gap-1 mt-0.5">
                              <Package className="w-2.5 h-2.5" />
                              {order.product_count} item{order.product_count !== 1 ? "s" : ""}
                            </div>
                            <div className="text-[10px] text-gray-500 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-2.5 h-2.5" />
                              {formatDate(order.customerorder_date)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-gray-900">{order.customer_name}</div>
                        {order.customer_contact_person && (
                          <div className="text-[10px] text-gray-500 mt-0.5 flex items-center gap-1">
                            <User className="w-2.5 h-2.5 flex-shrink-0" />
                            <span>{order.customer_contact_person}</span>
                          </div>
                        )}
                        {order.branch_name && (
                          <div className="text-[10px] text-gray-500 flex items-center gap-1 mt-0.5">
                            <Building className="w-2.5 h-2.5" />
                            {order.branch_name}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-xs font-bold text-gray-900">{formatCurrency(order.customerorder_grand_total)}</div>
                        <div className="text-[10px] text-gray-500 mt-0.5">
                          Tax: {formatCurrency(order.customerorder_total_gst)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 border border-amber-300 text-amber-800 uppercase tracking-wide">
                          <Clock className="w-3 h-3" />
                          Pending Approval
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1.5 items-center">
                          {order.technical_review_status && (order.technical_review_status === 'submitted' || order.technical_review_status === 'approved') ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-blue-50 border border-blue-200 text-blue-700">
                              <CheckCircle className="w-3 h-3" />
                              Technical ✓
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-gray-100 border border-gray-300 text-gray-600">
                              <Clock className="w-3 h-3" />
                              Technical Pending
                            </span>
                          )}
                          {order.commercial_review_status && (order.commercial_review_status === 'submitted' || order.commercial_review_status === 'approved') ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-green-50 border border-green-200 text-green-700">
                              <CheckCircle className="w-3 h-3" />
                              Commercial ✓
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-gray-100 border border-gray-300 text-gray-600">
                              <Clock className="w-3 h-3" />
                              Commercial Pending
                            </span>
                          )}
                          {order.technical_submitted_on && (
                            <div className="text-[10px] text-gray-500 mt-0.5">
                              Tech: {formatDate(order.technical_submitted_on)}
                            </div>
                          )}
                          {order.commercial_submitted_on && (
                            <div className="text-[10px] text-gray-500">
                              Com: {formatDate(order.commercial_submitted_on)}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => router.push(`/customerorder/view/${order.customerorder_id}`)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleApproveClick(order)}
                            disabled={processing === order.customerorder_id}
                            className="px-3 py-1.5 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transition-all shadow-md font-medium disabled:opacity-50 disabled:cursor-not-allowed text-xs"
                          >
                            {processing === order.customerorder_id ? "Processing..." : "Approve"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {(totalPages > 1 || total > 0) && (
              <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <div className="text-xs text-gray-600">
                    Showing <span className="font-semibold text-gray-900">{(page - 1) * limit + 1}</span> to{" "}
                    <span className="font-semibold text-gray-900">{Math.min(page * limit, total)}</span> of{" "}
                    <span className="font-semibold text-gray-900">{total}</span> orders
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="page-size" className="text-xs text-gray-600">
                      Rows per page:
                    </label>
                    <select
                      id="page-size"
                      value={limit}
                      onChange={(e) => {
                        setLimit(Number(e.target.value));
                        setPage(1);
                      }}
                      className="px-1.5 py-0.5 border border-gray-300 rounded-lg text-xs text-gray-700 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    >
                      <option value="5">5</option>
                      <option value="10">10</option>
                      <option value="25">25</option>
                      <option value="50">50</option>
                      <option value="100">100</option>
                    </select>
                  </div>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setPage(1)}
                      disabled={page === 1}
                      className="px-2 py-1 border border-gray-300 rounded-lg text-[10px] font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      title="First page"
                    >
                      First
                    </button>
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="px-2 py-1 border border-gray-300 rounded-lg text-[10px] font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      Previous
                    </button>
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-gray-600 px-1">Page</span>
                      <input
                        type="number"
                        min="1"
                        max={totalPages}
                        value={page}
                        onChange={(e) => {
                          const newPage = Math.max(1, Math.min(totalPages, Number(e.target.value) || 1));
                          setPage(newPage);
                        }}
                        className="w-12 px-1 py-0.5 border border-gray-300 rounded-lg text-xs text-center text-gray-900 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <span className="text-xs text-gray-600 px-1">of {totalPages}</span>
                    </div>
                    <button
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="px-2 py-1 border border-gray-300 rounded-lg text-[10px] font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      Next
                    </button>
                    <button
                      onClick={() => setPage(totalPages)}
                      disabled={page === totalPages}
                      className="px-2 py-1 border border-gray-300 rounded-lg text-[10px] font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      title="Last page"
                    >
                      Last
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Confirmation Modal */}
        {showConfirmModal && orderToApprove && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full">
              <div className="border-b border-gray-200 p-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="p-1.5 bg-green-100 rounded-lg">
                    <UserCheck className="w-4 h-4 text-green-600" />
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">Confirm Order Approval</h2>
                </div>
                <p className="text-xs text-gray-600">
                  Please review the order details before approving
                </p>
              </div>

              <div className="p-3 space-y-2">
                {/* Order Details */}
                <div className="bg-gray-50 rounded-lg p-2.5 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase">Order Number</p>
                      <p className="text-sm font-bold text-gray-900">{orderToApprove.customerorder_num}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase">Order Date</p>
                      <p className="text-xs text-gray-900">{formatDate(orderToApprove.customerorder_date)}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase">Customer</p>
                      <p className="text-xs text-gray-900">{orderToApprove.customer_name}</p>
                      {orderToApprove.customer_contact_person && (
                        <p className="text-xs text-gray-600 flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {orderToApprove.customer_contact_person}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase">Total Amount</p>
                      <p className="text-sm font-bold text-green-700">{formatCurrency(orderToApprove.customerorder_grand_total)}</p>
                    </div>
                  </div>

                  {/* Review Status */}
                  <div className="pt-2 border-t border-gray-200">
                    <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Review Status</p>
                    <div className="flex gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-50 border border-blue-200 text-blue-700">
                        <CheckCircle className="w-3 h-3" />
                        Technical ✓
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-green-50 border border-green-200 text-green-700">
                        <CheckCircle className="w-3 h-3" />
                        Commercial ✓
                      </span>
                    </div>
                  </div>
                </div>

                {/* Warning Message */}
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-amber-800">Action Required</p>
                    <p className="text-xs text-amber-700 mt-0.5">
                      Once you approve this order, it will be moved from <strong>"pending"</strong> to <strong>"approved"</strong> status. 
                      This action cannot be undone.
                    </p>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="border-t border-gray-200 p-3 flex items-center justify-end gap-2">
                <button
                  onClick={handleCancelApprove}
                  disabled={processing === orderToApprove.customerorder_id}
                  className="px-4 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmApprove}
                  disabled={processing === orderToApprove.customerorder_id}
                  className="px-4 py-1.5 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transition-all shadow-md font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 text-xs"
                >
                  {processing === orderToApprove.customerorder_id ? (
                    <>
                      <div className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent"></div>
                      Processing...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-3.5 h-3.5" />
                      Confirm Approval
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

