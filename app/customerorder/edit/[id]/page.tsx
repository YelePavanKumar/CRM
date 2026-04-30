// app/customerorder/edit/[id]/page.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { X, Calendar, Plus, Trash2, Edit, CalendarDays } from 'lucide-react';
import { PencilIcon } from '@heroicons/react/24/solid';

interface QuantityBreakup {
  breakup_id?: number;
  breakup_quantity: number;
  breakup_delivery_date: string;
}

interface Product {
  customerorder_product_id?: number;
  product_id: number;
  product_name: string;
  product_code: string;
  customerorder_product_qty: number;
  customerorder_unit_price: number;
  customerorder_subtotal: number;
  customerorder_gst_rate: number;
  customerorder_gst_amount: number;
  customerorder_total_price: number;
  quantity_breakups?: QuantityBreakup[];
}

interface Address {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}

export default function EditCustomerOrder() {
  const router = useRouter();
  const params = useParams();
  const customerOrderId = params.id as string;

  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeTab, setActiveTab] = useState('basic');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProductIndex, setEditingProductIndex] = useState<number | null>(null);
  const [deliverySchedules, setDeliverySchedules] = useState<any[]>([]);
  const [showAddScheduleForm, setShowAddScheduleForm] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<number | null>(null);
  const [scheduleForm, setScheduleForm] = useState({ schedule_quantity: '', delivery_date: '' });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [totalOrderQuantity, setTotalOrderQuantity] = useState(0);
  const [orderInfo, setOrderInfo] = useState({
    proposal_num: '',
    proposal_organization_name: '',
    proposal_contact_name: '',
    proposal_grand_total: 0,
  });

  const [formData, setFormData] = useState({
    order_num: '',
    order_reference: 'SO No',
    so_no: '',
    order_date: '',
    order_expected_delivery_date: '',
    shipping_same_as_billing: true,
    order_status: 'pending',
    order_delivery_terms: '',
    order_payment_terms: '',
    acceptance_terms: '',
    acceptance_deadline: '',
    delivery_schedule: '',
    delivery_milestones: '',
    place_of_delivery: '',
    delivery_location_details: '',
    ld_applicable: false,
    ld_percentage: '',
    ld_max_amount: '',
    ld_terms: '',
    mode_of_dispatch: '',
    dispatch_details: '',
    taxes_duties: '',
    tax_compliance_terms: '',
    inspection_terms: '',
    acceptance_criteria: '',
    inspection_location: '',
    rejection_terms: '',
    rejection_timeframe: '',
    replacement_terms: '',
    warranty_period: '',
    warranty_terms: '',
    guarantee_terms: '',
    warranty_start_date: '',
    performance_security_required: false,
    performance_security_type: '',
    performance_security_percentage: '',
    performance_security_amount: '',
    performance_security_terms: '',
    confidentiality_terms: '',
    data_security_terms: '',
    nda_required: false,
    technical_specifications: '',
    compliance_standards: '',
    certification_required: '',
    termination_terms: '',
    risk_purchase_clause: '',
    termination_notice_period: '',
    arbitration_terms: '',
    jurisdiction: '',
    governing_law: '',
    force_majeure_terms: '',
    force_majeure_notification_period: '',
    packing_requirements: '',
    documentation_requirements: '',
    labeling_requirements: '',
    documents_required: '',
    document_submission_deadline: '',
    document_submission_format: '',
    additional_terms: '',
    special_conditions: '',
    annexures: '',
  });

  const [billingAddress, setBillingAddress] = useState<Address>({
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
  });

  const [shippingAddress, setShippingAddress] = useState<Address>({
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
  });

  // Format date to dd-month-yyyy (e.g., 05-Jan-2026)
  const formatDateToCustomFormat = (dateString: string): string => {
    if (!dateString) return '';
    if (dateString.includes('-') && dateString.length <= 10) {
      const parts = dateString.split('-');
      if (parts.length === 3 && parts[1].length === 3 && isNaN(parseInt(parts[1], 10))) {
        return dateString;
      }
    }
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      const day = date.getDate().toString().padStart(2, '0');
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = monthNames[date.getMonth()];
      const year = date.getFullYear().toString();
      return `${day}-${month}-${year}`;
    } catch {
      return dateString;
    }
  };

  // Parse dd-month-yyyy or dd-month-yy to YYYY-MM-DD
  const parseCustomDateFormat = (dateString: string): string | null => {
    if (!dateString?.trim()) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())) return dateString.trim();
    try {
      const parts = dateString.trim().split('-');
      if (parts.length !== 3) return null;
      const day = parseInt(parts[0], 10);
      const monthName = parts[1];
      const yearStr = parts[2];
      if (isNaN(day) || day < 1 || day > 31) return null;
      let year: number;
      if (yearStr.length === 2) {
        const yearNum = parseInt(yearStr, 10);
        if (isNaN(yearNum)) return null;
        year = yearNum <= 30 ? 2000 + yearNum : 1900 + yearNum;
      } else if (yearStr.length === 4) {
        year = parseInt(yearStr, 10);
        if (isNaN(year)) return null;
      } else return null;
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = monthNames.indexOf(monthName);
      if (month === -1) return null;
      const date = new Date(year, month, day);
      if (isNaN(date.getTime())) return null;
      return date.toISOString().split('T')[0];
    } catch {
      return null;
    }
  };

  const orderDatePickerRef = useRef<HTMLInputElement>(null);
  const expectedDeliveryDatePickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (customerOrderId) {
      fetchOrderData();
    }
  }, [customerOrderId]);

  const fetchOrderData = async () => {
    try {
      setLoadingData(true);
      const res = await fetch(`/api/customerorder/edit/${customerOrderId}`);

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();

      if (data.success) {
        const order = data.order;

        setOrderInfo({
          proposal_num: order.proposal_num || '',
          proposal_organization_name: order.proposal_organization_name || '',
          proposal_contact_name: order.proposal_contact_name || '',
          proposal_grand_total: order.proposal_grand_total || 0,
        });

        setFormData({
          order_num: order.customerorder_num || '',
          order_reference: (order.customerorder_order_reference && ['SO No', 'PO No', 'Contract No'].includes(order.customerorder_order_reference)) ? order.customerorder_order_reference : 'SO No',
          so_no: order.customerorder_so_no || '',
          order_date: order.customerorder_date?.split('T')[0] || '',
          order_expected_delivery_date: order.customerorder_expected_delivery_date?.split('T')[0] || '',
          shipping_same_as_billing: order.customerorder_shipping_same_as_billing ?? true,
          order_status: order.customerorder_status || 'pending',
          order_delivery_terms: order.customerorder_delivery_terms || '',
          order_payment_terms: order.customerorder_payment_terms || '',
          acceptance_terms: order.customerorder_acceptance_terms || '',
          acceptance_deadline: order.customerorder_acceptance_deadline?.split('T')[0] || '',
          delivery_schedule: order.customerorder_delivery_schedule || '',
          delivery_milestones: order.customerorder_delivery_milestones || '',
          place_of_delivery: order.customerorder_place_of_delivery || '',
          delivery_location_details: order.customerorder_delivery_location_details || '',
          ld_applicable: order.customerorder_ld_applicable || false,
          ld_percentage: order.customerorder_ld_percentage || '',
          ld_max_amount: order.customerorder_ld_max_amount || '',
          ld_terms: order.customerorder_ld_terms || '',
          mode_of_dispatch: order.customerorder_mode_of_dispatch || '',
          dispatch_details: order.customerorder_dispatch_details || '',
          taxes_duties: order.customerorder_taxes_duties || '',
          tax_compliance_terms: order.customerorder_tax_compliance_terms || '',
          inspection_terms: order.customerorder_inspection_terms || '',
          acceptance_criteria: order.customerorder_acceptance_criteria || '',
          inspection_location: order.customerorder_inspection_location || '',
          rejection_terms: order.customerorder_rejection_terms || '',
          rejection_timeframe: order.customerorder_rejection_timeframe || '',
          replacement_terms: order.customerorder_replacement_terms || '',
          warranty_period: order.customerorder_warranty_period || '',
          warranty_terms: order.customerorder_warranty_terms || '',
          guarantee_terms: order.customerorder_guarantee_terms || '',
          warranty_start_date: order.customerorder_warranty_start_date?.split('T')[0] || '',
          performance_security_required: order.customerorder_performance_security_required || false,
          performance_security_type: order.customerorder_performance_security_type || '',
          performance_security_percentage: order.customerorder_performance_security_percentage || '',
          performance_security_amount: order.customerorder_performance_security_amount || '',
          performance_security_terms: order.customerorder_performance_security_terms || '',
          confidentiality_terms: order.customerorder_confidentiality_terms || '',
          data_security_terms: order.customerorder_data_security_terms || '',
          nda_required: order.customerorder_nda_required || false,
          technical_specifications: order.customerorder_technical_specifications || '',
          compliance_standards: order.customerorder_compliance_standards || '',
          certification_required: order.customerorder_certification_required || '',
          termination_terms: order.customerorder_termination_terms || '',
          risk_purchase_clause: order.customerorder_risk_purchase_clause || '',
          termination_notice_period: order.customerorder_termination_notice_period || '',
          arbitration_terms: order.customerorder_arbitration_terms || '',
          jurisdiction: order.customerorder_jurisdiction || '',
          governing_law: order.customerorder_governing_law || '',
          force_majeure_terms: order.customerorder_force_majeure_terms || '',
          force_majeure_notification_period: order.customerorder_force_majeure_notification_period || '',
          packing_requirements: order.customerorder_packing_requirements || '',
          documentation_requirements: order.customerorder_documentation_requirements || '',
          labeling_requirements: order.customerorder_labeling_requirements || '',
          documents_required: order.customerorder_documents_required || '',
          document_submission_deadline: order.customerorder_document_submission_deadline?.split('T')[0] || '',
          document_submission_format: order.customerorder_document_submission_format || '',
          additional_terms: order.customerorder_additional_terms || '',
          special_conditions: order.customerorder_special_conditions || '',
          annexures: order.customerorder_annexures || '',
        });

        setBillingAddress({
          line1: order.customerorder_billing_address_line1 || '',
          line2: order.customerorder_billing_address_line2 || '',
          city: order.customerorder_billing_city || '',
          state: order.customerorder_billing_state || '',
          postal_code: order.customerorder_billing_postal_code || '',
          country: order.customerorder_billing_country || 'India',
        });

        setShippingAddress({
          line1: order.customerorder_shipping_address_line1 || '',
          line2: order.customerorder_shipping_address_line2 || '',
          city: order.customerorder_shipping_city || '',
          state: order.customerorder_shipping_state || '',
          postal_code: order.customerorder_shipping_postal_code || '',
          country: order.customerorder_shipping_country || 'India',
        });

        setProducts(data.products || []);
        setDeliverySchedules(data.delivery_schedules || []);
        
        // Calculate total order quantity
        const totalQty = (data.products || []).reduce((sum: number, p: any) => 
          sum + (parseFloat(p.customerorder_product_qty) || 0), 0
        );
        setTotalOrderQuantity(totalQty);
      } else {
        alert('Failed to load order: ' + data.message);
        router.push('/customerorder');
      }
    } catch (error) {
      console.error('❌ Error fetching order:', error);
      alert('Error loading order: ' + (error instanceof Error ? error.message : 'Unknown error'));
      router.push('/customerorder');
    } finally {
      setLoadingData(false);
    }
  };

  const handleProductChange = (index: number, field: string, value: any) => {
    const updatedProducts = [...products];
    updatedProducts[index] = { ...updatedProducts[index], [field]: value };

    const qty = parseFloat(updatedProducts[index].customerorder_product_qty as any) || 0;
    const unitPrice = parseFloat(updatedProducts[index].customerorder_unit_price as any) || 0;
    const gstRate = parseFloat(updatedProducts[index].customerorder_gst_rate as any) || 0;

    const subtotal = qty * unitPrice;
    const gstAmount = (subtotal * gstRate) / 100;
    const totalPrice = subtotal + gstAmount;

    updatedProducts[index].customerorder_subtotal = parseFloat(subtotal.toFixed(2));
    updatedProducts[index].customerorder_gst_amount = parseFloat(gstAmount.toFixed(2));
    updatedProducts[index].customerorder_total_price = parseFloat(totalPrice.toFixed(2));

    setProducts(updatedProducts);
  };

  // Function to calculate product totals
  const calculateProductTotals = (product: Product) => {
    const qty = Number(product.customerorder_product_qty) || 0;
    const unitPrice = Number(product.customerorder_unit_price) || 0;
    const subtotal = qty * unitPrice;
    const gstRate = Number(product.customerorder_gst_rate) || 0;
    const gstAmount = (subtotal * gstRate) / 100;
    const totalPrice = subtotal + gstAmount;

    return { subtotal, gstAmount, totalPrice };
  };

  // Delivery Schedule Handlers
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
          customerorder_id: parseInt(customerOrderId),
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
        
        // Recalculate total order quantity
        const totalQty = products.reduce((sum, p) => sum + (parseFloat(p.customerorder_product_qty.toString()) || 0), 0);
        setTotalOrderQuantity(totalQty);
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
      } else {
        alert(result.message || 'Failed to delete delivery schedule');
      }
    } catch (error) {
      console.error('Error deleting delivery schedule:', error);
      alert('Failed to delete delivery schedule');
    }
  };

  // Handle edit product
  const handleEditProduct = (index: number) => {
    setEditingProductIndex(index);
    setIsProductModalOpen(true);
  };

  // Handle close modal
  const handleCloseModal = () => {
    setIsProductModalOpen(false);
    setEditingProductIndex(null);
  };

  // Handle save product from modal
  const handleSaveProduct = (updatedProduct: Product) => {
    if (editingProductIndex !== null) {
      const { subtotal, gstAmount, totalPrice } = calculateProductTotals(updatedProduct);
      const updatedProducts = [...products];
      updatedProducts[editingProductIndex] = {
        ...updatedProduct,
        customerorder_subtotal: Number(subtotal.toFixed(2)),
        customerorder_gst_amount: Number(gstAmount.toFixed(2)),
        customerorder_total_price: Number(totalPrice.toFixed(2)),
        customerorder_product_qty: Number(updatedProduct.customerorder_product_qty),
        customerorder_unit_price: Number(updatedProduct.customerorder_unit_price),
        customerorder_gst_rate: Number(updatedProduct.customerorder_gst_rate),
      };
      setProducts(updatedProducts);
    }
    handleCloseModal();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (products.length === 0) {
      alert('At least one product is required');
      return;
    }

    setLoading(true);

    try {
      const orderProducts = products.map(p => ({
        product_id: p.product_id,
        quantity: p.customerorder_product_qty,
        unit_price: p.customerorder_unit_price,
        subtotal: p.customerorder_subtotal,
        gst_rate: p.customerorder_gst_rate,
        gst_amount: p.customerorder_gst_amount,
        total_price: p.customerorder_total_price,
        quantity_breakups: p.quantity_breakups || [],
      }));

      const res = await fetch(`/api/customerorder/edit/${customerOrderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          billing_address: billingAddress,
          shipping_address: formData.shipping_same_as_billing ? billingAddress : shippingAddress,
          products: orderProducts,
          user_id: 1,
        }),
      });

      const data = await res.json();

      if (data.success) {
        alert('Customer order updated successfully!');
        router.push('/customerorder/list');
      } else {
        alert(`Error: ${data.message}`);
      }
    } catch (error) {
      console.error('❌ Error updating order:', error);
      alert('Failed to update customer order: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'basic', label: 'Basic Info', icon: '📋' },
    { id: 'products', label: 'Products', icon: '📦' },
    { id: 'delivery-schedules', label: 'Delivery Schedules', icon: '📅' },
    { id: 'delivery', label: 'Delivery & Terms', icon: '🚚' },
    { id: 'payment', label: 'Dispatch & Payment', icon: '💰' },
    { id: 'quality', label: 'Quality & Warranty', icon: '✓' },
    { id: 'security', label: 'Security & Compliance', icon: '🔒' },
    { id: 'legal', label: 'Legal & Other Terms', icon: '⚖️' },
  ];

  const grandTotal = products.reduce((sum, p) => sum + (Number(p.customerorder_total_price) || 0), 0);

  if (loadingData) {
    return (
      <div className="ui-compact container mx-auto p-3 max-w-7xl">
        <div className="bg-white rounded-lg shadow-lg p-4">
          <div className="flex justify-center items-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading order data...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ui-compact container mx-auto p-3 max-w-7xl" style={{ position: 'relative', minHeight: '100vh' }}>
      <div className="flex justify-between items-center mb-3">
        <h1 className="text-gray-800">Edit Customer Order - {formData.order_num}</h1>
        <div className="flex gap-2">
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${formData.order_status === 'closed' ? 'bg-green-100 text-green-800' :
            formData.order_status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
              'bg-gray-100 text-gray-800'
            }`}>
            {formData.order_status}
          </span>
        </div>
      </div>

      <div className="border-b border-gray-200 mb-3">
        <nav className="flex space-x-1 overflow-x-auto" aria-label="Tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap py-1.5 px-2.5 border-b-2 font-medium text-[11px] transition-colors rounded-t ${activeTab === tab.id
                ? 'border-blue-500 text-blue-600 bg-blue-50'
                : 'border-transparent text-gray-600 hover:text-gray-700 hover:border-gray-300'
                }`}
            >
              <span className="mr-1 text-[12px]">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" style={{ position: 'relative', paddingBottom: '80px' }}>
        {activeTab === 'basic' && (
          <>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 pb-1">Basic Info</h2>

              <div className="bg-blue-50 p-3 rounded border border-blue-200">
                <h3 className="font-semibold mb-1 text-blue-900">Proposal Details</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-gray-600">Proposal:</span>
                    <p className="font-medium">{orderInfo.proposal_num || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Organization:</span>
                    <p className="font-medium">{orderInfo.proposal_organization_name || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Contact:</span>
                    <p className="font-medium">{orderInfo.proposal_contact_name || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Proposal Grand Total:</span>
                    <p className="font-medium text-blue-700">
                      ₹{orderInfo.proposal_grand_total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Order Number</label>
                  <input type="text" value={formData.order_num} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded bg-gray-50" readOnly />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Order Reference</label>
                  <select
                    value={formData.order_reference}
                    onChange={(e) => setFormData({ ...formData, order_reference: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="SO No">SO No</option>
                    <option value="PO No">PO No</option>
                    <option value="Contract No">Contract No</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{formData.order_reference}</label>
                  <input
                    type="text"
                    value={formData.so_no}
                    onChange={(e) => setFormData({ ...formData, so_no: e.target.value })}
                    placeholder={formData.order_reference === 'SO No' ? 'Sales Order Number' : formData.order_reference === 'PO No' ? 'Purchase Order Number' : 'Contract Number'}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Order Date <span className="text-red-500">*</span></label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={formData.order_date ? formatDateToCustomFormat(formData.order_date) : ''}
                      onChange={(e) => setFormData({ ...formData, order_date: e.target.value })}
                      onBlur={(e) => {
                        const inputValue = e.target.value.trim();
                        if (!inputValue) {
                          setFormData(prev => ({ ...prev, order_date: '' }));
                          return;
                        }
                        const parsed = parseCustomDateFormat(inputValue);
                        if (parsed) {
                          setFormData(prev => ({ ...prev, order_date: parsed }));
                        } else {
                          alert('Please enter date in format: dd-month-yyyy (e.g., 05-Jan-2026)');
                        }
                      }}
                      placeholder="dd-month-yyyy"
                      className="w-full px-3 py-1.5 pr-8 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      required
                    />
                    <input
                      type="date"
                      ref={orderDatePickerRef}
                      value={formData.order_date && /^\d{4}-\d{2}-\d{2}$/.test(formData.order_date) ? formData.order_date : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v) setFormData(prev => ({ ...prev, order_date: v }));
                      }}
                      className="absolute opacity-0 pointer-events-none"
                      style={{ width: 0, height: 0 }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const el = orderDatePickerRef.current;
                        if (!el) return;
                        if ('showPicker' in HTMLInputElement.prototype) {
                          try { el.showPicker(); } catch { el.focus(); el.click(); }
                        } else { el.focus(); el.click(); }
                      }}
                      className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 cursor-pointer"
                      title="Open calendar"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Expected Delivery Date</label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={formData.order_expected_delivery_date ? formatDateToCustomFormat(formData.order_expected_delivery_date) : ''}
                      onChange={(e) => setFormData({ ...formData, order_expected_delivery_date: e.target.value })}
                      onBlur={(e) => {
                        const inputValue = e.target.value.trim();
                        if (!inputValue) {
                          setFormData(prev => ({ ...prev, order_expected_delivery_date: '' }));
                          return;
                        }
                        const parsed = parseCustomDateFormat(inputValue);
                        if (parsed) {
                          setFormData(prev => ({ ...prev, order_expected_delivery_date: parsed }));
                        } else {
                          alert('Please enter date in format: dd-month-yyyy (e.g., 05-Jan-2026)');
                        }
                      }}
                      placeholder="dd-month-yyyy"
                      className="w-full px-3 py-1.5 pr-8 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                    <input
                      type="date"
                      ref={expectedDeliveryDatePickerRef}
                      value={formData.order_expected_delivery_date && /^\d{4}-\d{2}-\d{2}$/.test(formData.order_expected_delivery_date) ? formData.order_expected_delivery_date : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v) setFormData(prev => ({ ...prev, order_expected_delivery_date: v }));
                      }}
                      className="absolute opacity-0 pointer-events-none"
                      style={{ width: 0, height: 0 }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const el = expectedDeliveryDatePickerRef.current;
                        if (!el) return;
                        if ('showPicker' in HTMLInputElement.prototype) {
                          try { el.showPicker(); } catch { el.focus(); el.click(); }
                        } else { el.focus(); el.click(); }
                      }}
                      className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 cursor-pointer"
                      title="Open calendar"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Order Status</label>
                  <select value={formData.order_status} onChange={(e) => setFormData({ ...formData, order_status: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500">
                    <option value="pending">Pending</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="font-semibold text-gray-800 pb-1">Billing Address</h2>
              <div className="bg-gray-50 p-2.5 rounded">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Address Line 1</label><input type="text" value={billingAddress.line1} onChange={(e) => setBillingAddress({ ...billingAddress, line1: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Address Line 2</label><input type="text" value={billingAddress.line2} onChange={(e) => setBillingAddress({ ...billingAddress, line2: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">City</label><input type="text" value={billingAddress.city} onChange={(e) => setBillingAddress({ ...billingAddress, city: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">State</label><input type="text" value={billingAddress.state} onChange={(e) => setBillingAddress({ ...billingAddress, state: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Postal Code</label><input type="text" value={billingAddress.postal_code} onChange={(e) => setBillingAddress({ ...billingAddress, postal_code: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between pb-1">
                <h2 className="font-semibold text-gray-800">Shipping Address</h2>
                <label className="flex items-center space-x-2">
                  <input type="checkbox" checked={formData.shipping_same_as_billing} onChange={(e) => setFormData({ ...formData, shipping_same_as_billing: e.target.checked })} className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" />
                  <span className="text-xs text-gray-700">Same as billing address</span>
                </label>
              </div>
              {!formData.shipping_same_as_billing && (
                <div className="bg-gray-50 p-2.5 rounded">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Address Line 1</label><input type="text" value={shippingAddress.line1} onChange={(e) => setShippingAddress({ ...shippingAddress, line1: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Address Line 2</label><input type="text" value={shippingAddress.line2} onChange={(e) => setShippingAddress({ ...shippingAddress, line2: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">City</label><input type="text" value={shippingAddress.city} onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">State</label><input type="text" value={shippingAddress.state} onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Postal Code</label><input type="text" value={shippingAddress.postal_code} onChange={(e) => setShippingAddress({ ...shippingAddress, postal_code: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  </div>
                </div>
              )}
            </div>

          </>
        )}

        {/* Tab: Products */}
        {activeTab === 'products' && (
          <>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 pb-1">Order Products</h2>

              {products.length === 0 ? (
                <div className="bg-yellow-50 border border-yellow-200 rounded p-3">
                  <p className="text-yellow-800 text-xs">No products found for this order.</p>
                </div>
              ) : (
                <div className="bg-white border border-gray-200 rounded overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
                          <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Quantity</th>
                          <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Unit Price</th>
                          <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                          <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">GST Rate %</th>
                          <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">GST Amount</th>
                          <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                          <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {products.map((product, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-3 py-2 text-xs font-medium">{product.product_name}</td>
                            <td className="px-3 py-2 text-xs text-gray-600">{product.product_code}</td>
                            <td className="px-3 py-2 text-xs text-right font-medium">
                              {product.customerorder_product_qty}
                            </td>
                            <td className="px-3 py-2 text-xs text-right font-medium">
                              ₹{(product.customerorder_unit_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-2 text-xs text-right font-medium">
                              ₹{(product.customerorder_subtotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-2 text-xs text-right font-medium">
                              {product.customerorder_gst_rate}%
                            </td>
                            <td className="px-3 py-2 text-xs text-right">
                              ₹{(product.customerorder_gst_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-2 text-xs text-right font-semibold text-blue-700">
                              ₹{(product.customerorder_total_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleEditProduct(idx)}
                                className="inline-flex items-center justify-center text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                                title="Edit Product"
                              >
                                <PencilIcon className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-50 border-t-2 border-gray-300">
                        <tr>
                          <td colSpan={7} className="px-3 py-2 text-right text-xs font-semibold text-gray-700">
                            Subtotal:
                          </td>
                          <td className="px-3 py-2 text-right text-xs font-semibold text-gray-900">
                            ₹{products.reduce((sum, p) => sum + (Number(p.customerorder_subtotal) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-2"></td>
                        </tr>
                        <tr>
                          <td colSpan={7} className="px-3 py-2 text-right text-xs font-semibold text-gray-700">
                            Total GST:
                          </td>
                          <td className="px-3 py-2 text-right text-xs font-semibold text-gray-900">
                            ₹{products.reduce((sum, p) => sum + (Number(p.customerorder_gst_amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-2"></td>
                        </tr>
                        <tr className="border-t border-gray-400">
                          <td colSpan={7} className="px-3 py-2 text-right text-sm font-bold text-gray-900">
                            Grand Total:
                          </td>
                          <td className="px-3 py-2 text-right text-base font-bold text-blue-700">
                            ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-2"></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Tab: Delivery Schedules */}
        {activeTab === 'delivery-schedules' && (
          <>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h2 className="text-base font-semibold text-gray-800 pb-1">Delivery Schedules</h2>
                {!showAddScheduleForm && (
                  <button
                    type="button"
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
                      type="button"
                      onClick={() => {
                        setShowAddScheduleForm(false);
                        setEditingScheduleId(null);
                        setScheduleForm({ schedule_quantity: '', delivery_date: '' });
                      }}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Quantity <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={scheduleForm.schedule_quantity}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, schedule_quantity: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter quantity"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Delivery Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={scheduleForm.delivery_date}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, delivery_date: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <button
                        type="button"
                        onClick={editingScheduleId ? handleUpdateSchedule : handleAddSchedule}
                        disabled={savingSchedule}
                        className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                      >
                        {savingSchedule ? 'Saving...' : editingScheduleId ? 'Update' : 'Add'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddScheduleForm(false);
                          setEditingScheduleId(null);
                          setScheduleForm({ schedule_quantity: '', due_date: '' });
                        }}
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
                <div className="bg-white border border-gray-200 rounded overflow-hidden">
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
                              {schedule.delivery_date ? new Date(schedule.delivery_date).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              }) : 'N/A'}
                            </td>
                            <td className="px-3 py-2 text-center border">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingScheduleId(schedule.delivery_schedule_id);
                                    setScheduleForm({
                                      schedule_quantity: schedule.schedule_quantity.toString(),
                                      delivery_date: schedule.delivery_date,
                                    });
                                    setShowAddScheduleForm(true);
                                  }}
                                  className="p-1 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded"
                                  title="Edit Schedule"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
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
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500 bg-white border border-gray-200 rounded">
                  <CalendarDays className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                  <p className="text-sm">No delivery schedules added yet</p>
                  {!showAddScheduleForm && (
                    <button
                      type="button"
                      onClick={() => setShowAddScheduleForm(true)}
                      className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
                    >
                      Add First Schedule
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Tab 2: Delivery & Terms */}
        {activeTab === 'delivery' && (
          <>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 pb-1">1. Order Acceptance</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="md:col-span-2"><label className="block text-xs font-medium text-gray-700 mb-1">Acceptance Terms</label><textarea value={formData.acceptance_terms} onChange={(e) => setFormData({ ...formData, acceptance_terms: e.target.value })} rows={3} placeholder="Enter order acceptance terms" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Acceptance Deadline</label><input type="date" value={formData.acceptance_deadline} onChange={(e) => setFormData({ ...formData, acceptance_deadline: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">2 & 3. Delivery Terms & Schedule</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Delivery Terms</label><textarea value={formData.order_delivery_terms} onChange={(e) => setFormData({ ...formData, order_delivery_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Delivery Schedule</label><textarea value={formData.delivery_schedule} onChange={(e) => setFormData({ ...formData, delivery_schedule: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Delivery Milestones</label><textarea value={formData.delivery_milestones} onChange={(e) => setFormData({ ...formData, delivery_milestones: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">4. Place of Delivery</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Place of Delivery</label><input type="text" value={formData.place_of_delivery} onChange={(e) => setFormData({ ...formData, place_of_delivery: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Delivery Location Details</label><textarea value={formData.delivery_location_details} onChange={(e) => setFormData({ ...formData, delivery_location_details: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">5. Liquidated Damages (LD)</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex items-center space-x-2"><input type="checkbox" checked={formData.ld_applicable} onChange={(e) => setFormData({ ...formData, ld_applicable: e.target.checked })} className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" /><label className="text-xs font-medium text-gray-700">LD Applicable</label></div>
                  {formData.ld_applicable && (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div><label className="block text-xs font-medium text-gray-700 mb-1">LD Percentage</label><input type="text" value={formData.ld_percentage} onChange={(e) => setFormData({ ...formData, ld_percentage: e.target.value })} placeholder="e.g., 0.5%" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                        <div><label className="block text-xs font-medium text-gray-700 mb-1">Maximum LD Amount</label><input type="text" value={formData.ld_max_amount} onChange={(e) => setFormData({ ...formData, ld_max_amount: e.target.value })} placeholder="e.g., ₹50,000" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                      </div>
                      <div><label className="block text-xs font-medium text-gray-700 mb-1">LD Terms</label><textarea value={formData.ld_terms} onChange={(e) => setFormData({ ...formData, ld_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tab 3: Dispatch & Payment */}
        {activeTab === 'payment' && (
          <>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">6. Mode of Dispatch</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Mode of Dispatch</label><select value={formData.mode_of_dispatch} onChange={(e) => setFormData({ ...formData, mode_of_dispatch: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"><option value="">Select mode</option><option value="inhand">Inhand</option><option value="road">Road Transport</option><option value="rail">Rail</option><option value="air">Air</option><option value="sea">Sea</option><option value="courier">Courier</option></select></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Dispatch Details</label><textarea value={formData.dispatch_details} onChange={(e) => setFormData({ ...formData, dispatch_details: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">7. Payment Terms</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Payment Terms</label><textarea value={formData.order_payment_terms} onChange={(e) => setFormData({ ...formData, order_payment_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">8. Taxes & Duties</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Taxes & Duties</label><textarea value={formData.taxes_duties} onChange={(e) => setFormData({ ...formData, taxes_duties: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Tax Compliance Terms</label><textarea value={formData.tax_compliance_terms} onChange={(e) => setFormData({ ...formData, tax_compliance_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tab 4: Quality & Warranty */}
        {activeTab === 'quality' && (
          <>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">9. Inspection & Acceptance</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Inspection Terms</label><textarea value={formData.inspection_terms} onChange={(e) => setFormData({ ...formData, inspection_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Acceptance Criteria</label><textarea value={formData.acceptance_criteria} onChange={(e) => setFormData({ ...formData, acceptance_criteria: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Inspection Location</label><input type="text" value={formData.inspection_location} onChange={(e) => setFormData({ ...formData, inspection_location: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">10. Rejection Clause</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Rejection Terms</label><textarea value={formData.rejection_terms} onChange={(e) => setFormData({ ...formData, rejection_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Rejection Timeframe</label><input type="text" value={formData.rejection_timeframe} onChange={(e) => setFormData({ ...formData, rejection_timeframe: e.target.value })} placeholder="e.g., 7 days" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Replacement Terms</label><textarea value={formData.replacement_terms} onChange={(e) => setFormData({ ...formData, replacement_terms: e.target.value })} rows={2} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">11. Warranty / Guarantee</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Warranty Period</label><input type="text" value={formData.warranty_period} onChange={(e) => setFormData({ ...formData, warranty_period: e.target.value })} placeholder="e.g., 12 months" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Warranty Start Date</label><input type="date" value={formData.warranty_start_date} onChange={(e) => setFormData({ ...formData, warranty_start_date: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  </div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Warranty Terms</label><textarea value={formData.warranty_terms} onChange={(e) => setFormData({ ...formData, warranty_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Guarantee Terms</label><textarea value={formData.guarantee_terms} onChange={(e) => setFormData({ ...formData, guarantee_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tab 5: Security & Compliance */}
        {activeTab === 'security' && (
          <>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">12. Performance Security</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex items-center space-x-2"><input type="checkbox" checked={formData.performance_security_required} onChange={(e) => setFormData({ ...formData, performance_security_required: e.target.checked })} className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" /><label className="text-sm font-medium text-gray-700">Performance Security Required</label></div>
                  {formData.performance_security_required && (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div><label className="block text-xs font-medium text-gray-700 mb-1">Security Type</label><select value={formData.performance_security_type} onChange={(e) => setFormData({ ...formData, performance_security_type: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"><option value="">Select type</option><option value="bank_guarantee">Bank Guarantee</option><option value="term_deposit">Term Deposit</option><option value="insurance_bond">Insurance Bond</option></select></div>
                        <div><label className="block text-xs font-medium text-gray-700 mb-1">Security Percentage</label><input type="text" value={formData.performance_security_percentage} onChange={(e) => setFormData({ ...formData, performance_security_percentage: e.target.value })} placeholder="e.g., 5%" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                      </div>
                      <div><label className="block text-xs font-medium text-gray-700 mb-1">Security Amount</label><input type="text" value={formData.performance_security_amount} onChange={(e) => setFormData({ ...formData, performance_security_amount: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                      <div><label className="block text-xs font-medium text-gray-700 mb-1">Security Terms</label><textarea value={formData.performance_security_terms} onChange={(e) => setFormData({ ...formData, performance_security_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">13. Confidentiality & Security</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex items-center space-x-2"><input type="checkbox" checked={formData.nda_required} onChange={(e) => setFormData({ ...formData, nda_required: e.target.checked })} className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" /><label className="text-sm font-medium text-gray-700">NDA Required</label></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Confidentiality Terms</label><textarea value={formData.confidentiality_terms} onChange={(e) => setFormData({ ...formData, confidentiality_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Data Security Terms</label><textarea value={formData.data_security_terms} onChange={(e) => setFormData({ ...formData, data_security_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">14. Technical Compliance</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Technical Specifications</label><textarea value={formData.technical_specifications} onChange={(e) => setFormData({ ...formData, technical_specifications: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Compliance Standards</label><textarea value={formData.compliance_standards} onChange={(e) => setFormData({ ...formData, compliance_standards: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Certification Required</label><input type="text" value={formData.certification_required} onChange={(e) => setFormData({ ...formData, certification_required: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tab 6: Legal & Other Terms */}
        {activeTab === 'legal' && (
          <>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">15. Termination / Risk Purchase</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Termination Terms</label><textarea value={formData.termination_terms} onChange={(e) => setFormData({ ...formData, termination_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Risk Purchase Clause</label><textarea value={formData.risk_purchase_clause} onChange={(e) => setFormData({ ...formData, risk_purchase_clause: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Termination Notice Period</label><input type="text" value={formData.termination_notice_period} onChange={(e) => setFormData({ ...formData, termination_notice_period: e.target.value })} placeholder="e.g., 30 days" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">16. Arbitration & Jurisdiction</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Arbitration Terms</label><textarea value={formData.arbitration_terms} onChange={(e) => setFormData({ ...formData, arbitration_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Jurisdiction</label><input type="text" value={formData.jurisdiction} onChange={(e) => setFormData({ ...formData, jurisdiction: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Governing Law</label><input type="text" value={formData.governing_law} onChange={(e) => setFormData({ ...formData, governing_law: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">17. Force Majeure</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Force Majeure Terms</label><textarea value={formData.force_majeure_terms} onChange={(e) => setFormData({ ...formData, force_majeure_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Notification Period</label><input type="text" value={formData.force_majeure_notification_period} onChange={(e) => setFormData({ ...formData, force_majeure_notification_period: e.target.value })} placeholder="e.g., 7 days" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">18. Packing & Documentation</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Packing Requirements</label><textarea value={formData.packing_requirements} onChange={(e) => setFormData({ ...formData, packing_requirements: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Documentation Requirements</label><textarea value={formData.documentation_requirements} onChange={(e) => setFormData({ ...formData, documentation_requirements: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Labeling Requirements</label><textarea value={formData.labeling_requirements} onChange={(e) => setFormData({ ...formData, labeling_requirements: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">19. Submission of Documents</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Documents Required</label><textarea value={formData.documents_required} onChange={(e) => setFormData({ ...formData, documents_required: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Submission Deadline</label><input type="date" value={formData.document_submission_deadline} onChange={(e) => setFormData({ ...formData, document_submission_deadline: e.target.value })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Submission Format</label><input type="text" value={formData.document_submission_format} onChange={(e) => setFormData({ ...formData, document_submission_format: e.target.value })} placeholder="e.g., PDF, Hard Copy" className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">20. Others</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Additional Terms</label><textarea value={formData.additional_terms} onChange={(e) => setFormData({ ...formData, additional_terms: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Special Conditions</label><textarea value={formData.special_conditions} onChange={(e) => setFormData({ ...formData, special_conditions: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Annexures</label><textarea value={formData.annexures} onChange={(e) => setFormData({ ...formData, annexures: e.target.value })} rows={3} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" /></div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Action Buttons */}
        <div
          className="action-bar-sticky flex justify-between items-center space-x-3 pt-3 mt-3 border-t bg-white px-2 py-2"
          style={{
            position: 'sticky',
            bottom: 0,
            backgroundColor: '#ffffff',
            zIndex: 100,
            paddingTop: '12px',
            paddingBottom: '12px',
            paddingLeft: '8px',
            paddingRight: '8px',
            borderTop: '1px solid #e5e7eb',
            marginTop: '12px'
          }}
        >
          <div className="flex space-x-2">
            {activeTab !== 'basic' && (
              <button
                type="button"
                onClick={() => {
                  const currentIndex = tabs.findIndex(t => t.id === activeTab);
                  if (currentIndex > 0) setActiveTab(tabs[currentIndex - 1].id);
                }}
                className="border border-gray-300 rounded text-gray-700 hover:bg-gray-50 transition-colors"
                style={{
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 500,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                  backgroundColor: '#ffffff',
                  border: '1px solid #d1d5db',
                  borderRadius: '4px'
                }}
                disabled={loading}
              >
                ← Previous
              </button>
            )}
            {activeTab !== 'legal' && (
              <button
                type="button"
                onClick={() => {
                  const currentIndex = tabs.findIndex(t => t.id === activeTab);
                  if (currentIndex < tabs.length - 1) setActiveTab(tabs[currentIndex + 1].id);
                }}
                className="border border-gray-300 rounded text-gray-700 hover:bg-gray-50 transition-colors"
                style={{
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 500,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                  backgroundColor: '#ffffff',
                  border: '1px solid #d1d5db',
                  borderRadius: '4px'
                }}
                disabled={loading}
              >
                Next →
              </button>
            )}
          </div>

          <div className="flex space-x-2">
            <button
              type="button"
              onClick={() => router.push('/customerorder/list')}
              className="border border-gray-300 rounded text-gray-700 hover:bg-gray-50 transition-colors"
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 500,
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1,
                backgroundColor: '#ffffff',
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                color: '#374151'
              }}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || products.length === 0}
              className="bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 500,
                cursor: (loading || products.length === 0) ? 'not-allowed' : 'pointer',
                backgroundColor: (loading || products.length === 0) ? '#9ca3af' : '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px'
              }}
            >
              {loading ? 'Updating...' : 'Update Order'}
            </button>
          </div>
        </div>
      </form>

      {/* Product Edit Modal */}
      {isProductModalOpen && editingProductIndex !== null && editingProductIndex >= 0 && products[editingProductIndex] && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[200]">
          <div className="bg-white rounded p-4 w-full max-w-lg m-3 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-sm font-semibold text-gray-900">Edit Product</h2>
              <button
                onClick={handleCloseModal}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ProductEditModal
              product={products[editingProductIndex]}
              onSave={handleSaveProduct}
              onCancel={handleCloseModal}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// Product Edit Modal Component
function ProductEditModal({ product, onSave, onCancel }: { product: Product; onSave: (product: Product) => void; onCancel: () => void }) {
  const [editedProduct, setEditedProduct] = useState<Product>({ ...product });
  const [hasBreakups, setHasBreakups] = useState(false);

  // Date formatting functions
  const formatDateToCustomFormat = (dateString: string): string => {
    if (!dateString) return '';
    if (dateString.includes('-') && dateString.length <= 10) {
      const parts = dateString.split('-');
      if (parts.length === 3 && parts[1].length === 3 && isNaN(parseInt(parts[1], 10))) {
        return dateString;
      }
    }
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      const day = date.getDate().toString().padStart(2, '0');
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = monthNames[date.getMonth()];
      const year = date.getFullYear().toString();
      return `${day}-${month}-${year}`;
    } catch {
      return dateString;
    }
  };

  const parseCustomDateFormat = (dateString: string): string | null => {
    if (!dateString?.trim()) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())) return dateString.trim();
    try {
      const parts = dateString.trim().split('-');
      if (parts.length !== 3) return null;
      const day = parseInt(parts[0], 10);
      const monthName = parts[1];
      const yearStr = parts[2];
      if (isNaN(day) || day < 1 || day > 31) return null;
      let year: number;
      if (yearStr.length === 2) {
        const yearNum = parseInt(yearStr, 10);
        if (isNaN(yearNum)) return null;
        year = yearNum <= 30 ? 2000 + yearNum : 1900 + yearNum;
      } else if (yearStr.length === 4) {
        year = parseInt(yearStr, 10);
        if (isNaN(year)) return null;
      } else return null;
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = monthNames.indexOf(monthName);
      if (month === -1) return null;
      const date = new Date(year, month, day);
      if (isNaN(date.getTime())) return null;
      return date.toISOString().split('T')[0];
    } catch {
      return null;
    }
  };

  // Initialize breakups state
  useEffect(() => {
    if (!editedProduct.quantity_breakups) {
      setEditedProduct(prev => ({ ...prev, quantity_breakups: [] }));
    }
  }, []);

  // Update hasBreakups whenever quantity_breakups changes
  useEffect(() => {
    setHasBreakups((editedProduct.quantity_breakups?.length || 0) > 0);
  }, [editedProduct.quantity_breakups]);

  // Auto-calculate total quantity from breakups (always enabled)
  useEffect(() => {
    if (editedProduct.quantity_breakups && editedProduct.quantity_breakups.length > 0) {
      const totalQty = editedProduct.quantity_breakups.reduce((sum, breakup) => {
        return sum + (Number(breakup.breakup_quantity) || 0);
      }, 0);
      setEditedProduct(prev => ({
        ...prev,
        customerorder_product_qty: totalQty
      }));
    }
  }, [editedProduct.quantity_breakups]);

  // Recalculate totals when qty, price, or gst changes
  useEffect(() => {
    const qty = Number(editedProduct.customerorder_product_qty) || 0;
    const unitPrice = Number(editedProduct.customerorder_unit_price) || 0;
    const subtotal = qty * unitPrice;
    const gstRate = Number(editedProduct.customerorder_gst_rate) || 0;
    const gstAmount = (subtotal * gstRate) / 100;
    const totalPrice = subtotal + gstAmount;

    setEditedProduct(prev => ({
      ...prev,
      customerorder_subtotal: Number(subtotal.toFixed(2)),
      customerorder_gst_amount: Number(gstAmount.toFixed(2)),
      customerorder_total_price: Number(totalPrice.toFixed(2)),
    }));
  }, [editedProduct.customerorder_product_qty, editedProduct.customerorder_unit_price, editedProduct.customerorder_gst_rate]);

  const handleAddBreakup = () => {
    const newBreakup: QuantityBreakup = {
      breakup_quantity: 0,
      breakup_delivery_date: '',
    };
    setEditedProduct(prev => ({
      ...prev,
      quantity_breakups: [...(prev.quantity_breakups || []), newBreakup]
    }));
  };

  const handleRemoveBreakup = (index: number) => {
    setEditedProduct(prev => ({
      ...prev,
      quantity_breakups: (prev.quantity_breakups || []).filter((_, i) => i !== index)
    }));
  };

  const handleBreakupChange = (index: number, field: keyof QuantityBreakup, value: any) => {
    setEditedProduct(prev => {
      const updatedBreakups = [...(prev.quantity_breakups || [])];
      updatedBreakups[index] = { ...updatedBreakups[index], [field]: value };
      return { ...prev, quantity_breakups: updatedBreakups };
    });
  };

  const handleSave = () => {
    if (editedProduct.customerorder_product_qty <= 0 || editedProduct.customerorder_unit_price <= 0) {
      alert('Please enter valid quantity and unit price');
      return;
    }

    // Quantity breakups are now mandatory - all quantities must be split
    if (!editedProduct.quantity_breakups || editedProduct.quantity_breakups.length === 0) {
      alert('Please add quantity breakups. All quantities must be split with delivery dates.');
      return;
    }

    // Validate breakups
    const totalBreakupQty = editedProduct.quantity_breakups.reduce((sum, breakup) => {
      return sum + (Number(breakup.breakup_quantity) || 0);
    }, 0);

    if (totalBreakupQty !== editedProduct.customerorder_product_qty) {
      alert(`Total breakup quantity (${totalBreakupQty}) must match product quantity (${editedProduct.customerorder_product_qty})`);
      return;
    }

    // Check for missing delivery dates
    const missingDates = editedProduct.quantity_breakups.some(breakup => !breakup.breakup_delivery_date);
    if (missingDates) {
      alert('Please provide delivery dates for all quantity breakups');
      return;
    }

    onSave(editedProduct);
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block font-medium mb-1">Product Name</label>
          <input
            type="text"
            value={editedProduct.product_name || ''}
            readOnly
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Product Code</label>
          <input
            type="text"
            value={editedProduct.product_code || ''}
            readOnly
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block font-medium mb-1">
            Quantity <span className="text-gray-500 text-[10px]">(Auto-calculated from breakups)</span>
          </label>
          <input
            type="number"
            value={editedProduct.customerorder_product_qty}
            onChange={(e) => {
              const qty = parseFloat(e.target.value) || 0;
              setEditedProduct(prev => ({ ...prev, customerorder_product_qty: qty }));
            }}
            min="0"
            step="1"
            readOnly={true}
            disabled={true}
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">Unit Price (₹) *</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={editedProduct.customerorder_unit_price}
            onChange={(e) => {
              const unitPrice = parseFloat(e.target.value) || 0;
              setEditedProduct(prev => ({ ...prev, customerorder_unit_price: unitPrice }));
            }}
            placeholder="Enter unit price"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* GST Rate field */}
      <div>
        <label className="block font-medium mb-1">GST Rate (%)</label>
        <input
          type="number"
          step="0.01"
          min="0"
          max="100"
          value={editedProduct.customerorder_gst_rate}
          onChange={(e) => {
            const gstRate = parseFloat(e.target.value) || 0;
            setEditedProduct(prev => ({ ...prev, customerorder_gst_rate: gstRate }));
          }}
          placeholder="18"
          className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {/* Quantity Breakups Section */}
      <div className="border-t pt-3">
        <div className="flex justify-between items-center mb-2">
          <label className="block font-semibold">
            Quantity Breakups <span className="text-red-500">*</span>
            <span className="text-gray-500 text-[10px] font-normal ml-1">(All quantities must be split)</span>
          </label>
          <button
            type="button"
            onClick={handleAddBreakup}
            className="px-3 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700 transition-colors"
          >
            + Add Breakup
          </button>
        </div>

        {editedProduct.quantity_breakups && editedProduct.quantity_breakups.length > 0 && (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {editedProduct.quantity_breakups.map((breakup, index) => (
              <div key={index} className="bg-gray-50 p-2 rounded border border-gray-200">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-medium text-gray-700">Breakup #{index + 1}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBreakup(index)}
                    className="text-red-600 hover:text-red-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-medium text-gray-600 mb-1">Quantity</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={breakup.breakup_quantity}
                      onChange={(e) => handleBreakupChange(index, 'breakup_quantity', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-gray-600 mb-1">Delivery Date</label>
                    <input
                      type="text"
                      value={breakup.breakup_delivery_date ? formatDateToCustomFormat(breakup.breakup_delivery_date) : ''}
                      onChange={(e) => handleBreakupChange(index, 'breakup_delivery_date', e.target.value)}
                      onBlur={(e) => {
                        const inputValue = e.target.value.trim();
                        if (!inputValue) {
                          handleBreakupChange(index, 'breakup_delivery_date', '');
                          return;
                        }
                        const parsed = parseCustomDateFormat(inputValue);
                        if (parsed) {
                          handleBreakupChange(index, 'breakup_delivery_date', parsed);
                        } else {
                          alert('Please enter date in format: dd-month-yyyy (e.g., 05-Jan-2026)');
                        }
                      }}
                      placeholder="dd-month-yyyy"
                      className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            ))}
            <div className="bg-blue-50 p-2 rounded border border-blue-200">
              <p className="text-[10px] text-blue-800">
                <strong>Total Breakup Quantity:</strong> {editedProduct.quantity_breakups.reduce((sum, b) => sum + (Number(b.breakup_quantity) || 0), 0)} / {editedProduct.customerorder_product_qty}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block font-medium mb-1">Subtotal (₹)</label>
          <input
            type="text"
            value={editedProduct.customerorder_subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            readOnly
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-medium"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">GST Amount (₹)</label>
          <input
            type="text"
            value={editedProduct.customerorder_gst_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            readOnly
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-medium"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">Total Price (₹)</label>
          <input
            type="text"
            value={editedProduct.customerorder_total_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            readOnly
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-semibold"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-1.5 text-xs font-medium text-gray-700 bg-gray-200 rounded hover:bg-gray-300 transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-1.5 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700 transition-colors"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}