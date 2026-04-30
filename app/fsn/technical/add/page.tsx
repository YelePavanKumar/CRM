//app/fsn/technical/add/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { Edit, X } from 'lucide-react';
import { PencilIcon, TrashIcon } from '@heroicons/react/24/solid';

// Define interfaces
interface Enquiry {
  crm_enquiry_id: number;
  crm_enquiry_number: string;
  crm_opportunity_name: string;
  crm_organization_name?: string;
  crm_contact_name?: string;
  created_on?: string;
}

interface ProductRaw {
  enquiry_product_id: number;
  crmtf_product_id: number;
  product_name: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
  crm_quantity: number;
  fsn_product_feasibility?: 'feasible' | 'feasible_with_deviations';
  fsn_product_bom_cost?: number;
}

interface Product {
  id: number;
  crmtf_product_id: number;
  product_name: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
  fsn_product_qty: number;
  fsn_feasibility: 'feasible' | 'feasible_with_deviations' | 'regretted' | '';
  fsn_bom_cost: number;
  fsn_comments: string;
}

interface AvailableProduct {
  crmtf_product_id: number;
  product_name: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
}

interface FSNData {
  enquiry_number: string;
  fsn_enquiry_date: string;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  fsn_required_delivery_schedules: string;
  fsn_test_procedures: string;
}

