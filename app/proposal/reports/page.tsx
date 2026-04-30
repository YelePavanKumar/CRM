//app/proposal/reports/page.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  Search,
  RefreshCw,
  Eye,
  FileText,
  Printer,
  Mail,
  Send,
  X,
  Building2,
  User,
  Calendar,
  Clock,
  Package,
  Paperclip,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useEmployeeSession } from "../../hooks/useEmployeeSession";

interface Report {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_organization_name: string;
  customer_name?: string;
  enquiry_name?: string;
  proposal_status: string;
  product_count: number;
  products_value: number;
  proposal_grand_total: number;
  proposal_subtotal: number;
  proposal_tax_amount: number;
  proposal_contact_name: string;
  proposal_validity_date: string;
  proposal_created_on: string;
  products_agg?: string;
  attachments_count?: number;
}

interface ProposalDetails {
  proposal_id: number;
  enquiry_organization_name?: string;
  enquiry_name?: string;
  proposal_num: string;
  proposal_date: string;
  proposal_validity_date: string;
  proposal_organization_name: string;
  customer_name?: string;
  proposal_contact_name: string;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_remarks: string;
  proposal_subtotal: number;
  proposal_gst_rate:number;
  proposal_tax_amount: number;
  proposal_grand_total: number;
  proposal_validity_period: string;
  proposal_validity_of_quotation: string;
  proposal_rights: string;
  proposal_licensing: string;
  proposal_order_cancellation: string;
  proposal_techfluent_support: string;
  proposal_payment_mode: string;
  proposal_installation: string;
  proposal_warranty: string;
  proposal_cancellation_policy: string;
  company_info: {
    organization_name: string;
    organization_address_line1: string;
    organization_address_line2: string;
    organization_city: string;
    organization_state: string;
    organization_postal_code: string;
    organization_country: string;
  };
  products: Array<{
    product_name: string;
    proposal_product_qty: number;
    proposal_unit_price: number;
    proposal_total_price: number;
    proposal_delivery_time: string;
    proposal_extra_information: string;
    proposal_gst_rate: number;
  }>;
}

interface Filters {
  fromDate: string;
  toDate: string;
  status: string;
  organization: string;
}

interface EmailModalData {
  show: boolean;
  proposalId: number | null;
  proposalNum: string;
  loading: boolean;
  error: string;
  success: string;
}

