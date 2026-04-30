"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Paperclip,
  Building2,
  Mail,
  Phone,
  Hash,
} from "lucide-react";

interface ProposalDetails {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_validity_date: string;
  proposal_status: string;
  proposal_total_value: number;
  proposal_grand_total: number;
  proposal_subtotal?: number;
  proposal_tax_amount?: number;
  enquiry_name: string;
  enquiry_number?: string | null;
  organization_company_name: string;
  proposal_organization_name?: string;
  proposal_contact_name?: string;
  proposal_remarks?: string | null;
  proposal_delivery_terms?: string | null;
  proposal_payment_terms?: string | null;
  proposal_installation?: string | null;
  proposal_warranty?: string | null;
  proposal_rights?: string | null;
  proposal_licensing?: string | null;
  proposal_techfluent_support?: string | null;
  proposal_cancellation_policy?: string | null;
  proposal_payment_mode?: string | null;
  proposal_validity_of_quotation?: string | null;
  proposal_order_cancellation?: string | null;
  proposal_sent_to_customer?: boolean | null;
  proposal_sent_at?: string | null;
  customer_mail_id?: string | null;
  customer_contact_number?: string | null;
  branch_short_name?: string | null;
  branch_city?: string | null;
  branch_phone?: string | null;
  branch_email?: string | null;
}

