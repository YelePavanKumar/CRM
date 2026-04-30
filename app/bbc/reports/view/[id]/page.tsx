// app/bbc/reports/view/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useEmployeeSession } from '../../../../hooks/useEmployeeSession';
import { ArrowLeft, Calendar, DollarSign, Building2, User, FileText, CheckCircle, Clock, CreditCard, Receipt } from 'lucide-react';
import Link from 'next/link';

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
  invoice_status: string;
  invoice_notes: string | null;
  customerorder_id: number | null;
  customer_name: string;
  customer_short_name: string | null;
  customer_contact_person: string | null;
  customer_mail_id: string | null;
  customer_contact_number: string | null;
  customer_gst_num: string | null;
  organization_name: string | null;
  created_by_name: string | null;
  customerorder_num: string | null;
  customerorder_date: string | null;
}

export default function BBCPaymentViewPage() {
  const router = useRouter();
  const params = useParams();
  const paymentId = params.id as string;
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [loading, setLoading] = useState(true);
  const [payment, setPayment] = useState<BBCPayment | null>(null);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (sessionLoading) return;

    if (!employee) {
      router.replace('/login');
      return;
    }

    if (paymentId) {
      fetchPaymentData();
    }
  }, [employee, sessionLoading, router, paymentId]);

  const fetchPaymentData = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/bbc/view/${paymentId}`);
      const result = await response.json();

      if (result.success && result.payment) {
        setPayment(result.payment);
      } else {
        setError(result.error || 'Payment not found');
      }
    } catch (err: any) {
      console.error('Error fetching BBC payment:', err);
      setError('Failed to load payment details');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatCurrency = (amount: number | null) => {
    if (amount === null || amount === undefined) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getPaymentMethodLabel = (method: string) => {
    const methods: Record<string, string> = {
      online: 'Online',
      cheque: 'Cheque',
      rtgs: 'RTGS',
      neft: 'NEFT',
      dd: 'DD',
    };
    return methods[method] || method;
  };

  if (sessionLoading || loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading payment details...</p>
        </div>
      </div>
    );
  }

  if (error || !payment) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="bg-red-50 border border-red-200 rounded-lg p-8 max-w-md text-center">
          <div className="text-red-600 text-5xl mb-4">⚠️</div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Error</h2>
          <p className="text-red-600 mb-6">{error || 'Payment not found'}</p>
          <button
            onClick={() => router.push('/bbc/reports')}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
          >
            Back to Reports
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">BBC Payment Details</h1>
            <p className="text-sm text-gray-600 mt-1">Payment ID: {payment.bbc_payment_id}</p>
          </div>
          {payment.invoice_id && (
            <Link
              href={`/invoice/view/${payment.invoice_id}`}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm"
            >
              <FileText className="w-4 h-4" />
              View Invoice
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Information */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Receipt className="w-5 h-5 text-blue-600" />
            Payment Information
          </h2>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Payment Date</label>
                <div className="mt-1 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span className="text-sm font-medium text-gray-900">{formatDate(payment.bbc_payment_date)}</span>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Payment Method</label>
                <div className="mt-1 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-gray-400" />
                  <span className="text-sm font-medium text-gray-900">{getPaymentMethodLabel(payment.bbc_payment_method)}</span>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Payment Amount</label>
                <div className="mt-1 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-green-600" />
                  <span className="text-lg font-bold text-green-700">{formatCurrency(payment.bbc_payment_amount)}</span>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Total Amount</label>
                <div className="mt-1 text-sm font-medium text-gray-900">
                  {formatCurrency(payment.bbc_total_amount || payment.invoice_grand_total)}
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Already Paid</label>
                <div className="mt-1 text-sm font-medium text-gray-900">
                  {formatCurrency(payment.bbc_already_paid_amount || 0)}
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Pending Amount</label>
                <div className="mt-1 text-sm font-semibold text-orange-600">
                  {formatCurrency(payment.bbc_pending_amount || 0)}
                </div>
              </div>
            </div>

            {/* Payment Method Specific Details */}
            {(payment.bbc_transaction_id || payment.bbc_reference_number || payment.bbc_cheque_number || payment.bbc_dd_number) && (
              <div className="pt-4 border-t">
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Payment Reference Details</h3>
                <div className="space-y-2">
                  {payment.bbc_transaction_id && (
                    <div>
                      <label className="text-xs font-medium text-gray-500">Transaction ID</label>
                      <div className="text-sm text-gray-900">{payment.bbc_transaction_id}</div>
                    </div>
                  )}
                  {payment.bbc_reference_number && (
                    <div>
                      <label className="text-xs font-medium text-gray-500">Reference Number</label>
                      <div className="text-sm text-gray-900">{payment.bbc_reference_number}</div>
                    </div>
                  )}
                  {payment.bbc_cheque_number && (
                    <div>
                      <label className="text-xs font-medium text-gray-500">Cheque Number</label>
                      <div className="text-sm text-gray-900">{payment.bbc_cheque_number}</div>
                      {payment.bbc_cheque_date && (
                        <div className="text-xs text-gray-500">Date: {formatDate(payment.bbc_cheque_date)}</div>
                      )}
                    </div>
                  )}
                  {payment.bbc_dd_number && (
                    <div>
                      <label className="text-xs font-medium text-gray-500">DD Number</label>
                      <div className="text-sm text-gray-900">{payment.bbc_dd_number}</div>
                      {payment.bbc_dd_date && (
                        <div className="text-xs text-gray-500">Date: {formatDate(payment.bbc_dd_date)}</div>
                      )}
                    </div>
                  )}
                  {payment.bbc_bank_name && (
                    <div>
                      <label className="text-xs font-medium text-gray-500">Bank Name</label>
                      <div className="text-sm text-gray-900">{payment.bbc_bank_name}</div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {payment.bbc_payment_notes && (
              <div className="pt-4 border-t">
                <label className="text-xs font-medium text-gray-500 uppercase">Notes</label>
                <div className="mt-1 text-sm text-gray-700 bg-gray-50 p-3 rounded">{payment.bbc_payment_notes}</div>
              </div>
            )}
          </div>
        </div>

        {/* Invoice & Customer Information */}
        <div className="space-y-6">
          {/* Invoice Information */}
          <div className="bg-white rounded-lg border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-purple-600" />
              Invoice Information
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Invoice Number</label>
                <div className="mt-1">
                  <Link
                    href={`/invoice/view/${payment.invoice_id}`}
                    className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                  >
                    {payment.invoice_num}
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Invoice Date</label>
                  <div className="mt-1 text-sm text-gray-900">{formatDate(payment.invoice_date)}</div>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Due Date</label>
                  <div className="mt-1 text-sm text-gray-900">{formatDate(payment.invoice_due_date)}</div>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Invoice Amount</label>
                  <div className="mt-1 text-sm font-semibold text-gray-900">{formatCurrency(payment.invoice_grand_total)}</div>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Status</label>
                  <div className="mt-1">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-blue-50 border border-blue-200 text-blue-700">
                      {payment.invoice_status}
                    </span>
                  </div>
                </div>
              </div>
              {payment.customerorder_num && (
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Customer Order</label>
                  <div className="mt-1">
                    <Link
                      href={`/customerorder/view/${payment.customerorder_id}`}
                      className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline"
                    >
                      {payment.customerorder_num}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Customer Information */}
          <div className="bg-white rounded-lg border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-green-600" />
              Customer Information
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Customer Name</label>
                <div className="mt-1 text-sm font-medium text-gray-900">{payment.customer_name}</div>
                {payment.customer_short_name && (
                  <div className="text-xs text-gray-500">{payment.customer_short_name}</div>
                )}
              </div>
              {payment.customer_contact_person && (
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Contact Person</label>
                  <div className="mt-1 flex items-center gap-2">
                    <User className="w-4 h-4 text-gray-400" />
                    <span className="text-sm text-gray-900">{payment.customer_contact_person}</span>
                  </div>
                </div>
              )}
              {payment.customer_contact_number && (
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Contact Number</label>
                  <div className="mt-1 text-sm text-gray-900">{payment.customer_contact_number}</div>
                </div>
              )}
              {payment.customer_mail_id && (
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Email</label>
                  <div className="mt-1 text-sm text-gray-900">{payment.customer_mail_id}</div>
                </div>
              )}
              {payment.customer_gst_num && (
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">GST Number</label>
                  <div className="mt-1 text-sm text-gray-900">{payment.customer_gst_num}</div>
                </div>
              )}
              {payment.organization_name && (
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Organization</label>
                  <div className="mt-1 text-sm text-gray-900">{payment.organization_name}</div>
                </div>
              )}
            </div>
          </div>

          {/* Audit Information */}
          <div className="bg-white rounded-lg border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Audit Information</h2>
            <div className="space-y-2">
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Created By</label>
                <div className="mt-1 text-sm text-gray-900">{payment.created_by_name || 'N/A'}</div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase">Created On</label>
                <div className="mt-1 text-sm text-gray-900">{formatDate(payment.bbc_payment_created_on)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
