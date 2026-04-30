// app/customerorder/view/[id]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  FileText,
  Package,
  IndianRupee,
  Building2,
  User,
  Phone,
  Mail,
  Download,
  Edit,
  Printer,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  Plus,
  Trash2,
  X,
  CalendarDays,
} from 'lucide-react';

interface CustomerOrderProduct {
  customerorder_product_id: number;
  product_name: string;
  product_code: string;
  customerorder_product_qty: number;
  customerorder_unit_price: number;
  customerorder_subtotal: number;
  customerorder_gst_rate: number;
  customerorder_gst_amount: number;
  customerorder_total_price: number;
  customerorder_product_delivered_qty: number;
  customerorder_product_status: string;
}

interface CustomerOrderAttachment {
  customerorder_attachment_id: number;
  customerorder_file_name: string;
  customerorder_file_path: string;
  customerorder_file_type: string;
  customerorder_file_size: number;
  customerorder_uploaded_on: string;
  uploaded_by_name: string;
}

interface CustomerOrder {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_so_no?: string | null;
  customerorder_order_reference?: string | null;
  customerorder_date: string;
  customerorder_expected_delivery_date: string;
  customerorder_status: string;
  customerorder_payment_status: string;
  
  // Organization & Customer
  organization_company_name: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  branch_short_name: string;
  
  // Financial
  customerorder_subtotal: number;
  customerorder_total_gst: number;
  customerorder_grand_total: number;
  
  // Billing Address
  customerorder_billing_address_line1: string;
  customerorder_billing_address_line2: string;
  customerorder_billing_city: string;
  customerorder_billing_state: string;
  customerorder_billing_postal_code: string;
  customerorder_billing_country: string;
  
  // Shipping Address
  customerorder_shipping_address_line1: string;
  customerorder_shipping_address_line2: string;
  customerorder_shipping_city: string;
  customerorder_shipping_state: string;
  customerorder_shipping_postal_code: string;
  customerorder_shipping_country: string;
  customerorder_shipping_same_as_billing: boolean;
  
  // Terms
  customerorder_delivery_terms: string;
  customerorder_payment_terms: string;
  customerorder_warranty_period: string;
  customerorder_warranty_terms: string;
  
  // Extended Terms
  customerorder_acceptance_terms: string;
  customerorder_delivery_schedule: string;
  customerorder_place_of_delivery: string;
  customerorder_ld_applicable: boolean;
  customerorder_ld_percentage: number;
  customerorder_ld_terms: string;
  customerorder_inspection_terms: string;
  customerorder_performance_security_required: boolean;
  customerorder_performance_security_terms: string;
  customerorder_arbitration_terms: string;
  customerorder_force_majeure_terms: string;
  customerorder_additional_terms: string;
  
  // Audit
  customerorder_created_on: string;
  created_by_name: string;
  
  // Relations
  products: CustomerOrderProduct[];
  attachments: CustomerOrderAttachment[];
  delivery_schedules?: any[];
}

