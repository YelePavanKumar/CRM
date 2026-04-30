//app/proposal/list/page.tsx
'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';
import { canAccessProposalByRole } from '../../lib/proposalRoleAccess';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Search, 
  Plus, 
  Download, 
  Send, 
  Edit, 
  Trash2, 
  Eye, 
  FileText,
  Calendar,
  Building2,
  User,
  DollarSign,
  Package,
  Paperclip,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  ArrowUpDown,
  Printer,
  AlertTriangle,
  X
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// Delete Confirmation Modal
// ─────────────────────────────────────────────────────────────────────────────

interface DeleteModalProps {
  isOpen: boolean;
  proposalNum: string;
  onConfirm: () => void;
  onCancel: () => void;
  isDeleting: boolean;
}

const DeleteConfirmModal: React.FC<DeleteModalProps> = ({
  isOpen,
  proposalNum,
  onConfirm,
  onCancel,
  isDeleting
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) onCancel();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, isDeleting, onCancel]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === overlayRef.current && !isDeleting) onCancel();
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        animation: 'fadeInOverlay 0.18s ease-out'
      }}
    >
      <style>{`
        @keyframes fadeInOverlay {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes slideUpModal {
          from { opacity: 0; transform: translateY(18px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)    scale(1);    }
        }
        @keyframes spinOnce {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        .delete-modal-card {
          animation: slideUpModal 0.22s cubic-bezier(0.34, 1.2, 0.64, 1) both;
        }
        .delete-btn-confirm:not(:disabled):hover .trash-icon {
          animation: spinOnce 0.4s ease-out;
        }
      `}</style>

      <div
        className="delete-modal-card bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
        style={{ boxShadow: '0 25px 60px rgba(0,0,0,0.18), 0 8px 20px rgba(0,0,0,0.1)' }}
      >
        {/* Top danger stripe */}
        <div
          className="h-1.5 w-full"
          style={{ background: 'linear-gradient(90deg, #ef4444 0%, #dc2626 50%, #b91c1c 100%)' }}
        />

        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-5 pb-0">
          <div className="flex items-center gap-3">
            {/* Icon badge */}
            <div
              className="flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)', border: '1.5px solid #fca5a5' }}
            >
              <AlertTriangle className="w-5 h-5 text-red-600" strokeWidth={2.2} />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 leading-tight">Delete Proposal</h2>
              <p className="text-xs text-gray-400 mt-0.5">This action cannot be undone</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed mt-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          <p className="text-sm text-gray-600 leading-relaxed">
            You are about to permanently delete proposal{' '}
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold font-mono"
              style={{ background: '#f1f5f9', color: '#0f172a', border: '1px solid #e2e8f0' }}
            >
              {proposalNum}
            </span>
            . All associated data will be removed from the system.
          </p>

          {/* Warning box */}
          <div
            className="mt-4 flex items-start gap-2.5 rounded-xl px-4 py-3"
            style={{ background: '#fffbeb', border: '1px solid #fde68a' }}
          >
            <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" strokeWidth={2} />
            <p className="text-xs text-amber-800 leading-relaxed">
              Only <strong>draft</strong> or <strong>pending CEO approval</strong> proposals can be deleted. Sent, accepted, or rejected proposals are locked.
            </p>
          </div>
        </div>

        {/* Footer actions */}
        <div
          className="px-6 py-4 flex items-center justify-end gap-3"
          style={{ borderTop: '1px solid #f1f5f9', background: '#fafafa' }}
        >
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }}
          >
            Cancel
          </button>

          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="delete-btn-confirm px-4 py-2 text-sm font-semibold text-white rounded-lg flex items-center gap-2 transition-all duration-150 disabled:cursor-not-allowed"
            style={{
              background: isDeleting
                ? '#fca5a5'
                : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
              boxShadow: isDeleting ? 'none' : '0 2px 8px rgba(220, 38, 38, 0.35)',
              transform: isDeleting ? 'none' : undefined
            }}
            onMouseEnter={e => {
              if (!isDeleting) {
                (e.currentTarget as HTMLButtonElement).style.background = 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)';
                (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 4px 12px rgba(220, 38, 38, 0.45)';
                (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-1px)';
              }
            }}
            onMouseLeave={e => {
              if (!isDeleting) {
                (e.currentTarget as HTMLButtonElement).style.background = 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)';
                (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 2px 8px rgba(220, 38, 38, 0.35)';
                (e.currentTarget as HTMLButtonElement).style.transform = 'none';
              }
            }}
          >
            {isDeleting ? (
              <>
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="trash-icon w-4 h-4" strokeWidth={2.2} />
                Delete Proposal
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface Proposal {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_validity_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  customer_name: string;
  proposal_grand_total: number;
  proposal_status:
    | 'draft'
    | 'pending_ceo_approval'
    | 'ceo_approved'
    | 'sent'
    | 'accepted'
    | 'rejected'
    | 'expired';
  proposal_sent_to_customer: boolean;
  proposal_sent_at: string | null;
  proposal_created_on: string;
  proposal_updated_on: string;
  enquiry_number: string;
  products_count: number;
  attachments_count: number;
  product_names: string[];
}

interface ProposalResponse {
  success: boolean;
  data: Proposal[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  summary: {
    all: number;
    draft: number;
    pending_ceo_approval?: number;
    ceo_approved?: number;
    sent: number;
    accepted: number;
    rejected: number;
    expired: number;
  };
  filters: {
    search: string;
    status: string;
    sortBy: string;
    sortOrder: string;
  };
  error?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────────────────────

const ProposalsPage = () => {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    proposalId: number | null;
    proposalNum: string;
    isDeleting: boolean;
  }>({
    isOpen: false,
    proposalId: null,
    proposalNum: '',
    isDeleting: false
  });

  // Filters and pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState('proposal_created_on');
  const [sortOrder, setSortOrder] = useState('desc');

  // Response data
  const [pagination, setPagination] = useState<ProposalResponse['pagination'] | null>(null);
  const [summary, setSummary] = useState<ProposalResponse['summary'] | null>(null);

  // Status configuration
  const statusConfig = {
    draft: { label: 'Draft', color: 'bg-gray-100 text-gray-800', icon: FileText },
    pending_ceo_approval: { label: 'Pending CEO', color: 'bg-amber-100 text-amber-900', icon: Clock },
    ceo_approved: { label: 'CEO approved', color: 'bg-emerald-100 text-emerald-800', icon: CheckCircle },
    sent: { label: 'Sent', color: 'bg-blue-100 text-blue-800', icon: Send },
    accepted: { label: 'Accepted', color: 'bg-green-100 text-green-800', icon: CheckCircle },
    rejected: { label: 'Rejected', color: 'bg-red-100 text-red-800', icon: XCircle },
    expired: { label: 'Expired', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  };

  // ── Authorization check (same as checkProposalAuthorization) ───────────────
  useEffect(() => {
    if (sessionLoading) return;
    if (!employee) {
      router.push('/login');
      return;
    }

    const run = async () => {
      let departmentId =
        employee.department_id !== undefined && employee.department_id !== null
          ? Number(employee.department_id)
          : null;
      let departmentName = employee.department_name || '';
      let designation = employee.employee_designation || '';

      if (employee.employee_number) {
        try {
          const res = await fetch(
            `/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`,
            { cache: 'no-store' }
          );
          if (res.ok) {
            const data = await res.json();
            const e = data.employee;
            if (e?.department_id != null) departmentId = Number(e.department_id);
            if (e?.department_name) departmentName = e.department_name;
            if (e?.employee_designation) designation = e.employee_designation;
          }
        } catch {
          /* ignore */
        }
      }

      setIsUnauthorized(
        !canAccessProposalByRole({
          department_id: departmentId,
          department_name: departmentName,
          employee_designation: designation,
        })
      );
      setCheckingAccess(false);
    };

    void run();
  }, [employee, sessionLoading, router]);

  // ── Fetch proposals ──────────────────────────────────────────────────────
  const fetchProposals = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
        search: searchTerm,
        status: statusFilter,
        sortBy,
        sortOrder
      });

      const response = await fetch(`/api/proposal/list?${params}`);

      if (response.status === 403) {
        const data = await response.json();
        setIsUnauthorized(true);
        setError(data.error || 'Unauthorized');
        setProposals([]); setPagination(null); setSummary(null);
        setLoading(false); return;
      }

      const data: ProposalResponse = await response.json();
      if (data.success) {
        setProposals(data.data); setPagination(data.pagination);
        setSummary(data.summary); setError(null);
      } else {
        setError(data.error || 'Failed to fetch proposals');
      }
    } catch {
      setError('Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  // ── Delete handlers ──────────────────────────────────────────────────────
  const openDeleteModal = (proposalId: number, proposalNum: string) => {
    setDeleteModal({ isOpen: true, proposalId, proposalNum, isDeleting: false });
  };

  const closeDeleteModal = () => {
    setDeleteModal(prev => ({ ...prev, isOpen: false, proposalId: null, proposalNum: '', isDeleting: false }));
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal.proposalId) return;
    setDeleteModal(prev => ({ ...prev, isDeleting: true }));

    try {
      const response = await fetch(`/api/proposal/list?id=${deleteModal.proposalId}`, {
        method: 'DELETE'
      });

      if (response.status === 403) {
        const data = await response.json();
        closeDeleteModal();
        alert(data.error || 'Unauthorized');
        return;
      }

      const data = await response.json();
      if (data.success) {
        closeDeleteModal();
        fetchProposals();
      } else {
        closeDeleteModal();
        alert(data.error || 'Failed to delete proposal');
      }
    } catch {
      closeDeleteModal();
      alert('Error deleting proposal');
    }
  };

  // ── Effects ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!checkingAccess && !sessionLoading && employee && !isUnauthorized) fetchProposals();
  }, [currentPage, searchTerm, statusFilter, sortBy, sortOrder, itemsPerPage, checkingAccess, sessionLoading, employee, isUnauthorized]);

  useEffect(() => { setSearchInput(searchTerm); setCurrentPage(1); }, [searchTerm, statusFilter]);
  useEffect(() => { setCurrentPage(1); }, [itemsPerPage, sortBy, sortOrder]);

  // ── Formatters ────────────────────────────────────────────────────────────
  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('en-IN');

  // ── Sort ──────────────────────────────────────────────────────────────────
  const handleSort = (field: string) => {
    if (sortBy === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortOrder('asc'); }
  };

  const renderSortIndicator = (field: string) => {
    if (sortBy !== field) return <ArrowUpDown className="w-3 h-3 ml-1 text-gray-300 group-hover:text-gray-400" />;
    return <span className="ml-1 text-gray-500">{sortOrder === 'asc' ? '▲' : '▼'}</span>;
  };

  // ── Export to Excel ───────────────────────────────────────────────────────
  const handleExportExcel = () => {
    if (proposals.length === 0) { alert('No proposals to export'); return; }
    try {
      const fmtDate = (d: string) => { if (!d) return '-'; const dt = new Date(d); return isNaN(dt.getTime()) ? d : dt.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
      const exportData = proposals.map(p => ({
        "Proposal Number": p.proposal_num,
        "Enquiry Number": p.enquiry_number || '-',
        "Date": fmtDate(p.proposal_date),
        "Validity Date": fmtDate(p.proposal_validity_date),
        "Customer Name": p.customer_name || p.proposal_organization_name || '-',
        "Contact": p.proposal_contact_name || '-',
        "Status": p.proposal_status.toUpperCase(),
        "Products Count": p.products_count || 0,
        "Attachments Count": p.attachments_count || 0,
        "Product Names": p.product_names ? p.product_names.join(', ') : '-',
        "Grand Total (₹)": (Number(p.proposal_grand_total) || 0).toFixed(2),
        "Created On": fmtDate(p.proposal_created_on),
        "Sent To Customer": p.proposal_sent_to_customer ? 'Yes' : 'No',
        "Sent At": p.proposal_sent_at ? fmtDate(p.proposal_sent_at) : '-'
      }));
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);
      ws['!cols'] = [18,15,12,12,30,20,12,15,18,40,18,12,15,12].map(w => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws, "Proposals");
      XLSX.writeFile(wb, `Proposals_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch { alert("Failed to export to Excel."); }
  };

  // ── Export to PDF ─────────────────────────────────────────────────────────
  const handleExportPDF = () => {
    if (proposals.length === 0) { alert('No proposals to export'); return; }
    try {
      const doc = new jsPDF('landscape');
      const pageWidth = doc.internal.pageSize.width;
      const fmtD = (d: string) => { if (!d) return '-'; const dt = new Date(d); return isNaN(dt.getTime()) ? d : dt.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
      const fmtC = (v: number) => { const n = Number(v) || 0; const f = n.toFixed(2); const [i, dec] = f.split('.'); return '₹ ' + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + dec; };

      doc.setFillColor(74, 111, 165);
      doc.rect(0, 0, pageWidth, 25, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.text("Proposals List", pageWidth / 2, 15, { align: 'center' });

      let subtitle = '';
      if (searchTerm) subtitle = `Search: ${searchTerm}`;
      if (statusFilter !== 'all') subtitle += subtitle ? ` | Status: ${statusFilter}` : `Status: ${statusFilter}`;

      let startY = 35;
      if (subtitle) {
        doc.setFontSize(10); doc.setFont("helvetica", "normal"); doc.setTextColor(100, 100, 100);
        doc.text(subtitle, pageWidth / 2, startY, { align: 'center' }); startY += 8;
      }
      doc.setFontSize(9); doc.setTextColor(150, 150, 150);
      doc.text(`Generated on: ${new Date().toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, pageWidth / 2, startY, { align: 'center' });
      startY += 10;

      autoTable(doc, {
        head: [["Proposal #","Enquiry #","Date","Customer","Contact","Status","Products","Grand Total","Validity Date"]],
        body: proposals.map(p => {
          const cn = p.customer_name || p.proposal_organization_name || '-';
          return [p.proposal_num, p.enquiry_number||'-', fmtD(p.proposal_date), cn.length>25?cn.substring(0,22)+'...':cn, (p.proposal_contact_name||'-').length>20?(p.proposal_contact_name||'-').substring(0,17)+'...':(p.proposal_contact_name||'-'), p.proposal_status.toUpperCase(), (p.products_count||0).toString(), fmtC(p.proposal_grand_total||0), fmtD(p.proposal_validity_date)];
        }),
        startY,
        styles: { fontSize: 7, cellPadding: 2.5, lineColor: [221,221,221], lineWidth: 0.1 },
        headStyles: { fillColor: [74,111,165], textColor: [255,255,255], fontStyle: 'bold', halign: 'center', fontSize: 7 },
        columnStyles: { 0:{halign:'center',cellWidth:20},1:{halign:'center',cellWidth:18},2:{halign:'center',cellWidth:20},3:{cellWidth:30},4:{cellWidth:22},5:{halign:'center',cellWidth:18},6:{halign:'center',cellWidth:18},7:{halign:'right',cellWidth:24,fontStyle:'bold'},8:{halign:'center',cellWidth:20} },
        alternateRowStyles: { fillColor: [248,249,250] },
        margin: { left: 8, right: 8 }
      });

      const finalY = (doc as any).lastAutoTable?.finalY || startY + 50;
      const ty = finalY + 10;
      doc.setFontSize(10); doc.setFont("helvetica","bold"); doc.setTextColor(0,0,0);
      doc.text(`Total Proposals: ${proposals.length}`, 10, ty);
      doc.text(`Total Products: ${proposals.reduce((s,p) => s + Number(p.products_count||0), 0)}`, 10, ty+6);
      doc.text(`Total Amount: ${fmtC(proposals.reduce((s,p) => s + Number(p.proposal_grand_total||0), 0))}`, 10, ty+12);

      const pc = typeof (doc as any).getNumberOfPages === "function" ? (doc as any).getNumberOfPages() : (doc as any).internal.pages.length - 1;
      for (let i = 1; i <= pc; i++) {
        doc.setPage(i); doc.setFontSize(8); doc.setTextColor(150,150,150);
        doc.text(`Page ${i} of ${pc}`, pageWidth/2, doc.internal.pageSize.height - 10, { align: 'center' });
      }
      doc.save(`Proposals_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch { alert("Failed to export to PDF."); }
  };

  // ── Print ─────────────────────────────────────────────────────────────────
  const handlePrint = () => {
    if (proposals.length === 0) { alert('No proposals to print'); return; }
    const printWindow = window.open('', '_blank');
    if (!printWindow) { alert('Please allow pop-ups to enable printing'); return; }
    printWindow.document.write(`<!DOCTYPE html><html><head><title>Proposals List</title><style>@media print{@page{margin:1cm}body{margin:0}.no-print{display:none}}body{font-family:Arial,sans-serif;font-size:10px;margin:20px}h1{font-size:18px;margin-bottom:10px}.header-info{margin-bottom:15px;padding-bottom:10px;border-bottom:2px solid #000}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #000;padding:6px;text-align:left}th{background-color:#4a6fa5;color:white;font-weight:bold}tr:nth-child(even){background-color:#f5f5f5}.footer{margin-top:20px;padding-top:10px;border-top:2px solid #000;font-size:9px}</style></head><body><h1>Proposals List</h1><div class="header-info"><p><strong>Generated:</strong>${new Date().toLocaleString('en-IN')}</p>${searchTerm?`<p><strong>Search:</strong>${searchTerm}</p>`:''} ${statusFilter!=='all'?`<p><strong>Status:</strong>${statusFilter}</p>`:''}<p><strong>Total Proposals:</strong>${proposals.length}</p></div><table><thead><tr><th>Proposal #</th><th>Enquiry #</th><th>Date</th><th>Customer</th><th>Contact</th><th>Status</th><th>Products</th><th>Grand Total</th><th>Validity Date</th></tr></thead><tbody>${proposals.map(p=>`<tr><td>${p.proposal_num}</td><td>${p.enquiry_number||'-'}</td><td>${formatDate(p.proposal_date)}</td><td>${p.customer_name||p.proposal_organization_name||'-'}</td><td>${p.proposal_contact_name||'-'}</td><td>${p.proposal_status.toUpperCase()}</td><td>${p.products_count||0}</td><td>${formatCurrency(p.proposal_grand_total)}</td><td>${formatDate(p.proposal_validity_date)}</td></tr>`).join('')}</tbody></table><div class="footer"><p>Total Proposals: ${proposals.length} | Total Products: ${proposals.reduce((s,p)=>s+Number(p.products_count||0),0)} | Total Amount: ${formatCurrency(proposals.reduce((s,p)=>s+Number(p.proposal_grand_total||0),0))}</p></div></body></html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 250);
  };

  // ── Loading / Unauthorized guards ─────────────────────────────────────────
  if (sessionLoading || checkingAccess) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (loading && proposals.length === 0 && !isUnauthorized) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (isUnauthorized) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="bg-red-50 border-2 border-red-200 rounded-lg p-8">
            <svg className="h-16 w-16 text-red-600 mx-auto mb-4" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Unauthorized Access</h2>
            <p className="text-red-600 mb-6">This page is only accessible to employees from HR, Marketing, Top Management, or Associate Directors in the Application department.</p>
            <button onClick={() => router.push('/')} className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition-colors">Go to Home</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Main render ───────────────────────────────────────────────────────────
  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">

      {/* Delete Modal */}
      <DeleteConfirmModal
        isOpen={deleteModal.isOpen}
        proposalNum={deleteModal.proposalNum}
        onConfirm={handleDeleteConfirm}
        onCancel={closeDeleteModal}
        isDeleting={deleteModal.isDeleting}
      />

      {/* Breadcrumb */}
      <div className="mb-4 sm:mb-6">
        <nav className="flex items-center space-x-2 text-sm text-gray-600">
          <Link href="/proposal/list" className="text-blue-600 hover:text-blue-800 transition-colors font-medium">All</Link>
        </nav>
      </div>

      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Proposals</h1>
          <button
            onClick={() => window.location.href = '/proposal/add'}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Proposal</span>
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
                onKeyDown={(e) => { if (e.key === 'Enter') setSearchTerm(searchInput.trim()); }}
              />
            </div>
            <div className="text-xs sm:text-sm text-gray-600">
              Showing {pagination ? (((pagination.page - 1) * pagination.limit) + 1) : 0} to{' '}
              {pagination ? Math.min(pagination.page * pagination.limit, pagination.total) : 0} of{' '}
              {pagination ? pagination.total : 0} records
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm w-full sm:w-auto">
            <span className="text-gray-600 whitespace-nowrap">Rows per page</span>
            <select
              value={itemsPerPage}
              onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
              className="px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm flex-1 sm:flex-none"
            >
              {[5,10,25,50,100].map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
        </div>
      </div>

      {error && !isUnauthorized && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <span className="text-red-800">{error}</span>
        </div>
      )}

      {/* Export Buttons */}
      <div className="mb-4 sm:mb-6 flex justify-end gap-1">
        <button onClick={handleExportExcel} disabled={proposals.length === 0} className="px-2 py-1 text-xs text-white bg-green-600 hover:bg-green-700 rounded flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" title="Export to Excel">
          <FileText className="w-3 h-3" /><span className="hidden sm:inline">Excel</span>
        </button>
        <button onClick={handleExportPDF} disabled={proposals.length === 0} className="px-2 py-1 text-xs text-white bg-red-600 hover:bg-red-700 rounded flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" title="Export to PDF">
          <Download className="w-3 h-3" /><span className="hidden sm:inline">PDF</span>
        </button>
        <button onClick={handlePrint} disabled={proposals.length === 0} className="px-2 py-1 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" title="Print">
          <Printer className="w-3 h-3" /><span className="hidden sm:inline">Print</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button type="button" onClick={() => handleSort('proposal_num')} className="group flex items-center gap-1 hover:text-gray-700">Proposal{renderSortIndicator('proposal_num')}</button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button type="button" onClick={() => handleSort('customer_name')} className="group flex items-center gap-1 hover:text-gray-700">Organization{renderSortIndicator('customer_name')}</button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button type="button" onClick={() => handleSort('proposal_grand_total')} className="group flex items-center gap-1 hover:text-gray-700">Grand Total{renderSortIndicator('proposal_grand_total')}</button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button type="button" onClick={() => handleSort('proposal_status')} className="group flex items-center gap-1 hover:text-gray-700">Status{renderSortIndicator('proposal_status')}</button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                  <button type="button" onClick={() => handleSort('proposal_date')} className="group flex items-center gap-1 hover:text-gray-700">Dates{renderSortIndicator('proposal_date')}</button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">Details</th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {proposals.map((proposal) => {
                const sc =
                  statusConfig[proposal.proposal_status as keyof typeof statusConfig] || statusConfig.draft;
                const StatusIcon = sc.icon;
                return (
                  <tr
                    key={proposal.proposal_id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => window.location.href = `/proposal/view/${proposal.proposal_id}`}
                  >
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                      <div className="flex flex-col min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">{proposal.proposal_num}</div>
                        <div className="text-xs sm:text-sm text-gray-500 truncate">{proposal.enquiry_number}</div>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                      <div className="flex flex-col">
                        <div className="text-xs sm:text-sm font-medium text-gray-900 flex items-center gap-2">
                          <Building2 className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                          <span className="truncate">{proposal.customer_name || proposal.proposal_organization_name || 'N/A'}</span>
                        </div>
                        {proposal.proposal_contact_name && (
                          <div className="text-xs sm:text-sm text-gray-500 flex items-center gap-2">
                            <User className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                            <span className="truncate">{proposal.proposal_contact_name}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                      <div className="text-xs sm:text-sm font-medium text-gray-900">{formatCurrency(proposal.proposal_grand_total)}</div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                      <span className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-xs font-medium ${sc.color}`}>
                        <StatusIcon className="w-3 h-3 mr-1" />
                        {sc.label}
                      </span>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 hidden xl:table-cell">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2"><Calendar className="w-3 h-3 sm:w-4 sm:h-4" />{formatDate(proposal.proposal_date)}</div>
                        <div className="flex items-center gap-2"><Clock className="w-3 h-3 sm:w-4 sm:h-4" />{formatDate(proposal.proposal_validity_date)}</div>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-xs sm:text-sm text-gray-500 min-w-0 hidden lg:table-cell">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2 sm:gap-4">
                          <div className="flex items-center gap-1"><Package className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" /><span>{proposal.products_count} products</span></div>
                          <div className="flex items-center gap-1"><Paperclip className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" /><span>{proposal.attachments_count} files</span></div>
                        </div>
                        {proposal.product_names && proposal.product_names.length > 0 && (
                          <div className="text-xs text-gray-600 max-w-xs truncate">
                            {proposal.product_names.length <= 3
                              ? proposal.product_names.join(', ')
                              : <>{proposal.product_names.slice(0, 2).join(', ')}<span className="text-blue-600 cursor-help" title={proposal.product_names.join(', ')}>{' '}and {proposal.product_names.length - 2} more...</span></>}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-center text-xs sm:text-sm font-medium">
                      <div className="flex items-center justify-center gap-1 sm:gap-2" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => (window.location.href = `/proposal/view/${proposal.proposal_id}`)} className="text-blue-600 hover:text-blue-900 p-1" title="View">
                          <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                        <button onClick={() => (window.location.href = `/proposal/edit/${proposal.proposal_id}`)} className="text-gray-600 hover:text-gray-900 p-1" title="Edit">
                          <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                        {(proposal.proposal_status === 'draft' ||
                          proposal.proposal_status === 'pending_ceo_approval') && (
                          <button
                            className="text-red-600 hover:text-red-900 p-1"
                            title="Delete"
                            onClick={() => openDeleteModal(proposal.proposal_id, proposal.proposal_num)}
                          >
                            <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {proposals.length === 0 && !loading && (
          <div className="text-center py-12">
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No proposals found</h3>
            <p className="text-gray-500">
              {searchTerm || statusFilter !== 'all' ? 'Try adjusting your search' : 'Create your first proposal to get started'}
            </p>
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="bg-white px-3 sm:px-6 py-3 border-t flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-gray-600">Page {pagination.page} of {pagination.totalPages}</div>
            <div className="flex items-center gap-1 sm:gap-2">
              <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={!pagination.hasPrev} className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">
                <ChevronLeft className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>
              {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                let pageNum: number;
                if (pagination.totalPages <= 5) pageNum = i + 1;
                else if (pagination.page <= 3) pageNum = i + 1;
                else if (pagination.page >= pagination.totalPages - 2) pageNum = pagination.totalPages - 4 + i;
                else pageNum = pagination.page - 2 + i;
                return (
                  <button key={pageNum} onClick={() => setCurrentPage(pageNum)} className={`px-2 sm:px-3 py-2 border rounded-md text-xs sm:text-sm ${pageNum === pagination.page ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 hover:bg-gray-50'}`}>
                    {pageNum}
                  </button>
                );
              })}
              <button onClick={() => setCurrentPage(prev => Math.min(prev + 1, pagination.totalPages))} disabled={!pagination.hasNext} className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">
                <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && proposals.length > 0 && (
        <div className="text-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto" />
        </div>
      )}
    </div>
  );
};

export default ProposalsPage;