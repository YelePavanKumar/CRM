//app/enquiry/reports/page.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  RefreshCw,
  Eye,
  Printer,
  Building2,
  User,
  Calendar,
  Package,
  Paperclip,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheetIcon,
  FileDownIcon,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface EnquiryReport {
  enquiry_id: number;
  enquiry_number: string;
  enquiry_name: string;
  enquiry_contact_name: string;
  enquiry_type: string;
  enquiry_source: string;
  enquiry_organization_name: string;
  enquiry_customer_name: string;
  enquiry_amount: number;
  enquiry_expected_close_date: string;
  enquiry_close_date: string;
  enquiry_sales_stage: string;
  enquiry_probability: number;
  enquiry_created_on: string;
  enquiry_modified_on: string;
  enquiry_weighted_revenue: number;
  enquiry_security_deposit_required: number;
  enquiry_security_deposit_amount: number;
  enquiry_tender_fee_required: number;
  enquiry_tender_fee_amount: number;
  assigned_to_name: string;
  branch_name: string;
  products_count?: number;
  attachments_count?: number;
  products_agg?: string;
}

interface Filters {
  fromDate: string;
  toDate: string;
  salesStage: string;
  organization: string;
  assignedTo: string;
}

export default function EnquiryReportsPage() {
  const router = useRouter();
  const [filters, setFilters] = useState<Filters>({ 
    fromDate: "", 
    toDate: "", 
    salesStage: "", 
    organization: "",
    assignedTo: ""
  });
  const [reports, setReports] = useState<EnquiryReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState<string>("enquiry_created_on");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Sales stage options for the dropdown
  const salesStageOptions = [
    { value: "", label: "All Stages" },
    { value: "Qualification", label: "Qualification" },
    { value: "Needs Analysis", label: "Needs Analysis" },
    { value: "Proposal", label: "Proposal" },
    { value: "Negotiation", label: "Negotiation" },
    { value: "Closed Won", label: "Closed Won" },
    { value: "Closed Lost", label: "Closed Lost" }
  ];

  const fetchReports = async () => {
    setLoading(true);
    setError("");
    
    try {
      const response = await fetch("/api/enquiry/reports", { 
        method: "POST", 
        headers: { "Content-Type": "application/json" }, 
        body: JSON.stringify(filters) 
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        const errorMsg = data.details || data.error || `HTTP error! status: ${response.status}`;
        throw new Error(errorMsg);
      }
      
      setReports(Array.isArray(data) ? data : []);
      setCurrentPage(1);
    } catch (err) {
      console.error("Error fetching reports:", err);
      setError(err instanceof Error ? err.message : "Failed to fetch reports");
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const clearFilters = () => {
    setFilters({ fromDate: "", toDate: "", salesStage: "", organization: "", assignedTo: "" });
  };

  const exportExcel = () => {
    try {
      // Format currency for Excel
      const formatCurrency = (value: number) => {
        const num = Number(value) || 0;
        return num.toFixed(2);
      };

      // Format date for Excel
      const formatDate = (dateStr: string) => {
        if (!dateStr) return '-';
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return dateStr;
        return date.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        });
      };

      const exportData = reports.map(r => ({
        "Enquiry Number": r.enquiry_number,
        "Enquiry Name": r.enquiry_name,
        "Date": formatDate(r.enquiry_created_on),
        "Organization": r.enquiry_organization_name,
        "Contact": r.enquiry_contact_name || '-',
        "Customer": r.enquiry_customer_name || '-',
        "Type": r.enquiry_type || '-',
        "Source": r.enquiry_source || '-',
        "Sales Stage": r.enquiry_sales_stage || '-',
        "Probability (%)": r.enquiry_probability || 0,
        "Amount (₹)": formatCurrency(r.enquiry_amount || 0),
        "Weighted Revenue (₹)": formatCurrency(r.enquiry_weighted_revenue || 0),
        "Expected Close Date": formatDate(r.enquiry_expected_close_date),
        "Close Date": formatDate(r.enquiry_close_date),
        "Assigned To": r.assigned_to_name || 'Unassigned',
        "Branch": r.branch_name || '-',
        "Security Deposit": r.enquiry_security_deposit_required ? 'Yes' : 'No',
        "Security Deposit Amount (₹)": formatCurrency(r.enquiry_security_deposit_amount || 0),
        "Tender Fee": r.enquiry_tender_fee_required ? 'Yes' : 'No',
        "Tender Fee Amount (₹)": formatCurrency(r.enquiry_tender_fee_amount || 0)
      }));
      
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);
      
      // Set column widths for better readability
      const colWidths = [
        { wch: 18 }, // Enquiry Number
        { wch: 25 }, // Enquiry Name
        { wch: 12 }, // Date
        { wch: 25 }, // Organization
        { wch: 20 }, // Contact
        { wch: 20 }, // Customer
        { wch: 15 }, // Type
        { wch: 15 }, // Source
        { wch: 18 }, // Sales Stage
        { wch: 12 }, // Probability
        { wch: 18 }, // Amount
        { wch: 20 }, // Weighted Revenue
        { wch: 18 }, // Expected Close Date
        { wch: 15 }, // Close Date
        { wch: 20 }, // Assigned To
        { wch: 15 }, // Branch
        { wch: 15 }, // Security Deposit
        { wch: 22 }, // Security Deposit Amount
        { wch: 12 }, // Tender Fee
        { wch: 20 }  // Tender Fee Amount
      ];
      ws['!cols'] = colWidths;
      
      XLSX.utils.book_append_sheet(wb, ws, "Enquiry Reports");
      XLSX.writeFile(wb, `Enquiry_Reports_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (error) {
      console.error("Error exporting to Excel:", error);
      alert("Failed to export to Excel. Please try again.");
    }
  };

  const exportPDF = () => {
    try {
      const doc = new jsPDF('landscape');
      const pageWidth = doc.internal.pageSize.width;
      
      // Format currency helper - use "Rs." to avoid encoding issues
      const formatCurrency = (value: number) => {
        const num = Number(value) || 0;
        const formatted = num.toFixed(2);
        const parts = formatted.split('.');
        const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return 'Rs. ' + intPart + '.' + parts[1];
      };

      // Format date helper
      const formatDate = (dateStr: string) => {
        if (!dateStr) return '-';
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return dateStr;
        return date.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        });
      };
      
      // Header with blue background
      doc.setFillColor(74, 111, 165);
      doc.rect(0, 0, pageWidth, 25, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.text("Enquiry Reports", pageWidth / 2, 15, { align: 'center' });
      
      // Subtitle
      let subtitle = "";
      if (filters.fromDate || filters.toDate) {
        subtitle = `Date Range: ${filters.fromDate || 'Start'} to ${filters.toDate || 'End'}`;
      }
      if (filters.salesStage) {
        subtitle += subtitle ? ` | Stage: ${filters.salesStage}` : `Stage: ${filters.salesStage}`;
      }
      if (filters.organization) {
        subtitle += subtitle ? ` | Organization: ${filters.organization}` : `Organization: ${filters.organization}`;
      }
      
      let startY = 35;
      if (subtitle) {
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 100, 100);
        doc.text(subtitle, pageWidth / 2, startY, { align: 'center' });
        startY += 8;
      }
      
      // Generated date
      const generatedDate = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
      doc.setFontSize(9);
      doc.setTextColor(150, 150, 150);
      doc.text(`Generated on: ${generatedDate}`, pageWidth / 2, startY, { align: 'center' });
      startY += 10;

      // Table with key columns
      autoTable(doc, {
        head: [["Enquiry #", "Name", "Date", "Organization", "Contact", "Sales Stage", "Amount", "Expected Close", "Assigned To"]],
        body: reports.map(r => [
          r.enquiry_number,
          r.enquiry_name.length > 25 
            ? r.enquiry_name.substring(0, 22) + '...' 
            : r.enquiry_name,
          formatDate(r.enquiry_created_on),
          r.enquiry_organization_name.length > 25
            ? r.enquiry_organization_name.substring(0, 22) + '...'
            : r.enquiry_organization_name,
          (r.enquiry_contact_name || '-').length > 20
            ? (r.enquiry_contact_name || '-').substring(0, 17) + '...'
            : (r.enquiry_contact_name || '-'),
          r.enquiry_sales_stage || '-',
          formatCurrency(r.enquiry_amount || 0),
          formatDate(r.enquiry_expected_close_date),
          r.assigned_to_name || 'Unassigned'
        ]),
        startY: startY,
        styles: { 
          fontSize: 7, 
          cellPadding: 2.5,
          lineColor: [221, 221, 221],
          lineWidth: 0.1
        },
        headStyles: { 
          fillColor: [74, 111, 165],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center',
          fontSize: 7
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 25 },
          1: { cellWidth: 35 },
          2: { halign: 'center', cellWidth: 22 },
          3: { cellWidth: 35 },
          4: { cellWidth: 25 },
          5: { halign: 'center', cellWidth: 25 },
          6: { halign: 'right', cellWidth: 28 },
          7: { halign: 'center', cellWidth: 25 },
          8: { cellWidth: 30 }
        },
        alternateRowStyles: {
          fillColor: [248, 249, 250]
        },
        margin: { left: 8, right: 8 }
      });
      
      // Footer with totals
      const finalY = (doc as any).lastAutoTable?.finalY || startY + 50;
      const totalsY = finalY + 10;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(0, 0, 0);
      
      const totalAmount = reports.reduce((sum, r) => sum + Number(r.enquiry_amount || 0), 0);
      const totalWeightedRevenue = reports.reduce((sum, r) => sum + Number(r.enquiry_weighted_revenue || 0), 0);
      
      doc.text(`Total Enquiries: ${reports.length}`, 10, totalsY);
      doc.text(`Total Amount: ${formatCurrency(totalAmount)}`, 10, totalsY + 6);
      doc.text(`Total Weighted Revenue: ${formatCurrency(totalWeightedRevenue)}`, 10, totalsY + 12);
      
      // Page numbers
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(
          `Page ${i} of ${pageCount}`,
          pageWidth / 2,
          doc.internal.pageSize.height - 10,
          { align: 'center' }
        );
      }
      
      doc.save(`Enquiry_Reports_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("Error exporting to PDF:", error);
      alert("Failed to export to PDF. Please try again.");
    }
  };

  const formatTableDate = (dateStr: string) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-IN");
  };

  const formatTableCurrency = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);

  const organizationLabel = (r: EnquiryReport) =>
    (r.enquiry_customer_name || r.enquiry_organization_name || "").trim() || "N/A";

  const parseProductNames = (agg?: string) =>
    agg
      ? agg
          .split("||")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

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
    return (
      <span className="ml-1 text-gray-500">{sortOrder === "asc" ? "▲" : "▼"}</span>
    );
  };

  const sortedReports = useMemo(() => {
    const sorted = [...reports].sort((a, b) => {
      let aVal: string | number = "";
      let bVal: string | number = "";

      switch (sortBy) {
        case "enquiry_number":
          aVal = a.enquiry_number || "";
          bVal = b.enquiry_number || "";
          break;
        case "organization":
          aVal = organizationLabel(a).toLowerCase();
          bVal = organizationLabel(b).toLowerCase();
          break;
        case "enquiry_amount":
          aVal = Number(a.enquiry_amount) || 0;
          bVal = Number(b.enquiry_amount) || 0;
          break;
        case "enquiry_sales_stage":
          aVal = (a.enquiry_sales_stage || "").toLowerCase();
          bVal = (b.enquiry_sales_stage || "").toLowerCase();
          break;
        case "enquiry_expected_close_date":
          aVal = a.enquiry_expected_close_date ? new Date(a.enquiry_expected_close_date).getTime() : 0;
          bVal = b.enquiry_expected_close_date ? new Date(b.enquiry_expected_close_date).getTime() : 0;
          break;
        case "products_count":
          aVal = a.products_count ?? 0;
          bVal = b.products_count ?? 0;
          break;
        case "enquiry_created_on":
        default:
          aVal = a.enquiry_created_on ? new Date(a.enquiry_created_on).getTime() : 0;
          bVal = b.enquiry_created_on ? new Date(b.enquiry_created_on).getTime() : 0;
          break;
      }

      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
      }
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      if (sortOrder === "asc") return aStr.localeCompare(bStr);
      return bStr.localeCompare(aStr);
    });
    return sorted;
  }, [reports, sortBy, sortOrder]);

  const totalRecords = sortedReports.length;
  const totalPages = Math.ceil(totalRecords / itemsPerPage) || 1;
  const paginatedReports = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedReports.slice(start, start + itemsPerPage);
  }, [sortedReports, currentPage, itemsPerPage]);

  // Function to generate enquiry PDF
  const generateEnquiryPDF = (enquiry: EnquiryReport) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const margin = 14;
    let yPos = margin;

    // Header
    doc.setFillColor(74, 111, 165);
    doc.rect(0, 0, pageWidth, 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("Enquiry Details", pageWidth / 2, 20, { align: 'center' });

    yPos = 40;
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");

    // Enquiry Information
    const formatCurrency = (value: number) => {
      const num = Number(value) || 0;
      const formatted = num.toFixed(2);
      const parts = formatted.split('.');
      const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return 'Rs. ' + intPart + '.' + parts[1];
    };

    const formatDate = (dateStr: string) => {
      if (!dateStr) return 'N/A';
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    };

    const details = [
      ['Enquiry Number:', enquiry.enquiry_number],
      ['Enquiry Name:', enquiry.enquiry_name],
      ['Date:', formatDate(enquiry.enquiry_created_on)],
      ['Organization:', enquiry.enquiry_organization_name || 'N/A'],
      ['Contact:', enquiry.enquiry_contact_name || 'N/A'],
      ['Customer:', enquiry.enquiry_customer_name || 'N/A'],
      ['Type:', enquiry.enquiry_type || 'N/A'],
      ['Source:', enquiry.enquiry_source || 'N/A'],
      ['Sales Stage:', enquiry.enquiry_sales_stage || 'N/A'],
      ['Probability:', `${enquiry.enquiry_probability || 0}%`],
      ['Amount:', formatCurrency(enquiry.enquiry_amount || 0)],
      ['Weighted Revenue:', formatCurrency(enquiry.enquiry_weighted_revenue || 0)],
      ['Expected Close Date:', formatDate(enquiry.enquiry_expected_close_date)],
      ['Close Date:', formatDate(enquiry.enquiry_close_date)],
      ['Assigned To:', enquiry.assigned_to_name || 'Unassigned'],
      ['Branch:', enquiry.branch_name || 'N/A']
    ];

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    
    details.forEach(([label, value]) => {
      if (yPos > 270) {
        doc.addPage();
        yPos = margin;
      }
      doc.setFont("helvetica", "bold");
      doc.text(label, margin, yPos);
      doc.setFont("helvetica", "normal");
      const textLines = doc.splitTextToSize(String(value), pageWidth - margin * 2 - 60);
      doc.text(textLines, margin + 60, yPos);
      yPos += textLines.length * 6 + 3;
    });

    // Security Deposit and Tender Fee
    if (enquiry.enquiry_security_deposit_required || enquiry.enquiry_tender_fee_required) {
      yPos += 5;
      if (yPos > 270) {
        doc.addPage();
        yPos = margin;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text("Additional Information", margin, yPos);
      yPos += 8;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      
      if (enquiry.enquiry_security_deposit_required) {
        doc.setFont("helvetica", "bold");
        doc.text("Security Deposit Required: Yes", margin, yPos);
        yPos += 6;
        doc.setFont("helvetica", "normal");
        doc.text(`Security Deposit Amount: ${formatCurrency(enquiry.enquiry_security_deposit_amount || 0)}`, margin, yPos);
        yPos += 8;
      }
      
      if (enquiry.enquiry_tender_fee_required) {
        doc.setFont("helvetica", "bold");
        doc.text("Tender Fee Required: Yes", margin, yPos);
        yPos += 6;
        doc.setFont("helvetica", "normal");
        doc.text(`Tender Fee Amount: ${formatCurrency(enquiry.enquiry_tender_fee_amount || 0)}`, margin, yPos);
        yPos += 8;
      }
    }

    return doc;
  };

  // Function to print enquiry
  const printEnquiry = (enquiry: EnquiryReport) => {
    try {
      const doc = generateEnquiryPDF(enquiry);
      const pdfBlob = doc.output('blob');
      const url = window.URL.createObjectURL(pdfBlob);
      const printWindow = window.open(url, '_blank');
      
      if (printWindow) {
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print();
          }, 250);
        };
      } else {
        alert('Please allow pop-ups to enable printing');
      }
      
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);
    } catch (error) {
      console.error('Error printing enquiry:', error);
      alert('Failed to print enquiry. Please try again.');
    }
  };

  // Function to download enquiry PDF
  const downloadEnquiryPDF = (enquiry: EnquiryReport) => {
    try {
      const doc = generateEnquiryPDF(enquiry);
      const filename = `Enquiry_${enquiry.enquiry_number}_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(filename);
    } catch (error) {
      console.error('Error downloading enquiry PDF:', error);
      alert('Failed to download enquiry PDF. Please try again.');
    }
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800 mb-6">Enquiry Reports</h1>
          
          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
              <input
                type="date"
                value={filters.fromDate}
                onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
              <input
                type="date"
                value={filters.toDate}
                onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sales Stage</label>
              <select
                value={filters.salesStage}
                onChange={(e) => setFilters({ ...filters, salesStage: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {salesStageOptions.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Organization</label>
              <input
                type="text"
                value={filters.organization}
                onChange={(e) => setFilters({ ...filters, organization: e.target.value })}
                placeholder="Search organization..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                onClick={fetchReports}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                <Search size={16} />
                {loading ? "Loading..." : "Search"}
              </button>
              <button
                onClick={clearFilters}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors"
              >
                Clear
              </button>
            </div>
          </div>
        
          {/* Export Buttons */}
          {reports.length > 0 && (
            <div className="flex flex-wrap justify-end gap-3 mt-4 w-full">
              <button 
                onClick={exportExcel} 
                className="group flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 text-sm font-medium transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={loading}
              >
                <FileSpreadsheetIcon className="size-4 shrink-0 group-hover:scale-110 transition-transform" aria-hidden />
                <span>Excel</span>
              </button>
              <button 
                onClick={exportPDF} 
                className="group flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 text-sm font-medium transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={loading}
              >
                <FileDownIcon className="size-4 shrink-0 group-hover:scale-110 transition-transform" aria-hidden />
                <span>PDF</span>
              </button>
            </div>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {/* Reports Table */}
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <RefreshCw className="animate-spin text-blue-600" size={32} />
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
                          onClick={() => handleSort("enquiry_number")}
                          className="group flex items-center gap-1 hover:text-gray-700"
                        >
                          Enquiry
                          {renderSortIndicator("enquiry_number")}
                        </button>
                      </th>
                      <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                        <button
                          type="button"
                          onClick={() => handleSort("organization")}
                          className="group flex items-center gap-1 hover:text-gray-700"
                        >
                          Organization
                          {renderSortIndicator("organization")}
                        </button>
                      </th>
                      <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("enquiry_amount")}
                          className="group flex items-center gap-1 hover:text-gray-700"
                        >
                          Amount
                          {renderSortIndicator("enquiry_amount")}
                        </button>
                      </th>
                      <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                        <button
                          type="button"
                          onClick={() => handleSort("enquiry_sales_stage")}
                          className="group flex items-center gap-1 hover:text-gray-700"
                        >
                          Sales Stage
                          {renderSortIndicator("enquiry_sales_stage")}
                        </button>
                      </th>
                      <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                        <button
                          type="button"
                          onClick={() => handleSort("enquiry_expected_close_date")}
                          className="group flex items-center gap-1 hover:text-gray-700"
                        >
                          Dates
                          {renderSortIndicator("enquiry_expected_close_date")}
                        </button>
                      </th>
                      <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                        <button
                          type="button"
                          onClick={() => handleSort("products_count")}
                          className="group flex items-center gap-1 hover:text-gray-700"
                        >
                          Details
                          {renderSortIndicator("products_count")}
                        </button>
                      </th>
                      <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {paginatedReports.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-12 text-center text-gray-500 text-sm"
                        >
                          No enquiry reports found. Try adjusting your filters.
                        </td>
                      </tr>
                    ) : (
                      paginatedReports.map((row) => {
                      const productNames = parseProductNames(row.products_agg);
                      return (
                        <tr
                          key={row.enquiry_id}
                          className="hover:bg-gray-50 cursor-pointer"
                          onClick={() => router.push(`/enquiry/view/${row.enquiry_id}`)}
                        >
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                            <div className="flex flex-col min-w-0">
                              <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                                {row.enquiry_number}
                              </div>
                              <div className="text-xs sm:text-sm text-gray-500 truncate">{row.enquiry_name}</div>
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                            <div className="flex flex-col">
                              <div className="text-xs sm:text-sm font-medium text-gray-900 flex items-center gap-2">
                                <Building2 className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                                <span className="truncate">{organizationLabel(row)}</span>
                              </div>
                              {row.enquiry_contact_name && (
                                <div className="text-xs sm:text-sm text-gray-500 flex items-center gap-2">
                                  <User className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                                  <span className="truncate">{row.enquiry_contact_name}</span>
                                </div>
                              )}
                              {row.branch_name && (
                                <div className="text-xs text-gray-400 mt-1 truncate">{row.branch_name}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                            <div className="text-xs sm:text-sm font-medium text-gray-900">
                              {formatTableCurrency(row.enquiry_amount)}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                            <span className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                              {row.enquiry_sales_stage || "—"}
                            </span>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 hidden xl:table-cell">
                            <div className="flex flex-col gap-1">
                              {row.enquiry_expected_close_date && (
                                <div className="flex items-center gap-2">
                                  <Calendar className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                  {formatTableDate(row.enquiry_expected_close_date)}
                                </div>
                              )}
                              {!row.enquiry_expected_close_date && <span className="text-gray-400">—</span>}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-xs sm:text-sm text-gray-500 min-w-0 hidden lg:table-cell">
                            <div className="flex flex-col gap-2">
                              <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
                                <div className="flex items-center gap-1">
                                  <Package className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                  <span>{row.products_count ?? 0} products</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Paperclip className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                  <span>{row.attachments_count ?? 0} files</span>
                                </div>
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
                                onClick={() => router.push(`/enquiry/view/${row.enquiry_id}`)}
                                className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 hover:text-blue-800 transition-colors"
                                title="View enquiry"
                              >
                                <Eye className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadEnquiryPDF(row)}
                                className="p-1.5 rounded-md text-green-600 hover:bg-green-50 hover:text-green-800 transition-colors"
                                title="Download PDF"
                              >
                                <FileDownIcon className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => printEnquiry(row)}
                                className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                                title="Print enquiry"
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
