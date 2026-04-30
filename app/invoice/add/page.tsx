// app/invoice/add/page.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';
import { Receipt, Calendar, DollarSign, Package, Edit, X, Plus, Trash2 } from 'lucide-react';

interface CustomerOrder {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_date: string;
  customerorder_grand_total: number;
  customerorder_subtotal: number;
  customerorder_total_gst: number;
  customer_name: string;
  customer_short_name: string;
  customer_contact_person: string;
  customer_mail_id: string;
  customer_contact_number: string;
  customer_gst_num: string;
  organization_name: string;
  customerorder_billing_address_line1: string;
  customerorder_billing_address_line2: string;
  customerorder_billing_city: string;
  customerorder_billing_state: string;
  customerorder_billing_postal_code: string;
  customerorder_billing_country: string;
  customerorder_shipping_address_line1: string;
  customerorder_shipping_address_line2: string;
  customerorder_shipping_city: string;
  customerorder_shipping_state: string;
  customerorder_shipping_postal_code: string;
  customerorder_shipping_country: string;
  customerorder_payment_terms: string;
}

interface OrderProduct {
  product_id: number;
  product_name: string;
  product_code: string;
  product_hsn_code: string;
  product_uom: string;
  customerorder_product_qty: number;
  customerorder_unit_price: number;
  customerorder_subtotal: number;
  customerorder_gst_rate: number;
  customerorder_gst_amount: number;
  customerorder_total_price: number;
  page_break?: boolean;
}

