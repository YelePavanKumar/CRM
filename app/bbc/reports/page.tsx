// app/bbc/reports/page.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Download,
  Search,
  RefreshCw,
  FileText,
  Printer,
  Eye,
  Building2,
  User,
  Calendar,
  Clock,
  Package,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { buildBBCReportExcelBuffer } from "./bbcExcelExport";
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

interface Filters {
  fromDate: string;
  toDate: string;
  customerId: string;
  invoiceId: string;
  paymentMethod: string;
  customer: string;
  invoice: string;
}

export default function BBCReportsPage() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [filters, setFilters] = useState<Filters>({
    fromDate: "",
    toDate: "",
    customerId: "",
    invoiceId: "",
    paymentMethod: "",
    customer: "",
    invoice: ""
  });
  const [payments, setPayments] = useState<BBCPayment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState<string>("invoice_date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const paymentMethodOptions = [
    { value: "", label: "All Methods" },
    { value: "online", label: "Online" },
    { value: "cheque", label: "Cheque" },
    { value: "rtgs", label: "RTGS" },
    { value: "neft", label: "NEFT" },
    { value: "dd", label: "DD" },
  ];

  useEffect(() => {
    if (sessionLoading) return;
    if (!employee) {
      router.replace('/login');
      return;
    }
    fetchPayments();
  }, [employee, sessionLoading, router]);

  const fetchPayments = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/bbc/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(filters),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMsg = result.details || result.error || result.message || `HTTP error! status: ${response.status}`;
        throw new Error(errorMsg);
      }

      if (result.success) {
        setPayments(Array.isArray(result.data) ? result.data : []);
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
  };

  const clearFilters = () => {
    setFilters({
      fromDate: "",
      toDate: "",
      customerId: "",
      invoiceId: "",
      paymentMethod: "",
      customer: "",
      invoice: ""
    });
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

  // Format number in Indian numbering system for PDF
  const formatINRForPDF = (amount: number): string => {
    const num = Math.round(amount);
    if (num === 0) return '0';

    const intPart = num.toString();
    const len = intPart.length;

    if (len <= 3) {
      return intPart;
    }

    let formatted = '';
    formatted = intPart.substring(len - 3);

    let remaining = len - 3;
    while (remaining > 0) {
      const start = Math.max(0, remaining - 2);
      const group = intPart.substring(start, remaining);
      formatted = group + ',' + formatted;
      remaining = start;
    }

    return formatted;
  };

  // Convert date to Excel serial number (days since 1900-01-01)
  const dateToExcelSerial = (dateString: string): number => {
    if (!dateString) return 0;
    const date = new Date(dateString);
    const excelEpoch = new Date(1899, 11, 30); // Excel epoch (1900-01-01 is day 1, so 1899-12-30 is day 0)
    const diffTime = date.getTime() - excelEpoch.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Convert amount to Lacs (divide by 100000)
  const amountToLacs = (amount: number | null): number => {
    if (!amount) return 0;
    return amount / 100000;
  };

  // Report title quarter label (uses filter dates when set, else today)
  const getQuarterPeriod = (): string => {
    const refStr = filters.toDate || filters.fromDate;
    const ref = refStr ? new Date(refStr) : new Date();
    const month = ref.getMonth(); // 0-11
    const year = ref.getFullYear();
    const shortYear = year.toString().slice(-2);
    
    let quarter = '';
    let months = '';
    
    if (month >= 0 && month <= 2) {
      quarter = 'Q4';
      months = 'JFM';
    } else if (month >= 3 && month <= 5) {
      quarter = 'Q1';
      months = 'AMJ';
    } else if (month >= 6 && month <= 8) {
      quarter = 'Q2';
      months = 'JAS';
    } else {
      quarter = 'Q3';
      months = 'OND';
    }
    
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    
    return `BBC Report - ${quarter} (${months}) - ${monthNames[month]}${shortYear}`;
  };

  const exportToExcel = async () => {
    try {
      // Fetch all data sources
      const response = await fetch("/api/bbc/reports-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromDate: filters.fromDate || null,
          toDate: filters.toDate || null
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to fetch reports data");
      }

      const buffer = await buildBBCReportExcelBuffer(
        result.data,
        getQuarterPeriod(),
        dateToExcelSerial,
        amountToLacs
      );
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bbc-reports-${new Date().toISOString().split("T")[0]}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error generating Excel file. Please check the console for details.');
    }
  };

  const exportToPDF = () => {
    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text("BBC Payment Reports", 14, 22);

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
          "Pending Amount"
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
      styles: {
        fontSize: 7,
        cellPadding: 2,
      },
      headStyles: {
        fillColor: [59, 130, 246],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
    });

    doc.save(`bbc-reports-${new Date().toISOString().split("T")[0]}.pdf`);
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow pop-ups to enable printing');
      return;
    }

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>BBC Payment Reports</title>
          <style>
            @media print {
              @page {
                margin: 1cm;
              }
              body {
                margin: 0;
                padding: 0;
              }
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
          <h1>BBC Payment Reports</h1>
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
              ${payments.map((p) => `
                <tr>
                  <td>${formatDate(p.bbc_payment_date)}</td>
                  <td>${p.invoice_num}</td>
                  <td>${p.customer_name || "N/A"}</td>
                  <td>${formatCurrency(p.bbc_payment_amount)}</td>
                  <td>${formatCurrency(p.bbc_total_amount || p.invoice_grand_total)}</td>
                  <td>${formatCurrency(p.bbc_already_paid_amount || 0)}</td>
                  <td>${formatCurrency(p.bbc_pending_amount || 0)}</td>
                </tr>
              `).join('')}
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

  const downloadInvoicePdf = async (invoiceId: number, invoiceNum: string) => {
    try {
      const response = await fetch("/api/invoice/generate-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId }),
      });
      if (!response.ok) throw new Error("Failed to generate PDF");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Invoice_${invoiceNum}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      alert("Failed to download invoice PDF.");
    }
  };

  const printInvoicePdf = async (invoiceId: number) => {
    try {
      const response = await fetch("/api/invoice/generate-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId }),
      });
      if (!response.ok) throw new Error("Failed to generate PDF");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const printWindow = window.open(url, "_blank");
      if (printWindow) {
        printWindow.onload = () => {
          setTimeout(() => printWindow.print(), 250);
        };
      } else {
        alert("Please allow pop-ups to enable printing");
      }
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch {
      alert("Failed to print invoice.");
    }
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
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto w-full">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-gray-800">BBC Payment Reports</h2>
      </div>

      {/* Filters */}
      <div className="mb-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters(f => ({ ...f, fromDate: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters(f => ({ ...f, toDate: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
            <select
              value={filters.paymentMethod}
              onChange={(e) => setFilters(f => ({ ...f, paymentMethod: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {paymentMethodOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Customer</label>
            <input
              type="text"
              placeholder="Search customer..."
              value={filters.customer}
              onChange={(e) => setFilters(f => ({ ...f, customer: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Invoice #</label>
            <input
              type="text"
              placeholder="Search invoice..."
              value={filters.invoice}
              onChange={(e) => setFilters(f => ({ ...f, invoice: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        <div className="flex justify-between items-center mt-4">
          <div className="flex gap-2">
            <button
              onClick={fetchPayments}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 text-sm"
            >
              <Search className="w-4 h-4" />
              Search
            </button>
            <button
              onClick={clearFilters}
              className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 flex items-center gap-2 text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              Clear
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={exportToExcel}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center gap-2 text-sm"
            >
              <Download className="w-4 h-4" />
              Excel
            </button>
            <button
              onClick={exportToPDF}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 flex items-center gap-2 text-sm"
            >
              <FileText className="w-4 h-4" />
              PDF
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 flex items-center gap-2 text-sm"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <RefreshCw className="animate-spin text-blue-600 w-8 h-8" />
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
            <div className="text-xs sm:text-sm text-gray-600">
              Showing {totalRecords > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0} to{" "}
              {Math.min(currentPage * itemsPerPage, totalRecords)} of {totalRecords} records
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
                {[10, 20, 30, 50].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white rounded-lg border overflow-hidden">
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
                        No BBC payment records found. Try adjusting your filters.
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
                          onClick={() => router.push(`/bbc/reports/view/${row.bbc_payment_id}`)}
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
                            <div className="flex items-center justify-center gap-1 sm:gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => router.push(`/bbc/reports/view/${row.bbc_payment_id}`)}
                                className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 hover:text-blue-800 transition-colors"
                                title="View payment details"
                              >
                                <Eye className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  downloadInvoicePdf(row.invoice_id, row.invoice_num)
                                }
                                className="p-1.5 rounded-md text-green-600 hover:bg-green-50 hover:text-green-800 transition-colors"
                                title="Download invoice PDF"
                              >
                                <Download className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => printInvoicePdf(row.invoice_id)}
                                className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                                title="Print invoice"
                              >
                                <Printer className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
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
    </div>
  );
}
