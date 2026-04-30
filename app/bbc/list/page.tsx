// app/bbc/list/page.tsx
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  FileText,
  Search,
  Eye,
  Printer,
  Download,
  Plus,
  Edit,
  Trash2,
  Building2,
  User,
  Calendar,
  Clock,
  Package,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useRouter } from "next/navigation";
import { useEmployeeSession } from "../../hooks/useEmployeeSession";

interface BBCPayment {
  bbc_payment_id: number;
  invoice_id: number;
  customer_id: number;
  bbc_payment_amount: number;
  bbc_payment_date: string;
  bbc_payment_method: string;
  bbc_payment_notes: string | null;
  bbc_transaction_id: string | null;
  bbc_reference_number: string | null;
  bbc_cheque_number: string | null;
  bbc_cheque_date: string | null;
  bbc_dd_number: string | null;
  bbc_dd_date: string | null;
  bbc_bank_name: string | null;
  bbc_total_amount: number | null;
  bbc_already_paid_amount: number | null;
  bbc_pending_amount: number | null;
  bbc_payment_created_on: string;
  invoice_num: string;
  invoice_date: string;
  invoice_due_date: string;
  invoice_grand_total: number;
  invoice_total_gst?: number;
  invoice_status: string;
  customer_name: string;
  customer_short_name: string | null;
  organization_name: string | null;
  branch_name?: string | null;
  customerorder_num?: string | null;
  created_by_name: string | null;
  invoice_product_count?: number;
  products_agg?: string;
}

