// app/invoice/view/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';
import { Receipt, Calendar, Package, ArrowLeft, CheckCircle, Clock, XCircle, Plus, Edit, Trash2, X, Landmark } from 'lucide-react';
import Link from 'next/link';

interface InvoiceProduct {
  product_id: number;
  product_name: string;
  product_code: string;
  product_hsn_code: string;
  product_uom: string;
  invoice_product_qty: number;
  invoice_unit_price: number;
  invoice_subtotal: number;
  invoice_gst_rate: number;
  invoice_gst_amount: number;
  invoice_total_price: number;
}

// Function to convert number to words
const numberToWords = (num: number): string => {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  
  if (num === 0) return 'Zero';
  
  const convertLessThanThousand = (n: number): string => {
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '');
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + convertLessThanThousand(n % 100) : '');
    return '';
  };
  
  if (num < 1000) return convertLessThanThousand(num) + ' Rupees Only';
  if (num < 100000) {
    const thousands = Math.floor(num / 1000);
    const remainder = num % 1000;
    return convertLessThanThousand(thousands) + ' Thousand' + (remainder !== 0 ? ' ' + convertLessThanThousand(remainder) : '') + ' Rupees Only';
  }
  if (num < 10000000) {
    const lakhs = Math.floor(num / 100000);
    const remainder = num % 100000;
    return convertLessThanThousand(lakhs) + ' Lakh' + (remainder !== 0 ? ' ' + numberToWords(remainder) : '') + ' Rupees Only';
  }
  return num.toString() + ' Rupees Only';
};

