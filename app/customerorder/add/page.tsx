// app/customerorder/add/page.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import React from 'react';
import { useRouter } from 'next/navigation';
import { X, Calendar, Plus } from 'lucide-react';
import { PencilIcon } from '@heroicons/react/24/solid';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

interface Proposal {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  proposal_grand_total: number;
  proposal_subtotal: number;
  proposal_tax_rate: number;
  proposal_tax_amount: number;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_remarks: string;
  customer_name: string;
  customer_address_line1: string;
  customer_address_line2: string;
  customer_city: string;
  customer_state: string;
  customer_postal_code: string;
  customer_country: string;
  customer_gst_number: string;
  branch_short_name: string;
}

interface QuantityBreakup {
  quantity: number;
  delivery_date: string;
}

interface Product {
  product_id: number;
  product_name: string;
  product_code: string;
  proposal_product_qty: number;
  proposal_unit_price: number;
  proposal_subtotal: number;
  proposal_gst_rate: number;
  proposal_gst_amount: number;
  proposal_total_price: number;
  quantity_breakups?: QuantityBreakup[];
}

interface Address {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  gst_number: string;
}

export default function AddCustomerOrder() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingProposals, setLoadingProposals] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeTab, setActiveTab] = useState('basic');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProductIndex, setEditingProductIndex] = useState<number | null>(null);

  const [formData, setFormData] = useState({
    proposal_id: '',
    order_num: '',
    order_reference: 'SO No',
    so_no: '',
    order_date: '',
    order_expected_delivery_date: '',
    shipping_same_as_billing: true,

    // Basic Terms
    order_delivery_terms: '',
    order_payment_terms: '',
    order_remarks: '',
    order_special_instructions: '',

    // 1. Order Acceptance
    acceptance_terms: '',
    acceptance_deadline: '',

    // 2 & 3. Delivery Terms & Schedule
    delivery_schedule: '',
    delivery_milestones: '',

    // 4. Place of Delivery
    place_of_delivery: '',
    delivery_location_details: '',

    // 5. Liquidated Damages (LD)
    ld_applicable: false,
    ld_percentage: '',
    ld_max_amount: '',
    ld_terms: '',

    // 6. Mode of Dispatch
    mode_of_dispatch: '',
    dispatch_details: '',

    // 8. Taxes & Duties
    taxes_duties: '',
    tax_compliance_terms: '',

    // 9. Inspection & Acceptance
    inspection_terms: '',
    acceptance_criteria: '',
    inspection_location: '',

    // 10. Rejection Clause
    rejection_terms: '',
    rejection_timeframe: '',
    replacement_terms: '',

    // 11. Warranty / Guarantee
    warranty_period: '',
    warranty_terms: '',
    guarantee_terms: '',
    warranty_start_date: '',

    // 12. Performance Security
    performance_security_required: false,
    performance_security_type: '',
    performance_security_percentage: '',
    performance_security_amount: '',
    performance_security_terms: '',

    // 13. Confidentiality & Security
    confidentiality_terms: '',
    data_security_terms: '',
    nda_required: false,

    // 14. Technical Compliance
    technical_specifications: '',
    compliance_standards: '',
    certification_required: '',

    // 15. Termination / Risk Purchase
    termination_terms: '',
    risk_purchase_clause: '',
    termination_notice_period: '',

    // 16. Arbitration & Jurisdiction
    arbitration_terms: '',
    jurisdiction: '',
    governing_law: '',

    // 17. Force Majeure
    force_majeure_terms: '',
    force_majeure_notification_period: '',

    // 18. Packing & Documentation
    packing_requirements: '',
    documentation_requirements: '',
    labeling_requirements: '',

    // 19. Submission of Documents
    documents_required: '',
    document_submission_deadline: '',
    document_submission_format: '',

    // 20. Others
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
    gst_number: '',
  });

  const [shippingAddress, setShippingAddress] = useState<Address>({
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
    gst_number: '',
  });

  // Check authorization - HR, Marketing, Top Management, or Associate Director in Application
  useEffect(() => {
    if (sessionLoading) {
      return;
    }

    if (!employee) {
      router.push('/login');
      return;
    }

    const checkAuthorization = async () => {
      let departmentId = employee.department_id !== undefined && employee.department_id !== null
        ? Number(employee.department_id)
        : null;

      // FIRST CHECK: Top Management (department_id = 5 or 6) ALWAYS has access
      const deptNameFromEmployee = employee.department_name || '';
      const isTopManagementByName = deptNameFromEmployee.toLowerCase().includes('top management');

      if (departmentId === 5 || departmentId === 6 || isTopManagementByName) {
        console.log('✅ Top Management detected (ID:', departmentId, 'Name:', deptNameFromEmployee, ') - ALLOWING ACCESS');
        setIsUnauthorized(false);
        setCheckingAccess(false);
        return;
      }

      // ALWAYS fetch from API to check Top Management
      if (employee.employee_number) {
        try {
          const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            const fetchedDeptId = data.employee?.department_id ? Number(data.employee.department_id) : null;
            const deptName = data.employee?.department_name || '';
            const designation = data.employee?.employee_designation || '';

            // PRIORITY CHECK: Top Management from API (by ID or name)
            const isTopManagementByName = deptName.toLowerCase().includes('top management');

            if (fetchedDeptId === 5 || fetchedDeptId === 6 || isTopManagementByName) {
              console.log('✅ Top Management detected from API (ID:', fetchedDeptId, 'Name:', deptName, ') - ALLOWING ACCESS');
              setIsUnauthorized(false);
              setCheckingAccess(false);
              return;
            }

            if (fetchedDeptId !== null) {
              departmentId = fetchedDeptId;
            }

            // Check HR or Marketing
            if (fetchedDeptId === 2 || fetchedDeptId === 3) {
              console.log('✅ HR or Marketing detected - allowing access');
              setIsUnauthorized(false);
              setCheckingAccess(false);
              return;
            }

            // Check if Associate Director in Application department
            const isAssociateDirector = deptName?.toLowerCase() === 'application' &&
              designation?.toLowerCase() === 'associate director';

            if (isAssociateDirector) {
              console.log('✅ Associate Director detected - allowing access');
              setIsUnauthorized(false);
              setCheckingAccess(false);
              return;
            }
          }
        } catch (error) {
          console.error('❌ Error checking access:', error);
          if (departmentId === 5 || departmentId === 6) {
            console.log('✅ Top Management authorized despite API error');
            setIsUnauthorized(false);
            setCheckingAccess(false);
            return;
          }
        }
      }

      // SECOND CHECK: HR (department_id = 2) and Marketing (department_id = 3)
      if (departmentId === 2 || departmentId === 3) {
        console.log('✅ HR or Marketing detected - allowing access');
        setIsUnauthorized(false);
        setCheckingAccess(false);
        return;
      }

      // Final check
      if (departmentId !== null) {
        const finalDeptName = employee.department_name || '';
        const isTopManagementFinal = departmentId === 5 || departmentId === 6 || finalDeptName.toLowerCase().includes('top management');

        if (isTopManagementFinal) {
          console.log('✅ Top Management confirmed (ID:', departmentId, 'Name:', finalDeptName, ') - ALLOWING ACCESS');
          setIsUnauthorized(false);
          setCheckingAccess(false);
          return;
        }

        if (departmentId === 2 || departmentId === 3) {
          console.log('✅ HR/Marketing confirmed - allowing access');
          setIsUnauthorized(false);
          setCheckingAccess(false);
          return;
        }

        console.log('❌ Access denied - department ID:', departmentId);
        setIsUnauthorized(true);
        setCheckingAccess(false);
      } else {
        const finalDeptName = employee.department_name || '';
        if (finalDeptName.toLowerCase().includes('top management')) {
          console.log('✅ Top Management detected by name - ALLOWING ACCESS');
          setIsUnauthorized(false);
          setCheckingAccess(false);
          return;
        }

        console.log('⏳ Department ID is null - waiting for employee data to load');
      }
    };

    checkAuthorization();
  }, [employee, sessionLoading, router, employee?.department_id]);

  useEffect(() => {
    if (!checkingAccess && !isUnauthorized) {
      fetchProposals();
      fetchNextOrderNumber();
    }
  }, [checkingAccess, isUnauthorized]);

  const fetchProposals = async () => {
    try {
      setLoadingProposals(true);
      const res = await fetch('/api/customerorder/proposal_dropdown');

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await res.text();
        console.error('❌ Response is not JSON:', text.substring(0, 200));
        throw new Error('Server returned HTML instead of JSON. Check your API route.');
      }

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();

      if (data.success) {
        setProposals(data.proposals || []);
      } else {
        console.error('❌ API returned error:', data.message);
        alert('Failed to fetch proposals: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('❌ Error fetching proposals:', error);
      alert('Error loading proposals: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setLoadingProposals(false);
    }
  };

  const getTodayDate = () => {
    const today = new Date();
    const month = `${today.getMonth() + 1}`.padStart(2, '0');
    const day = `${today.getDate()}`.padStart(2, '0');
    return `${today.getFullYear()}-${month}-${day}`;
  };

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

  const fetchNextOrderNumber = async () => {
    try {
      const res = await fetch('/api/customerorder?action=next-order-number');

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        console.error('❌ Order number API returned non-JSON response');
        return;
      }

      const data = await res.json();

      if (data.success) {
        setFormData(prev => ({
          ...prev,
          order_num: data.orderNum,
          order_date: prev.order_date || getTodayDate(),
        }));
      }
    } catch (error) {
      console.error('❌ Error fetching order number:', error);
    }
  };

  const handleProposalChange = async (proposalId: string) => {
    if (!proposalId) {
      setSelectedProposal(null);
      setProducts([]);
      setFormData(prev => ({
        ...prev,
        proposal_id: '',
      }));
      return;
    }

    setFormData(prev => ({ ...prev, proposal_id: proposalId }));

    const proposal = proposals.find(p => p.proposal_id === parseInt(proposalId));
    if (proposal) {
      setSelectedProposal(proposal);

      // setBillingAddress({
      //   line1: proposal.customer_address_line1 || '',
      //   line2: proposal.customer_address_line2 || '',
      //   city: proposal.customer_city || '',
      //   state: proposal.customer_state || '',
      //   postal_code: proposal.customer_postal_code || '',
      //   country: proposal.customer_country || 'India',
      //   gst_number: proposal.customer_gst_number || '',
      // });

      // setFormData(prev => ({
      //   ...prev,
      //   order_delivery_terms: proposal.proposal_delivery_terms || '',
      //   order_payment_terms: proposal.proposal_payment_terms || '',
      //   order_remarks: proposal.proposal_remarks || '',
      // }));

      setLoadingProducts(true);
      try {
        const res = await fetch(`/api/customerorder?action=proposal-products&proposalId=${proposalId}`);

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Server returned non-JSON response for products');
        }

        const data = await res.json();

        if (data.success && data.products) {
          setProducts(data.products);
        } else {
          console.error('❌ Failed to load products:', data.message);
          alert('Failed to load products for this proposal');
          setProducts([]);
        }
      } catch (error) {
        console.error('❌ Error fetching products:', error);
        alert('Error loading products: ' + (error instanceof Error ? error.message : 'Unknown error'));
        setProducts([]);
      } finally {
        setLoadingProducts(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setLoading(true);

    try {
      const orderProducts = products.map(p => ({
        product_id: p.product_id,
        quantity: p.proposal_product_qty,
        unit_price: p.proposal_unit_price,
        subtotal: p.proposal_subtotal,
        gst_rate: p.proposal_gst_rate,
        gst_amount: p.proposal_gst_amount,
        total_price: p.proposal_total_price,
        quantity_breakups: p.quantity_breakups || [],
      }));

      const payload = {
        ...formData,
        order_date: formData.order_date || getTodayDate(),
        billing_address: billingAddress,
        shipping_address: formData.shipping_same_as_billing ? billingAddress : shippingAddress,
        products: orderProducts,
        user_id: 1,
      };

      const res = await fetch('/api/customerorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await res.text();
        console.error('❌ Server error:', text.substring(0, 500));
        throw new Error('Server error. Check console for details.');
      }

      const data = await res.json();

      if (data.success) {
        alert(`Customer order ${data.orderNum} created successfully!`);
        router.push('/customerorder/list');
      } else {
        alert(`Error: ${data.message}`);
      }
    } catch (error) {
      console.error('❌ Error creating order:', error);
      alert('Failed to create customer order: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'basic', label: 'Basic Info', icon: '📋' },
    { id: 'products', label: 'Products', icon: '📦' },
    { id: 'delivery', label: 'Delivery & Terms', icon: '🚚' },
    { id: 'payment', label: 'Dispatch & Payment', icon: '💰' },
    { id: 'quality', label: 'Quality & Warranty', icon: '✓' },
    { id: 'security', label: 'Security & Compliance', icon: '🔒' },
    { id: 'legal', label: 'Legal & Other Terms', icon: '⚖️' },
  ];

  // Function to calculate product totals
  const calculateProductTotals = (product: Product) => {
    const qty = Number(product.proposal_product_qty) || 0;
    const unitPrice = Number(product.proposal_unit_price) || 0;
    const subtotal = qty * unitPrice;
    const gstRate = Number(product.proposal_gst_rate) || 0;
    const gstAmount = (subtotal * gstRate) / 100;
    const totalPrice = subtotal + gstAmount;

    return { subtotal, gstAmount, totalPrice };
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
        proposal_subtotal: Number(subtotal),
        proposal_gst_amount: Number(gstAmount),
        proposal_total_price: Number(totalPrice),
        proposal_product_qty: Number(updatedProduct.proposal_product_qty),
        proposal_unit_price: Number(updatedProduct.proposal_unit_price),
        proposal_gst_rate: Number(updatedProduct.proposal_gst_rate),
      };
      setProducts(updatedProducts);
    }
    handleCloseModal();
  };

  // Update product field (kept for backward compatibility if needed)
  const updateProduct = (index: number, field: keyof Product, value: string | number) => {
    const updatedProducts = [...products];
    updatedProducts[index] = {
      ...updatedProducts[index],
      [field]: value,
    };

    // Recalculate totals
    const { subtotal, gstAmount, totalPrice } = calculateProductTotals(updatedProducts[index]);
    updatedProducts[index] = {
      ...updatedProducts[index],
      proposal_subtotal: subtotal,
      proposal_gst_amount: gstAmount,
      proposal_total_price: totalPrice,
    };

    setProducts(updatedProducts);
  };

  // Calculate grand total
  const grandTotal = products.reduce((sum, p) => sum + (Number(p.proposal_total_price) || 0), 0);

  if (sessionLoading || checkingAccess) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (isUnauthorized) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="bg-red-50 border border-red-200 rounded-lg p-8 max-w-md text-center">
          <div className="text-red-600 text-5xl mb-4">⚠️</div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Unauthorized Access</h2>
          <p className="text-red-600 mb-6">
            This page is only accessible to employees from the HR, Marketing, or Top Management departments, or Associate Directors in the Application department.
          </p>
          <button
            onClick={() => router.push('/')}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
          >
            Go to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ui-compact container mx-auto p-3 max-w-7xl mb-12">
      <h1 className="mb-3 text-gray-800">Customer Order</h1>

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
            {/* Basic Order Information */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 pb-1">Basic Info</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Proposal
                  </label>
                  <select
                    value={formData.proposal_id}
                    onChange={(e) => handleProposalChange(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                    disabled={loadingProducts || loadingProposals}
                  >
                    <option value="" disabled>
                      {loadingProposals ? 'Loading proposals...' : 'Select Proposal'}
                    </option>
                    {proposals.map((p) => (
                      <option key={p.proposal_id} value={p.proposal_id}>
                        {p.proposal_num}
                      </option>
                    ))}
                  </select>
                  {loadingProducts && (
                    <p className="text-xs text-blue-600 mt-1">Loading products...</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Order Number
                  </label>
                  <input
                    type="text"
                    value={formData.order_num}
                    onChange={(e) => setFormData({ ...formData, order_num: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent bg-gray-50"
                    readOnly
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Order Reference
                  </label>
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
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    {formData.order_reference}
                  </label>
                  <input
                    type="text"
                    value={formData.so_no}
                    onChange={(e) => setFormData({ ...formData, so_no: e.target.value })}
                    placeholder={formData.order_reference === 'SO No' ? 'Sales Order Number' : formData.order_reference === 'PO No' ? 'Purchase Order Number' : 'Contract Number'}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Order Date
                  </label>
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
                      className="w-full px-3 py-1.5 pr-8 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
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
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Expected Delivery Date
                  </label>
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
                      className="w-full px-3 py-1.5 pr-8 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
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

              {selectedProposal && (
                <div className="bg-blue-50 p-3 rounded border border-blue-200">
                  <h3 className="font-semibold mb-1 text-blue-900">Proposal Details</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-gray-600">Organization:</span>
                      <p className="font-medium">{selectedProposal.proposal_organization_name || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Contact:</span>
                      <p className="font-medium">{selectedProposal.proposal_contact_name || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Subtotal:</span>
                      <p className="font-medium">₹{(selectedProposal.proposal_subtotal || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Grand Total:</span>
                      <p className="font-medium text-blue-700 text-sm">₹{(selectedProposal.proposal_grand_total || 0).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Billing Address */}
            <div className="space-y-3">
              <h2 className="font-semibold text-gray-800 pb-1">Billing Address</h2>
              <div className="bg-gray-50 p-2.5 rounded">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Address Line 1</label>
                    <input
                      type="text"
                      value={billingAddress.line1}
                      onChange={(e) => setBillingAddress({ ...billingAddress, line1: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Address Line 2</label>
                    <input
                      type="text"
                      value={billingAddress.line2}
                      onChange={(e) => setBillingAddress({ ...billingAddress, line2: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">City</label>
                    <input
                      type="text"
                      value={billingAddress.city}
                      onChange={(e) => setBillingAddress({ ...billingAddress, city: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">State</label>
                    <input
                      type="text"
                      value={billingAddress.state}
                      onChange={(e) => setBillingAddress({ ...billingAddress, state: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Postal Code</label>
                    <input
                      type="text"
                      value={billingAddress.postal_code}
                      onChange={(e) => setBillingAddress({ ...billingAddress, postal_code: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                </div>
              </div>
            </div>

            {/* Shipping Address */}
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-1">
                <h2 className="font-semibold text-gray-800">Shipping Address</h2>
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={formData.shipping_same_as_billing}
                    onChange={(e) => setFormData({ ...formData, shipping_same_as_billing: e.target.checked })}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="text-xs text-gray-700">Same as billing address</span>
                </label>
              </div>

              {!formData.shipping_same_as_billing && (
                <div className="bg-gray-50 p-2.5 rounded">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Address Line 1</label>
                      <input
                        type="text"
                        value={shippingAddress.line1}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, line1: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Address Line 2</label>
                      <input
                        type="text"
                        value={shippingAddress.line2}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, line2: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">City</label>
                      <input
                        type="text"
                        value={shippingAddress.city}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">State</label>
                      <input
                        type="text"
                        value={shippingAddress.state}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Postal Code</label>
                      <input
                        type="text"
                        value={shippingAddress.postal_code}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, postal_code: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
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

              {!formData.proposal_id ? (
                <div className="bg-blue-50 border border-blue-200 rounded p-3">
                  <p className="text-blue-800 text-xs">Please select a proposal in the Basic Info tab to load products.</p>
                </div>
              ) : loadingProducts ? (
                <div className="bg-gray-50 border border-gray-200 rounded p-3">
                  <p className="text-gray-600 text-xs">Loading products...</p>
                </div>
              ) : products.length === 0 ? (
                <div className="bg-yellow-50 border border-yellow-200 rounded p-3">
                  <p className="text-yellow-800 text-xs">No products found for this proposal.</p>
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
                              {product.proposal_product_qty}
                            </td>
                            <td className="px-3 py-2 text-xs text-right font-medium">
                              ₹{(product.proposal_unit_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-2 text-xs text-right font-medium">
                              ₹{(product.proposal_subtotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-2 text-xs text-right font-medium">
                              {product.proposal_gst_rate}%
                            </td>
                            <td className="px-3 py-2 text-xs text-right">
                              ₹{(product.proposal_gst_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-2 text-xs text-right font-semibold text-blue-700">
                              ₹{(product.proposal_total_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                            ₹{products.reduce((sum, p) => sum + (Number(p.proposal_subtotal) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-2"></td>
                        </tr>
                        <tr>
                          <td colSpan={7} className="px-3 py-2 text-right text-xs font-semibold text-gray-700">
                            Total GST:
                          </td>
                          <td className="px-3 py-2 text-right text-xs font-semibold text-gray-900">
                            ₹{products.reduce((sum, p) => sum + (Number(p.proposal_gst_amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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

        {/* Tab 2: Delivery & Terms */}
        {activeTab === 'delivery' && (
          <>
            {/* 1. Order Acceptance */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 pb-1">1. Order Acceptance</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-gray-700 mb-1">Acceptance Terms</label>
                    <textarea
                      value={formData.acceptance_terms}
                      onChange={(e) => setFormData({ ...formData, acceptance_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter order acceptance terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Acceptance Deadline</label>
                    <input
                      type="date"
                      value={formData.acceptance_deadline}
                      onChange={(e) => setFormData({ ...formData, acceptance_deadline: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 2 & 3. Delivery Terms & Schedule */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">2 & 3. Delivery Terms & Schedule</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Delivery Terms</label>
                    <textarea
                      value={formData.order_delivery_terms}
                      onChange={(e) => setFormData({ ...formData, order_delivery_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter delivery terms"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Delivery Schedule</label>
                    <textarea
                      value={formData.delivery_schedule}
                      onChange={(e) => setFormData({ ...formData, delivery_schedule: e.target.value })}
                      rows={3}
                      placeholder="Enter delivery schedule"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Delivery Milestones</label>
                    <textarea
                      value={formData.delivery_milestones}
                      onChange={(e) => setFormData({ ...formData, delivery_milestones: e.target.value })}
                      rows={3}
                      placeholder="Enter delivery milestones (e.g., Phase 1: 30 days, Phase 2: 60 days)"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Place of Delivery */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">4. Place of Delivery</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Place of Delivery</label>
                    <input
                      type="text"
                      value={formData.place_of_delivery}
                      onChange={(e) => setFormData({ ...formData, place_of_delivery: e.target.value })}
                      placeholder="Enter place of delivery"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Delivery Location Details</label>
                    <textarea
                      value={formData.delivery_location_details}
                      onChange={(e) => setFormData({ ...formData, delivery_location_details: e.target.value })}
                      rows={3}
                      placeholder="Enter detailed delivery location information"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 5. Liquidated Damages (LD) */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">5. Liquidated Damages (LD)</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={formData.ld_applicable}
                      onChange={(e) => setFormData({ ...formData, ld_applicable: e.target.checked })}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label className="text-xs font-medium text-gray-700">LD Applicable</label>
                  </div>
                  {formData.ld_applicable && (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">LD Percentage</label>
                          <input
                            type="text"
                            value={formData.ld_percentage}
                            onChange={(e) => setFormData({ ...formData, ld_percentage: e.target.value })}
                            placeholder="e.g., 0.5%"
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Maximum LD Amount</label>
                          <input
                            type="text"
                            value={formData.ld_max_amount}
                            onChange={(e) => setFormData({ ...formData, ld_max_amount: e.target.value })}
                            placeholder="e.g., ₹50,000"
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">LD Terms</label>
                        <textarea
                          value={formData.ld_terms}
                          onChange={(e) => setFormData({ ...formData, ld_terms: e.target.value })}
                          rows={3}
                          placeholder="Enter liquidated damages terms and conditions"
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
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
            {/* 6. Mode of Dispatch */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">6. Mode of Dispatch</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Mode of Dispatch</label>
                    <select
                      value={formData.mode_of_dispatch}
                      onChange={(e) => setFormData({ ...formData, mode_of_dispatch: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="" disabled>Select mode of dispatch</option>
                      <option value="inhand">Inhand</option>
                      <option value="road">Road Transport</option>
                      <option value="rail">Rail Transport</option>
                      <option value="air">Air Transport</option>
                      <option value="sea">Sea Transport</option>
                      <option value="courier">Courier Service</option>
                      <option value="pickup">Customer Pickup</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Dispatch Details</label>
                    <textarea
                      value={formData.dispatch_details}
                      onChange={(e) => setFormData({ ...formData, dispatch_details: e.target.value })}
                      rows={3}
                      placeholder="Enter dispatch details and instructions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 7. Payment Terms */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">7. Payment Terms</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Payment Terms</label>
                    <textarea
                      value={formData.order_payment_terms}
                      onChange={(e) => setFormData({ ...formData, order_payment_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter payment terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 8. Taxes & Duties */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">8. Taxes & Duties</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Taxes & Duties</label>
                    <textarea
                      value={formData.taxes_duties}
                      onChange={(e) => setFormData({ ...formData, taxes_duties: e.target.value })}
                      rows={3}
                      placeholder="Enter taxes and duties terms"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Tax Compliance Terms</label>
                    <textarea
                      value={formData.tax_compliance_terms}
                      onChange={(e) => setFormData({ ...formData, tax_compliance_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter tax compliance requirements"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tab 4: Quality & Warranty */}
        {activeTab === 'quality' && (
          <>
            {/* 9. Inspection & Acceptance */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">9. Inspection & Acceptance</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Inspection Terms</label>
                    <textarea
                      value={formData.inspection_terms}
                      onChange={(e) => setFormData({ ...formData, inspection_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter inspection terms and procedures"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Acceptance Criteria</label>
                    <textarea
                      value={formData.acceptance_criteria}
                      onChange={(e) => setFormData({ ...formData, acceptance_criteria: e.target.value })}
                      rows={3}
                      placeholder="Enter acceptance criteria"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Inspection Location</label>
                    <input
                      type="text"
                      value={formData.inspection_location}
                      onChange={(e) => setFormData({ ...formData, inspection_location: e.target.value })}
                      placeholder="Enter inspection location"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 10. Rejection Clause */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">10. Rejection Clause</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Rejection Terms</label>
                    <textarea
                      value={formData.rejection_terms}
                      onChange={(e) => setFormData({ ...formData, rejection_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter rejection terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Rejection Timeframe</label>
                      <input
                        type="text"
                        value={formData.rejection_timeframe}
                        onChange={(e) => setFormData({ ...formData, rejection_timeframe: e.target.value })}
                        placeholder="e.g., 7 days"
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Replacement Terms</label>
                      <textarea
                        value={formData.replacement_terms}
                        onChange={(e) => setFormData({ ...formData, replacement_terms: e.target.value })}
                        rows={2}
                        placeholder="Enter replacement terms"
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 11. Warranty / Guarantee */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">11. Warranty / Guarantee</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Warranty Period</label>
                      <input
                        type="text"
                        value={formData.warranty_period}
                        onChange={(e) => setFormData({ ...formData, warranty_period: e.target.value })}
                        placeholder="e.g., 12 months"
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Warranty Start Date</label>
                      <input
                        type="date"
                        value={formData.warranty_start_date}
                        onChange={(e) => setFormData({ ...formData, warranty_start_date: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Warranty Terms</label>
                    <textarea
                      value={formData.warranty_terms}
                      onChange={(e) => setFormData({ ...formData, warranty_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter warranty terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Guarantee Terms</label>
                    <textarea
                      value={formData.guarantee_terms}
                      onChange={(e) => setFormData({ ...formData, guarantee_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter guarantee terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tab 5: Security & Compliance */}
        {activeTab === 'security' && (
          <>
            {/* 12. Performance Security (PGB/Term Deposit) */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">12. Performance Security (PGB/Term Deposit)</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={formData.performance_security_required}
                      onChange={(e) => setFormData({ ...formData, performance_security_required: e.target.checked })}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label className="text-sm font-medium text-gray-700">Performance Security Required</label>
                  </div>
                  {formData.performance_security_required && (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Security Type</label>
                          <select
                            value={formData.performance_security_type}
                            onChange={(e) => setFormData({ ...formData, performance_security_type: e.target.value })}
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                          >
                            <option value="">Select security type</option>
                            <option value="bank_guarantee">Bank Guarantee</option>
                            <option value="term_deposit">Term Deposit</option>
                            <option value="insurance_bond">Insurance Bond</option>
                            <option value="cash_deposit">Cash Deposit</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Security Percentage</label>
                          <input
                            type="text"
                            value={formData.performance_security_percentage}
                            onChange={(e) => setFormData({ ...formData, performance_security_percentage: e.target.value })}
                            placeholder="e.g., 5%"
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Security Amount</label>
                        <input
                          type="text"
                          value={formData.performance_security_amount}
                          onChange={(e) => setFormData({ ...formData, performance_security_amount: e.target.value })}
                          placeholder="e.g., ₹1,00,000"
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Security Terms</label>
                        <textarea
                          value={formData.performance_security_terms}
                          onChange={(e) => setFormData({ ...formData, performance_security_terms: e.target.value })}
                          rows={3}
                          placeholder="Enter performance security terms"
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* 13. Confidentiality & Security */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">13. Confidentiality & Security</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={formData.nda_required}
                      onChange={(e) => setFormData({ ...formData, nda_required: e.target.checked })}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label className="text-sm font-medium text-gray-700">NDA Required</label>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Confidentiality Terms</label>
                    <textarea
                      value={formData.confidentiality_terms}
                      onChange={(e) => setFormData({ ...formData, confidentiality_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter confidentiality terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Data Security Terms</label>
                    <textarea
                      value={formData.data_security_terms}
                      onChange={(e) => setFormData({ ...formData, data_security_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter data security terms and requirements"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 14. Technical Compliance */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">14. Technical Compliance</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Technical Specifications</label>
                    <textarea
                      value={formData.technical_specifications}
                      onChange={(e) => setFormData({ ...formData, technical_specifications: e.target.value })}
                      rows={3}
                      placeholder="Enter technical specifications and requirements"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Compliance Standards</label>
                    <textarea
                      value={formData.compliance_standards}
                      onChange={(e) => setFormData({ ...formData, compliance_standards: e.target.value })}
                      rows={3}
                      placeholder="Enter compliance standards and certifications"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Certification Required</label>
                    <input
                      type="text"
                      value={formData.certification_required}
                      onChange={(e) => setFormData({ ...formData, certification_required: e.target.value })}
                      placeholder="Enter required certifications"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Tab 6: Legal & Other Terms */}
        {activeTab === 'legal' && (
          <>
            {/* 15. Termination / Risk Purchase */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">15. Termination / Risk Purchase</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Termination Terms</label>
                    <textarea
                      value={formData.termination_terms}
                      onChange={(e) => setFormData({ ...formData, termination_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter termination terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Risk Purchase Clause</label>
                    <textarea
                      value={formData.risk_purchase_clause}
                      onChange={(e) => setFormData({ ...formData, risk_purchase_clause: e.target.value })}
                      rows={3}
                      placeholder="Enter risk purchase clause terms"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Termination Notice Period</label>
                    <input
                      type="text"
                      value={formData.termination_notice_period}
                      onChange={(e) => setFormData({ ...formData, termination_notice_period: e.target.value })}
                      placeholder="e.g., 30 days"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 16. Arbitration & Jurisdiction */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">16. Arbitration & Jurisdiction</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Arbitration Terms</label>
                    <textarea
                      value={formData.arbitration_terms}
                      onChange={(e) => setFormData({ ...formData, arbitration_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter arbitration terms and procedures"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Jurisdiction</label>
                      <input
                        type="text"
                        value={formData.jurisdiction}
                        onChange={(e) => setFormData({ ...formData, jurisdiction: e.target.value })}
                        placeholder="e.g., Mumbai, Maharashtra"
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Governing Law</label>
                      <input
                        type="text"
                        value={formData.governing_law}
                        onChange={(e) => setFormData({ ...formData, governing_law: e.target.value })}
                        placeholder="e.g., Indian Law"
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 17. Force Majeure */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">17. Force Majeure</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Force Majeure Terms</label>
                    <textarea
                      value={formData.force_majeure_terms}
                      onChange={(e) => setFormData({ ...formData, force_majeure_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter force majeure terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Notification Period</label>
                    <input
                      type="text"
                      value={formData.force_majeure_notification_period}
                      onChange={(e) => setFormData({ ...formData, force_majeure_notification_period: e.target.value })}
                      placeholder="e.g., 7 days"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 18. Packing & Documentation */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">18. Packing & Documentation</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Packing Requirements</label>
                    <textarea
                      value={formData.packing_requirements}
                      onChange={(e) => setFormData({ ...formData, packing_requirements: e.target.value })}
                      rows={3}
                      placeholder="Enter packing requirements and specifications"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Documentation Requirements</label>
                    <textarea
                      value={formData.documentation_requirements}
                      onChange={(e) => setFormData({ ...formData, documentation_requirements: e.target.value })}
                      rows={3}
                      placeholder="Enter documentation requirements"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Labeling Requirements</label>
                    <textarea
                      value={formData.labeling_requirements}
                      onChange={(e) => setFormData({ ...formData, labeling_requirements: e.target.value })}
                      rows={3}
                      placeholder="Enter labeling requirements"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 19. Submission of Documents */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">19. Submission of Documents</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Documents Required</label>
                    <textarea
                      value={formData.documents_required}
                      onChange={(e) => setFormData({ ...formData, documents_required: e.target.value })}
                      rows={3}
                      placeholder="Enter list of required documents"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Submission Deadline</label>
                      <input
                        type="date"
                        value={formData.document_submission_deadline}
                        onChange={(e) => setFormData({ ...formData, document_submission_deadline: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Submission Format</label>
                      <input
                        type="text"
                        value={formData.document_submission_format}
                        onChange={(e) => setFormData({ ...formData, document_submission_format: e.target.value })}
                        placeholder="e.g., PDF, Hard Copy"
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 20. Others */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-gray-800 border-b pb-1">20. Others</h2>
              <div className="bg-gray-50 p-3 rounded">
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Additional Terms</label>
                    <textarea
                      value={formData.additional_terms}
                      onChange={(e) => setFormData({ ...formData, additional_terms: e.target.value })}
                      rows={3}
                      placeholder="Enter any additional terms and conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Special Conditions</label>
                    <textarea
                      value={formData.special_conditions}
                      onChange={(e) => setFormData({ ...formData, special_conditions: e.target.value })}
                      rows={3}
                      placeholder="Enter special conditions"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Annexures</label>
                    <textarea
                      value={formData.annexures}
                      onChange={(e) => setFormData({ ...formData, annexures: e.target.value })}
                      rows={3}
                      placeholder="Enter annexures and attachments"
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Action Buttons - Always Visible */}
        <div className="action-bar-sticky flex justify-between items-center space-x-3 pt-3 mt-3 border-t">
          {/* Tab Navigation Buttons */}
          <div className="flex space-x-2">
            {activeTab !== 'basic' && (
              <button
                type="button"
                onClick={() => {
                  const currentIndex = tabs.findIndex(t => t.id === activeTab);
                  if (currentIndex > 0) setActiveTab(tabs[currentIndex - 1].id);
                }}
                className="btn-sm border border-gray-300 rounded text-gray-700 hover:bg-gray-50 transition-colors"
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
                className="btn-sm border border-gray-300 rounded text-gray-700 hover:bg-gray-50 transition-colors"
                disabled={loading || (activeTab === 'products' && products.length === 0)}
              >
                Next →
              </button>
            )}
          </div>

          {/* Form Action Buttons */}
          <div className="flex space-x-2">
            <button
              type="button"
              onClick={() => router.push('/customerorder')}
              className="btn-sm border border-gray-300 rounded text-gray-700 hover:bg-gray-50 transition-colors"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !formData.proposal_id || products.length === 0 || loadingProposals}
              className="btn-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Creating...' : 'Create Order'}
            </button>
          </div>
        </div>
      </form>

      {/* Product Edit Modal */}
      {isProductModalOpen && editingProductIndex !== null && editingProductIndex >= 0 && editingProductIndex < products.length && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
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
  const [editedProduct, setEditedProduct] = useState<Product>({
    ...product,
    quantity_breakups: product.quantity_breakups || []
  });

  // Calculate total quantity from breakups
  const totalBreakupQuantity = editedProduct.quantity_breakups?.reduce((sum, breakup) => sum + (Number(breakup.quantity) || 0), 0) || 0;
  const hasBreakups = editedProduct.quantity_breakups && editedProduct.quantity_breakups.length > 0;

  useEffect(() => {
    const qty = Number(editedProduct.proposal_product_qty) || 0;
    const unitPrice = Number(editedProduct.proposal_unit_price) || 0;
    const subtotal = qty * unitPrice;
    const gstRate = Number(editedProduct.proposal_gst_rate) || 0;
    const gstAmount = (subtotal * gstRate) / 100;
    const totalPrice = subtotal + gstAmount;

    setEditedProduct(prev => ({
      ...prev,
      proposal_subtotal: Number(subtotal.toFixed(2)),
      proposal_gst_amount: Number(gstAmount.toFixed(2)),
      proposal_total_price: Number(totalPrice.toFixed(2)),
    }));
  }, [editedProduct.proposal_product_qty, editedProduct.proposal_unit_price, editedProduct.proposal_gst_rate]);

  const handleAddBreakup = () => {
    setEditedProduct(prev => ({
      ...prev,
      quantity_breakups: [...(prev.quantity_breakups || []), { quantity: 0, delivery_date: '' }]
    }));
  };

  const handleRemoveBreakup = (index: number) => {
    setEditedProduct(prev => ({
      ...prev,
      quantity_breakups: prev.quantity_breakups?.filter((_, i) => i !== index) || []
    }));
  };

  const handleBreakupChange = (index: number, field: 'quantity' | 'delivery_date', value: string | number) => {
    setEditedProduct(prev => {
      const breakups = [...(prev.quantity_breakups || [])];
      breakups[index] = { ...breakups[index], [field]: value };
      return { ...prev, quantity_breakups: breakups };
    });
  };

  const handleSave = () => {
    if (editedProduct.proposal_product_qty <= 0 || editedProduct.proposal_unit_price <= 0) {
      alert('Please enter valid quantity and unit price');
      return;
    }

    // Validate breakups if they exist
    if (editedProduct.quantity_breakups && editedProduct.quantity_breakups.length > 0) {
      const totalBreakup = editedProduct.quantity_breakups.reduce((sum, b) => sum + (Number(b.quantity) || 0), 0);
      const productQty = Number(editedProduct.proposal_product_qty);

      // Use a small tolerance for float comparison (0.01 for quantities)
      if (Math.abs(totalBreakup - productQty) > 0.01) {
        alert(`Total breakup quantity (${totalBreakup}) must equal the total quantity (${productQty})`);
        return;
      }

      // Check if all breakups have delivery dates
      const missingDates = editedProduct.quantity_breakups.some(b => !b.delivery_date);
      if (missingDates) {
        alert('Please provide delivery dates for all quantity breakups');
        return;
      }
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
            Quantity
          </label>
          <input
            type="number"
            value={editedProduct.proposal_product_qty}
            onChange={(e) => {
              const qty = parseFloat(e.target.value) || 0;
              setEditedProduct(prev => ({ ...prev, proposal_product_qty: qty }));
            }}
            min="0"
            step="1"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">Unit Price (₹) *</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={editedProduct.proposal_unit_price}
            onChange={(e) => {
              const unitPrice = parseFloat(e.target.value) || 0;
              setEditedProduct(prev => ({ ...prev, proposal_unit_price: unitPrice }));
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
          value={editedProduct.proposal_gst_rate}
          onChange={(e) => {
            const gstRate = parseFloat(e.target.value) || 0;
            setEditedProduct(prev => ({ ...prev, proposal_gst_rate: gstRate }));
          }}
          placeholder="18"
          className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {/* Quantity Breakups Section */}
      <div className="border-t pt-3 mt-3">
        <div className="flex justify-between items-center mb-2">
          <label className="block font-semibold text-sm">Quantity Breakups</label>
          <button
            type="button"
            onClick={handleAddBreakup}
            className="px-3 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700 transition-colors flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            Add Breakup
          </button>
        </div>

        {editedProduct.quantity_breakups && editedProduct.quantity_breakups.length > 0 ? (
          <div className="space-y-2">
            {editedProduct.quantity_breakups.map((breakup, index) => (
              <div key={index} className="bg-gray-50 p-2 rounded border border-gray-200">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-medium text-gray-700">Breakup {index + 1}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBreakup(index)}
                    className="text-red-600 hover:text-red-800 text-xs"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Quantity</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={breakup.quantity}
                      onChange={(e) => handleBreakupChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="Enter quantity"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Delivery Date</label>
                    <input
                      type="date"
                      value={breakup.delivery_date}
                      onChange={(e) => handleBreakupChange(index, 'delivery_date', e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            ))}
            <div className="bg-blue-50 border border-blue-200 rounded p-2 mt-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-blue-900">Total Breakup Quantity:</span>
                <span className={`font-semibold ${totalBreakupQuantity === editedProduct.proposal_product_qty
                  ? 'text-green-700'
                  : 'text-red-700'
                  }`}>
                  {totalBreakupQuantity} / {editedProduct.proposal_product_qty}
                </span>
              </div>
              {totalBreakupQuantity !== editedProduct.proposal_product_qty && (
                <p className="text-xs text-red-600 mt-1">⚠️ Breakup total must equal the total quantity</p>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-gray-50 border border-gray-200 rounded p-3 text-center">
            <p className="text-xs text-gray-600">No quantity breakups added. Click "Add Breakup" to create delivery schedules.</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block font-medium mb-1">Subtotal (₹)</label>
          <input
            type="text"
            value={editedProduct.proposal_subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            readOnly
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-medium"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">GST Amount (₹)</label>
          <input
            type="text"
            value={editedProduct.proposal_gst_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            readOnly
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-medium"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">Total Price (₹)</label>
          <input
            type="text"
            value={editedProduct.proposal_total_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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