function fmtMoney(v: number | string | null | undefined) {
  const n = Number(v);
  if (Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  try {
    const x = new Date(d);
    if (Number.isNaN(x.getTime())) return d;
    return x.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d;
  }
}

function DetailBlock({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (value == null || String(value).trim() === "") return null;
  return (
    <div className="text-sm">
      <span className="text-gray-500 font-medium">{label}: </span>
      <span className="text-gray-900 whitespace-pre-wrap">{value}</span>
    </div>
  );
}

export default function ProposalViewPage() {
  const params = useParams();
  const { id } = params;

  const [data, setData] = useState<any>(null);
  const [pdfError, setPdfError] = useState(false);
  const [fromApproval, setFromApproval] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setFromApproval(new URLSearchParams(window.location.search).get("from") === "approval");
    }
  }, []);

  useEffect(() => {
    if (id) {
      fetch(`/api/proposal/view/${id}`)
        .then((res) => res.json())
        .then((res) => setData(res));
    }
  }, [id]);

  if (!data) return <p className="p-6 text-gray-600">Loading...</p>;

  if (data.error) {
    return (
      <div className="p-6">
        <p className="text-red-600">{data.error}</p>
        <Link href="/proposal/list" className="text-blue-600 hover:underline mt-2 inline-block">
          Back to proposals
        </Link>
      </div>
    );
  }

  const { proposal, products, attachments } = data as {
    proposal: ProposalDetails;
    products: any[];
    attachments: any[];
  };

  /** Plain URL for downloads / new tab (full browser PDF UI). */
  const pdfUrl = `/api/proposal/pdf/${proposal.proposal_id}`;
  /**
   * Chrome/Edge PDF viewer: #navpanes=0 hides the thumbnail sidebar (and the warning icon
   * that often appears at the bottom of that panel). #toolbar=0 hides the embedded toolbar.
   * Other browsers may ignore fragments; preview still works.
   */
  const pdfPreviewSrc = `${pdfUrl}#navpanes=0&toolbar=0`;
  const listHref = fromApproval ? "/proposal/approval" : "/proposal/list";
  const listLabel = fromApproval ? "CEO approval" : "All proposals";

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 pb-10">
      <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-6">
        <nav className="flex items-center flex-wrap gap-2 text-sm text-gray-600 dark:text-gray-400">
          <Link href={listHref} className="text-blue-600 hover:text-blue-800 dark:text-blue-400">
            {listLabel}
          </Link>
          <span className="text-gray-400">/</span>
          <span className="text-gray-900 dark:text-gray-100 font-medium truncate">
            {proposal.proposal_num}
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-xl md:text-2xl font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <FileText className="w-6 h-6 shrink-0 text-[#4a6fa5]" />
              Proposal {proposal.proposal_num}
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {proposal.organization_company_name || proposal.proposal_organization_name || "—"}
              {proposal.enquiry_name ? ` · ${proposal.enquiry_name}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 items-center text-xs">
              <span className="px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-800 text-gray-800 dark:text-gray-200 capitalize">
                {String(proposal.proposal_status || "").replace(/_/g, " ")}
              </span>
              <span className="text-gray-500">Grand total {fmtMoney(proposal.proposal_grand_total)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={listHref}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <ArrowLeft size={16} />
              Back
            </Link>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#4a6fa5] text-white text-sm hover:bg-[#3d5d8a]"
            >
              <ExternalLink size={16} />
              Open PDF
            </a>
          </div>
        </div>

        <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 bg-[#f8f9fb] dark:bg-gray-900/80">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
              Quotation (same layout as customer PDF)
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Preview hides the browser PDF side panel and toolbar. Use Open PDF for thumbnails, download, and print.
            </p>
          </div>
          <div className="relative w-full bg-gray-100 dark:bg-gray-800" style={{ minHeight: "72vh" }}>
            {!pdfError ? (
              <iframe
                title="Proposal quotation PDF"
                src={pdfPreviewSrc}
                className="w-full border-0"
                style={{ minHeight: "72vh", height: "72vh" }}
                onError={() => setPdfError(true)}
              />
            ) : (
              <div className="p-8 text-center text-gray-600">
                <p className="mb-2">Could not load PDF preview.</p>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                  Open PDF in a new tab
                </a>
              </div>
            )}
          </div>
        </section>

        <section className="grid md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 shadow-sm space-y-3">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-2">
              <Hash className="w-4 h-4" />
              Reference & contacts
            </h3>
            <DetailBlock label="Enquiry number" value={proposal.enquiry_number || undefined} />
            <DetailBlock label="Enquiry name" value={proposal.enquiry_name || undefined} />
            <DetailBlock label="Organization on proposal" value={proposal.proposal_organization_name || undefined} />
            <DetailBlock label="Contact name" value={proposal.proposal_contact_name || undefined} />
            <div className="flex items-start gap-2 text-sm">
              <Mail className="w-4 h-4 mt-0.5 text-gray-400 shrink-0" />
              <div>
                <span className="text-gray-500 font-medium">Customer email: </span>
                <span className="text-gray-900">{proposal.customer_mail_id || "—"}</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-sm">
              <Phone className="w-4 h-4 mt-0.5 text-gray-400 shrink-0" />
              <div>
                <span className="text-gray-500 font-medium">Customer phone: </span>
                <span className="text-gray-900">{proposal.customer_contact_number || "—"}</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-sm">
              <Building2 className="w-4 h-4 mt-0.5 text-gray-400 shrink-0" />
              <div>
                <span className="text-gray-500 font-medium">Branch: </span>
                <span className="text-gray-900">
                  {[proposal.branch_short_name, proposal.branch_city].filter(Boolean).join(" · ") || "—"}
                  {proposal.branch_phone ? ` · ${proposal.branch_phone}` : ""}
                  {proposal.branch_email ? ` · ${proposal.branch_email}` : ""}
                </span>
              </div>
            </div>
            <DetailBlock label="Proposal date" value={fmtDate(proposal.proposal_date)} />
            <DetailBlock label="Valid until" value={fmtDate(proposal.proposal_validity_date)} />
            {proposal.proposal_sent_at && (
              <DetailBlock label="Sent to customer at" value={fmtDate(proposal.proposal_sent_at)} />
            )}
          </div>

          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 shadow-sm space-y-3">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 border-b border-gray-100 dark:border-gray-800 pb-2">
              Amounts
            </h3>
            <div className="text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span>{fmtMoney(proposal.proposal_subtotal ?? proposal.proposal_total_value)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Tax</span>
                <span>{fmtMoney(proposal.proposal_tax_amount)}</span>
              </div>
              <div className="flex justify-between font-semibold pt-2 border-t border-gray-100 dark:border-gray-800">
                <span>Grand total</span>
                <span>{fmtMoney(proposal.proposal_grand_total)}</span>
              </div>
            </div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide pt-2">Internal / extra fields</h4>
            <DetailBlock label="Remarks" value={proposal.proposal_remarks || undefined} />
            <DetailBlock label="Validity of quotation (text)" value={proposal.proposal_validity_of_quotation || undefined} />
            <DetailBlock label="Delivery" value={proposal.proposal_delivery_terms || undefined} />
            <DetailBlock label="Payment terms" value={proposal.proposal_payment_terms || undefined} />
            <DetailBlock label="Installation" value={proposal.proposal_installation || undefined} />
            <DetailBlock label="Warranty" value={proposal.proposal_warranty || undefined} />
            <DetailBlock label="Rights" value={proposal.proposal_rights || undefined} />
            <DetailBlock label="Licensing" value={proposal.proposal_licensing || undefined} />
            <DetailBlock label="Techfluent support" value={proposal.proposal_techfluent_support || undefined} />
            <DetailBlock label="Cancellation policy" value={proposal.proposal_cancellation_policy || undefined} />
            <DetailBlock label="Order cancellation" value={proposal.proposal_order_cancellation || undefined} />
            <DetailBlock label="Payment mode" value={proposal.proposal_payment_mode || undefined} />
          </div>
        </section>

        <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Line items (detail)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
              <thead className="bg-[#4a6fa5] text-white">
                <tr>
                  <th className="text-left p-2 font-medium">#</th>
                  <th className="text-left p-2 font-medium min-w-[200px]">Product & notes</th>
                  <th className="text-center p-2 font-medium">Qty</th>
                  <th className="text-right p-2 font-medium">Unit</th>
                  <th className="text-center p-2 font-medium">GST %</th>
                  <th className="text-right p-2 font-medium">Line total</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p, i) => (
                  <tr key={p.proposal_product_id ?? i} className="border-t border-gray-200 dark:border-gray-700 align-top">
                    <td className="p-2 text-gray-600">{i + 1}</td>
                    <td className="p-2">
                      <div className="font-medium text-gray-900 dark:text-gray-100">{p.product_name}</div>
                      {p.product_description ? (
                        <div className="text-xs text-gray-600 dark:text-gray-400 mt-1 whitespace-pre-wrap">{p.product_description}</div>
                      ) : null}
                      {p.proposal_extra_information ? (
                        <div className="text-xs text-amber-800 dark:text-amber-200 mt-1 whitespace-pre-wrap">{p.proposal_extra_information}</div>
                      ) : null}
                    </td>
                    <td className="p-2 text-center">
                      {p.proposal_product_qty}
                      {p.product_uom ? ` ${p.product_uom}` : ""}
                    </td>
                    <td className="p-2 text-right">{fmtMoney(p.proposal_unit_price)}</td>
                    <td className="p-2 text-center">{p.proposal_gst_rate != null ? `${p.proposal_gst_rate}%` : "—"}</td>
                    <td className="p-2 text-right font-medium">{fmtMoney(p.proposal_total_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
            <Paperclip className="w-4 h-4" />
            Attachments
          </h3>
          {attachments.length > 0 ? (
            <ul className="space-y-2 text-sm">
              {attachments.map((a, i) => (
                <li key={i}>
                  <a
                    href={a.proposal_file_path}
                    className="text-blue-600 hover:underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {a.proposal_file_name}
                  </a>{" "}
                  <span className="text-gray-500">({a.proposal_file_type})</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">No attachments.</p>
          )}
        </section>
      </div>
    </div>
  );
}