export default function ProposalReportsPage() {
  const router = useRouter();
  const { employee } = useEmployeeSession();
  const [filters, setFilters] = useState<Filters>({ 
    fromDate: "", 
    toDate: "", 
    status: "", 
    organization: "" 
  });
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState<string>("proposal_date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [emailModal, setEmailModal] = useState<EmailModalData>({
    show: false,
    proposalId: null,
    proposalNum: "",
    loading: false,
    error: "",
    success: ""
  });

  // Status options for the dropdown
  const statusOptions = [
    { value: "", label: "All Statuses" },
    { value: "draft", label: "Draft" },
    { value: "sent", label: "Sent" },
    { value: "accepted", label: "Accepted" },
    { value: "rejected", label: "Rejected" },
    { value: "expired", label: "Expired" }
  ];

  const fetchReports = async () => {
    setLoading(true);
    setError("");
    
    try {
      const response = await fetch("/api/proposal/reports", { 
        method: "POST", 
        headers: { "Content-Type": "application/json" }, 
        body: JSON.stringify(filters) 
      });
      
      if (!response.ok) {
        setError(`HTTP error! status: ${response.status}`);
        setReports([]);
        return;
      }
      
      const data = await response.json();
      setReports(Array.isArray(data) ? data : []);
      setCurrentPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch reports");
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  // Function to open email confirmation modal
  const openEmailModal = (proposalId: number, proposalNum: string) => {
    setEmailModal({
      show: true,
      proposalId,
      proposalNum,
      loading: false,
      error: "",
      success: ""
    });
  };

  // Function to close email modal
  const closeEmailModal = () => {
    setEmailModal({
      show: false,
      proposalId: null,
      proposalNum: "",
      loading: false,
      error: "",
      success: ""
    });
  };

  // Function to send email
  const sendProposalEmail = async () => {
    if (!emailModal.proposalId) return;

    if (!employee?.employee_email) {
      setEmailModal(prev => ({ 
        ...prev, 
        loading: false, 
        error: "Employee email not found. Please ensure you are logged in with a valid email address." 
      }));
      return;
    }

    setEmailModal(prev => ({ ...prev, loading: true, error: "", success: "" }));

    try {
      const response = await fetch("/api/proposal/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          proposalId: emailModal.proposalId,
          employeeEmail: employee.employee_email
        })
      });

      let data: { error?: string; message?: string; recipientEmail?: string } = {};
      try {
        data = await response.json();
      } catch {
        setEmailModal(prev => ({
          ...prev,
          loading: false,
          error: "Invalid response from server.",
        }));
        return;
      }

      if (!response.ok) {
        setEmailModal(prev => ({
          ...prev,
          loading: false,
          error: data.error || data.message || "Failed to send email",
        }));
        return;
      }

      setEmailModal(prev => ({ 
        ...prev, 
        loading: false, 
        success: `Email sent successfully to ${data.recipientEmail}` 
      }));

      // Refresh the reports to show updated status
      setTimeout(() => {
        fetchReports();
        closeEmailModal();
      }, 2000);

    } catch (err) {
      setEmailModal(prev => ({ 
        ...prev, 
        loading: false, 
        error: err instanceof Error ? err.message : "Failed to send email" 
      }));
    }
  };

  // Function to fetch detailed proposal data for PDF generation
  const fetchProposalDetails = async (proposalId: number): Promise<ProposalDetails | null> => {
    try {
      const response = await fetch(`/api/proposal/download_proposal/${proposalId}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch proposal details: ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      console.error("Error fetching proposal details:", error);
      alert("Failed to fetch proposal details for download");
      return null;
    }
  };

  // Function to generate printable HTML content
  // Function to generate printable HTML content
  const generatePrintableHTML = (proposalDetails: ProposalDetails): string => {
    const productsHTML = proposalDetails.products.map((product, index) => `
      <tr>
        <td style="text-align: center; border: 1px solid #000; padding: 8px; font-size: 10px;">${index + 1}</td>
        <td style="border: 1px solid #000; padding: 8px; font-size: 10px;">
          ${product.product_name}
          ${product.proposal_extra_information ? '<br>' + product.proposal_extra_information.split('\n').map(line => line.trim()).join('<br>') : ''}
        </td>
        <td style="text-align: center; border: 1px solid #000; padding: 8px; font-size: 10px;">${product.proposal_product_qty.toFixed(2)}</td>
        <td style="text-align: right; border: 1px solid #000; padding: 8px; font-size: 10px;">₹ ${product.proposal_unit_price.toLocaleString('en-IN')}</td>
        <td style="text-align: right; border: 1px solid #000; padding: 8px; font-size: 10px;">₹ ${product.proposal_total_price.toLocaleString('en-IN')}</td>
      </tr>
    `).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Quotation ${proposalDetails.proposal_num}</title>
        <style>
          @page {
            margin: 3cm 2cm 3cm 2cm;
            size: A4;
          }
          @media print {
            body { 
              margin: 0; 
              padding: 0;
              font-family: Arial, sans-serif;
            }
            .page-break { page-break-before: always; }
            .no-print { display: none; }
          }
          body { 
            font-family: Arial, sans-serif; 
            font-size: 10px; 
            margin: 0;
            padding: 3cm 2cm;
            background: white;
            line-height: 1.3;
          }
          .content-wrapper {
            max-width: 100%;
          }
          
          /* Box Sections */
          .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
            margin-bottom: 15px;
          }
          
          .box-section {
            border: 1px solid #000;
            padding: 10px;
            background-color: #f5f5f5;
          }
          
          .box-header {
            font-weight: bold;
            font-size: 11px;
            margin-bottom: 8px;
            background-color: #d3d3d3;
            padding: 5px;
            margin: -10px -10px 8px -10px;
          }
          
          .box-content {
            background-color: white;
            padding: 8px;
            font-size: 10px;
            line-height: 1.5;
          }
          
          .box-content p {
            margin: 3px 0;
          }
          
          /* Subject Box */
          .subject-box {
            border: 1px solid #000;
            padding: 10px;
            margin: 15px 0;
            background-color: #f5f5f5;
          }
          
          .subject-box .box-header {
            background-color: #d3d3d3;
            padding: 5px;
            margin: -10px -10px 8px -10px;
            font-weight: bold;
            font-size: 11px;
          }
          
          .subject-box .box-content {
            background-color: white;
            padding: 10px;
            font-size: 10px;
          }
          
          /* Product Table */
          table { 
            width: 100%; 
            border-collapse: collapse; 
            margin: 15px 0; 
          }
          th, td { 
            border: 1px solid #000; 
            padding: 6px; 
            text-align: left; 
            font-size: 10px;
          }
          th { 
            background-color: #d3d3d3; 
            font-weight: bold;
            text-align: center;
          }
          
          /* Terms & Conditions Box */
          .terms-box {
            border: 1px solid #000;
            padding: 10px;
            margin: 15px 0;
            background-color: #f5f5f5;
          }
          
          .terms-box .box-header {
            background-color: #d3d3d3;
            padding: 5px;
            margin: -10px -10px 8px -10px;
            font-weight: bold;
            font-size: 11px;
          }
          
          .terms-box .box-content {
            background-color: white;
            padding: 10px;
            font-size: 10px;
            line-height: 1.6;
          }
          
          .terms-box .box-content p {
            margin: 6px 0;
          }
          
          .signature-section {
            margin-top: 30px;
            font-size: 10px;
          }
          
          .signature-section p {
            margin: 3px 0;
          }
        </style>
      </head>
      <body>
        <div class="content-wrapper">
          <!-- Customer Details and Quote Reference -->
          <div class="info-grid">
            <div class="box-section">
              <div class="box-header">Customer Details</div>
              <div class="box-content">
                <p><strong>To,</strong></p>
                <p>${proposalDetails.customer_name || proposalDetails.proposal_organization_name}</p>
                ${proposalDetails.enquiry_organization_name ? `<p>${proposalDetails.enquiry_organization_name}</p>` : ''}
              </div>
            </div>
            
            <div class="box-section">
              <div class="box-header">Quote Reference: ${proposalDetails.proposal_num}</div>
              <div class="box-content">
                <p><strong>Issue Date:</strong> ${new Date(proposalDetails.proposal_date).toLocaleDateString('en-GB')}</p>
                <p><strong>Valid Till:</strong> ${new Date(proposalDetails.proposal_validity_date).toLocaleDateString('en-GB')}</p>
              </div>
            </div>
          </div>

          <!-- Kind Attention Box (if contact exists) -->
          ${proposalDetails.proposal_contact_name ? `
          <div class="box-section" style="margin-bottom: 15px;">
            <div class="box-header">Kind Attention:</div>
            <div class="box-content">
              <p>${proposalDetails.proposal_contact_name}</p>
            </div>
          </div>
          ` : ''}

          <!-- Subject Box -->
          <div class="subject-box">
            <div class="box-header">Sub: Submission of Quotation for ${proposalDetails.enquiry_name || 'Products'}</div>
            <div class="box-content">
              <p><strong>Dear Sir,</strong></p>
              <p>We thank you very much for your valuable time and interest in our range of products and services. We herewith pleased to submit our best offer for your requirement as mentioned below. Should you require any more information/ clarification please feel free to contact us.</p>
            </div>
          </div>

          <!-- Product Table -->
          <table>
            <thead>
              <tr>
                <th style="width: 50px;">SL NO.</th>
                <th>Description</th>
                <th style="width: 80px;">Quantity</th>
                <th style="width: 100px;">Price</th>
                <th style="width: 100px;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${productsHTML}
              <tr>
                <td colspan="4" style="text-align: right; font-weight: bold; background-color: #f5f5f5;">Net Price without TAX</td>
                <td style="text-align: right; font-weight: bold; background-color: #f5f5f5;">₹ ${(proposalDetails.proposal_subtotal || 0).toLocaleString('en-IN')}</td>
              </tr>
              <tr>
                <td colspan="4" style="text-align: right; font-weight: bold; background-color: #f5f5f5;">GST @ ${proposalDetails.proposal_gst_rate} %</td>
                <td style="text-align: right; font-weight: bold; background-color: #f5f5f5;">₹ ${(proposalDetails.proposal_tax_amount || 0).toLocaleString('en-IN')}</td>
              </tr>
              <tr>
                <td colspan="4" style="text-align: right; font-weight: bold; background-color: #d3d3d3;">Grand Total (INR)</td>
                <td style="text-align: right; font-weight: bold; background-color: #d3d3d3;">₹ ${(proposalDetails.proposal_grand_total || 0).toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>

          <!-- Terms & Conditions Box -->
          <div class="terms-box">
            <div class="box-header">Terms & Conditions</div>
            <div class="box-content">
              <p><strong>Pre-requisite for placing PO:</strong> Your purchase order has to be placed in the name of ${proposalDetails.company_info.organization_name}, ${proposalDetails.company_info.organization_address_line1}, ${proposalDetails.company_info.organization_address_line2}, ${proposalDetails.company_info.organization_city} – ${proposalDetails.company_info.organization_postal_code}, ${proposalDetails.company_info.organization_state}</p>
              
              <p><strong>Validity of Quotation:</strong> Quote shall remain valid till ${new Date(proposalDetails.proposal_validity_date).toLocaleDateString('en-GB')}.</p>
              
              <p><strong>Payment Terms:</strong> ${proposalDetails.proposal_payment_terms}</p>
              
              <p><strong>GST:</strong> ${proposalDetails.proposal_gst_rate}% Included in the above</p>
              
              <p><strong>GST Number:</strong> 36AAGCT1031P1Z6</p>
              
              <p><strong>Delivery:</strong> ${proposalDetails.proposal_delivery_terms}</p>
              
              <p><strong>Order cancellation:</strong> ${proposalDetails.proposal_order_cancellation}</p>
              
              <p><strong>Warranty:</strong> ${proposalDetails.proposal_warranty}</p>
              
              <p><strong>Payment Mode:</strong> ${proposalDetails.proposal_payment_mode}</p>
              
             
            </div>
          </div>

          <!-- Signature Section -->
          <div class="signature-section">
            <p><strong>Best Regards</strong></p>
            <p><strong>For ${proposalDetails.company_info.organization_name}</strong></p>
            <br><br>
            <p><strong>Nishanth Tikka,</strong></p>
            <p>Business Head.</p>
            <p>Mobile: +91-77028 45388</p>
            <p>Email: nishanth@techfluent.in</p>
            <p style="margin-top: 20px; font-size: 9px; font-style: italic; text-align: center;">*** This is a System Generated Quote ***</p>
          </div>
        </div>
      </body>
      </html>
    `;
  };

  // Function to print proposal
  // Replace the printProposal function in your page.tsx file with this:

const printProposal = async (proposalId: number) => {
  try {
    // Call the backend API to generate the same PDF as email
    const response = await fetch('/api/proposal/generate-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proposalId })
    });

    if (!response.ok) {
      throw new Error('Failed to generate PDF');
    }

    // Get the PDF as a blob
    const blob = await response.blob();
    
    // Create a URL for the blob
    const url = window.URL.createObjectURL(blob);
    
    // Open the PDF in a new window for printing
    const printWindow = window.open(url, '_blank');
    
    if (printWindow) {
      // Wait for PDF to load, then trigger print dialog
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
        }, 250);
      };
    } else {
      alert('Please allow pop-ups to enable printing');
    }
    
    // Clean up the URL after a delay
    setTimeout(() => {
      window.URL.revokeObjectURL(url);
    }, 1000);
    
  } catch (error) {
    console.error('Error printing proposal:', error);
    alert('Failed to print proposal. Please try again.');
  }
};

  // Function to generate and download proposal PDF
  const downloadProposalPDF = async (proposalId: number) => {
    try {
      // First, fetch the proposal details to get the proposal number
      const proposalDetails = await fetchProposalDetails(proposalId);
      if (!proposalDetails) {
        throw new Error('Failed to fetch proposal details');
      }

      // Call the backend API to generate the same PDF as print/generate-pdf
      const response = await fetch('/api/proposal/generate-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalId })
      });

      if (!response.ok) {
        throw new Error('Failed to generate PDF');
      }

      // Get the PDF as a blob
      const blob = await response.blob();
      
      // Use just the proposal number as the filename
      const filename = `${proposalDetails.proposal_num}.pdf`;
      
      // Create a URL for the blob
      const url = window.URL.createObjectURL(blob);
      
      // Create a temporary anchor element and trigger download
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      
      // Clean up
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
    } catch (error) {
      console.error('Error downloading proposal PDF:', error);
      alert('Failed to download proposal PDF. Please try again.');
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const clearFilters = () => {
    setFilters({ fromDate: "", toDate: "", status: "", organization: "" });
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
        "Proposal Number": r.proposal_num,
        "Date": formatDate(r.proposal_date),
        "Customer Name": r.customer_name || r.proposal_organization_name,
        "Contact": r.proposal_contact_name || '-',
        "Status": r.proposal_status.toUpperCase(),
        "Products Count": r.product_count,
        "Subtotal (₹)": formatCurrency(r.proposal_subtotal || 0),
        "Tax Amount (₹)": formatCurrency(r.proposal_tax_amount || 0),
        "Grand Total (₹)": formatCurrency(r.proposal_grand_total || 0),
        "Validity Date": formatDate(r.proposal_validity_date),
        "Created On": formatDate(r.proposal_created_on || '')
      }));
      
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);
      
      // Set column widths for better readability
      const colWidths = [
        { wch: 18 }, // Proposal Number
        { wch: 12 }, // Date
        { wch: 25 }, // Organization
        { wch: 20 }, // Contact
        { wch: 12 }, // Status
        { wch: 15 }, // Products Count
        { wch: 18 }, // Subtotal
        { wch: 18 }, // Tax Amount
        { wch: 18 }, // Grand Total
        { wch: 12 }, // Validity Date
        { wch: 20 }  // Created On
      ];
      ws['!cols'] = colWidths;
      
      XLSX.utils.book_append_sheet(wb, ws, "Proposal Reports");
      XLSX.writeFile(wb, `Proposal_Reports_${new Date().toISOString().split('T')[0]}.xlsx`);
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
      doc.text("Proposal Reports", pageWidth / 2, 15, { align: 'center' });
      
      // Subtitle
      let subtitle = "";
      if (filters.fromDate || filters.toDate) {
        subtitle = `Date Range: ${filters.fromDate || 'Start'} to ${filters.toDate || 'End'}`;
      }
      if (filters.status) {
        subtitle += subtitle ? ` | Status: ${filters.status}` : `Status: ${filters.status}`;
      }
      if (filters.organization) {
        subtitle += subtitle ? ` | Customer Name: ${filters.organization}` : `Customer Name: ${filters.organization}`;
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

      // Table with all columns
      autoTable(doc, {
        head: [["Proposal #", "Date", "Customer Name", "Contact", "Status", "Products", "Subtotal", "Tax", "Grand Total", "Validity Date", "Created On"]],
        body: reports.map(r => {
          const customerName = r.customer_name || r.proposal_organization_name;
          return [
            r.proposal_num,
            formatDate(r.proposal_date),
            customerName.length > 25 
              ? customerName.substring(0, 22) + '...' 
              : customerName,
            (r.proposal_contact_name || '-').length > 20
              ? (r.proposal_contact_name || '-').substring(0, 17) + '...'
              : (r.proposal_contact_name || '-'),
          r.proposal_status.toUpperCase(),
          r.product_count.toString(),
          formatCurrency(r.proposal_subtotal || 0),
          formatCurrency(r.proposal_tax_amount || 0),
          formatCurrency(r.proposal_grand_total || 0),
          formatDate(r.proposal_validity_date),
          formatDate(r.proposal_created_on || '')
          ];
        }),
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
          0: { halign: 'center', cellWidth: 22 },
          1: { halign: 'center', cellWidth: 22 },
          2: { cellWidth: 28 },
          3: { cellWidth: 22 },
          4: { halign: 'center', cellWidth: 18 },
          5: { halign: 'center', cellWidth: 18 },
          6: { halign: 'right', cellWidth: 24 },
          7: { halign: 'right', cellWidth: 22 },
          8: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
          9: { halign: 'center', cellWidth: 22 },
          10: { halign: 'center', cellWidth: 22 }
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
      
      const totalProducts = reports.reduce((sum, r) => sum + Number(r.product_count || 0), 0);
      const totalSubtotal = reports.reduce((sum, r) => sum + Number(r.proposal_subtotal || 0), 0);
      const totalTax = reports.reduce((sum, r) => sum + Number(r.proposal_tax_amount || 0), 0);
      const totalAmount = reports.reduce((sum, r) => sum + Number(r.proposal_grand_total || 0), 0);
      
      doc.text(`Total Proposals: ${reports.length}`, 10, totalsY);
      doc.text(`Total Products: ${totalProducts}`, 10, totalsY + 6);
      doc.text(`Total Subtotal: ${formatCurrency(totalSubtotal)}`, 10, totalsY + 12);
      doc.text(`Total Tax: ${formatCurrency(totalTax)}`, 10, totalsY + 18);
      doc.text(`Total Amount: ${formatCurrency(totalAmount)}`, 10, totalsY + 24);

      // Page numbers (fixed: use getNumberOfPages from jsPDF if available, or pages.length)
      const pageCount =
        typeof (doc as any).getNumberOfPages === "function"
          ? (doc as any).getNumberOfPages()
          : (doc as any).internal.pages.length - 1;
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
      
      doc.save(`Proposal_Reports_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("Error exporting to PDF:", error);
      alert("Failed to export to PDF. Please try again.");
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'draft': return 'bg-gray-100 text-gray-800';
      case 'sent': return 'bg-blue-100 text-blue-800';
      case 'accepted': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      case 'expired': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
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

  const customerLabel = (r: Report) =>
    (r.customer_name || r.proposal_organization_name || "").trim() || "N/A";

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
        case "proposal_num":
          aVal = a.proposal_num || "";
          bVal = b.proposal_num || "";
          break;
        case "customer":
          aVal = customerLabel(a).toLowerCase();
          bVal = customerLabel(b).toLowerCase();
          break;
        case "proposal_grand_total":
          aVal = Number(a.proposal_grand_total) || 0;
          bVal = Number(b.proposal_grand_total) || 0;
          break;
        case "proposal_status":
          aVal = (a.proposal_status || "").toLowerCase();
          bVal = (b.proposal_status || "").toLowerCase();
          break;
        case "proposal_validity_date":
          aVal = a.proposal_validity_date ? new Date(a.proposal_validity_date).getTime() : 0;
          bVal = b.proposal_validity_date ? new Date(b.proposal_validity_date).getTime() : 0;
          break;
        case "product_count":
          aVal = a.product_count ?? 0;
          bVal = b.product_count ?? 0;
          break;
        case "proposal_date":
        default:
          aVal = a.proposal_date ? new Date(a.proposal_date).getTime() : 0;
          bVal = b.proposal_date ? new Date(b.proposal_date).getTime() : 0;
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

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto w-full">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-gray-800">Proposal Reports</h2>
      </div>

      {/* Filters */}
      <div className="mb-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
            <input 
              type="date" 
              value={filters.fromDate} 
              onChange={(e) => setFilters(f => ({...f, fromDate: e.target.value}))} 
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
            <input 
              type="date" 
              value={filters.toDate} 
              onChange={(e) => setFilters(f => ({...f, toDate: e.target.value}))} 
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Customer Name</label>
            <input 
              type="text" 
              placeholder="Search customer name..." 
              value={filters.organization} 
              onChange={(e) => setFilters(f => ({...f, organization: e.target.value}))} 
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex flex-col justify-end">
            <button 
              onClick={fetchReports} 
              disabled={loading} 
              className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Search size={16} />
              {loading ? "Searching..." : "Search"}
            </button>
          </div>
          
        </div>
        
        {/* Export Buttons */}
        {reports.length > 0 && (
          <div className="flex gap-3 mt-4">
            <button 
              onClick={exportExcel} 
              className="group flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 text-sm font-medium transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading}
            >
              <FileText size={16} className="group-hover:scale-110 transition-transform" />
              <span>Export to Excel</span>
            </button>
            <button 
              onClick={exportPDF} 
              className="group flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 text-sm font-medium transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading}
            >
              <FileText size={16} className="group-hover:scale-110 transition-transform" />
              <span>Export to PDF</span>
            </button>
          </div>
        )}
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <div className="text-red-800">Error: {error}</div>
        </div>
      )}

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
                        onClick={() => handleSort("proposal_num")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Proposal
                        {renderSortIndicator("proposal_num")}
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
                        onClick={() => handleSort("proposal_grand_total")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Amount
                        {renderSortIndicator("proposal_grand_total")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort("proposal_status")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Status
                        {renderSortIndicator("proposal_status")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort("proposal_date")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Dates
                        {renderSortIndicator("proposal_date")}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort("product_count")}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Details
                        {renderSortIndicator("product_count")}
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
                      <td colSpan={7} className="px-4 py-12 text-center text-gray-500 text-sm">
                        {Object.values(filters).some((v) => v)
                          ? "No proposals found. Try adjusting your filters."
                          : "No proposals have been created yet."}
                      </td>
                    </tr>
                  ) : (
                    paginatedReports.map((row) => {
                      const productNames = parseProductNames(row.products_agg);
                      return (
                        <tr
                          key={row.proposal_id}
                          className="hover:bg-gray-50 cursor-pointer"
                          onClick={() => router.push(`/proposal/reports/view/${row.proposal_id}`)}
                        >
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                            <div className="flex flex-col min-w-0">
                              <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                                {row.proposal_num}
                              </div>
                              <div className="text-xs sm:text-sm text-gray-500 truncate">
                                {row.enquiry_name || "—"}
                              </div>
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                            <div className="flex flex-col">
                              <div className="text-xs sm:text-sm font-medium text-gray-900 flex items-center gap-2">
                                <Building2 className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                                <span className="truncate">{customerLabel(row)}</span>
                              </div>
                              {row.proposal_contact_name && (
                                <div className="text-xs sm:text-sm text-gray-500 flex items-center gap-2">
                                  <User className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                                  <span className="truncate">{row.proposal_contact_name}</span>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                            <div className="text-xs sm:text-sm font-medium text-gray-900">
                              {formatTableCurrency(row.proposal_grand_total)}
                            </div>
                            <div className="text-xs text-gray-500 mt-0.5">
                              Tax: {formatTableCurrency(row.proposal_tax_amount)}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                            <span
                              className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeColor(row.proposal_status)}`}
                            >
                              {(row.proposal_status || "").toUpperCase()}
                            </span>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 hidden xl:table-cell">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <Calendar className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                {formatTableDate(row.proposal_date)}
                              </div>
                              {row.proposal_validity_date && (
                                <div className="flex items-center gap-2">
                                  <Clock className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                  {formatTableDate(row.proposal_validity_date)}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-xs sm:text-sm text-gray-500 min-w-0 hidden lg:table-cell">
                            <div className="flex flex-col gap-2">
                              <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
                                <div className="flex items-center gap-1">
                                  <Package className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                  <span>{row.product_count ?? 0} products</span>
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
                                onClick={() => router.push(`/proposal/reports/view/${row.proposal_id}`)}
                                className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 hover:text-blue-800 transition-colors"
                                title="View proposal"
                              >
                                <Eye className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEmailModal(row.proposal_id, row.proposal_num)}
                                className="p-1.5 rounded-md text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800 transition-colors"
                                title="Send email"
                              >
                                <Mail className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadProposalPDF(row.proposal_id)}
                                className="p-1.5 rounded-md text-green-600 hover:bg-green-50 hover:text-green-800 transition-colors"
                                title="Download PDF"
                              >
                                <Download className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => printProposal(row.proposal_id)}
                                className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                                title="Print proposal"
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

      {/* Email Confirmation Modal */}
      {emailModal.show && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b">
              <h3 className="text-xl font-semibold text-gray-800 flex items-center gap-2">
                <Mail className="text-blue-600" size={24} />
                Send Proposal via Email
              </h3>
              <button
                onClick={closeEmailModal}
                className="text-gray-400 hover:text-gray-600 transition-colors"
                disabled={emailModal.loading}
              >
                <X size={24} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {!emailModal.success && !emailModal.error && (
                <>
                  <p className="text-gray-600 mb-4">
                    Are you sure you want to send proposal <strong>{emailModal.proposalNum}</strong> to the customer via email?
                  </p>
                  <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4">
                    <div className="flex">
                      <div className="flex-shrink-0">
                        <Mail className="h-5 w-5 text-blue-500" />
                      </div>
                      <div className="ml-3">
                        <p className="text-sm text-blue-700">
                          The proposal will be sent to the customer's registered email address. 
                          The proposal status will be updated to "Sent" after successful delivery.
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Success Message */}
              {emailModal.success && (
                <div className="bg-green-50 border-l-4 border-green-500 p-4 mb-4">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-green-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <p className="text-sm text-green-700 font-medium">
                        {emailModal.success}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Error Message */}
              {emailModal.error && (
                <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <p className="text-sm text-red-700 font-medium">
                        {emailModal.error}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end gap-3 p-6 border-t bg-gray-50">
              <button
                onClick={closeEmailModal}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition-colors"
                disabled={emailModal.loading}
              >
                {emailModal.success ? 'Close' : 'Cancel'}
              </button>
              {!emailModal.success && (
                <button
                  onClick={sendProposalEmail}
                  disabled={emailModal.loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {emailModal.loading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send size={16} />
                      Send Email
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}