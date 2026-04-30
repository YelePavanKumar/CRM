//app/enquiry/update-status/[enquiryId]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';

type Comment = {
  comment_text: string;
  commented_on: string;
  commented_by_name: string;
};

type Enquiry = {
  enquiryId: number;
  enquiryNumber: string;
  enquiryName: string;
  contactName: string;
  customerName: string;
  organizationName: string;
  salesStage: string;
  branchName?: string;
  fsnStatus?: string;
  comments?: Comment[];
};

const salesStages = [
  'Prospecting',
  'Qualification',
  'Needs Analysis',
  'Proposal or Price Quote',
  'Revised Quote',
  'Sales Order(Client Purchase)',
  'Invoice',
  'Payment Due',
  'Closed Won',
  'Closed Lost',
  'Order Expected',
  'Order Received'
];

export default function UpdateStatusPage() {
  const { employee, loading: sessionLoading, requireAuth } = useEmployeeSession();
  const params = useParams();
  const enquiryId = params?.enquiryId as string;
  const router = useRouter();
  const [enquiry, setEnquiry] = useState<Enquiry | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    salesStage: '',
    comment: '',
  });

  useEffect(() => {
    if (!sessionLoading && !requireAuth()) {
      return;
    }

    const fetchEnquiry = async () => {
      try {
        // First, get from my assignments to verify it's assigned to the logged-in employee
        const res = await fetch('/api/enquiry/my-assignments', { cache: 'no-store' });
        if (!res.ok) {
          if (res.status === 401) {
            router.push('/login');
            return;
          }
          throw new Error('Failed to fetch enquiries');
        }

        const enquiries = await res.json();
        
        // Try multiple comparison methods to handle type mismatches
        const enquiryIdNum = parseInt(enquiryId, 10);
        const foundEnquiry = enquiries.find((e: any) => {
          // Handle both number and string comparisons
          const eId = typeof e.enquiryId === 'number' ? e.enquiryId : parseInt(e.enquiryId, 10);
          return eId === enquiryIdNum || String(e.enquiryId) === String(enquiryId);
        });

        if (!foundEnquiry) {
          setError('Enquiry not found or not assigned to you');
          setLoading(false);
          return;
        }

        // Fetch comments for this enquiry
        let comments: Comment[] = [];
        try {
          const commentsRes = await fetch(`/api/enquiry/view/${enquiryId}`);
          if (commentsRes.ok) {
            const enquiryData = await commentsRes.json();
            comments = enquiryData.comments || [];
          }
        } catch (error) {
          console.error('Failed to fetch comments:', error);
        }

        // Fetch FSN status for this enquiry
        let fsnStatus: string = 'not created';
        try {
          const fsnRes = await fetch(`/api/fsn/enquiry-status/${enquiryId}`);
          if (fsnRes.ok) {
            const fsnData = await fsnRes.json();
            fsnStatus = fsnData.fsnStatus || 'not created';
          }
        } catch (error) {
          console.error('Failed to fetch FSN status:', error);
          fsnStatus = 'not created';
        }

        setEnquiry({
          enquiryId: foundEnquiry.enquiryId,
          enquiryNumber: foundEnquiry.enquiryNumber,
          enquiryName: foundEnquiry.enquiryName,
          contactName: foundEnquiry.contactName,
          customerName: foundEnquiry.customerName,
          organizationName: foundEnquiry.organizationName,
          salesStage: foundEnquiry.salesStage || '',
          branchName: foundEnquiry.branchName || '',
          fsnStatus: fsnStatus,
          comments: comments,
        });

        setFormData({
          salesStage: foundEnquiry.salesStage || '',
          comment: '',
        });
      } catch (error) {
        console.error('Failed to fetch enquiry:', error);
        setError('Failed to load enquiry details');
      } finally {
        setLoading(false);
      }
    };

    if (!sessionLoading && enquiryId) {
      fetchEnquiry();
    }
  }, [sessionLoading, requireAuth, enquiryId, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess(false);

    try {
      const res = await fetch(`/api/enquiry/update-status/${enquiryId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          salesStage: formData.salesStage,
          comment: formData.comment,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to update status');
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/enquiry/my-assignments');
      }, 1500);
    } catch (error: any) {
      setError(error.message || 'An error occurred');
    } finally {
      setSaving(false);
    }
  };

  if (sessionLoading || loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
          <p className="text-gray-600 text-xs">Loading...</p>
        </div>
      </div>
    );
  }

  if (error && !enquiry) {
    return (
      <div className="mt-2">
        <div className="mb-2 ml-4">
          <Link href="/enquiry/my-assignments" className="text-blue-600 hover:underline text-xs">
            ← Back to Assigned Enquiries
          </Link>
        </div>
        <div className="max-w-3xl mx-auto p-4 mt-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
            <h2 className="text-sm font-semibold text-red-800 mb-2">Error</h2>
            <p className="text-red-600 mb-3 text-xs">{error}</p>
            <Link
              href="/enquiry/my-assignments"
              className="bg-blue-600 text-white px-4 py-1.5 rounded hover:bg-blue-700 transition-colors inline-block text-xs"
            >
              Back to Assigned Enquiries
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen px-4 sm:px-6 overflow-x-hidden pb-24 sm:pb-16">
      <div className="mb-4 sm:mb-6">
        <div className="text-xs sm:text-sm">
        <Link href="/enquiry/my-assignments" className="text-blue-600 hover:underline">
            Assigned Enquiries
          </Link>
          
          
          <span className="mx-1 sm:mx-2 text-gray-500">→</span>
          <span className="text-gray-700">Update Status</span>
        </div>
      </div>

      <div className="w-full">
        {/* Success and Error Messages - on top of heading */}
        {success && (
          <div className="mb-4 bg-green-50 border border-green-200 rounded-lg p-3">
            <p className="text-green-800 text-xs">Status updated successfully! Redirecting...</p>
          </div>
        )}

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-3">
            <p className="text-red-800 text-xs">{error}</p>
          </div>
        )}

        <h1 className="text-base sm:text-lg font-bold mb-3 sm:mb-4">Update Sales Stage</h1>

                    {enquiry && (
              <>
                <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-gray-50 rounded-lg">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs">
                    <div>
                      <span className="font-medium text-xs">Enquiry Number:</span>
                      <span className="ml-2 text-xs">{enquiry.enquiryNumber}</span>
                    </div>
                    <div>
                      <span className="font-medium text-xs">Enquiry Name:</span>
                      <span className="ml-2 text-xs">{enquiry.enquiryName}</span>
                    </div>
                    <div>
                      <span className="font-medium text-xs">Customer:</span>
                      <span className="ml-2 text-xs">{enquiry.customerName}</span>
                    </div>
                    <div>
                      <span className="font-medium text-xs">Contact Person:</span>
                      <span className="ml-2 text-xs">{enquiry.contactName || '—'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-xs">Organization:</span>
                      <span className="ml-2 text-xs">{enquiry.organizationName}</span>
                    </div>
                    <div>
                      <span className="font-medium text-xs">Branch:</span>
                      <span className="ml-2 text-xs">{enquiry.branchName || '—'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-xs">FSN Status:</span>
                      <span className={`ml-2 px-2 py-1 rounded text-xs font-semibold ${
                        enquiry.fsnStatus === 'not created' 
                          ? 'bg-gray-100 text-gray-800' 
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {enquiry.fsnStatus || 'not created'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Comments Section */}
                {enquiry.comments && enquiry.comments.length > 0 && (
                  <div className="mb-6 p-4 bg-white border border-gray-200 rounded-lg">
                    <h3 className="font-semibold text-gray-900 mb-3 text-xs">Comments</h3>
                    <div className="space-y-3 max-h-60 overflow-y-auto">
                      {enquiry.comments.map((comment, index) => (
                        <div key={index} className="border-l-4 border-blue-500 pl-3 py-2 bg-blue-50 rounded-r text-xs">
                          <p className="text-gray-800 mb-1 text-xs">{comment.comment_text}</p>
                          <p className="text-[10px] text-gray-600">
                            — {comment.commented_by_name} on {new Date(comment.commented_on).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Sales Stage <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.salesStage}
                onChange={(e) => setFormData({ ...formData, salesStage: e.target.value })}
                className="w-full border border-gray-300 rounded-md p-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              >
                <option value="">-- Select Sales Stage --</option>
                {salesStages.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Add Comment</label>
              <textarea
                value={formData.comment}
                onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
                className="w-full border border-gray-300 rounded-md p-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                rows={4}
                placeholder="Enter your comment..."
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-3 pb-4 mb-8 sm:mb-12">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed text-xs"
            >
              {saving ? 'Updating...' : 'Update Status'}
            </button>
            <Link
              href="/enquiry/my-assignments"
              className="w-full sm:w-auto bg-gray-300 text-gray-700 px-3 sm:px-4 py-2 rounded hover:bg-gray-400 transition-colors text-center text-xs inline-block"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