export default function CustomerOrderViewPage() {
  const params = useParams();
  const router = useRouter();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deliverySchedules, setDeliverySchedules] = useState<any[]>([]);
  const [showAddScheduleForm, setShowAddScheduleForm] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<number | null>(null);
  const [scheduleForm, setScheduleForm] = useState({ schedule_quantity: '', delivery_date: '' });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [totalOrderQuantity, setTotalOrderQuantity] = useState(0);

  useEffect(() => {
    fetchOrder();
  }, [params.id]);

  const fetchOrder = async () => {
    try {
      const res = await fetch(`/api/customerorder/view/${params.id}`);
      if (!res.ok) throw new Error('Failed to fetch order');
      const data = await res.json();
      setOrder(data);
      setDeliverySchedules(data.delivery_schedules || []);
      
      // Calculate total order quantity
      const totalQty = (data.products || []).reduce((sum: number, p: any) => 
        sum + (parseFloat(p.customerorder_product_qty) || 0), 0
      );
      setTotalOrderQuantity(totalQty);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddSchedule = async () => {
    if (!scheduleForm.schedule_quantity || !scheduleForm.delivery_date) {
      alert('Please fill in all fields');
      return;
    }

    const quantity = parseFloat(scheduleForm.schedule_quantity);
    if (isNaN(quantity) || quantity <= 0) {
      alert('Please enter a valid quantity');
      return;
    }

    const currentTotal = deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0);
    if (currentTotal + quantity > totalOrderQuantity) {
      alert(`Total scheduled quantity cannot exceed order total quantity (${totalOrderQuantity})`);
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch('/api/customerorder/delivery-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerorder_id: parseInt(params.id as string),
          schedule_quantity: quantity,
          delivery_date: scheduleForm.delivery_date,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules([...deliverySchedules, result.schedule]);
        setScheduleForm({ schedule_quantity: '', delivery_date: '' });
        setShowAddScheduleForm(false);
        alert('Delivery schedule added successfully');
        fetchOrder(); // Refresh to get updated totals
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
      schedule_quantity: schedule.schedule_quantity.toString(),
      delivery_date: schedule.delivery_date,
    });
    setShowAddScheduleForm(true);
  };

  const handleUpdateSchedule = async () => {
    if (!scheduleForm.schedule_quantity || !scheduleForm.delivery_date || !editingScheduleId) {
      alert('Please fill in all fields');
      return;
    }

    const quantity = parseFloat(scheduleForm.schedule_quantity);
    if (isNaN(quantity) || quantity <= 0) {
      alert('Please enter a valid quantity');
      return;
    }

    const otherSchedulesTotal = deliverySchedules
      .filter(s => s.delivery_schedule_id !== editingScheduleId)
      .reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0);
    
    if (otherSchedulesTotal + quantity > totalOrderQuantity) {
      alert(`Total scheduled quantity cannot exceed order total quantity (${totalOrderQuantity})`);
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch('/api/customerorder/delivery-schedules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delivery_schedule_id: editingScheduleId,
          schedule_quantity: quantity,
          delivery_date: scheduleForm.delivery_date,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules(deliverySchedules.map(s => 
          s.delivery_schedule_id === editingScheduleId ? result.schedule : s
        ));
        setScheduleForm({ schedule_quantity: '', delivery_date: '' });
        setEditingScheduleId(null);
        setShowAddScheduleForm(false);
        alert('Delivery schedule updated successfully');
        fetchOrder(); // Refresh to get updated totals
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
      const response = await fetch(`/api/customerorder/delivery-schedules?id=${scheduleId}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (result.success) {
        setDeliverySchedules(deliverySchedules.filter(s => s.delivery_schedule_id !== scheduleId));
        alert('Delivery schedule deleted successfully');
        fetchOrder(); // Refresh to get updated totals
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
    setScheduleForm({ schedule_quantity: '', delivery_date: '' });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'closed':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'pending':
        return <Clock className="w-5 h-5 text-yellow-600" />;
      default:
        return <AlertCircle className="w-5 h-5 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'closed':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  const formatDate = (date: string) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading order details...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Error</h2>
          <p className="text-gray-600 mb-4">{error || 'Order not found'}</p>
          <Link
            href="/customerorder"
            className="text-blue-600 hover:text-blue-700 font-medium"
          >
            ← Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <Link
            href="/customerorder"
            className="inline-flex items-center text-blue-600 hover:text-blue-700 mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Orders
          </Link>
          
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                {order.customerorder_num}
              </h1>
              {(order.customerorder_so_no || order.customerorder_order_reference) && (
                <p className="text-gray-600 mt-0.5">
                  {order.customerorder_order_reference || 'SO No'}: {order.customerorder_so_no || '—'}
                </p>
              )}
              <p className="text-gray-600 mt-1">
                Created on {formatDate(order.customerorder_created_on)} by {order.created_by_name}
              </p>
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50"
              >
                <Printer className="w-4 h-4 mr-2" />
                Print
              </button>
              <Link
                href={`/customerorder/edit/${order.customerorder_id}`}
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit Order
              </Link>
            </div>
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600 text-sm font-medium">Order Status</span>
              {getStatusIcon(order.customerorder_status)}
            </div>
            <span className={`inline-flex px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(order.customerorder_status || '')}`}>
              {(order.customerorder_status || 'N/A').toUpperCase()}
            </span>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600 text-sm font-medium">Grand Total</span>
              <IndianRupee className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(order.customerorder_grand_total)}
            </p>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Order Information */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                <FileText className="w-5 h-5 mr-2 text-blue-600" />
                Order Information
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-600">Order Date</label>
                  <p className="text-gray-900 flex items-center mt-1">
                    <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                    {formatDate(order.customerorder_date)}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Expected Delivery</label>
                  <p className="text-gray-900 flex items-center mt-1">
                    <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                    {formatDate(order.customerorder_expected_delivery_date)}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Organization</label>
                  <p className="text-gray-900 flex items-center mt-1">
                    <Building2 className="w-4 h-4 mr-2 text-gray-400" />
                    {order.organization_company_name}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Branch</label>
                  <p className="text-gray-900 flex items-center mt-1">
                    <MapPin className="w-4 h-4 mr-2 text-gray-400" />
                    {order.branch_short_name}
                  </p>
                </div>
              </div>
            </div>

            {/* Delivery Schedules */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900 flex items-center">
                  <CalendarDays className="w-5 h-5 mr-2 text-blue-600" />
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
                        Quantity <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={scheduleForm.schedule_quantity}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, schedule_quantity: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter quantity"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Delivery Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={scheduleForm.delivery_date}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, delivery_date: e.target.value })}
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
                  {totalOrderQuantity > 0 && (
                    <p className="text-xs text-gray-500 mt-2">
                      Total Order Quantity: {totalOrderQuantity} | 
                      Scheduled: {deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0)} | 
                      Remaining: {totalOrderQuantity - deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0)}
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
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase border">Quantity</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase border">Delivery Date</th>
                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {deliverySchedules.map((schedule, index) => (
                        <tr key={schedule.delivery_schedule_id || index}>
                          <td className="px-3 py-2 text-center border">{index + 1}</td>
                          <td className="px-3 py-2 text-right font-medium border">
                            {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(schedule.schedule_quantity) || 0)}
                          </td>
                            <td className="px-3 py-2 border">
                            {formatDate(schedule.delivery_date)}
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
                            deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_quantity) || 0), 0)
                          )}
                        </td>
                        <td colSpan={2} className="px-3 py-2 border border-gray-300"></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <CalendarDays className="w-12 h-12 mx-auto mb-2 text-gray-400" />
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

            {/* Products Table */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                <Package className="w-5 h-5 mr-2 text-blue-600" />
                Order Products
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">Product</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">Qty</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">Unit Price</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">GST</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">Total</th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-600 uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {order.products.map((product) => (
                      <tr key={product.customerorder_product_id}>
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium text-gray-900">{product.product_name}</p>
                            <p className="text-sm text-gray-600">{product.product_code}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {product.customerorder_product_qty}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(product.customerorder_unit_price)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="text-sm">
                            <p className="text-gray-900">{product.customerorder_gst_rate}%</p>
                            <p className="text-gray-600">{formatCurrency(product.customerorder_gst_amount)}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-gray-900">
                          {formatCurrency(product.customerorder_total_price)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(product.customerorder_product_status)}`}>
                            {product.customerorder_product_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 border-t-2 border-gray-300">
                    <tr>
                      <td colSpan={4} className="px-4 py-3 text-right font-medium text-gray-700">Subtotal:</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(order.customerorder_subtotal)}</td>
                      <td></td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="px-4 py-3 text-right font-medium text-gray-700">Tax Amount:</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(order.customerorder_total_gst)}</td>
                      <td></td>
                    </tr>
                    <tr className="border-t border-gray-300">
                      <td colSpan={4} className="px-4 py-3 text-right font-bold text-gray-900">Grand Total:</td>
                      <td className="px-4 py-3 text-right font-bold text-gray-900 text-lg">{formatCurrency(order.customerorder_grand_total)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Addresses */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="font-bold text-gray-900 mb-3 flex items-center">
                  <MapPin className="w-5 h-5 mr-2 text-blue-600" />
                  Billing Address
                </h3>
                <div className="text-gray-700 space-y-1">
                  <p>{order.customerorder_billing_address_line1}</p>
                  {order.customerorder_billing_address_line2 && <p>{order.customerorder_billing_address_line2}</p>}
                  <p>{order.customerorder_billing_city}, {order.customerorder_billing_state} {order.customerorder_billing_postal_code}</p>
                  <p>{order.customerorder_billing_country}</p>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="font-bold text-gray-900 mb-3 flex items-center">
                  <Package className="w-5 h-5 mr-2 text-blue-600" />
                  Shipping Address
                </h3>
                {order.customerorder_shipping_same_as_billing ? (
                  <p className="text-gray-600 italic">Same as billing address</p>
                ) : (
                  <div className="text-gray-700 space-y-1">
                    <p>{order.customerorder_shipping_address_line1}</p>
                    {order.customerorder_shipping_address_line2 && <p>{order.customerorder_shipping_address_line2}</p>}
                    <p>{order.customerorder_shipping_city}, {order.customerorder_shipping_state} {order.customerorder_shipping_postal_code}</p>
                    <p>{order.customerorder_shipping_country}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Terms & Conditions */}
            {(order.customerorder_delivery_terms || order.customerorder_payment_terms || order.customerorder_warranty_terms) && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Terms & Conditions</h2>
                <div className="space-y-4">
                  {order.customerorder_delivery_terms && (
                    <div>
                      <h3 className="font-medium text-gray-900 mb-2">Delivery Terms</h3>
                      <p className="text-gray-700 whitespace-pre-wrap">{order.customerorder_delivery_terms}</p>
                    </div>
                  )}
                  {order.customerorder_payment_terms && (
                    <div>
                      <h3 className="font-medium text-gray-900 mb-2">Payment Terms</h3>
                      <p className="text-gray-700 whitespace-pre-wrap">{order.customerorder_payment_terms}</p>
                    </div>
                  )}
                  {order.customerorder_warranty_terms && (
                    <div>
                      <h3 className="font-medium text-gray-900 mb-2">Warranty Terms</h3>
                      <p className="text-gray-700 whitespace-pre-wrap">{order.customerorder_warranty_terms}</p>
                      {order.customerorder_warranty_period && (
                        <p className="text-sm text-gray-600 mt-1">Period: {order.customerorder_warranty_period}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Extended Terms */}
            {(order.customerorder_acceptance_terms || order.customerorder_ld_applicable || order.customerorder_performance_security_required) && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Additional Terms</h2>
                <div className="space-y-4">
                  {order.customerorder_acceptance_terms && (
                    <div>
                      <h3 className="font-medium text-gray-900 mb-2">Acceptance Terms</h3>
                      <p className="text-gray-700 whitespace-pre-wrap">{order.customerorder_acceptance_terms}</p>
                    </div>
                  )}
                  {order.customerorder_ld_applicable && (
                    <div>
                      <h3 className="font-medium text-gray-900 mb-2">Liquidated Damages</h3>
                      <p className="text-gray-700">
                        {order.customerorder_ld_percentage}% applicable as per terms
                      </p>
                      {order.customerorder_ld_terms && (
                        <p className="text-gray-700 whitespace-pre-wrap mt-2">{order.customerorder_ld_terms}</p>
                      )}
                    </div>
                  )}
                  {order.customerorder_performance_security_required && (
                    <div>
                      <h3 className="font-medium text-gray-900 mb-2">Performance Security</h3>
                      <p className="text-gray-700 whitespace-pre-wrap">{order.customerorder_performance_security_terms}</p>
                    </div>
                  )}
                  {order.customerorder_inspection_terms && (
                    <div>
                      <h3 className="font-medium text-gray-900 mb-2">Inspection Terms</h3>
                      <p className="text-gray-700 whitespace-pre-wrap">{order.customerorder_inspection_terms}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Customer Information */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                <User className="w-5 h-5 mr-2 text-blue-600" />
                Customer Details
              </h2>
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-gray-600">Name</label>
                  <p className="text-gray-900 mt-1">{order.customer_name}</p>
                </div>
                {order.customer_email && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Email</label>
                    <p className="text-gray-900 mt-1 flex items-center">
                      <Mail className="w-4 h-4 mr-2 text-gray-400" />
                      {order.customer_email}
                    </p>
                  </div>
                )}
                {order.customer_phone && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Phone</label>
                    <p className="text-gray-900 mt-1 flex items-center">
                      <Phone className="w-4 h-4 mr-2 text-gray-400" />
                      {order.customer_phone}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Attachments */}
            {order.attachments && order.attachments.length > 0 && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                  <FileText className="w-5 h-5 mr-2 text-blue-600" />
                  Attachments
                </h2>
                <div className="space-y-2">
                  {order.attachments.map((attachment) => (
                    <a
                      key={attachment.customerorder_attachment_id}
                      href={attachment.customerorder_file_path}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center min-w-0 flex-1">
                        <FileText className="w-5 h-5 text-gray-400 mr-3 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {attachment.customerorder_file_name}
                          </p>
                          <p className="text-xs text-gray-600">
                            {(attachment.customerorder_file_size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>
                      <Download className="w-4 h-4 text-blue-600 ml-2 flex-shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}