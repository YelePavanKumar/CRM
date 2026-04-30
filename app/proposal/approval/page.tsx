'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';
import { ChevronRight, CheckCircle, XCircle, Loader2 } from 'lucide-react';

interface PendingRow {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  proposal_grand_total: string | number;
  enquiry_number: string;
  customer_name: string;
  creator_name: string;
}

export default function ProposalCeoApprovalPage() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [rows, setRows] = useState<PendingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<number | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectComments, setRejectComments] = useState('');
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);

  const isCeoUser =
    (employee?.employee_designation || '').toLowerCase().trim() === 'ceo' ||
    (employee?.employee_short_name || '').toLowerCase().trim() === 'sham';

  useEffect(() => {
    if (sessionLoading) return;
    if (!employee) {
      router.push('/login');
      return;
    }
    if (!isCeoUser) {
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/proposal/approval', { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Failed to load');
          setRows([]);
          return;
        }
        setRows(data.data || []);
      } catch {
        setError('Failed to load proposals');
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [employee, sessionLoading, router, isCeoUser]);

  const approve = async (proposalId: number) => {
    setActionId(proposalId);
    try {
      const res = await fetch('/api/proposal/approval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposal_id: proposalId, action: 'approve' }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Approval failed');
        return;
      }
      setRows((prev) => prev.filter((r) => r.proposal_id !== proposalId));
      alert(data.message || 'Approved');
    } finally {
      setActionId(null);
    }
  };

  const openReject = (proposalId: number) => {
    setRejectTargetId(proposalId);
    setRejectComments('');
    setRejectOpen(true);
  };

  const confirmReject = async () => {
    if (!rejectTargetId) return;
    const c = rejectComments.trim();
    if (!c) {
      alert('Please enter comments for rejection.');
      return;
    }
    setActionId(rejectTargetId);
    try {
      const res = await fetch('/api/proposal/approval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposal_id: rejectTargetId,
          action: 'reject',
          comments: c,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Rejection failed');
        return;
      }
      setRows((prev) => prev.filter((r) => r.proposal_id !== rejectTargetId));
      setRejectOpen(false);
      setRejectTargetId(null);
      alert(data.message || 'Rejected');
    } finally {
      setActionId(null);
    }
  };

  const fmtMoney = (v: string | number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(
      Number(v) || 0
    );

  if (sessionLoading || (loading && isCeoUser)) {
    return (
      <div className="flex justify-center items-center min-h-[40vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!isCeoUser) {
    return (
      <div className="max-w-lg mx-auto mt-12 p-6 bg-amber-50 border border-amber-200 rounded-lg">
        <h1 className="text-lg font-semibold text-amber-900 mb-2">Access restricted</h1>
        <p className="text-sm text-amber-800">
          Only the CEO (Sham) can access proposal CEO approval.
        </p>
        <Link href="/" className="inline-block mt-4 text-blue-600 hover:underline text-sm">
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4">
      <nav className="flex items-center gap-2 text-sm text-gray-600 mb-4">
        <Link href="/proposal/list" className="text-blue-600 hover:underline">
          Proposals
        </Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900 font-medium">CEO approval</span>
      </nav>

      <h1 className="text-xl font-bold text-gray-900 mb-2">Proposals pending CEO approval</h1>
      <p className="text-sm text-gray-600 mb-6">
        Approve proposals so the team can email them to customers. Reject to send comments back to the creator.
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-800 text-sm">{error}</div>
      )}

      <div className="bg-white border rounded-lg overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left py-3 px-3 font-medium text-gray-700">Proposal</th>
              <th className="text-left py-3 px-3 font-medium text-gray-700 hidden md:table-cell">Organization</th>
              <th className="text-right py-3 px-3 font-medium text-gray-700">Total</th>
              <th className="text-left py-3 px-3 font-medium text-gray-700 hidden lg:table-cell">Created by</th>
              <th className="text-center py-3 px-3 font-medium text-gray-700 w-40">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && !loading ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-gray-500">
                  No proposals waiting for approval.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.proposal_id} className="border-t hover:bg-gray-50">
                  <td className="py-3 px-3">
                    <div className="font-medium text-gray-900">{r.proposal_num}</div>
                    <div className="text-xs text-gray-500">Enquiry: {r.enquiry_number || '—'}</div>
                    <button
                      type="button"
                      className="text-xs text-blue-600 hover:underline mt-1"
                      onClick={() => router.push(`/proposal/view/${r.proposal_id}?from=approval`)}
                    >
                      View
                    </button>
                  </td>
                  <td className="py-3 px-3 hidden md:table-cell">
                    <div className="text-gray-900">{r.proposal_organization_name || r.customer_name || '—'}</div>
                    {r.proposal_contact_name && (
                      <div className="text-xs text-gray-500">{r.proposal_contact_name}</div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">{fmtMoney(r.proposal_grand_total)}</td>
                  <td className="py-3 px-3 hidden lg:table-cell text-gray-700">{r.creator_name || '—'}</td>
                  <td className="py-3 px-3">
                    <div className="flex flex-wrap gap-2 justify-center">
                      <button
                        type="button"
                        disabled={actionId === r.proposal_id}
                        onClick={() => approve(r.proposal_id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-green-600 text-white text-xs hover:bg-green-700 disabled:opacity-50"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={actionId === r.proposal_id}
                        onClick={() => openReject(r.proposal_id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-600 text-white text-xs hover:bg-red-700 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {rejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-4">
            <h2 className="font-semibold text-gray-900 mb-2">Reject proposal</h2>
            <p className="text-xs text-gray-600 mb-2">Comments will be emailed to the creator.</p>
            <textarea
              className="w-full border rounded p-2 text-sm min-h-[100px]"
              value={rejectComments}
              onChange={(e) => setRejectComments(e.target.value)}
              placeholder="Reason for rejection..."
            />
            <div className="flex justify-end gap-2 mt-3">
              <button
                type="button"
                className="px-3 py-1.5 text-sm border rounded hover:bg-gray-50"
                onClick={() => setRejectOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                onClick={confirmReject}
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