const FSNPage = () => {
  // Add mounted state to prevent hydration issues
  const [mounted, setMounted] = useState(false);

  const [fsnData, setFsnData] = useState<FSNData>({
    enquiry_number: '',
    fsn_enquiry_date: '',
    fsn_num: '',
    fsn_date: '',
    fsn_organization_name: '',
    fsn_contact_name: '',
    fsn_target_date: '',
    fsn_required_delivery_schedules: '',
    fsn_test_procedures: '',
  });

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [availableProducts, setAvailableProducts] = useState<AvailableProduct[]>([]);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // New state for confirmation dialog
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  const feasibilityOptions = [
    { value: '' as const, label: 'Select Feasibility', color: 'bg-gray-500' },
    { value: 'feasible' as const, label: 'Feasible', color: 'bg-green-500' },
    { value: 'feasible_with_deviations' as const, label: 'Feasible with Deviations', color: 'bg-yellow-500' },
    { value: 'regretted' as const, label: 'Regretted', color: 'bg-red-500' }
  ];

  // Set mounted to true after component mounts
  useEffect(() => {
    setMounted(true);
  }, []);

  // Date validation helper functions
  const getMinFsnDate = () => {
    return fsnData.fsn_enquiry_date || '';
  };

  const getMinTargetDate = () => {
    if (fsnData.fsn_date && fsnData.fsn_enquiry_date) {
      return fsnData.fsn_date >= fsnData.fsn_enquiry_date ? fsnData.fsn_date : fsnData.fsn_enquiry_date;
    } else if (fsnData.fsn_date) {
      return fsnData.fsn_date;
    } else if (fsnData.fsn_enquiry_date) {
      return fsnData.fsn_enquiry_date;
    }
    return '';
  };

  const validateDateOrder = (field: keyof FSNData, value: string) => {
    const updatedData = { ...fsnData, [field]: value };
    
    if (field === 'fsn_date' || field === 'fsn_enquiry_date') {
      if (updatedData.fsn_date && updatedData.fsn_enquiry_date) {
        if (updatedData.fsn_date < updatedData.fsn_enquiry_date) {
          return false;
        }
      }
    }
    
    if (field === 'fsn_target_date' || field === 'fsn_date' || field === 'fsn_enquiry_date') {
      if (updatedData.fsn_target_date) {
        if (updatedData.fsn_enquiry_date && updatedData.fsn_target_date < updatedData.fsn_enquiry_date) {
          return false;
        }
        if (updatedData.fsn_date && updatedData.fsn_target_date < updatedData.fsn_date) {
          return false;
        }
      }
    }
    
    return true;
  };

  // Fetch enquiries on component mount (only after mounted)
  useEffect(() => {
    if (!mounted) return;
    fetchEnquiries();
    fetchAvailableProducts();
    generateFSNNumber();
  }, [mounted]);

  const fetchEnquiries = async () => {
    try {
      const response = await fetch('/api/fsn/enquiry_dropdown');
      console.log('Enquiries response:', response);
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }

      const data: Enquiry[] = await response.json();
      setEnquiries(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching enquiries:', error);
      setEnquiries([]);
    }
  };

  const fetchAvailableProducts = async () => {
    try {
      const response = await fetch('/api/fsn/products');
      console.log('Available products response:', response);
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data = await response.json();
      setAvailableProducts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching products:', error);
      setAvailableProducts([]);
    }
  };

  const generateFSNNumber = async () => {
    try {
      const response = await fetch('/api/fsn/generate-fsn-num');
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data = await response.json();
      setFsnData(prev => ({ ...prev, fsn_num: data.fsn_num }));
    } catch (error) {
      console.error('Error generating FSN number:', error);
    }
  };

  const handleEnquiryChange = async (enquiryId: string) => {
    if (!enquiryId) {
      setFsnData(prev => ({
        ...prev,
        enquiry_number: '',
        fsn_enquiry_date: '',
        fsn_organization_name: '',
        fsn_customer_name: '',
        fsn_date: '',
        fsn_target_date: '',
      }));
      setProducts([]);
      return;
    }
    
    setLoading(true);
    try {
      const response = await fetch(`/api/fsn/enquiries/${enquiryId}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch enquiry: ${response.status}`);
      }
      
      const enquiryData = await response.json();
      console.log('Enquiry data received:', enquiryData);
      
      // Format the date to YYYY-MM-DD format for date input
      const formatDateForInput = (dateString: string) => {
        if (!dateString) return '';
        try {
          return new Date(dateString).toISOString().split('T')[0];
        } catch {
          return '';
        }
      };
      
      setFsnData(prev => ({
        ...prev,
        enquiry_number: enquiryId,
        fsn_enquiry_date: formatDateForInput(enquiryData.created_on),
        fsn_organization_name: enquiryData.crm_organization_name || '',
        fsn_contact_name: enquiryData.crm_contact_name || '',
        fsn_date: '',
        fsn_target_date: '',
      }));

      // Fetch only products that are feasible or feasible_with_deviations (from approved FSN)
      const productsResponse = await fetch(`/api/proposal/enquiries/${enquiryId}/products`);
      
      if (!productsResponse.ok) {
        throw new Error(`Failed to fetch products: ${productsResponse.status}`);
      }
      
      const productsData = await productsResponse.json();
      console.log('Products data received:', productsData);
      
      const formattedProducts: Product[] = (Array.isArray(productsData) ? productsData : []).map((product: ProductRaw) => ({
        id: product.enquiry_product_id,
        crmtf_product_id: product.crmtf_product_id,
        product_name: product.product_name,
        product_type: product.product_type,
        product_model_num: product.product_model_num,
        product_uom: product.product_uom,
        fsn_product_qty: product.crm_quantity,
        // Pre-populate feasibility and BOM from latest approved FSN
        fsn_feasibility: (product as any).fsn_product_feasibility || '',
        fsn_bom_cost: (product as any).fsn_product_bom_cost || 0,
        fsn_comments: ''
      }));

      setProducts(formattedProducts);
    } catch (error) {
      console.error('Error fetching enquiry data:', error);
      alert('Failed to load enquiry data. Please try again.');
      
      setFsnData(prev => ({
        ...prev,
        enquiry_number: '',
        fsn_enquiry_date: '',
        customer_name: '',
        crm_contact_name: '',
        fsn_date: '',
        fsn_target_date: '',
      }));
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof FSNData, value: string) => {
    if (field === 'fsn_date' || field === 'fsn_target_date') {
      if (!validateDateOrder(field, value)) {
        let errorMessage = '';
        if (field === 'fsn_date') {
          errorMessage = 'FSN date must be greater than or equal to enquiry date';
        } else if (field === 'fsn_target_date') {
          errorMessage = 'FSN target date must be greater than or equal to both enquiry date and FSN date';
        }
        alert(errorMessage);
        return;
      }
    }

    setFsnData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct({ ...product });
    setIsEditModalOpen(true);
  };

  const handleSaveProductEdit = () => {
    if (!editingProduct) return;
    
    setProducts(prev => prev.map(p => 
      p.id === editingProduct.id ? editingProduct : p
    ));
    setIsEditModalOpen(false);
    setEditingProduct(null);
  };

  // Show confirmation dialog when Save FSN is clicked
  const handleSaveFSNClick = () => {
    // Validate required fields first
    if (!fsnData.enquiry_number) {
      alert('Please select an enquiry number');
      return;
    }

    if (!fsnData.fsn_num) {
      alert('FSN number is missing');
      return;
    }

    if (products.length === 0) {
      alert('Please add at least one product');
      return;
    }

    // Show confirmation dialog
    setShowConfirmDialog(true);
  };

  // Handle FSN submission based on user choice
  const handleSubmitFSN = async (sendToTechnical: boolean) => {
    try {
      setLoading(true);
      setShowConfirmDialog(false);

      const payload = {
        enquiry_number: fsnData.enquiry_number, 
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_organization_name: fsnData.fsn_organization_name,
        fsn_contact_name: fsnData.fsn_contact_name,
        fsn_target_date: fsnData.fsn_target_date,
        fsn_required_delivery_schedules: fsnData.fsn_required_delivery_schedules,
        fsn_test_procedures: fsnData.fsn_test_procedures,
        send_to_technical: sendToTechnical, // New field
        products: products.map(p => ({
          crmtf_product_id: p.crmtf_product_id,
          fsn_product_qty: p.fsn_product_qty,
          feasibility: p.fsn_feasibility, 
          bom_cost: p.fsn_bom_cost, 
          fsn_comments: p.fsn_comments
        }))
      };

      console.log('Submitting FSN payload:', payload);

      const response = await fetch('/api/fsn/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const result = await response.json();
        const message = sendToTechnical 
          ? 'FSN submitted to technical department successfully!'
          : 'FSN saved as draft successfully!';
        
        alert(message);
        console.log('FSN created with ID:', result.fsnId);
        
        // Client-side navigation
        if (typeof window !== 'undefined') {
          window.location.href = '/fsn/list';
        }
      } else {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save FSN');
      }
    } catch (error) {
      console.error('FSN submission failed:', error);
      alert('Failed to create FSN');
    } finally {
      setLoading(false);
    }
  };

  const getFeasibilityColor = (feasibility: string) => {
    const option = feasibilityOptions.find(opt => opt.value === feasibility);
    return option ? option.color : 'bg-gray-500';
  };

  // Return loading state until mounted to prevent hydration issues
  if (!mounted) {
    return (
      <div className="container text-sm">
        <h1 className="text-xl font-semibold text-gray-900 mb-2">Feasibility Study Note (FSN)</h1>
        <div className="flex justify-center py-8">
          <div className="text-gray-500">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="container text-sm">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">Feasibility Study Note (FSN)</h1>

      <div className="space-y-2">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Enquiry Number *
            </label>
            <select
              value={fsnData.enquiry_number}
              onChange={(e) => handleEnquiryChange(e.target.value)}
              disabled={loading}
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-sm"
            >
              <option value="">Select Enquiry</option>
              {enquiries.map((enquiry) => (
                <option
                  key={enquiry.crm_enquiry_id}
                  value={enquiry.crm_enquiry_id.toString()}
                >
                  {enquiry.crm_enquiry_number}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Enquiry Date</label>
            <input
              type="date"
              value={fsnData.fsn_enquiry_date}
              onChange={(e) => handleInputChange('fsn_enquiry_date', e.target.value)}
              disabled
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 text-gray-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">FSN Date</label>
            <input
              type="date"
              value={fsnData.fsn_date}
              min={getMinFsnDate()}
              onChange={(e) => handleInputChange('fsn_date', e.target.value)}
              disabled={!fsnData.fsn_enquiry_date}
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Organization Name</label>
            <input
              value={fsnData.fsn_organization_name}
              onChange={(e) => handleInputChange('fsn_organization_name', e.target.value)}
              readOnly
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Contact Name</label>
            <input
              value={fsnData.fsn_contact_name}
              onChange={(e) => handleInputChange('fsn_contact_name', e.target.value)}
              readOnly
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">FSN Target Date</label>
            <input
              type="date"
              value={fsnData.fsn_target_date}
              min={getMinTargetDate()}
              onChange={(e) => handleInputChange('fsn_target_date', e.target.value)}
              disabled={!fsnData.fsn_enquiry_date}
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Required Delivery Schedules</label>
            <textarea
              value={fsnData.fsn_required_delivery_schedules}
              onChange={(e) => handleInputChange('fsn_required_delivery_schedules', e.target.value)}
              rows={2}
              placeholder="Enter delivery schedule requirements..."
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Test Procedures</label>
            <textarea
              value={fsnData.fsn_test_procedures}
              onChange={(e) => handleInputChange('fsn_test_procedures', e.target.value)}
              rows={2}
              placeholder="Enter test procedures..."
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-base font-semibold text-gray-900">Product List</h3>
          </div>

          <div className="border rounded overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Product</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Qty</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Feasibility</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">BOM Cost</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="px-2 py-1 whitespace-nowrap font-medium text-gray-900">{product.product_name}</td>
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">{product.product_type}</td>
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">{product.fsn_product_qty}</td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        {product.fsn_feasibility ? (
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full text-white ${getFeasibilityColor(product.fsn_feasibility)}`}>
                            {feasibilityOptions.find(opt => opt.value === product.fsn_feasibility)?.label || 'N/A'}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">Not set</span>
                        )}
                      </td>
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">
                        {product.fsn_bom_cost > 0 ? `₹${product.fsn_bom_cost.toFixed(2)}` : '-'}
                      </td>
                      <td className="px-2 py-1 whitespace-nowrap font-medium">
                        <button
                          onClick={() => handleEditProduct(product)}
                          className="flex items-center text-blue-600 hover:text-blue-800 px-1 py-0.5 rounded hover:bg-blue-50"
                          title="Edit Product"
                        >
                          <PencilIcon className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {products.length === 0 && !loading && (
                    <tr>
                      <td colSpan={6} className="px-2 py-2 text-center text-gray-500">
                        {fsnData.enquiry_number
                          ? 'No products found for this enquiry'
                          : 'Please select an enquiry to view products'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex justify-center gap-2 pt-6">
          <button
            type="button"
            onClick={handleSaveFSNClick}
            disabled={loading || !fsnData.enquiry_number}
            className="bg-blue-600 text-white px-4 py-1 rounded hover:bg-blue-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Saving...' : 'Save FSN'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/fsn/technical/list/';
              }
            }}
            className="bg-red-500 text-white px-4 py-1 rounded hover:bg-red-600 transition text-sm font-medium"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md m-4">
            <div className="text-center">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Do you want to send it to Technical?
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Choose "Yes" to submit to R&D department or "No" to save as draft in Marketing.
              </p>
              <div className="flex justify-center gap-4">
                <button
                  onClick={() => handleSubmitFSN(true)}
                  disabled={loading}
                  className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Submitting...' : 'Yes'}
                </button>
                <button
                  onClick={() => handleSubmitFSN(false)}
                  disabled={loading}
                  className="bg-gray-600 text-white px-6 py-2 rounded-md hover:bg-gray-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Saving...' : 'No'}
                </button>
                <button
                  onClick={() => setShowConfirmDialog(false)}
                  disabled={loading}
                  className="bg-red-500 text-white px-6 py-2 rounded-md hover:bg-red-600 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Product Modal - Simplified */}
      {isEditModalOpen && editingProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-4 w-full max-w-md m-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-semibold">Add FSN Details</h2>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Product Name</label>
                  <input
                    type="text"
                    value={editingProduct?.product_name || ''}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">Product Quantity</label>
                  <input
                    type="number"
                    value={editingProduct.fsn_product_qty}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Feasibility *</label>
                <select
                  value={editingProduct.fsn_feasibility}
                  onChange={(e) =>
                    setEditingProduct((prev) =>
                      prev ? { ...prev, fsn_feasibility: e.target.value as any } : null
                    )
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {feasibilityOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">BOM Cost (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editingProduct.fsn_bom_cost}
                  onChange={(e) =>
                    setEditingProduct((prev) =>
                      prev ? { ...prev, fsn_bom_cost: parseFloat(e.target.value) || 0 } : null
                    )
                  }
                  placeholder="Enter BOM cost"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleSaveProductEdit}
                  disabled={!editingProduct.fsn_feasibility || editingProduct.fsn_bom_cost <= 0}
                  className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="bg-gray-500 text-white px-6 py-2 rounded-md hover:bg-gray-600 transition font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FSNPage;