interface DeliverySchedule {
  schedule_amount: number;
  due_date: string;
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

export default function AddInvoice() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [loading, setLoading] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(null);
  const [products, setProducts] = useState<OrderProduct[]>([]);
  const [deliverySchedules, setDeliverySchedules] = useState<DeliverySchedule[]>([]);
  const [activeTab, setActiveTab] = useState('basic');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProductIndex, setEditingProductIndex] = useState<number | null>(null);
  const [editingProduct, setEditingProduct] = useState<{
    quantity: number;
    unit_price: number;
    gst_rate: number;
    page_break: boolean;
  } | null>(null);

  // Ref to track current selection so we ignore stale fetch responses (race condition fix)
  const selectedOrderIdRef = useRef<string>('');
  selectedOrderIdRef.current = selectedOrderId;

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

  const invoiceDatePickerRef = useRef<HTMLInputElement>(null);
  const dueDatePickerRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    invoice_num: '',
    invoice_date: '',
    invoice_due_date: '',
    invoice_status: 'pending',
    invoice_notes: '',
    payment_mode: 'By DD/NEFT/RTGS & AT PAR Payable Cheques Only',
    payment_terms: '',
    customer_pan: '',
    kind_attention: '',
    gst_certificate_text: 'I/We hereby certify that our Registration Certificate under the Indian GST Act is in force on the date on which the sale of the goods specified in this Invoice is made by me/us and that the transaction of sale covered by this Invoice has been effected by me/us and it shall be accounted for in the turnover of sales.',
    terms_and_conditions: '1) Disputes restricted to jurisdiction of twin cities of Hyderabad and Secunderabad\n2) Overdue Payments will attract 24% Interest\n3) Goods once sold cannot be taken back or exchanged',
  });

  useEffect(() => {
    if (sessionLoading) return;

    if (!employee) {
      router.replace('/login');
      return;
    }

    fetchOrders();
  }, [employee, sessionLoading, router]);

  useEffect(() => {
    if (selectedOrderId) {
      handleOrderChange(selectedOrderId);
    } else {
      setSelectedOrder(null);
      setProducts([]);
      setDeliverySchedules([]);
    }
  }, [selectedOrderId]);

  const fetchOrders = async () => {
    try {
      const response = await fetch('/api/customerorder/list?limit=1000&status=approved');
      const result = await response.json();

      if (result.success) {
        setOrders(result.data);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleOrderChange = async (orderId: string) => {
    if (!orderId) {
      setSelectedOrder(null);
      setProducts([]);
      setDeliverySchedules([]);
      return;
    }

    // Clear previous order data immediately so UI doesn't show stale data
    setSelectedOrder(null);
    setProducts([]);
    setDeliverySchedules([]);

    try {
      // Fetch order details
      const orderRes = await fetch(`/api/customerorder/edit/${orderId}`);
      const orderData = await orderRes.json();

      // Only apply result if this response is still for the currently selected order (avoid race condition)
      if (selectedOrderIdRef.current !== orderId) {
        return;
      }

      if (orderData.success && orderData.order) {
        setSelectedOrder(orderData.order);
        setProducts(orderData.products || []);

        // Auto-fill invoice date
        if (!formData.invoice_date) {
          const today = new Date().toISOString().split('T')[0];
          setFormData(prev => ({ ...prev, invoice_date: today }));
        }

        // Auto-fill payment terms from order
        if (orderData.order.customerorder_payment_terms) {
          setFormData(prev => ({ ...prev, payment_terms: orderData.order.customerorder_payment_terms }));
        }

        // Auto-generate invoice number if not set
        if (!formData.invoice_num) {
          fetchNextInvoiceNumber();
        }
      }
    } catch (error) {
      console.error('Error fetching order details:', error);
    }
  };

  const fetchNextInvoiceNumber = async () => {
    try {
      const response = await fetch('/api/invoice/next-number');
      const result = await response.json();

      if (result.success && result.invoiceNum) {
        setFormData(prev => ({ ...prev, invoice_num: result.invoiceNum }));
      }
    } catch (error) {
      console.error('Error fetching next invoice number:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedOrderId) {
      alert('Please select a customer order');
      return;
    }

    setLoading(true);

    try {
      const invoiceProducts = products.map(p => ({
        product_id: p.product_id,
        quantity: p.customerorder_product_qty,
        unit_price: p.customerorder_unit_price,
        subtotal: p.customerorder_subtotal,
        gst_rate: p.customerorder_gst_rate,
        gst_amount: p.customerorder_gst_amount,
        total_price: p.customerorder_total_price,
      }));

      const payload = {
        ...formData,
        customerorder_id: parseInt(selectedOrderId),
        products: invoiceProducts,
        delivery_schedules: deliverySchedules,
        customer_pan: formData.customer_pan,
        payment_mode: formData.payment_mode,
        payment_terms: formData.payment_terms || selectedOrder?.customerorder_payment_terms || '100% Payment after delivery and Installation.',
        kind_attention: formData.kind_attention,
        gst_certificate_text: formData.gst_certificate_text,
        terms_and_conditions: formData.terms_and_conditions,
      };

      const res = await fetch('/api/invoice/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (data.success) {
        alert(`Invoice ${data.invoiceNum || formData.invoice_num} created successfully!`);
        router.push('/invoice/list');
      } else {
        alert(`Error: ${data.message}`);
      }
    } catch (error) {
      console.error('Error creating invoice:', error);
      alert('Failed to create invoice: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  // Calculate product totals
  const calculateProductTotals = (quantity: number, unitPrice: number, gstRate: number) => {
    const subtotal = quantity * unitPrice;
    const gstAmount = (subtotal * gstRate) / 100;
    const totalPrice = subtotal + gstAmount;
    return { subtotal, gstAmount, totalPrice };
  };

  // Handle save product from modal
  const handleSaveProduct = () => {
    if (editingProductIndex === null || !editingProduct) return;

    const { subtotal, gstAmount, totalPrice } = calculateProductTotals(
      editingProduct.quantity,
      editingProduct.unit_price,
      editingProduct.gst_rate
    );

    const updatedProducts = [...products];
    const product = updatedProducts[editingProductIndex];

    updatedProducts[editingProductIndex] = {
      ...product,
      customerorder_product_qty: editingProduct.quantity,
      customerorder_unit_price: editingProduct.unit_price,
      customerorder_gst_rate: editingProduct.gst_rate,
      customerorder_subtotal: subtotal,
      customerorder_gst_amount: gstAmount,
      customerorder_total_price: totalPrice,
      page_break: editingProduct.page_break,
    };

    setProducts(updatedProducts);
    handleCloseModal();
  };

  // Handle close modal
  const handleCloseModal = () => {
    setIsProductModalOpen(false);
    setEditingProductIndex(null);
    setEditingProduct(null);
  };

  // Calculate totals
  const subtotal = products.reduce((sum, p) => sum + (Number(p.customerorder_subtotal) || 0), 0);
  const totalGst = products.reduce((sum, p) => sum + (Number(p.customerorder_gst_amount) || 0), 0);
  const grandTotal = products.reduce((sum, p) => sum + (Number(p.customerorder_total_price) || 0), 0);

  const tabs = [
    { id: 'basic', label: 'Basic Info', icon: '📋' },
    { id: 'customer', label: 'Customer Info', icon: '👤' },
    { id: 'products', label: 'Products', icon: '📦' },
    { id: 'delivery', label: 'Delivery Schedules', icon: '📅' },
    { id: 'additional', label: 'GST & Terms', icon: '📝' },
  ];

  if (sessionLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ui-compact container mx-auto p-3 max-w-7xl mb-12">
      <h1 className="mb-3 text-gray-800">Invoice</h1>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 mb-3">
        <nav className="flex space-x-1 overflow-x-auto" aria-label="Tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`
                whitespace-nowrap py-1.5 px-2.5 border-b-2 font-medium text-[11px] transition-colors rounded-t
                ${activeTab === tab.id
                  ? 'border-blue-500 text-blue-600 bg-blue-50'
                  : 'border-transparent text-gray-600 hover:text-gray-700 hover:border-gray-300'
                }
              `}
            >
              <span className="mr-1 text-[12px]">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Tab 1: Basic Information */}
        {activeTab === 'basic' && (
          <>
            {/* Basic Information */}
            <div className="bg-white rounded-lg border p-4 sm:p-6">
              <h2 className="text-base sm:text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Receipt className="w-5 h-5" />
                Basic Information
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Customer Order <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                    disabled={loadingOrders}
                  >
                    <option value="" disabled>
                      {loadingOrders ? 'Loading orders...' : 'Select Customer Order'}
                    </option>
                    {orders.map((order) => (
                      <option key={order.customerorder_id} value={order.customerorder_id}>
                        {order.customerorder_num}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Invoice Number
                  </label>
                  <input
                    type="text"
                    value={formData.invoice_num} readOnly
                    onChange={(e) => setFormData({ ...formData, invoice_num: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
                    placeholder="Auto-generated"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Order Date
                  </label>
                  <input
                    type="text"
                    value={formatDateToCustomFormat(selectedOrder?.customerorder_date ? selectedOrder.customerorder_date.split('T')[0] : '')}
                    readOnly
                    disabled
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
                    placeholder="dd-month-yyyy"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Invoice Date <span className="text-red-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={formData.invoice_date ? formatDateToCustomFormat(formData.invoice_date) : ''}
                      onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })}
                      onBlur={(e) => {
                        const inputValue = e.target.value.trim();
                        if (!inputValue) {
                          setFormData(prev => ({ ...prev, invoice_date: '' }));
                          return;
                        }
                        const parsed = parseCustomDateFormat(inputValue);
                        if (parsed) {
                          setFormData(prev => ({ ...prev, invoice_date: parsed }));
                        } else {
                          alert('Please enter date in format: dd-month-yyyy (e.g., 05-Jan-2026)');
                        }
                      }}
                      placeholder="dd-month-yyyy"
                      className="w-full px-3 py-2 pr-10 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                    <input
                      type="date"
                      ref={invoiceDatePickerRef}
                      value={formData.invoice_date && /^\d{4}-\d{2}-\d{2}$/.test(formData.invoice_date) ? formData.invoice_date : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v) setFormData(prev => ({ ...prev, invoice_date: v }));
                      }}
                      className="absolute opacity-0 pointer-events-none"
                      style={{ width: 0, height: 0 }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const el = invoiceDatePickerRef.current;
                        if (!el) return;
                        if ('showPicker' in HTMLInputElement.prototype) {
                          try { el.showPicker(); } catch { el.focus(); el.click(); }
                        } else { el.focus(); el.click(); }
                      }}
                      className="absolute right-1 p-1.5 text-gray-500 hover:text-gray-700 cursor-pointer"
                      title="Open calendar"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Due Date <span className="text-red-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={formData.invoice_due_date ? formatDateToCustomFormat(formData.invoice_due_date) : ''}
                      onChange={(e) => setFormData({ ...formData, invoice_due_date: e.target.value })}
                      onBlur={(e) => {
                        const inputValue = e.target.value.trim();
                        if (!inputValue) {
                          setFormData(prev => ({ ...prev, invoice_due_date: '' }));
                          return;
                        }
                        const parsed = parseCustomDateFormat(inputValue);
                        if (parsed) {
                          setFormData(prev => ({ ...prev, invoice_due_date: parsed }));
                        } else {
                          alert('Please enter date in format: dd-month-yyyy (e.g., 05-Jan-2026)');
                        }
                      }}
                      placeholder="dd-month-yyyy"
                      className="w-full px-3 py-2 pr-10 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                    <input
                      type="date"
                      ref={dueDatePickerRef}
                      value={formData.invoice_due_date && /^\d{4}-\d{2}-\d{2}$/.test(formData.invoice_due_date) ? formData.invoice_due_date : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v) setFormData(prev => ({ ...prev, invoice_due_date: v }));
                      }}
                      className="absolute opacity-0 pointer-events-none"
                      style={{ width: 0, height: 0 }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const el = dueDatePickerRef.current;
                        if (!el) return;
                        if ('showPicker' in HTMLInputElement.prototype) {
                          try { el.showPicker(); } catch { el.focus(); el.click(); }
                        } else { el.focus(); el.click(); }
                      }}
                      className="absolute right-1 p-1.5 text-gray-500 hover:text-gray-700 cursor-pointer"
                      title="Open calendar"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={formData.invoice_notes}
                    onChange={(e) => setFormData({ ...formData, invoice_notes: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Additional notes or comments..."
                  />
                </div>

              </div>
            </div>
          </>
        )}

        {/* Tab 2: Customer Information */}
        {activeTab === 'customer' && (
          <>
            {/* Invoice To and Ship To */}
            {selectedOrder && (
              <div className="bg-white rounded-lg border p-4 sm:p-6">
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

            {/* Customer Contact & Tax Information */}
            {selectedOrder && (
              <div className="bg-white rounded-lg border p-4 sm:p-6">
                <h2 className="text-base font-semibold text-gray-800 pb-1 mb-3">Customer & Tax Details</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Kind Attention
                    </label>
                    <select
                      value={formData.kind_attention}
                      onChange={(e) => setFormData({ ...formData, kind_attention: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select</option>
                      <option value="Sir">Sir</option>
                      <option value="Madam">Madam</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Mobile No
                    </label>
                    <input
                      type="text"
                      value={selectedOrder.customer_contact_number || ''}
                      disabled
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      E-Mail
                    </label>
                    <input
                      type="email"
                      value={selectedOrder.customer_mail_id || ''}
                      disabled
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Customer GST No
                    </label>
                    <input
                      type="text"
                      value={selectedOrder.customer_gst_num || ''}
                      disabled
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Customer PAN No
                    </label>
                    <input
                      type="text"
                      value={formData.customer_pan}
                      onChange={(e) => setFormData({ ...formData, customer_pan: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter PAN number"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Payment Terms
                    </label>
                    <input
                      type="text"
                      value={formData.payment_terms || selectedOrder.customerorder_payment_terms || '100% Payment after delivery and Installation.'}
                      onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Payment Mode
                    </label>
                    <input
                      type="text"
                      value={formData.payment_mode}
                      onChange={(e) => setFormData({ ...formData, payment_mode: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

          </>
        )}

        {/* Tab 3: Products */}
        {activeTab === 'products' && products.length > 0 && (
          <div className="bg-white rounded-lg border p-4 sm:p-6">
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
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border">Actions</th>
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
                      <td className="px-3 py-2 text-center border">{product.customerorder_product_qty}</td>
                      <td className="px-3 py-2 text-center border">{product.product_uom || 'No'}</td>
                      <td className="px-3 py-2 text-right border">
                        {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(product.customerorder_unit_price)}
                      </td>
                      <td className="px-3 py-2 text-right font-medium border">
                        {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(product.customerorder_subtotal)}
                        {product.page_break && (
                          <span className="ml-2 px-1.5 py-0.5 text-[10px] font-medium bg-orange-100 text-orange-800 rounded">
                            Break
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center border">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const product = products[index];
                              setEditingProduct({
                                quantity: product.customerorder_product_qty,
                                unit_price: product.customerorder_unit_price,
                                gst_rate: product.customerorder_gst_rate,
                                page_break: product.page_break || false,
                              });
                              setEditingProductIndex(index);
                              setIsProductModalOpen(true);
                            }}
                            className="p-1 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded"
                            title="Edit Product"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {products.length > 0 && (
                  <tfoot>
                    <tr>
                      <td colSpan={6} className="px-3 py-2 border border-gray-300"></td>
                      <td colSpan={2} className="px-3 py-2 text-right border border-gray-300">
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm border-b border-gray-200 pb-1">
                            <span className="text-gray-600">Basic Total:</span>
                            <span className="font-medium">
                              {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(subtotal)}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm border-b border-gray-200 pb-1">
                            <span className="text-gray-600">Add: IGST @{products[0]?.customerorder_gst_rate || 18}%:</span>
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
                      <td colSpan={8} className="px-3 py-2 border border-gray-300">
                        <p className="text-sm font-medium text-gray-700">
                          In Words Rs. : <span className="font-semibold">{numberToWords(Math.round(grandTotal))}</span>
                        </p>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Delivery Schedules */}
        {activeTab === 'delivery' && (
          <div className="bg-white rounded-lg border p-4 sm:p-6">
            <h2 className="text-base font-semibold text-gray-800 pb-1 mb-3 flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Delivery Schedules
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              Add delivery schedules to split the invoice amount into multiple payment schedules with different due dates.
            </p>

            <div className="space-y-4">
              {/* Delivery Schedules Table */}
              {deliverySchedules.length > 0 && (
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
                        <tr key={index}>
                          <td className="px-3 py-2 text-center border">{index + 1}</td>
                          <td className="px-3 py-2 text-right font-medium border">
                            {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(schedule.schedule_amount)}
                          </td>
                          <td className="px-3 py-2 border">
                            {formatDateToCustomFormat(schedule.due_date)}
                          </td>
                          <td className="px-3 py-2 text-center border">
                            <button
                              type="button"
                              onClick={() => {
                                const updated = deliverySchedules.filter((_, i) => i !== index);
                                setDeliverySchedules(updated);
                              }}
                              className="p-1 text-red-600 hover:text-red-900 hover:bg-red-50 rounded"
                              title="Delete Schedule"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
              )}

              {/* Add Delivery Schedule Form */}
              <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Add Delivery Schedule</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Amount (₹) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      id="schedule-amount-input"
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
                      id="schedule-due-date-input"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        const amountInput = document.getElementById('schedule-amount-input') as HTMLInputElement;
                        const dateInput = document.getElementById('schedule-due-date-input') as HTMLInputElement;
                        
                        const amount = parseFloat(amountInput.value) || 0;
                        const dueDate = dateInput.value;

                        if (!dueDate) {
                          alert('Please select a due date');
                          return;
                        }

                        if (amount <= 0) {
                          alert('Please enter a valid amount greater than 0');
                          return;
                        }

                        const totalScheduled = deliverySchedules.reduce((sum, s) => sum + (Number(s.schedule_amount) || 0), 0);
                        const newTotal = totalScheduled + amount;

                        if (newTotal > grandTotal) {
                          alert(`Total scheduled amount (${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(newTotal)}) cannot exceed grand total (${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(grandTotal)})`);
                          return;
                        }

                        setDeliverySchedules([...deliverySchedules, { schedule_amount: amount, due_date: dueDate }]);
                        amountInput.value = '';
                        dateInput.value = '';
                      }}
                      className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center justify-center gap-2 text-sm font-medium"
                    >
                      <Plus className="w-4 h-4" />
                      Add Schedule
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
            </div>
          </div>
        )}

        {/* Tab 5: Additional Information */}
        {activeTab === 'additional' && (
          <>
            <div className="bg-white rounded-lg border p-4 sm:p-6">
              <h2 className="text-base font-semibold text-gray-800 pb-1 mb-3">Additional Information</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    GST Certificate
                  </label>
                  <textarea
                    value={formData.gst_certificate_text}
                    onChange={(e) => setFormData({ ...formData, gst_certificate_text: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Terms and Conditions
                  </label>
                  <textarea
                    value={formData.terms_and_conditions}
                    onChange={(e) => setFormData({ ...formData, terms_and_conditions: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 whitespace-pre-line"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={() => router.push('/invoice/list')}
            className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-1.5 rounded text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !selectedOrderId || products.length === 0}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>

      {/* Product Edit Modal */}
      {isProductModalOpen && editingProductIndex !== null && editingProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Edit Product
              </h3>
              <button
                onClick={handleCloseModal}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Row 1: Product Name and Product Code */}
              {editingProductIndex !== null && products[editingProductIndex] && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Product Name
                    </label>
                    <input
                      type="text"
                      value={products[editingProductIndex].product_name || ''}
                      disabled
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Product Code
                    </label>
                    <input
                      type="text"
                      value={products[editingProductIndex].product_code || ''}
                      disabled
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
                    />
                  </div>
                </div>
              )}

              {/* Row 2: Quantity, Unit Price, and GST Rate */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quantity <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={editingProduct.quantity}
                    onChange={(e) => setEditingProduct({
                      ...editingProduct,
                      quantity: parseFloat(e.target.value) || 0,
                    })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Unit Price (₹) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editingProduct.unit_price}
                    onChange={(e) => setEditingProduct({
                      ...editingProduct,
                      unit_price: parseFloat(e.target.value) || 0,
                    })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    GST Rate (%) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={editingProduct.gst_rate}
                    onChange={(e) => setEditingProduct({
                      ...editingProduct,
                      gst_rate: parseFloat(e.target.value) || 0,
                    })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              {/* Row 3: Calculated Totals - Read-only Input Fields */}
              {(() => {
                const { subtotal, gstAmount, totalPrice } = calculateProductTotals(
                  editingProduct.quantity,
                  editingProduct.unit_price,
                  editingProduct.gst_rate
                );
                return (
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Subtotal (₹)
                      </label>
                      <input
                        type="text"
                        value={new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(subtotal)}
                        disabled
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        GST Amount (₹)
                      </label>
                      <input
                        type="text"
                        value={new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(gstAmount)}
                        disabled
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Total Price (₹)
                      </label>
                      <input
                        type="text"
                        value={new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(totalPrice)}
                        disabled
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50 font-semibold"
                      />
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveProduct}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