export default function BBCListPage() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [payments, setPayments] = useState<BBCPayment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; paymentId: number | null; invoiceNum: string }>({
    isOpen: false,
    paymentId: null,
    invoiceNum: ""
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState<string>("invoice_date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    if (sessionLoading) return;
    if (!employee) {
      router.replace("/login");
    }
  }, [employee, sessionLoading, router]);

  useEffect(() => {
    setSearchInput(search);
    setCurrentPage(1);
  }, [search]);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setError("");

    const q = search.trim();
    const body = q ? { search: q } : {};

    try {
      const response = await fetch("/api/bbc/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMsg = result.details || result.error || result.message || `HTTP error! status: ${response.status}`;
        throw new Error(errorMsg);
      }

      if (result.success) {
        const data = Array.isArray(result.data) ? result.data : [];
        
        // Group by invoice number and show only one record per invoice
        // If multiple payments exist for the same invoice, keep the most recent one
        const invoiceMap = new Map<string, BBCPayment>();
        data.forEach((payment: BBCPayment) => {
          const invoiceNum = payment.invoice_num;
          if (!invoiceMap.has(invoiceNum)) {
            invoiceMap.set(invoiceNum, payment);
          } else {
            // Keep the most recent payment for this invoice
            const existing = invoiceMap.get(invoiceNum)!;
            const existingDate = new Date(existing.bbc_payment_date).getTime();
            const paymentDate = new Date(payment.bbc_payment_date).getTime();
            if (paymentDate > existingDate) {
              invoiceMap.set(invoiceNum, payment);
            }
          }
        });
        
        // Convert map values to array and sort by payment date (newest first)
        const uniquePayments = Array.from(invoiceMap.values()).sort((a: BBCPayment, b: BBCPayment) => {
          const dateA = new Date(a.bbc_payment_date).getTime();
          const dateB = new Date(b.bbc_payment_date).getTime();
          return dateB - dateA; // Descending order (newest first)
        });
        
        setPayments(uniquePayments);
        setCurrentPage(1);
      } else {
        throw new Error(result.error || "Failed to fetch payments");
      }
    } catch (err) {
      console.error("Error fetching payments:", err);
      setError(err instanceof Error ? err.message : "Failed to fetch payments");
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (sessionLoading || !employee) return;
    void fetchPayments();
  }, [search, employee, sessionLoading, fetchPayments]);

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

  const formatINRForPDF = (amount: number): string => {
    const num = Math.round(amount);
    if (num === 0) return "0";
    const intPart = num.toString();
    const len = intPart.length;
    if (len <= 3) return intPart;
    let formatted = intPart.substring(len - 3);
    let remaining = len - 3;
    while (remaining > 0) {
      const start = Math.max(0, remaining - 2);
      const group = intPart.substring(start, remaining);
      formatted = group + "," + formatted;
      remaining = start;
    }
    return formatted;
  };

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(
      payments.map((p) => ({
        "Payment ID": p.bbc_payment_id,
        "Payment Date": formatDate(p.bbc_payment_date),
        "Invoice Number": p.invoice_num,
        "Invoice Date": formatDate(p.invoice_date),
        "Customer": p.customer_name,
        "Organization": p.organization_name || "N/A",
        "Payment Amount": p.bbc_payment_amount,
        "Total Amount": p.bbc_total_amount || p.invoice_grand_total,
        "Already Paid": p.bbc_already_paid_amount || 0,
        "Pending Amount": p.bbc_pending_amount || 0,
        "Transaction ID": p.bbc_transaction_id || "N/A",
        "Reference Number": p.bbc_reference_number || "N/A",
        "Cheque Number": p.bbc_cheque_number || "N/A",
        "DD Number": p.bbc_dd_number || "N/A",
        "Bank Name": p.bbc_bank_name || "N/A",
        "Notes": p.bbc_payment_notes || "N/A",
        "Created By": p.created_by_name || "N/A",
        "Created On": formatDate(p.bbc_payment_created_on),
      }))
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "BBC Payments");
    XLSX.writeFile(workbook, `bbc-payments-${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const exportToPDF = () => {
    if (payments.length === 0) return;
    const doc = new jsPDF("landscape");
    doc.setFontSize(16);
    doc.text("BBC Payment List", 14, 22);

    autoTable(doc, {
      startY: 30,
      head: [
        [
          "Payment Date",
          "Invoice #",
          "Customer",
          "Payment Amount",
          "Total Amount",
          "Paid Amount",
          "Pending Amount",
        ],
      ],
      body: payments.map((p) => [
        formatDate(p.bbc_payment_date),
        p.invoice_num,
        p.customer_name || "N/A",
        formatINRForPDF(p.bbc_payment_amount),
        formatINRForPDF(p.bbc_total_amount || p.invoice_grand_total),
        formatINRForPDF(p.bbc_already_paid_amount || 0),
        formatINRForPDF(p.bbc_pending_amount || 0),
      ]),
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: {
        fillColor: [59, 130, 246],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
    });

    doc.save(`bbc-payments-${new Date().toISOString().split("T")[0]}.pdf`);
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Please allow pop-ups to enable printing");
      return;
    }

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>BBC Payment List</title>
          <style>
            @media print {
              @page { margin: 1cm; }
              body { margin: 0; padding: 0; }
            }
            body {
              font-family: Arial, sans-serif;
              font-size: 12px;
              padding: 20px;
            }
            h1 {
              margin: 0 0 20px 0;
              font-size: 18px;
              font-weight: bold;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 10px;
            }
            th, td {
              border: 1px solid #ddd;
              padding: 8px;
              text-align: left;
            }
            th {
              background-color: #3b82f6;
              color: white;
              font-weight: bold;
            }
            tr:nth-child(even) {
              background-color: #f9fafb;
            }
          </style>
        </head>
        <body>
          <h1>BBC Payment List</h1>
          <table>
            <thead>
              <tr>
                <th>Payment Date</th>
                <th>Invoice #</th>
                <th>Customer</th>
                <th>Payment Amount</th>
                <th>Total Amount</th>
                <th>Paid Amount</th>
                <th>Pending Amount</th>
              </tr>
            </thead>
            <tbody>
              ${payments
                .map(
                  (p) => `
                <tr>
                  <td>${formatDate(p.bbc_payment_date)}</td>
                  <td>${p.invoice_num}</td>
                  <td>${p.customer_name || "N/A"}</td>
                  <td>${formatCurrency(p.bbc_payment_amount)}</td>
                  <td>${formatCurrency(p.bbc_total_amount || p.invoice_grand_total)}</td>
                  <td>${formatCurrency(p.bbc_already_paid_amount || 0)}</td>
                  <td>${formatCurrency(p.bbc_pending_amount || 0)}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              };
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
  };

  const handleDelete = async (paymentId: number) => {
    if (!confirm('Are you sure you want to delete this payment? This action cannot be undone.')) {
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`/api/bbc/payment/${paymentId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to delete payment');
      }

      // Refresh the list
      await fetchPayments();
      setDeleteModal({ isOpen: false, paymentId: null, invoiceNum: "" });
    } catch (err) {
      console.error('Error deleting payment:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete payment');
    } finally {
      setLoading(false);
    }
  };

  const formatTableDate = (dateStr: string) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-IN");
  };

  const customerDisplay = (r: BBCPayment) =>
    (r.organization_name || r.customer_name || "").trim() || "N/A";

  const parseProductNames = (agg?: string) =>
    agg ? agg.split("||").map((s) => s.trim()).filter(Boolean) : [];

  const getStatusBadgeClass = (status: string) => {
    const s = (status || "pending").toLowerCase();
    if (s === "paid") return "bg-green-100 text-green-800";
    if (s === "overdue") return "bg-red-100 text-red-800";
    if (s === "pending") return "bg-yellow-100 text-yellow-800";
    if (s === "cancelled") return "bg-gray-100 text-gray-800";
    return "bg-gray-100 text-gray-800";
  };

  const handleSort = (field: string) => {
    if (sortBy === field) setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  const renderSortIndicator = (field: string) => {
    if (sortBy !== field)
      return <ArrowUpDown className="w-3 h-3 ml-1 text-gray-300 group-hover:text-gray-400" />;
    return <span className="ml-1 text-gray-500">{sortOrder === "asc" ? "▲" : "▼"}</span>;
  };

  const sortedPayments = useMemo(() => {
    const sorted = [...payments].sort((a, b) => {
      let aVal: string | number = "";
      let bVal: string | number = "";
      switch (sortBy) {
        case "invoice_num":
          aVal = a.invoice_num || "";
          bVal = b.invoice_num || "";
          break;
        case "customer":
          aVal = customerDisplay(a).toLowerCase();
          bVal = customerDisplay(b).toLowerCase();
          break;
        case "invoice_grand_total":
          aVal = Number(a.invoice_grand_total) || 0;
          bVal = Number(b.invoice_grand_total) || 0;
          break;
        case "invoice_status":
          aVal = (a.invoice_status || "").toLowerCase();
          bVal = (b.invoice_status || "").toLowerCase();
          break;
        case "invoice_due_date":
          aVal = a.invoice_due_date ? new Date(a.invoice_due_date).getTime() : 0;
          bVal = b.invoice_due_date ? new Date(b.invoice_due_date).getTime() : 0;
          break;
        case "invoice_product_count":
          aVal = a.invoice_product_count ?? 0;
          bVal = b.invoice_product_count ?? 0;
          break;
        case "invoice_date":
        default:
          aVal = a.invoice_date ? new Date(a.invoice_date).getTime() : 0;
          bVal = b.invoice_date ? new Date(b.invoice_date).getTime() : 0;
          break;
      }
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
      }
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      return sortOrder === "asc" ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
    });
    return sorted;
  }, [payments, sortBy, sortOrder]);

  const totalRecords = sortedPayments.length;
  const totalPages = Math.ceil(totalRecords / itemsPerPage) || 1;
  const paginatedPayments = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedPayments.slice(start, start + itemsPerPage);
  }, [sortedPayments, currentPage, itemsPerPage]);

  if (sessionLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh] text-gray-500">
        Loading...
      </div>
    );
  }

  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">BBC Payment List</h1>
          </div>
          <button
            type="button"
            onClick={() => router.push("/bbc")}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Record Payment</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>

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
                  if (e.key === "Enter") {
                    setSearch(searchInput.trim());
                  }
                }}
              />
            </div>
            <div className="text-xs sm:text-sm text-gray-600">
              Showing {totalRecords > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0} to{" "}
              {Math.min(currentPage * itemsPerPage, totalRecords)} of {totalRecords} records
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs sm:text-sm w-full sm:w-auto">
            <span className="text-gray-600 whitespace-nowrap">Rows per page</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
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

      <div className="mb-4 sm:mb-6 flex justify-end gap-1">
        <button
          type="button"
          onClick={exportToExcel}
          className="px-2 py-1 text-xs text-white bg-green-600 hover:bg-green-700 rounded flex items-center gap-1 transition-colors"
          title="Export to Excel"
        >
          <FileText className="w-3 h-3" />
          <span className="hidden sm:inline">Excel</span>
        </button>
        <button
          type="button"
          onClick={exportToPDF}
          className="px-2 py-1 text-xs text-white bg-red-600 hover:bg-red-700 rounded flex items-center gap-1 transition-colors"
          title="Export to PDF"
        >
          <Download className="w-3 h-3" />
          <span className="hidden sm:inline">PDF</span>
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="px-2 py-1 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 transition-colors"
          title="Print"
        >
          <Printer className="w-3 h-3" />
          <span className="hidden sm:inline">Print</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {loading && payments.length === 0 ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : (
        <>
          <div className="bg-white rounded-lg border overflow-hidden max-w-full">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      <button
                        type="button"
                        onClick={() => handleSort("invoice_num")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Invoice
                        {renderSortIndicator("invoice_num")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort("customer")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Organization
                        {renderSortIndicator("customer")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      <button
                        type="button"
                        onClick={() => handleSort("invoice_grand_total")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Amount
                        {renderSortIndicator("invoice_grand_total")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort("invoice_status")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Status
                        {renderSortIndicator("invoice_status")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort("invoice_date")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Dates
                        {renderSortIndicator("invoice_date")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort("invoice_product_count")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Details
                        {renderSortIndicator("invoice_product_count")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {paginatedPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-gray-500 text-sm">
                        No BBC payments found.
                        {search ? " Try adjusting your search." : ""}
                      </td>
                    </tr>
                  ) : (
                    paginatedPayments.map((row) => {
                      const productNames = parseProductNames(row.products_agg);
                      const st = row.invoice_status || "pending";
                      const statusLabel = st.charAt(0).toUpperCase() + st.slice(1).toLowerCase();
                      const orgPrimary =
                        row.organization_name?.trim() || row.customer_name || "N/A";
                      const showContactRow =
                        Boolean(row.organization_name?.trim()) &&
                        Boolean(row.customer_name?.trim()) &&
                        row.customer_name !== row.organization_name;
                      const gst = row.invoice_total_gst ?? 0;
                      return (
                        <tr
                          key={row.bbc_payment_id}
                          className="hover:bg-gray-50 cursor-pointer"
                          onClick={() => router.push(`/bbc/view/${row.bbc_payment_id}`)}
                        >
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                            <div className="flex flex-col min-w-0">
                              <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                                {row.invoice_num}
                              </div>
                              <div className="text-xs sm:text-sm text-gray-500 truncate">
                                {row.customerorder_num
                                  ? `Order ${row.customerorder_num}`
                                  : "—"}
                              </div>
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                            <div className="flex flex-col">
                              <div className="text-xs sm:text-sm font-medium text-gray-900 flex items-center gap-2">
                                <Building2 className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                                <span className="truncate">{orgPrimary}</span>
                              </div>
                              {showContactRow && (
                                <div className="text-xs sm:text-sm text-gray-500 flex items-center gap-2">
                                  <User className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                                  <span className="truncate">{row.customer_name}</span>
                                </div>
                              )}
                              {row.branch_name && (
                                <div className="text-xs text-gray-400 mt-1 truncate">{row.branch_name}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                            <div className="text-xs sm:text-sm font-medium text-gray-900">
                              {formatCurrency(row.invoice_grand_total)}
                            </div>
                            <div className="text-xs text-gray-500 mt-0.5">
                              Tax: {formatCurrency(gst)}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                            <span
                              className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClass(row.invoice_status)}`}
                            >
                              {statusLabel}
                            </span>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 hidden xl:table-cell">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <Calendar className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                {formatTableDate(row.invoice_date)}
                              </div>
                              {row.invoice_due_date && (
                                <div className="flex items-center gap-2">
                                  <Clock className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                  {formatTableDate(row.invoice_due_date)}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-xs sm:text-sm text-gray-500 min-w-0 hidden lg:table-cell">
                            <div className="flex flex-col gap-2">
                              <div className="flex items-center gap-1">
                                <Package className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                <span>{row.invoice_product_count ?? 0} products</span>
                              </div>
                              {productNames.length > 0 && (
                                <div className="text-xs text-gray-600">
                                  <div className="max-w-xs truncate">
                                    {productNames.length <= 3 ? (
                                      productNames.join(", ")
                                    ) : (
                                      <>
                                        {productNames.slice(0, 2).join(", ")}
                                        <span
                                          className="text-blue-600 cursor-help"
                                          title={productNames.join(", ")}
                                        >
                                          {" "}
                                          and {productNames.length - 2} more...
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                          <td
                            className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-center text-xs sm:text-sm font-medium"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center gap-0.5 sm:gap-1 flex-wrap">
                              <button
                                type="button"
                                onClick={() => router.push(`/bbc/view/${row.bbc_payment_id}`)}
                                className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 hover:text-blue-800 transition-colors"
                                title="View payment"
                              >
                                <Eye className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => router.push(`/bbc/edit/${row.bbc_payment_id}`)}
                                className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                                title="Edit payment"
                              >
                                <Edit className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    confirm(
                                      `Are you sure you want to delete payment for invoice ${row.invoice_num}? This action cannot be undone.`
                                    )
                                  ) {
                                    handleDelete(row.bbc_payment_id);
                                  }
                                }}
                                className="p-1.5 rounded-md text-red-600 hover:bg-red-50 hover:text-red-800 transition-colors"
                                title="Delete payment"
                              >
                                <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="bg-white px-3 sm:px-6 py-3 border-t flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-gray-600">
                  Page {currentPage} of {totalPages}
                </div>
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-3 h-3 sm:w-4 sm:h-4" />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 5) pageNum = i + 1;
                    else if (currentPage <= 3) pageNum = i + 1;
                    else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                    else pageNum = currentPage - 2 + i;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setCurrentPage(pageNum)}
                        className={`px-2 sm:px-3 py-2 border rounded-md text-xs sm:text-sm ${
                          pageNum === currentPage
                            ? "bg-blue-600 text-white border-blue-600"
                            : "border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
