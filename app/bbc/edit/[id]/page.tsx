// app/bbc/edit/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';
import { 
  Building2, 
  FileText, 
  DollarSign, 
  Calendar, 
  CheckCircle, 
  AlertCircle,
  Loader2,
  ArrowLeft,
  CreditCard,
  Receipt
} from 'lucide-react';

type PaymentMethod = 'online' | 'cheque' | 'rtgs' | 'neft' | 'dd' | '';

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
  invoice_num: string;
  invoice_date: string;
  invoice_due_date: string;
  invoice_grand_total: number;
  invoice_status: string;
  customer_name: string;
  customer_short_name: string | null;
}

export default function BBCEditPage() {
  const router = useRouter();
  const params = useParams();
  const paymentId = params.id as string;
  const { employee, loading: sessionLoading } = useEmployeeSession();
  
  const [payment, setPayment] = useState<BBCPayment | null>(null);
  const [allTransactions, setAllTransactions] = useState<BBCPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  
  // Payment form state
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  
  // Payment method specific fields
  const [transactionId, setTransactionId] = useState<string>('');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [chequeNumber, setChequeNumber] = useState<string>('');
  const [ddNumber, setDdNumber] = useState<string>('');
  const [bankName, setBankName] = useState<string>('');
  const [chequeDate, setChequeDate] = useState<string>('');
  const [ddDate, setDdDate] = useState<string>('');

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
        const p = result.payment;
        setPayment(p);
        
        // Pre-populate form fields
        setPaymentAmount(p.bbc_payment_amount.toString());
        setPaymentDate(p.bbc_payment_date ? p.bbc_payment_date.split('T')[0] : '');
        setPaymentMethod((p.bbc_payment_method || '') as PaymentMethod);
        setPaymentNotes(p.bbc_payment_notes || '');
        setTransactionId(p.bbc_transaction_id || '');
        setReferenceNumber(p.bbc_reference_number || '');
        setChequeNumber(p.bbc_cheque_number || '');
        setDdNumber(p.bbc_dd_number || '');
        setBankName(p.bbc_bank_name || '');
        setChequeDate(p.bbc_cheque_date ? p.bbc_cheque_date.split('T')[0] : '');
        setDdDate(p.bbc_dd_date ? p.bbc_dd_date.split('T')[0] : '');
        
        // Fetch all transactions for this invoice
        fetchAllTransactions(p.invoice_id);
      } else {
        setErrorMessage(result.error || 'Payment not found');
      }
    } catch (err: any) {
      console.error('Error fetching payment:', err);
      setErrorMessage('Failed to load payment details');
    } finally {
      setLoading(false);
    }
  };

  const fetchAllTransactions = async (invoiceId: number) => {
    try {
      setLoadingTransactions(true);
      // Fetch all transactions for the same invoice
      const response = await fetch('/api/bbc/list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId: invoiceId.toString() }),
      });
      const result = await response.json();
      if (result.success && Array.isArray(result.data)) {
        // Sort transactions by payment date (newest first)
        const sorted = result.data.sort((a: BBCPayment, b: BBCPayment) => {
          const dateA = new Date(a.bbc_payment_date).getTime();
          const dateB = new Date(b.bbc_payment_date).getTime();
          return dateB - dateA; // Descending order (newest first)
        });
        setAllTransactions(sorted);
      } else {
        setAllTransactions([]);
      }
    } catch (err) {
      console.error('Error fetching transactions:', err);
      setAllTransactions([]);
    } finally {
      setLoadingTransactions(false);
    }
  };

  const resetPaymentFields = () => {
    // Only reset method-specific fields when method changes
    setTransactionId('');
    setReferenceNumber('');
    setChequeNumber('');
    setDdNumber('');
    setBankName('');
    setChequeDate('');
    setDdDate('');
  };

  const handlePaymentMethodChange = (method: PaymentMethod) => {
    setPaymentMethod(method);
    resetPaymentFields();
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!payment) {
      setErrorMessage('Payment data not loaded');
      return;
    }

    if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
      setErrorMessage('Please enter a valid payment amount');
      return;
    }

    if (!paymentMethod) {
      setErrorMessage('Please select a payment method');
      return;
    }

    const amount = parseFloat(paymentAmount);
    const invoiceTotal = payment.invoice_grand_total;
    const otherPaymentsTotal = (payment.bbc_already_paid_amount || 0) - payment.bbc_payment_amount;
    const maxAllowed = invoiceTotal - otherPaymentsTotal;

    if (amount > maxAllowed) {
      setErrorMessage(`Payment amount cannot exceed ${formatCurrency(maxAllowed)} (Invoice total: ${formatCurrency(invoiceTotal)}, Other payments: ${formatCurrency(otherPaymentsTotal)})`);
      return;
    }

    // Validate payment method specific fields
    if (paymentMethod === 'online' && !transactionId && !referenceNumber) {
      setErrorMessage('Please enter Transaction ID or Reference Number for online payment');
      return;
    }
    if (paymentMethod === 'cheque' && (!chequeNumber || !bankName || !chequeDate)) {
      setErrorMessage('Please fill all required fields for cheque payment');
      return;
    }
    if (paymentMethod === 'rtgs' && (!referenceNumber || !bankName)) {
      setErrorMessage('Please fill all required fields for RTGS payment');
      return;
    }
    if (paymentMethod === 'neft' && (!referenceNumber || !bankName)) {
      setErrorMessage('Please fill all required fields for NEFT payment');
      return;
    }
    if (paymentMethod === 'dd' && (!ddNumber || !bankName || !ddDate)) {
      setErrorMessage('Please fill all required fields for DD payment');
      return;
    }

    setSubmitting(true);
    try {
      const paymentData: any = {
        payment_amount: amount,
        payment_date: paymentDate,
        payment_method: paymentMethod,
        payment_notes: paymentNotes,
      };

      // Add payment method specific fields
      if (paymentMethod === 'online') {
        paymentData.transaction_id = transactionId;
        paymentData.reference_number = referenceNumber;
      } else if (paymentMethod === 'cheque') {
        paymentData.cheque_number = chequeNumber;
        paymentData.bank_name = bankName;
        paymentData.cheque_date = chequeDate;
      } else if (paymentMethod === 'rtgs') {
        paymentData.reference_number = referenceNumber;
        paymentData.bank_name = bankName;
      } else if (paymentMethod === 'neft') {
        paymentData.reference_number = referenceNumber;
        paymentData.bank_name = bankName;
      } else if (paymentMethod === 'dd') {
        paymentData.dd_number = ddNumber;
        paymentData.bank_name = bankName;
        paymentData.dd_date = ddDate;
      }

      const response = await fetch(`/api/bbc/payment/${paymentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(paymentData),
      });

      const result = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          setErrorMessage('Session expired. Please log in again.');
          setTimeout(() => {
            router.replace('/login');
          }, 2000);
        } else {
          setErrorMessage(result.error || `Failed to update payment (${response.status})`);
        }
        return;
      }

      if (result.success) {
        setSuccessMessage(`Payment of ${formatCurrency(amount)} updated successfully!`);
        // Refresh transactions after update
        if (payment) {
          await fetchAllTransactions(payment.invoice_id);
        }
        setTimeout(() => {
          router.push('/bbc/list');
        }, 2000);
      } else {
        setErrorMessage(result.error || 'Failed to update payment');
      }
    } catch (error) {
      console.error('Error updating payment:', error);
      setErrorMessage('Failed to update payment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (sessionLoading || loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="bg-red-50 border border-red-200 rounded-lg p-8 max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-800 mb-2">Error</h2>
          <p className="text-red-600 mb-6">{errorMessage || 'Payment not found'}</p>
          <button
            onClick={() => router.push('/bbc/list')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
          >
            Back to List
          </button>
        </div>
      </div>
    );
  }

  const invoiceTotal = payment.invoice_grand_total;
  // Calculate other payments: Total paid (including this payment) minus current payment amount
  // Use total_paid_amount from API if available, otherwise use bbc_already_paid_amount
  const totalPaidIncludingCurrent = (payment as any).total_paid_amount || payment.bbc_already_paid_amount || 0;
  const otherPaymentsTotal = Math.max(0, totalPaidIncludingCurrent - payment.bbc_payment_amount);
  const maxAllowed = invoiceTotal - otherPaymentsTotal;
  const pendingAmount = invoiceTotal - totalPaidIncludingCurrent;

  return (
    <div className="p-4 max-w-6xl mx-auto pb-12 min-h-full">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            title="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Edit BBC Payment</h1>
        </div>
        <p className="text-sm text-gray-600">Update payment details for invoice {payment.invoice_num}</p>
      </div>

      {/* Success/Error Messages */}
      {successMessage && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <p className="text-sm text-green-800">{successMessage}</p>
        </div>
      )}

      {errorMessage && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <p className="text-sm text-red-800">{errorMessage}</p>
        </div>
      )}

      {/* Invoice Summary */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Receipt className="w-5 h-5 text-purple-600" />
          <h2 className="text-lg font-semibold text-gray-900">Invoice Information</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-gray-500">Invoice Number</p>
            <p className="font-semibold text-gray-900">{payment.invoice_num}</p>
          </div>
          <div>
            <p className="text-gray-500">Customer</p>
            <p className="font-medium text-gray-900">{payment.customer_name}</p>
          </div>
          <div>
            <p className="text-gray-500">Invoice Total</p>
            <p className="font-semibold text-gray-900">{formatCurrency(invoiceTotal)}</p>
          </div>
          <div>
            <p className="text-gray-500">Total Paid Amount</p>
            <p className="font-semibold text-green-600">{formatCurrency(totalPaidIncludingCurrent)}</p>
          </div>
          <div>
            <p className="text-gray-500">Pending Amount</p>
            <p className="font-semibold text-orange-600">{formatCurrency(pendingAmount)}</p>
          </div>
        </div>
      </div>

      {/* All Transactions Section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">
              All Payment Transactions
              {payment && (
                <span className="ml-2 text-sm font-normal text-gray-600">
                  (Invoice: {payment.invoice_num})
                </span>
              )}
            </h2>
          </div>
          {allTransactions.length > 0 && (
            <div className="text-sm text-gray-600">
              Total: {allTransactions.length} transaction{allTransactions.length !== 1 ? 's' : ''}
            </div>
          )}
        </div>
        {loadingTransactions ? (
          <div className="flex justify-center py-4">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          </div>
        ) : allTransactions.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-4">No transactions found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b">
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Payment Date</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Method</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Amount</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Reference</th>
                </tr>
              </thead>
              <tbody>
                {allTransactions.map((txn) => (
                  <tr
                    key={txn.bbc_payment_id}
                    className={`border-b hover:bg-gray-50 cursor-pointer transition-colors ${
                      txn.bbc_payment_id === payment.bbc_payment_id 
                        ? 'bg-blue-50 border-l-4 border-l-blue-500' 
                        : 'hover:bg-blue-50'
                    }`}
                    onClick={() => {
                      if (txn.bbc_payment_id !== payment.bbc_payment_id) {
                        router.push(`/bbc/edit/${txn.bbc_payment_id}`);
                      }
                    }}
                  >
                    <td className="px-4 py-2">{formatDate(txn.bbc_payment_date)}</td>
                    <td className="px-4 py-2">
                      <span className="px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                        {(txn.bbc_payment_method || 'N/A').toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-semibold text-green-600">
                      {formatCurrency(txn.bbc_payment_amount)}
                    </td>
                    <td className="px-4 py-2 text-gray-600">
                      {txn.bbc_reference_number || txn.bbc_transaction_id || txn.bbc_cheque_number || txn.bbc_dd_number || 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-semibold">
                  <td colSpan={2} className="px-4 py-2 text-right">Total Paid:</td>
                  <td className="px-4 py-2 text-green-600">
                    {formatCurrency(
                      allTransactions.reduce((sum, txn) => {
                        const amount = Number(txn.bbc_payment_amount) || 0;
                        return sum + amount;
                      }, 0)
                    )}
                  </td>
                  <td className="px-4 py-2"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Payment Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-lg border border-gray-200 p-6 space-y-6">
        {/* Payment Method Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            Payment Method <span className="text-red-500">*</span>
          </label>
          <div className="flex flex-wrap gap-4">
            {[
              { value: 'online', label: 'Online' },
              { value: 'cheque', label: 'Cheque' },
              { value: 'rtgs', label: 'RTGS' },
              { value: 'neft', label: 'NEFT' },
              { value: 'dd', label: 'DD' },
            ].map((method) => (
              <label
                key={method.value}
                onClick={() => handlePaymentMethodChange(method.value as PaymentMethod)}
                className={`flex items-center gap-2 px-4 py-2 cursor-pointer transition-all ${
                  paymentMethod === method.value
                    ? 'text-blue-600'
                    : 'text-gray-700 hover:text-gray-900'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value={method.value}
                  checked={paymentMethod === method.value}
                  onChange={() => handlePaymentMethodChange(method.value as PaymentMethod)}
                  className="w-4 h-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-sm font-medium select-none">
                  {method.label}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Payment Method Specific Fields */}
        {paymentMethod ? (
          <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
            <div className="flex items-center gap-2 mb-4">
              <CreditCard className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-semibold text-gray-900">
                {paymentMethod.charAt(0).toUpperCase() + paymentMethod.slice(1)} Payment Details
              </h3>
            </div>
            
            {paymentMethod === 'online' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Transaction ID
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter transaction ID"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Reference Number
                  </label>
                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter reference number"
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'cheque' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Cheque Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={chequeNumber}
                    onChange={(e) => setChequeNumber(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter cheque number"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Bank Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter bank name"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Cheque Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={chequeDate}
                    onChange={(e) => setChequeDate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'rtgs' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    RTGS Reference Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter RTGS reference number"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Bank Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter bank name"
                    required
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'neft' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    NEFT Reference Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter NEFT reference number"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Bank Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter bank name"
                    required
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'dd' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    DD Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={ddNumber}
                    onChange={(e) => setDdNumber(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter DD number"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Bank Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter bank name"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    DD Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={ddDate}
                    onChange={(e) => setDdDate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 text-center">
            <p className="text-sm text-gray-500">Please select a payment method above to see payment details</p>
          </div>
        )}

        {/* Payment Amount and Date */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Amount <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={maxAllowed}
              value={paymentAmount}
              onChange={(e) => {
                setPaymentAmount(e.target.value);
                setErrorMessage('');
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter amount"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              Maximum: {formatCurrency(maxAllowed)}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            />
          </div>
        </div>

        {/* Payment Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Payment Notes
          </label>
          <textarea
            value={paymentNotes}
            onChange={(e) => setPaymentNotes(e.target.value)}
            rows={3}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Optional notes about this payment..."
          />
        </div>

        {/* Payment Summary */}
        {paymentAmount && parseFloat(paymentAmount) > 0 && (
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">Payment Amount:</span>
              <span className="font-semibold text-blue-600">
                {formatCurrency(parseFloat(paymentAmount) || 0)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-700">Remaining After Payment:</span>
              <span className="font-semibold text-gray-900">
                {formatCurrency(maxAllowed - (parseFloat(paymentAmount) || 0))}
              </span>
            </div>
          </div>
        )}

        {/* Submit Buttons */}
        <div className="flex justify-end gap-3 pt-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !paymentAmount || parseFloat(paymentAmount) <= 0 || !paymentMethod}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Updating...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                Update Payment
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
