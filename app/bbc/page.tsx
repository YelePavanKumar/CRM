// app/bbc/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../hooks/useEmployeeSession';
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

interface Customer {
  customer_id: number;
  customer_name: string;
  customer_short_name: string;
  customer_contact_person: string;
}

interface PendingInvoice {
  invoice_id: number;
  invoice_num: string;
  invoice_date: string;
  invoice_due_date: string;
  invoice_grand_total: number;
  invoice_status: string;
  paid_amount: number;
  pending_amount: number;
}

type PaymentMethod = 'online' | 'cheque' | 'rtgs' | 'neft' | 'dd' | '';

export default function BBCPage() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [pendingInvoices, setPendingInvoices] = useState<PendingInvoice[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [selectedInvoice, setSelectedInvoice] = useState<PendingInvoice | null>(null);
  const [activeTab, setActiveTab] = useState<'invoice' | 'payment'>('invoice');
  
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
  
  const [loading, setLoading] = useState(false);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    if (sessionLoading) return;

    if (!employee) {
      router.replace('/login');
      return;
    }

    fetchCustomers();
    // Set default payment date to today
    const today = new Date().toISOString().split('T')[0];
    setPaymentDate(today);
  }, [employee, sessionLoading, router]);

  useEffect(() => {
    if (selectedCustomerId) {
      fetchPendingInvoices(selectedCustomerId);
    } else {
      setPendingInvoices([]);
      setSelectedInvoiceId('');
      setSelectedInvoice(null);
      setActiveTab('invoice');
    }
  }, [selectedCustomerId]);

  useEffect(() => {
    if (selectedInvoiceId && pendingInvoices.length > 0) {
      const invoice = pendingInvoices.find(inv => inv.invoice_id.toString() === selectedInvoiceId);
      setSelectedInvoice(invoice || null);
      if (invoice) {
        // Set payment amount to pending amount by default
        setPaymentAmount(invoice.pending_amount.toString());
        // Switch to payment tab when invoice is selected
        setActiveTab('payment');
      }
    } else {
      setSelectedInvoice(null);
      setPaymentAmount('');
      setActiveTab('invoice');
    }
  }, [selectedInvoiceId, pendingInvoices]);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/enquiry/customer_dropdown');
      const data = await response.json();
      if (Array.isArray(data)) {
        setCustomers(data);
      }
    } catch (error) {
      console.error('Error fetching customers:', error);
      setErrorMessage('Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  const fetchPendingInvoices = async (customerId: string) => {
    setLoadingInvoices(true);
    setSelectedInvoiceId('');
    setSelectedInvoice(null);
    setPaymentAmount('');
    setActiveTab('invoice');
    try {
      const response = await fetch(`/api/bbc/pending-invoices?customer_id=${customerId}`);
      const result = await response.json();
      if (result.success) {
        setPendingInvoices(result.data);
      } else {
        setErrorMessage(result.error || 'Failed to load pending invoices');
        setPendingInvoices([]);
      }
    } catch (error) {
      console.error('Error fetching pending invoices:', error);
      setErrorMessage('Failed to load pending invoices');
      setPendingInvoices([]);
    } finally {
      setLoadingInvoices(false);
    }
  };

  const handleFullAmount = () => {
    if (selectedInvoice) {
      setPaymentAmount(selectedInvoice.pending_amount.toString());
    }
  };

  const resetPaymentFields = () => {
    // Only reset method-specific fields, not the payment method itself
    setTransactionId('');
    setReferenceNumber('');
    setChequeNumber('');
    setDdNumber('');
    setBankName('');
    setChequeDate('');
    setDdDate('');
  };

  const handlePaymentMethodChange = (method: PaymentMethod) => {
    console.log('Payment method changed to:', method);
    setPaymentMethod(method);
    resetPaymentFields();
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!selectedCustomerId) {
      setErrorMessage('Please select a customer');
      return;
    }

    if (!selectedInvoiceId) {
      setErrorMessage('Please select an invoice');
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

    if (!selectedInvoice) {
      setErrorMessage('Invoice not found');
      return;
    }

    const amount = parseFloat(paymentAmount);
    if (amount > selectedInvoice.pending_amount) {
      setErrorMessage(`Payment amount cannot exceed pending amount (${formatCurrency(selectedInvoice.pending_amount)})`);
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
        invoice_id: parseInt(selectedInvoiceId),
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

      const response = await fetch('/api/bbc/payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Ensure cookies are sent
        body: JSON.stringify(paymentData),
      });

      const result = await response.json();

      if (!response.ok) {
        // Handle HTTP errors
        if (response.status === 401) {
          setErrorMessage('Session expired. Please log in again.');
          // Optionally redirect to login
          setTimeout(() => {
            router.replace('/login');
          }, 2000);
        } else {
          setErrorMessage(result.error || `Failed to process payment (${response.status})`);
        }
        return;
      }

      if (result.success) {
        setSuccessMessage(`Payment of ${formatCurrency(amount)} recorded successfully!`);
        // Reset form
        resetPaymentFields();
        setPaymentAmount('');
        // Refresh pending invoices
        await fetchPendingInvoices(selectedCustomerId);
        // Clear selection and go back to invoice tab
        setTimeout(() => {
          setSelectedInvoiceId('');
          setSelectedInvoice(null);
          setActiveTab('invoice');
        }, 2000);
      } else {
        setErrorMessage(result.error || 'Failed to process payment');
      }
    } catch (error) {
      console.error('Error processing payment:', error);
      setErrorMessage('Failed to process payment. Please try again.');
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

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string }> = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-700' },
      sent: { bg: 'bg-yellow-100', text: 'text-yellow-700' },
      overdue: { bg: 'bg-red-100', text: 'text-red-700' },
      paid: { bg: 'bg-green-100', text: 'text-green-700' },
    };

    const badge = badges[status] || badges.draft;
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${badge.bg} ${badge.text}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (sessionLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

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
          <h1 className="text-2xl font-bold text-gray-900">BBC - Bookings, Billings & Confirmations</h1>
        </div>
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

      {/* Customer Selection */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="w-5 h-5 text-blue-600" />
          <h2 className="text-lg font-semibold text-gray-900">Select Customer</h2>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Customer <span className="text-red-500">*</span>
          </label>
          <select
            value={selectedCustomerId}
            onChange={(e) => {
              setSelectedCustomerId(e.target.value);
              setErrorMessage('');
              setSuccessMessage('');
              setActiveTab('invoice');
            }}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            required
            disabled={loading}
          >
            <option value="">-- Select Customer --</option>
            {customers.map((customer) => (
              <option key={customer.customer_id} value={customer.customer_id}>
                {customer.customer_name}
                {customer.customer_short_name ? ` (${customer.customer_short_name})` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      {selectedCustomerId && (
        <div className="bg-white rounded-lg border border-gray-200">
          {/* Tab Headers */}
          <div className="border-b border-gray-200">
            <div className="flex">
              <button
                type="button"
                onClick={() => setActiveTab('invoice')}
                className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
                  activeTab === 'invoice'
                    ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <FileText className="w-4 h-4" />
                  <span>Invoice Selection</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedInvoice) {
                    setActiveTab('payment');
                  } else {
                    setErrorMessage('Please select an invoice first');
                  }
                }}
                className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
                  activeTab === 'payment'
                    ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                } ${!selectedInvoice ? 'opacity-50 cursor-not-allowed' : ''}`}
                disabled={!selectedInvoice}
              >
                <div className="flex items-center justify-center gap-2">
                  <CreditCard className="w-4 h-4" />
                  <span>Payment</span>
                </div>
              </button>
            </div>
          </div>

          {/* Tab Content */}
          <div className="p-6 pb-12">
            {/* Invoice Selection Tab */}
            {activeTab === 'invoice' && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="w-5 h-5 text-purple-600" />
                  <h2 className="text-lg font-semibold text-gray-900">Pending Invoices</h2>
                </div>

                {loadingInvoices ? (
                  <div className="flex justify-center items-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  </div>
                ) : pendingInvoices.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <FileText className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                    <p>No pending invoices found for this customer</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingInvoices.map((invoice) => (
                      <div
                        key={invoice.invoice_id}
                        className={`border rounded-lg p-4 cursor-pointer transition-all ${
                          selectedInvoiceId === invoice.invoice_id.toString()
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                        }`}
                        onClick={() => {
                          setSelectedInvoiceId(invoice.invoice_id.toString());
                          setErrorMessage('');
                          setSuccessMessage('');
                        }}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-semibold text-gray-900">{invoice.invoice_num}</h3>
                              {getStatusBadge(invoice.invoice_status)}
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                              <div>
                                <p className="text-gray-500">Invoice Date</p>
                                <p className="font-medium text-gray-900">{formatDate(invoice.invoice_date)}</p>
                              </div>
                              <div>
                                <p className="text-gray-500">Due Date</p>
                                <p className="font-medium text-gray-900">{formatDate(invoice.invoice_due_date)}</p>
                              </div>
                              <div>
                                <p className="text-gray-500">Total Amount</p>
                                <p className="font-medium text-gray-900">{formatCurrency(invoice.invoice_grand_total)}</p>
                              </div>
                              <div>
                                <p className="text-gray-500">Pending Amount</p>
                                <p className="font-semibold text-orange-600">{formatCurrency(invoice.pending_amount)}</p>
                              </div>
                            </div>
                            {invoice.paid_amount > 0 && (
                              <div className="mt-2 text-xs text-gray-500">
                                Paid: {formatCurrency(invoice.paid_amount)}
                              </div>
                            )}
                          </div>
                          {selectedInvoiceId === invoice.invoice_id.toString() && (
                            <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Payment Tab */}
            {activeTab === 'payment' && selectedInvoice && (
              <form onSubmit={handleSubmit} className="space-y-6 mb-4">
                {/* Invoice Summary */}
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  <div className="flex items-center gap-2 mb-3">
                    <Receipt className="w-4 h-4 text-gray-600" />
                    <h3 className="font-semibold text-gray-900">Invoice: {selectedInvoice.invoice_num}</h3>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500">Total Amount</p>
                      <p className="font-semibold text-gray-900">{formatCurrency(selectedInvoice.invoice_grand_total)}</p>
                    </div>
                    {selectedInvoice.paid_amount > 0 && (
                      <div>
                        <p className="text-gray-500">Already Paid</p>
                        <p className="font-medium text-gray-700">{formatCurrency(selectedInvoice.paid_amount)}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-gray-500">Pending Amount</p>
                      <p className="font-semibold text-orange-600">{formatCurrency(selectedInvoice.pending_amount)}</p>
                    </div>
                  </div>
                </div>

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
                  {paymentMethod && (
                    <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded-lg">
                      <p className="text-xs text-green-700">
                        <span className="font-semibold">Selected Confirmation Method:</span> {paymentMethod.charAt(0).toUpperCase() + paymentMethod.slice(1)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Payment Method Specific Fields */}
                {paymentMethod ? (
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200 animate-in fade-in duration-200">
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
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={selectedInvoice.pending_amount}
                        value={paymentAmount}
                        onChange={(e) => {
                          setPaymentAmount(e.target.value);
                          setErrorMessage('');
                        }}
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="Enter amount"
                        required
                      />
                      <button
                        type="button"
                        onClick={handleFullAmount}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                      >
                        Full Amount
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Maximum: {formatCurrency(selectedInvoice.pending_amount)}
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
                        {formatCurrency(selectedInvoice.pending_amount - (parseFloat(paymentAmount) || 0))}
                      </span>
                    </div>
                  </div>
                )}

                {/* Submit Buttons */}
                <div className="flex justify-end gap-3 pt-4 pb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('invoice');
                      resetPaymentFields();
                      setPaymentAmount('');
                      setErrorMessage('');
                      setSuccessMessage('');
                    }}
                    className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Back to Invoices
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !paymentAmount || parseFloat(paymentAmount) <= 0 || !paymentMethod}
                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        Record Payment
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