export default function ViewInvoice() {
  const router = useRouter();
  const params = useParams();
  const invoiceId = params.id as string;
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState<any>(null);
  const [products, setProducts] = useState<InvoiceProduct[]>([]);
  const [deliverySchedules, setDeliverySchedules] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [showAddScheduleForm, setShowAddScheduleForm] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<number | null>(null);
  const [scheduleForm, setScheduleForm] = useState({ schedule_amount: '', due_date: '' });
  const [savingSchedule, setSavingSchedule] = useState(false);

  useEffect(() => {
    if (sessionLoading) return;

    if (!employee) {
      router.replace('/login');
      return;
    }

    if (invoiceId) {
      fetchInvoiceData();
    }
  }, [employee, sessionLoading, router, invoiceId]);

  const fetchInvoiceData = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/invoice/${invoiceId}`);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Failed to fetch invoice' }));
        console.error('API Error:', errorData);
        alert(errorData.message || `Error: ${response.status} ${response.statusText}`);
        router.push('/invoice/list');
        return;
      }
      
      const result = await response.json();

      if (result.success && result.invoice) {
        setInvoice(result.invoice);
        
        // Set order info for display
        setSelectedOrder({
          customerorder_num: result.invoice.customerorder_num,
          customerorder_date: result.invoice.customerorder_date,
          customer_name: result.invoice.customer_name,
          customer_short_name: result.invoice.customer_short_name,
          customer_contact_person: result.invoice.customer_contact_person,
          customer_mail_id: result.invoice.customer_mail_id,
          customer_contact_number: result.invoice.customer_contact_number,
          customer_gst_num: result.invoice.customer_gst_num,
          organization_name: result.invoice.organization_name,
          customerorder_billing_address_line1: result.invoice.customerorder_billing_address_line1,
          customerorder_billing_address_line2: result.invoice.customerorder_billing_address_line2,
          customerorder_billing_city: result.invoice.customerorder_billing_city,
          customerorder_billing_state: result.invoice.customerorder_billing_state,
          customerorder_billing_postal_code: result.invoice.customerorder_billing_postal_code,
          customerorder_billing_country: result.invoice.customerorder_billing_country,
          customerorder_shipping_address_line1: result.invoice.customerorder_shipping_address_line1,
          customerorder_shipping_address_line2: result.invoice.customerorder_shipping_address_line2,
          customerorder_shipping_city: result.invoice.customerorder_shipping_city,
          customerorder_shipping_state: result.invoice.customerorder_shipping_state,
          customerorder_shipping_postal_code: result.invoice.customerorder_shipping_postal_code,
          customerorder_shipping_country: result.invoice.customerorder_shipping_country,
        });

        // Convert products
        const invoiceProducts = (result.products || []).map((p: any) => ({
          product_id: p.product_id,
          product_name: p.product_name,
          product_code: p.product_code,
          product_hsn_code: p.product_hsn_code,
          product_uom: p.product_uom,
          invoice_product_qty: p.invoice_product_qty,
          invoice_unit_price: p.invoice_unit_price,
          invoice_subtotal: p.invoice_subtotal,
          invoice_gst_rate: p.invoice_gst_rate,
          invoice_gst_amount: p.invoice_gst_amount,
          invoice_total_price: p.invoice_total_price,
        }));
        setProducts(invoiceProducts);

        // Set delivery schedules
        setDeliverySchedules(result.delivery_schedules || []);
      } else {
        console.error('Invoice not found. Response:', result);
        alert(result.message || 'Invoice not found');
        router.push('/invoice/list');
      }
    } catch (error) {
      console.error('Error fetching invoice:', error);
      alert('Failed to load invoice. Please check the console for details.');
      router.push('/invoice/list');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string; icon: any }> = {
      pending: { bg: "bg-yellow-50 border-yellow-200", text: "text-yellow-700", icon: Clock },
      paid: { bg: "bg-green-50 border-green-200", text: "text-green-700", icon: CheckCircle },
      overdue: { bg: "bg-red-50 border-red-200", text: "text-red-700", icon: XCircle },
      cancelled: { bg: "bg-gray-50 border-gray-200", text: "text-gray-700", icon: XCircle },
    };

    const badge = badges[status] || badges.pending;
    const Icon = badge.icon;

    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${badge.bg} ${badge.text}`}>
        <Icon className="w-3.5 h-3.5" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  // Calculate totals
  const subtotal = products.reduce((sum, p) => sum + (Number(p.invoice_subtotal) || 0), 0);
  const totalGst = products.reduce((sum, p) => sum + (Number(p.invoice_gst_amount) || 0), 0);
  const grandTotal = products.reduce((sum, p) => sum + (Number(p.invoice_total_price) || 0), 0);

  const handleAddSchedule = async () => {
    if (!scheduleForm.schedule_amount || !scheduleForm.due_date) {
      alert('Please fill in all fields');
      return;
    }

    const amount = parseFloat(scheduleForm.schedule_amount);
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    const currentTotal = deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0);
    if (currentTotal + amount > grandTotal) {
      alert(`Total scheduled amount cannot exceed invoice grand total (${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(grandTotal)})`);
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch('/api/invoice/delivery-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoice_id: parseInt(invoiceId),
          schedule_amount: amount,
          due_date: scheduleForm.due_date,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules([...deliverySchedules, result.schedule]);
        setScheduleForm({ schedule_amount: '', due_date: '' });
        setShowAddScheduleForm(false);
        alert('Delivery schedule added successfully');
      } else {
        alert(result.message || 'Failed to add delivery schedule');
      }
    } catch (error) {
      console.error('Error adding delivery schedule:', error);
      alert('Failed to add delivery schedule');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleEditSchedule = (schedule: any) => {
    setEditingScheduleId(schedule.delivery_schedule_id);
    setScheduleForm({
      schedule_amount: schedule.schedule_amount.toString(),
      due_date: schedule.due_date,
    });
    setShowAddScheduleForm(true);
  };

  const handleUpdateSchedule = async () => {
    if (!scheduleForm.schedule_amount || !scheduleForm.due_date || !editingScheduleId) {
      alert('Please fill in all fields');
      return;
    }

    const amount = parseFloat(scheduleForm.schedule_amount);
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    const currentSchedule = deliverySchedules.find(s => s.delivery_schedule_id === editingScheduleId);
    const otherSchedulesTotal = deliverySchedules
      .filter(s => s.delivery_schedule_id !== editingScheduleId)
      .reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0);
    
    if (otherSchedulesTotal + amount > grandTotal) {
      alert(`Total scheduled amount cannot exceed invoice grand total (${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(grandTotal)})`);
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch('/api/invoice/delivery-schedules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delivery_schedule_id: editingScheduleId,
          schedule_amount: amount,
          due_date: scheduleForm.due_date,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules(deliverySchedules.map(s => 
          s.delivery_schedule_id === editingScheduleId ? result.schedule : s
        ));
        setScheduleForm({ schedule_amount: '', due_date: '' });
        setEditingScheduleId(null);
        setShowAddScheduleForm(false);
        alert('Delivery schedule updated successfully');
      } else {
        alert(result.message || 'Failed to update delivery schedule');
      }
    } catch (error) {
      console.error('Error updating delivery schedule:', error);
      alert('Failed to update delivery schedule');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleDeleteSchedule = async (scheduleId: number) => {
    if (!confirm('Are you sure you want to delete this delivery schedule?')) {
      return;
    }

    try {
      const response = await fetch(`/api/invoice/delivery-schedules?id=${scheduleId}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules(deliverySchedules.filter(s => s.delivery_schedule_id !== scheduleId));
        alert('Delivery schedule deleted successfully');
      } else {
        alert(result.message || 'Failed to delete delivery schedule');
      }
    } catch (error) {
      console.error('Error deleting delivery schedule:', error);
      alert('Failed to delete delivery schedule');
    }
  };

  const cancelScheduleForm = () => {
    setShowAddScheduleForm(false);
    setEditingScheduleId(null);
    setScheduleForm({ schedule_amount: '', due_date: '' });
  };

  if (sessionLoading || loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!invoice) {
    return null;
  }

  return (
    <div className="ui-compact container mx-auto p-3 max-w-7xl mb-12">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/invoice/list" className="text-gray-600 hover:text-gray-900">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-gray-800">{invoice.invoice_num}</h1>
            <p className="text-sm text-gray-500">Invoice Details</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {getStatusBadge(invoice.invoice_status)}
        </div>
      </div>

      {/* Basic Information */}
      <div className="bg-white rounded-lg border p-4 sm:p-6 mb-4">
        <h2 className="text-base sm:text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Receipt className="w-5 h-5" />
          Basic Information
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">Invoice Number</label>
            <div className="text-sm font-medium text-gray-900">{invoice.invoice_num}</div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">Order Number</label>
            <div className="text-sm font-medium text-gray-900">{selectedOrder?.customerorder_num || 'N/A'}</div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">Invoice Date</label>
            <div className="text-sm text-gray-900 flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {formatDate(invoice.invoice_date)}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">Due Date</label>
            <div className="text-sm text-gray-900 flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {formatDate(invoice.invoice_due_date)}
            </div>
          </div>
          {invoice.invoice_notes && (
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-500 mb-1">Notes</label>
              <div className="text-sm text-gray-900">{invoice.invoice_notes}</div>
            </div>
          )}
        </div>
      </div>

      {/* Address Information */}
      {selectedOrder && (
        <div className="bg-white rounded-lg border p-4 sm:p-6 mb-4">
          <h2 className="text-base font-semibold text-gray-800 pb-1 mb-3">Address Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Invoice To</label>
              <div className="space-y-2 text-sm">
                <div className="font-medium">{selectedOrder.customer_name || selectedOrder.organization_name}</div>
                {selectedOrder.customerorder_billing_address_line1 && (
                  <div>{selectedOrder.customerorder_billing_address_line1}</div>
                )}
                {selectedOrder.customerorder_billing_address_line2 && (
                  <div>{selectedOrder.customerorder_billing_address_line2}</div>
                )}
                <div>
                  {[
                    selectedOrder.customerorder_billing_city,
                    selectedOrder.customerorder_billing_state,
                    selectedOrder.customerorder_billing_postal_code
                  ].filter(Boolean).join(', ')}
                </div>
                {selectedOrder.customerorder_billing_country && (
                  <div>{selectedOrder.customerorder_billing_country}</div>
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Ship To</label>
              <div className="space-y-2 text-sm">
                <div className="font-medium">{selectedOrder.customer_name || selectedOrder.organization_name}</div>
                {selectedOrder.customerorder_shipping_address_line1 && (
                  <div>{selectedOrder.customerorder_shipping_address_line1}</div>
                )}
                {selectedOrder.customerorder_shipping_address_line2 && (
                  <div>{selectedOrder.customerorder_shipping_address_line2}</div>
                )}
                <div>
                  {[
                    selectedOrder.customerorder_shipping_city,
                    selectedOrder.customerorder_shipping_state,
                    selectedOrder.customerorder_shipping_postal_code
                  ].filter(Boolean).join(', ')}
                </div>
                {selectedOrder.customerorder_shipping_country && (
                  <div>{selectedOrder.customerorder_shipping_country}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Customer & Tax Details */}
      {selectedOrder && (
        <div className="bg-white rounded-lg border p-4 sm:p-6 mb-4">
          <h2 className="text-base font-semibold text-gray-800 pb-1 mb-3">Customer & Tax Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {invoice.invoice_kind_attention && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">Kind Attention</label>
                <div className="text-sm text-gray-900">{invoice.invoice_kind_attention}</div>
              </div>
            )}
            {selectedOrder.customer_contact_number && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">Mobile No</label>
                <div className="text-sm text-gray-900">{selectedOrder.customer_contact_number}</div>
              </div>
            )}
            {selectedOrder.customer_mail_id && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">E-Mail</label>
                <div className="text-sm text-gray-900">{selectedOrder.customer_mail_id}</div>
              </div>
            )}
            {selectedOrder.customer_gst_num && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">Customer GST No</label>
                <div className="text-sm text-gray-900">{selectedOrder.customer_gst_num}</div>
              </div>
            )}
            {invoice.invoice_customer_pan && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">Customer PAN No</label>
                <div className="text-sm text-gray-900">{invoice.invoice_customer_pan}</div>
              </div>
            )}
            {invoice.invoice_payment_terms && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">Payment Terms</label>
                <div className="text-sm text-gray-900">{invoice.invoice_payment_terms}</div>
              </div>
            )}
            {invoice.invoice_payment_mode && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">Payment Mode</label>
                <div className="text-sm text-gray-900">{invoice.invoice_payment_mode}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bank Details - always show (stored value or default same as PDF) */}
      <div className="bg-white rounded-lg border p-4 sm:p-6 mb-4">
        <h2 className="text-base font-semibold text-gray-800 pb-1 mb-3 flex items-center gap-2">
          <Landmark className="w-5 h-5" />
          Bank Details
        </h2>
        <div className="text-sm text-gray-900 whitespace-pre-line bg-gray-50 border border-gray-200 rounded-md p-4">
          {invoice.invoice_bank_details != null && String(invoice.invoice_bank_details).trim() !== ''
            ? String(invoice.invoice_bank_details).trim()
            : 'Account No: 33260200000708, Account Type: Current, IFSC Code: BARB0TARNAK Bank : Bank of Baroda, Tarnaka Branch, Secunderabad - 500017 Hyderabad - 500 035'}
        </div>
      </div>

      {/* Delivery Schedules */}
      <div className="bg-white rounded-lg border p-4 sm:p-6 mb-4">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-base font-semibold text-gray-800 flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Delivery Schedules ({deliverySchedules.length})
          </h2>
          {!showAddScheduleForm && (
            <button
              onClick={() => setShowAddScheduleForm(true)}
              className="px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Schedule
            </button>
          )}
        </div>

        {/* Add/Edit Schedule Form */}
        {showAddScheduleForm && (
          <div className="mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-semibold text-gray-700">
                {editingScheduleId ? 'Edit Delivery Schedule' : 'Add Delivery Schedule'}
              </h3>
              <button
                onClick={cancelScheduleForm}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Amount (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={scheduleForm.schedule_amount}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, schedule_amount: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter amount"
                />
              </div>
              <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Due Date <span className="text-red-500">*</span>
                        </label>
                <input
                  type="date"
                  value={scheduleForm.due_date}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, due_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  onClick={editingScheduleId ? handleUpdateSchedule : handleAddSchedule}
                  disabled={savingSchedule}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                >
                  {savingSchedule ? 'Saving...' : editingScheduleId ? 'Update' : 'Add'}
                </button>
                <button
                  onClick={cancelScheduleForm}
                  className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 text-sm font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
            {grandTotal > 0 && (
              <p className="text-xs text-gray-500 mt-2">
                Grand Total: {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(grandTotal)} | 
                Scheduled: {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
                  deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0)
                )} | 
                Remaining: {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
                  grandTotal - deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0)
                )}
              </p>
            )}
          </div>
        )}

        {/* Delivery Schedules Table */}
        {deliverySchedules.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase border">Sl. No</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase border">Amount (₹)</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase border">Due Date</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {deliverySchedules.map((schedule, index) => (
                  <tr key={schedule.delivery_schedule_id || index}>
                    <td className="px-3 py-2 text-center border">{index + 1}</td>
                    <td className="px-3 py-2 text-right font-medium border">
                      {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(schedule.schedule_amount) || 0)}
                    </td>
                    <td className="px-3 py-2 border">
                      {formatDate(schedule.due_date)}
                    </td>
                    <td className="px-3 py-2 text-center border">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleEditSchedule(schedule)}
                          className="p-1 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded"
                          title="Edit Schedule"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteSchedule(schedule.delivery_schedule_id)}
                          className="p-1 text-red-600 hover:text-red-900 hover:bg-red-50 rounded"
                          title="Delete Schedule"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={1} className="px-3 py-2 text-right font-semibold border border-gray-300">
                    Total:
                  </td>
                  <td className="px-3 py-2 text-right font-bold border border-gray-300">
                    {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
                      deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0)
                    )}
                  </td>
                  <td colSpan={2} className="px-3 py-2 border border-gray-300"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <Calendar className="w-12 h-12 mx-auto mb-2 text-gray-400" />
            <p className="text-sm">No delivery schedules added yet</p>
            {!showAddScheduleForm && (
              <button
                onClick={() => setShowAddScheduleForm(true)}
                className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
              >
                Add First Schedule
              </button>
            )}
          </div>
        )}
      </div>

      {/* Products */}
      {products.length > 0 && (
        <div className="bg-white rounded-lg border p-4 sm:p-6 mb-4">
          <h2 className="text-base font-semibold text-gray-800 pb-1 mb-3 flex items-center gap-2">
            <Package className="w-5 h-5" />
            Products ({products.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase border">Sl. No</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase border">HSN/SAC Code</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase border">Description</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border">Qty</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border">UOM/Qty</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase border">Unit Re Price</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase border">Total Re Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {products.map((product, index) => (
                  <tr key={index}>
                    <td className="px-3 py-2 text-center border">{index + 1}</td>
                    <td className="px-3 py-2 border">{product.product_hsn_code || product.product_code || '-'}</td>
                    <td className="px-3 py-2 border">
                      <div className="font-medium">{product.product_name}</div>
                      {product.product_code && (
                        <div className="text-xs text-gray-500">Code: {product.product_code}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center border">{product.invoice_product_qty}</td>
                    <td className="px-3 py-2 text-center border">{product.product_uom || 'No'}</td>
                    <td className="px-3 py-2 text-right border">
                      {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(product.invoice_unit_price)}
                    </td>
                    <td className="px-3 py-2 text-right font-medium border">
                      {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(product.invoice_subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={6} className="px-3 py-2 border border-gray-300"></td>
                  <td className="px-3 py-2 text-right border border-gray-300">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm border-b border-gray-200 pb-1">
                        <span className="text-gray-600">Basic Total:</span>
                        <span className="font-medium">
                          {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm border-b border-gray-200 pb-1">
                        <span className="text-gray-600">Add: IGST @{products[0]?.invoice_gst_rate || 18}%:</span>
                        <span className="font-medium">
                          {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(totalGst)}
                        </span>
                      </div>
                      <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-300">
                        <span>GRAND TOTAL:</span>
                        <span className="text-blue-600">
                          {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(grandTotal)}
                        </span>
                      </div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td colSpan={7} className="px-3 py-2 border border-gray-300">
                    <p className="text-sm font-medium text-gray-700">
                      In Words Rs. : <span className="font-semibold">{numberToWords(Math.round(grandTotal))}</span>
                    </p>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Additional Information */}
      {(invoice.invoice_gst_certificate_text || invoice.invoice_terms_and_conditions) && (
        <div className="bg-white rounded-lg border p-4 sm:p-6">
          <h2 className="text-base font-semibold text-gray-800 pb-1 mb-3">Additional Information</h2>
          <div className="space-y-4">
            {invoice.invoice_gst_certificate_text && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  GST Certificate
                </label>
                <div className="text-sm text-gray-900 whitespace-pre-line">{invoice.invoice_gst_certificate_text}</div>
              </div>
            )}
            {invoice.invoice_terms_and_conditions && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Terms and Conditions
                </label>
                <div className="text-sm text-gray-900 whitespace-pre-line">{invoice.invoice_terms_and_conditions}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
