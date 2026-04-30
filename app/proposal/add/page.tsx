
//app/proposal/add/page.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { PencilIcon, TrashIcon, PaperClipIcon, XMarkIcon } from '@heroicons/react/24/solid';
import { X, ChevronRight, Calendar } from 'lucide-react';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';
import { canAccessProposalByRole } from '../../lib/proposalRoleAccess';
import { dashIfEmpty, inrOrDash, feasibilityLabel } from '../_utils/displayDash';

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
  product_code?: string;
  product_short_name?: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
  crm_quantity: number;
  enquiry_product_price?: number;
  customer_description?: string;
  fsn_product_feasibility?: 'feasible' | 'feasible_with_deviations' | 'regretted';
  fsn_product_bom_cost?: number;
}

interface Product {
  id: number;
  crmtf_product_id: number;
  product_name: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
  proposal_product_qty: number;
  proposal_unit_price: number;
  proposal_subtotal: number; // New: subtotal before tax
  proposal_gst_rate: number; // New: GST rate for this product
  proposal_gst_amount: number; // New: GST amount for this product
  proposal_total_price: number; // New: total including GST
  proposal_delivery_time: string;
  proposal_comments: string;
  proposal_extra_information?: string; 
  customer_description?: string;
  fsn_product_feasibility?: 'feasible' | 'feasible_with_deviations' | 'regretted';
  fsn_product_bom_cost?: number; // Keep separate from unit price
}

interface Organization {
  organization_id: number;
  organization_company_name: string;
  organization_city?: string;
  organization_state?: string;
  organization_country?: string;
  organization_postal_code?: string;
  organization_address_line1?: string;
  organization_address_line2?: string;
  branch_short_name?: string;
  branch_address_line1?: string;
  branch_address_line2?: string;
  branch_city?: string;
  branch_state?: string;
  branch_country?: string;
  branch_postal_code?: string;
  branch_phone?: string;
  branch_email?: string;
  branch_gst_number?: string;
  branch_id?: number;
}

// Update ProposalData interface to include organization_id
interface ProposalData {
  enquiry_number: string;
    proposal_organization_id?: number;
  organization_company_name?: string; // Add this line
 
proposal_customer_id?: number; // Add this
  customer_name?: string; // Add this
  customer_email?: string; 
  proposal_branch_id?: number;
  branch_city?: string;
  branch_state?: string;
  branch_country?: string;
  branch_address_line1?: string;
  branch_address_line2?: string;
  branch_postal_code?: string;
  branch_phone?: string;
  branch_email?: string;
  branch_gst_number?: string;
  proposal_enquiry_date: string;
  proposal_num: string;
  proposal_date: string;
  proposal_organization_name: string;
  proposal_tax_rate?: number; // Change to optional
  proposal_contact_name: string;
  proposal_validity_date: string;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_remarks: string;
  proposal_authority?: string;
  proposal_salutation?: string;
 branch_short_name?: string;
  proposal_tax_amount: number;
  proposal_subtotal: number;
  proposal_grand_total: number;
  proposal_validity_of_quotation: string;
  proposal_rights: string;
  proposal_licensing: string;
  proposal_order_cancellation: string;
  proposal_techfluent_support: string;
  proposal_payment_mode: string;
  proposal_validity_period: string;
  proposal_installation: string;
  proposal_warranty: string;
  proposal_cancellation_policy: string;
}


interface AttachmentFile {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
}

const ProposalPage = () => {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
const [organizations, setOrganizations] = useState<Organization[]>([]);
const [branches, setBranches] = useState<Organization[]>([]);

// Add fetch organizations function
const fetchOrganizations = async () => {
  try {
    const response = await fetch('/api/proposal/branch_dropdown');
    if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
    const data: Organization[] = await response.json();
    setOrganizations(Array.isArray(data) ? data : []);
    setBranches(Array.isArray(data) ? data : []); // Also set branches here
  } catch (error) {
    console.error('Error fetching organizations:', error);
    setOrganizations([]);
    setBranches([]);
  }
};

  // Same rules as checkProposalAuthorization (HR / Marketing / Top Management / Application Associate Director).
  useEffect(() => {
    if (sessionLoading) {
      return;
    }

    if (!employee) {
      router.push('/login');
      return;
    }

    const checkAuthorization = async () => {
      let departmentId =
        employee.department_id !== undefined && employee.department_id !== null
          ? Number(employee.department_id)
          : null;
      let departmentName = employee.department_name || '';
      let designation = employee.employee_designation || '';

      if (employee.employee_number) {
        try {
          const res = await fetch(
            `/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`,
            { cache: 'no-store' }
          );
          if (res.ok) {
            const data = await res.json();
            const e = data.employee;
            if (e?.department_id != null) departmentId = Number(e.department_id);
            if (e?.department_name) departmentName = e.department_name;
            if (e?.employee_designation) designation = e.employee_designation;
          }
        } catch {
          /* ignore */
        }
      }

      if (
        canAccessProposalByRole({
          department_id: departmentId,
          department_name: departmentName,
          employee_designation: designation,
        })
      ) {
        setIsUnauthorized(false);
        setCheckingAccess(false);
        setMounted(true);
      } else {
        setIsUnauthorized(true);
        setCheckingAccess(false);
      }
    };

    void checkAuthorization();
  }, [employee, sessionLoading, router]);

// Update your useEffect to fetch organizations
useEffect(() => {
  if (!mounted) return;
  fetchEnquiries();
  fetchOrganizations(); // Add this line
}, [mounted]);
  const [proposalData, setProposalData] = useState<ProposalData>({
    enquiry_number: '',
    proposal_enquiry_date: '',
    proposal_num: '',
    proposal_date: '',
    proposal_organization_name: '',
    proposal_contact_name: '',
    proposal_validity_date: '',
    proposal_delivery_terms: '3-6 Weeks from the date of Receipt of PO with Advance, whichever is later.',
    proposal_payment_terms: '100% Advance',
    proposal_remarks: '',
   
    proposal_tax_amount: 0,
    proposal_subtotal: 0,
    proposal_grand_total: 0,
    // New individual fields
    proposal_validity_of_quotation: 'Quote shall remain valid for the specified period.',
    proposal_rights: 'All rights, title or interest in respect of the intellectual property rights in the software remain with the licensor of the software at all times.',
    proposal_licensing: 'Licensing is subject to change based on the licensing policy of the respective Principal.Any change in the licensing policy of the Principal will be communicated to you.',
    proposal_order_cancellation: 'Purchase Orders once placed cannot be cancelled.',
    proposal_techfluent_support: 'The rates quoted do not include any (extra) implementation/ support/ service/consulting charges unless specifically stated in this quotation. ',
    proposal_payment_mode: 'Through DD/Cheques (OR) Wire transfer NEFT/RTGS payment.',
    proposal_validity_period: '15 days',
    proposal_installation: 'Free of Cost',
    proposal_warranty: 'One Year from the date of Invoice',
    proposal_cancellation_policy: 'Purchase Orders once placed cannot be cancelled.'
  });

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);
  const [dragActive, setDragActive] = useState(false);

  const tabs = [
    { id: 'basic', label: 'Basic Info', icon: '📋' },
    { id: 'products', label: 'Products', icon: '📦' },
    { id: 'terms', label: 'Terms & Conditions', icon: '📄' },
    { id: 'financial', label: 'Financial Summary', icon: '💰' },
    { id: 'attachments', label: 'Files', icon: '📎' },
    { id: 'remarks', label: 'Remarks', icon: '💭' }
  ];

  useEffect(() => {
  // Calculate totals from product-level data
  const subtotal = products.reduce((sum, product) => sum + product.proposal_subtotal, 0);
  const taxAmount = products.reduce((sum, product) => sum + product.proposal_gst_amount, 0);
  const grandTotal = products.reduce((sum, product) => sum + product.proposal_total_price, 0);
  
  // Calculate average tax rate for display purposes
  const averageTaxRate = subtotal > 0 ? (taxAmount / subtotal) * 100 : 0;

  setProposalData(prev => ({
    ...prev,
    proposal_subtotal: subtotal,
    proposal_tax_rate: averageTaxRate, // This becomes display-only
    proposal_tax_amount: taxAmount,
    proposal_grand_total: grandTotal
  }));
}, [products]); 

  useEffect(() => {
    if (!mounted) return;
    fetchEnquiries();
  }, [mounted]);

  const getMinProposalDate = () => proposalData.proposal_enquiry_date || '';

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

  const proposalDatePickerRef = useRef<HTMLInputElement>(null);
  const validityDatePickerRef = useRef<HTMLInputElement>(null);

  const getMinValidityDate = () => {
    if (proposalData.proposal_date && proposalData.proposal_enquiry_date) {
      return proposalData.proposal_date >= proposalData.proposal_enquiry_date ? proposalData.proposal_date : proposalData.proposal_enquiry_date;
    } else if (proposalData.proposal_date) {
      return proposalData.proposal_date;
    } else if (proposalData.proposal_enquiry_date) {
      return proposalData.proposal_enquiry_date;
    }
    return '';
  };

  const validateDateOrder = (field: keyof ProposalData, value: string) => {
    const updatedData = { ...proposalData, [field]: value };
    
    if (field === 'proposal_date' || field === 'proposal_enquiry_date') {
      if (updatedData.proposal_date && updatedData.proposal_enquiry_date) {
        if (updatedData.proposal_date < updatedData.proposal_enquiry_date) {
          return false;
        }
      }
    }
    
    if (field === 'proposal_validity_date' || field === 'proposal_date' || field === 'proposal_enquiry_date') {
      if (updatedData.proposal_validity_date) {
        if (updatedData.proposal_enquiry_date && updatedData.proposal_validity_date < updatedData.proposal_enquiry_date) {
          return false;
        }
        if (updatedData.proposal_date && updatedData.proposal_validity_date < updatedData.proposal_date) {
          return false;
        }
      }
    }
    
    return true;
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      handleFiles(Array.from(files));
    }
    event.target.value = '';
  };

  const handleFiles = (files: File[]) => {
    const newAttachments: AttachmentFile[] = files.map(file => ({
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      file,
      name: file.name,
      size: file.size,
      type: file.type
    }));

    setAttachments(prev => [...prev, ...newAttachments]);
  };

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(att => att.id !== id));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const fetchEnquiries = async () => {
    try {
      const response = await fetch('/api/proposal/enquiry_dropdown');
      if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
      const data: Enquiry[] = await response.json();
      setEnquiries(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching enquiries:', error);
      setEnquiries([]);
    }
  };

  const handleEnquiryChange = async (enquiryId: string) => {
  if (!enquiryId) {
    setProposalData(prev => ({
      ...prev,
      enquiry_number: '',
      proposal_enquiry_date: '',
      proposal_organization_name: '',
      proposal_contact_name: '',
      proposal_customer_id: undefined, // ✅ Changed from customer_id
      customer_name: '',
      customer_email: '', 
      proposal_branch_id: undefined, // ✅ Changed from branch_id
      branch_short_name: '',
      proposal_date: '',
      proposal_validity_date: '',
    }));
    setProducts([]);
    return;
  }
    
    setLoading(true);
  try {
    const response = await fetch(`/api/proposal/enquiries/${enquiryId}`);
    if (!response.ok) throw new Error(`Failed to fetch enquiry: ${response.status}`);
    
    const enquiryData = await response.json();
    
    // Debug logs
    console.log('Full Enquiry Data:', enquiryData);
    console.log('Customer ID from API:', enquiryData.customer_id);
    console.log('Branch ID from API:', enquiryData.branch_id);
    
    const formatDateForInput = (dateString: string) => {
      if (!dateString) return '';
      try {
        return new Date(dateString).toISOString().split('T')[0];
      } catch {
        return '';
      }
    };
       const branchShortName = enquiryData.branch_short_name || '';
    
    // Generate proposal number
    let generatedProposalNumber = '';
    if (enquiryData.branch_id && enquiryData.customer_id) {
      try {
        const proposalNumberResponse = await fetch('/api/proposal/generate-number', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            branchId: enquiryData.branch_id,
            customerId: enquiryData.customer_id
          })
        });

        if (proposalNumberResponse.ok) {
          const proposalNumberData = await proposalNumberResponse.json();
          if (proposalNumberData.success && proposalNumberData.proposalNumber) {
            generatedProposalNumber = proposalNumberData.proposalNumber;
            console.log('Generated proposal number:', generatedProposalNumber);
          }
        }
      } catch (error) {
        console.error('Error generating proposal number:', error);
      }
    }
      
    // ✅ Fixed: Properly map all IDs
    setProposalData(prev => ({
      ...prev,
      enquiry_number: enquiryId,
      proposal_enquiry_date: formatDateForInput(enquiryData.created_on),
      proposal_organization_name: enquiryData.crm_organization_name || '',
      proposal_contact_name: enquiryData.crm_contact_name || '',
      proposal_organization_id: enquiryData.organization_id || undefined,
      organization_company_name: enquiryData.organization_company_name || '',
      proposal_customer_id: enquiryData.customer_id || undefined, // ✅ Fixed
      customer_name: enquiryData.customer_name || '',
      customer_email: enquiryData.customer_email || '',
       proposal_branch_id: enquiryData.branch_id || undefined,
      branch_short_name: branchShortName,
      branch_address_line1: enquiryData.branch_address_line1 || '',
      branch_address_line2: enquiryData.branch_address_line2 || '',
      branch_city: enquiryData.branch_city || '',
      branch_state: enquiryData.branch_state || '',
      branch_country: enquiryData.branch_country || '',
      branch_postal_code: enquiryData.branch_postal_code || '',
      branch_phone: enquiryData.branch_phone || '',
      branch_email: enquiryData.branch_email || '',
      branch_gst_number: enquiryData.branch_gst_number || '',
      proposal_num: generatedProposalNumber || prev.proposal_num || '', // Auto-generate proposal number
      proposal_date: '',
      proposal_validity_date: '',
    }));
    
    console.log('Customer ID set to:', enquiryData.customer_id);
    console.log('Branch ID set to:', enquiryData.branch_id);

     const productsResponse = await fetch(`/api/proposal/enquiries/${enquiryId}/products`);
    if (!productsResponse.ok) throw new Error(`Failed to fetch products: ${productsResponse.status}`);
    
    const productsData = await productsResponse.json();
    const allProducts: ProductRaw[] = Array.isArray(productsData) ? productsData : [];
    const unitPrice = (p: ProductRaw) => Number(p.enquiry_product_price ?? 0) || 0;
    const qty = (p: ProductRaw) => Number(p.crm_quantity) || 1;
    const gstRate = 18;

    const formattedProducts: Product[] = allProducts.map((product: ProductRaw) => {
      const price = unitPrice(product);
      const quantity = qty(product);
      const subtotal = price * quantity;
      const gstAmount = Math.round(subtotal * (gstRate / 100) * 100) / 100;
      const total = subtotal + gstAmount;
      return {
        id: product.enquiry_product_id,
        crmtf_product_id: product.crmtf_product_id,
        product_name: product.product_name,
        product_type: product.product_type,
        product_model_num: product.product_model_num,
        product_uom: product.product_uom,
        proposal_product_qty: quantity,
        proposal_unit_price: price,
        proposal_subtotal: subtotal,
        proposal_gst_rate: gstRate,
        proposal_gst_amount: gstAmount,
        proposal_total_price: total,
        proposal_delivery_time: '',
        proposal_comments: '',
        customer_description: product.customer_description,
        fsn_product_feasibility: product.fsn_product_feasibility || 'feasible',
        fsn_product_bom_cost: Number(product.fsn_product_bom_cost ?? 0) || 0
      };
    });
    
    setProducts(formattedProducts);
  } catch (error) {
    console.error('Error fetching enquiry data:', error);
    alert('Failed to load enquiry data. Please try again.');
    
    setProposalData(prev => ({
      ...prev,
      enquiry_number: '',
      proposal_enquiry_date: '',
      proposal_organization_name: '',
      proposal_contact_name: '',
      proposal_customer_id: undefined, // ✅ Fixed
      customer_name: '',
      customer_email: '',
     proposal_branch_id: undefined, // ✅ Fixed
      branch_short_name: '',
      proposal_date: '',
      proposal_validity_date: '',
    }));
    setProducts([]);
  } finally {
    setLoading(false);
  }
};

  const handleInputChange = (field: keyof ProposalData, value: string | number) => {
  if (field === 'proposal_date' || field === 'proposal_validity_date') {
    if (!validateDateOrder(field, value as string)) {
      let errorMessage = '';
      if (field === 'proposal_date') {
        errorMessage = 'Proposal date must be greater than or equal to enquiry date';
      } else if (field === 'proposal_validity_date') {
        errorMessage = 'Proposal validity date must be greater than or equal to both enquiry date and proposal date';
      }
      alert(errorMessage);
      return;
    }
  }

  setProposalData(prev => ({
    ...prev,
    [field]: value
  }));
};

  /** Branch address was gated on branch_short_name only; show whenever a branch or address lines exist. */
  const formatBranchAddressDisplay = (): string => {
    if (!proposalData.enquiry_number) return '';
    if (proposalData.proposal_branch_id == null) {
      return 'No branch is linked to this enquiry. Assign a branch on the enquiry to show address, phone, email, and GST here.';
    }
    const lines: string[] = [];
    const push = (s?: string | null) => {
      const t = (s ?? '').trim();
      if (t) lines.push(t);
    };
    push(proposalData.organization_company_name);
    push(proposalData.branch_short_name);
    push(proposalData.branch_address_line1);
    push(proposalData.branch_address_line2);
    const cityState = [proposalData.branch_city, proposalData.branch_state]
      .map((s) => (s ?? '').trim())
      .filter(Boolean)
      .join(', ');
    if (cityState) lines.push(cityState);
    const countryZip = [proposalData.branch_country, proposalData.branch_postal_code]
      .map((s) => (s ?? '').trim())
      .filter(Boolean)
      .join(' - ');
    if (countryZip) lines.push(countryZip);
    return lines.length > 0 ? lines.join('\n') : 'Branch is set, but no address lines were found for this branch in master data.';
  };

  const displayBranchField = (v: string | undefined | null): string => {
    if (!proposalData.enquiry_number) return '';
    const t = (v ?? '').trim();
    return t || '—';
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct({
      ...product,
      fsn_product_feasibility: product.fsn_product_feasibility || 'feasible',
    });
    setIsEditModalOpen(true);
  };

  const handleSaveProductEdit = () => {
  if (!editingProduct) return;
  
  // Calculate subtotal (qty * unit price)
  const subtotal = editingProduct.proposal_product_qty * editingProduct.proposal_unit_price;
  
  // Calculate GST amount
  const gstAmount = (subtotal * editingProduct.proposal_gst_rate) / 100;
  
  // Calculate total (subtotal + GST)
  const totalPrice = subtotal + gstAmount;
  
  // Update all calculated fields
  editingProduct.proposal_subtotal = subtotal;
  editingProduct.proposal_gst_amount = gstAmount;
  editingProduct.proposal_total_price = totalPrice;
  
  setProducts(prev => prev.map(p => 
    p.id === editingProduct.id ? editingProduct : p
  ));
  setIsEditModalOpen(false);
  setEditingProduct(null);
};

  const handleCancelProductEdit = () => {
    setIsEditModalOpen(false);
    setEditingProduct(null);
  };

  const handleSaveProposalClick = () => {
    if (!proposalData.enquiry_number) {
      alert('Please select an enquiry number');
      setActiveTab('basic');
      return;
    }

    if (!proposalData.proposal_num.trim()) {
      alert('Please enter a proposal number');
      setActiveTab('basic');
      return;
    }

    if (!proposalData.proposal_date) {
      alert('Please enter a proposal date');
      setActiveTab('basic');
      return;
    }

    if (!proposalData.proposal_authority || !proposalData.proposal_authority.trim()) {
      alert('Please enter proposal authority');
      setActiveTab('terms');
      return;
    }

    if (!proposalData.proposal_salutation || !proposalData.proposal_salutation.trim()) {
      alert('Please select salutation');
      setActiveTab('terms');
      return;
    }

    // Add organization validation
    // if (!proposalData.proposal_organization_id) {
    //   alert('Please select an organization');
    //   setActiveTab('terms'); // Navigate to terms tab where organization dropdown is
    //   return;
    // }

    if (products.length === 0) {
      alert('Please add at least one product');
      setActiveTab('products');
      return;
    }

    const hasValidProduct = products.some(p => p.proposal_unit_price > 0);
    if (!hasValidProduct) {
      alert('Please set unit price for at least one product');
      setActiveTab('products');
      return;
    }

    // Directly save as draft without showing popup
    handleSubmitProposal(false);
  };

const handleSubmitProposal = async (sendToCustomer: boolean) => {
  try {
    setLoading(true);

    // ✅ Debug log - Add this to verify data before submission
    console.log('Submitting proposal with:', {
      proposal_customer_id: proposalData.proposal_customer_id,
      proposal_branch_id: proposalData.proposal_branch_id,
      proposal_organization_id: proposalData.proposal_organization_id
    });

    // ✅ Ensure branch_id is explicitly included
    const proposalPayload = {
      enquiry_number: proposalData.enquiry_number,
      proposal_organization_id: proposalData.proposal_organization_id,
      proposal_customer_id: proposalData.proposal_customer_id,
      proposal_branch_id: proposalData.proposal_branch_id,
      proposal_enquiry_date: proposalData.proposal_enquiry_date,
      proposal_num: proposalData.proposal_num,
      proposal_date: proposalData.proposal_date,
      proposal_organization_name: proposalData.proposal_organization_name,
      proposal_contact_name: proposalData.proposal_contact_name,
      proposal_validity_date: proposalData.proposal_validity_date,
      proposal_delivery_terms: proposalData.proposal_delivery_terms,
      proposal_payment_terms: proposalData.proposal_payment_terms,
      proposal_remarks: proposalData.proposal_remarks,
      proposal_authority: proposalData.proposal_authority || '',
      proposal_salutation: proposalData.proposal_salutation || '',
      proposal_tax_rate: proposalData.proposal_tax_rate || 0,
      proposal_tax_amount: proposalData.proposal_tax_amount,
      proposal_subtotal: proposalData.proposal_subtotal,
      proposal_grand_total: proposalData.proposal_grand_total,
      proposal_validity_of_quotation: proposalData.proposal_validity_of_quotation,
      proposal_rights: proposalData.proposal_rights,
      proposal_licensing: proposalData.proposal_licensing,
      proposal_order_cancellation: proposalData.proposal_order_cancellation,
      proposal_techfluent_support: proposalData.proposal_techfluent_support,
      proposal_payment_mode: proposalData.proposal_payment_mode,
      proposal_validity_period: proposalData.proposal_validity_period,
      proposal_installation: proposalData.proposal_installation,
      proposal_warranty: proposalData.proposal_warranty,
      proposal_cancellation_policy: proposalData.proposal_cancellation_policy,
      send_to_customer: sendToCustomer,
      products: products.map(p => ({
        crmtf_product_id: Number(p.crmtf_product_id),
        proposal_product_qty: Number(p.proposal_product_qty),
        proposal_unit_price: Number(p.proposal_unit_price),
        proposal_subtotal: Number(p.proposal_subtotal),
        proposal_gst_rate: Number(p.proposal_gst_rate),
        proposal_gst_amount: Number(p.proposal_gst_amount),
        proposal_total_price: Number(p.proposal_total_price),
        proposal_delivery_time: p.proposal_delivery_time || '',
        proposal_extra_information: p.proposal_extra_information || '',
        proposal_comments: p.proposal_comments || ''
      }))
    };

    // ✅ Additional debug log
    console.log('Full Payload:', JSON.stringify(proposalPayload, null, 2));

    const formData = new FormData();
    formData.append('proposalData', JSON.stringify(proposalPayload));
    
    attachments.forEach((attachment) => {
      formData.append('attachments', attachment.file);
    });

    const response = await fetch('/api/proposal/add', {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();

    if (response.ok && result.success) {
      const message = sendToCustomer
        ? 'Proposal sent to customer successfully!'
        : (result.message as string) ||
          'Proposal submitted for CEO approval. Sham will receive an email notification.';
      
      alert(message);
      
      if (typeof window !== 'undefined') {
        window.location.href = '/proposal/list';
      }
    } else {
      throw new Error(result.error || result.details || 'Failed to save proposal');
    }
    
  } catch (error) {
    console.error('Proposal submission failed:', error);
    
    let errorMessage = 'Failed to save proposal. ';
    if (error instanceof Error) {
      errorMessage += error.message;
    }
    
    alert(errorMessage);
  } finally {
    setLoading(false);
  }
};

  // Show loading while checking access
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

  // Show unauthorized access message
  if (isUnauthorized) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="bg-red-50 border-2 border-red-200 rounded-lg p-8">
            <div className="mb-4">
              <svg
                className="h-16 w-16 text-red-600 mx-auto"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="1.5"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Unauthorized Access</h2>
            <p className="text-red-600 mb-6">
              This page is only accessible to employees from HR, Marketing, Top Management, or Associate Directors in the Application department.
            </p>
            <button
              onClick={() => router.push('/')}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition-colors"
            >
              Go to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!mounted) {
    return (
      <div className="min-h-screen bg-gray-50 pt-12">
        <div className="container mx-auto px-3 text-xs">
          <h1 className="text-lg font-semibold text-gray-900 mb-2">Proposal</h1>
          <div className="flex justify-center py-4">
            <div className="text-gray-500">Loading...</div>
          </div>
        </div>
      </div>
    );
  }

  const renderBasicInformation = () => (
  <div className="space-y-3">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Enquiry Number *</label>
        <select
          value={proposalData.enquiry_number}
          onChange={(e) => handleEnquiryChange(e.target.value)}
          disabled={loading}
          className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
        >
          <option value="" disabled>Select Enquiry</option>
          {enquiries.map((enquiry, index) => (
            <option key={`enquiry-${enquiry.crm_enquiry_id}-${index}`} value={enquiry.crm_enquiry_id.toString()}>
              {enquiry.crm_enquiry_number}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Enquiry Date</label>
        <input
          type="text"
          value={formatDateToCustomFormat(proposalData.proposal_enquiry_date)}
          readOnly
          disabled
          className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 text-gray-500 text-xs"
          placeholder="dd-month-yyyy"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Proposal Number *</label>
        <input
          type="text"
          value={proposalData.proposal_num}
          onChange={(e) => handleInputChange('proposal_num', e.target.value)}
          placeholder="Auto-generated when enquiry has branch & customer with short names — or type manually"
          className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs bg-white text-neutral-900"
        />
        {proposalData.enquiry_number && !proposalData.proposal_num.trim() && (
          <p className="mt-1 text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded px-1.5 py-1">
            No proposal number yet. Ensure the enquiry has a branch and customer (with short names in master data), or enter a number manually.
          </p>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Proposal Date *</label>
        <div className="relative flex items-center">
          <input
            type="text"
            value={proposalData.proposal_date ? formatDateToCustomFormat(proposalData.proposal_date) : ''}
            onChange={(e) => {
              const inputValue = e.target.value;
              setProposalData(prev => ({ ...prev, proposal_date: inputValue }));
            }}
            onBlur={(e) => {
              const inputValue = e.target.value.trim();
              if (!inputValue) {
                setProposalData(prev => ({ ...prev, proposal_date: '' }));
                return;
              }
              const parsed = parseCustomDateFormat(inputValue);
              if (parsed) {
                if (validateDateOrder('proposal_date', parsed)) {
                  setProposalData(prev => ({ ...prev, proposal_date: parsed }));
                } else {
                  alert('Proposal date must be greater than or equal to enquiry date');
                }
              } else {
                alert('Please enter date in format: dd-month-yyyy (e.g., 05-Jan-2026)');
              }
            }}
            disabled={!proposalData.proposal_enquiry_date}
            placeholder="dd-month-yyyy"
            className="w-full px-2 py-1.5 pr-8 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-xs"
          />
          <input
            type="date"
            ref={proposalDatePickerRef}
            value={proposalData.proposal_date && /^\d{4}-\d{2}-\d{2}$/.test(proposalData.proposal_date) ? proposalData.proposal_date : ''}
            min={getMinProposalDate()}
            onChange={(e) => {
              const v = e.target.value;
              if (v && validateDateOrder('proposal_date', v)) {
                setProposalData(prev => ({ ...prev, proposal_date: v }));
              } else if (v) alert('Proposal date must be greater than or equal to enquiry date');
            }}
            className="absolute opacity-0 pointer-events-none"
            style={{ width: 0, height: 0 }}
          />
          <button
            type="button"
            onClick={() => {
              const el = proposalDatePickerRef.current;
              if (!el) return;
              if ('showPicker' in HTMLInputElement.prototype) {
                try { el.showPicker(); } catch { el.focus(); el.click(); }
              } else { el.focus(); el.click(); }
            }}
            disabled={!proposalData.proposal_enquiry_date}
            className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 disabled:opacity-50 cursor-pointer"
            title="Open calendar"
          >
            <Calendar className="w-4 h-4" />
          </button>
        </div>
      </div>

      

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Contact Name</label>
        <input
          value={proposalData.proposal_contact_name} readOnly
          onChange={(e) => handleInputChange('proposal_contact_name', e.target.value)}
          placeholder="Enter contact name"
          className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs text-slate-900 bg-white"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Validity Date</label>
        <div className="relative flex items-center">
          <input
            type="text"
            value={proposalData.proposal_validity_date ? formatDateToCustomFormat(proposalData.proposal_validity_date) : ''}
            onChange={(e) => {
              const inputValue = e.target.value;
              setProposalData(prev => ({ ...prev, proposal_validity_date: inputValue }));
            }}
            onBlur={(e) => {
              const inputValue = e.target.value.trim();
              if (!inputValue) {
                setProposalData(prev => ({ ...prev, proposal_validity_date: '' }));
                return;
              }
              const parsed = parseCustomDateFormat(inputValue);
              if (parsed) {
                if (validateDateOrder('proposal_validity_date', parsed)) {
                  setProposalData(prev => ({ ...prev, proposal_validity_date: parsed }));
                } else {
                  alert('Validity date must be greater than or equal to both enquiry date and proposal date');
                }
              } else {
                alert('Please enter date in format: dd-month-yyyy (e.g., 05-Jan-2026)');
              }
            }}
            disabled={!proposalData.proposal_enquiry_date}
            placeholder="dd-month-yyyy"
            className="w-full px-2 py-1.5 pr-8 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-xs"
          />
          <input
            type="date"
            ref={validityDatePickerRef}
            value={proposalData.proposal_validity_date && /^\d{4}-\d{2}-\d{2}$/.test(proposalData.proposal_validity_date) ? proposalData.proposal_validity_date : ''}
            min={getMinValidityDate()}
            onChange={(e) => {
              const v = e.target.value;
              if (v && validateDateOrder('proposal_validity_date', v)) {
                setProposalData(prev => ({ ...prev, proposal_validity_date: v }));
              } else if (v) alert('Validity date must be greater than or equal to both enquiry date and proposal date');
            }}
            className="absolute opacity-0 pointer-events-none"
            style={{ width: 0, height: 0 }}
          />
          <button
            type="button"
            onClick={() => {
              const el = validityDatePickerRef.current;
              if (!el) return;
              if ('showPicker' in HTMLInputElement.prototype) {
                try { el.showPicker(); } catch { el.focus(); el.click(); }
              } else { el.focus(); el.click(); }
            }}
            disabled={!proposalData.proposal_enquiry_date}
            className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 disabled:opacity-50 cursor-pointer"
            title="Open calendar"
          >
            <Calendar className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Validity Period</label>
        <input
          type="text"
          value={proposalData.proposal_validity_period}
          onChange={(e) => handleInputChange('proposal_validity_period', e.target.value)}
          placeholder="e.g., 15 days"
          className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">
          Customer Name
        </label>
        <input
          type="text"
          value={proposalData.customer_name || ''}
          readOnly
          className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs bg-gray-100 text-slate-900"
        />
      </div>
      
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">
          Customer Email
        </label>
        <input
          type="email"
          value={proposalData.customer_email || ''}
          readOnly
          autoComplete="off"
          className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs bg-gray-100 text-slate-900"
        />
      </div>
    </div>
  </div>
);

const renderProducts = () => (
  <div className="space-y-3">
    <div className="flex justify-between items-center">
      <div className="flex items-center gap-2">
        {loading && <div className="text-xs text-gray-500">Loading products...</div>}
        {products.length > 0 && (
          <div className="text-xs bg-green-50 px-2 py-1 rounded border">
            <span className="font-medium text-green-700">Feasible Products: {products.length}</span>
          </div>
        )}
      </div>
    </div>

       <div className="border rounded overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-xs">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Sl No</th>
              <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Description</th>
              <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Unit Price (₹)</th>
              <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Qty</th>
              <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Subtotal (₹)</th>
              <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">GST (₹)</th>
              <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Total (₹)</th>
              {/* <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Delivery</th> */}
              <th className="px-2 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {products.map((product, index) => (
              <tr key={`product-${product.id}-${index}`} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className="px-2 py-2 whitespace-nowrap text-center font-medium text-gray-900">{index + 1}</td>
                <td className="px-2 py-2">
                  <div>
                    <p className="proposal-product-title font-medium">{product.product_name}</p>
                    <p className="proposal-customer-desc text-xs mt-0.5 min-h-[1rem]">
                      {product.customer_description?.trim()
                        ? product.customer_description
                        : '—'}
                    </p>
                    <p className="proposal-meta-line text-xs text-gray-600">
                      {product.product_type} | {product.product_model_num}
                    </p>
                  </div>
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-right text-gray-900 font-medium">
                  {product.proposal_unit_price > 0 ? product.proposal_unit_price.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-center text-gray-900 font-medium">
                  {product.proposal_product_qty} {product.product_uom}
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-right text-gray-900 font-medium">
                  {product.proposal_subtotal > 0 ? product.proposal_subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-right text-gray-600 font-medium">
                  {product.proposal_gst_amount > 0 ? product.proposal_gst_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-right text-gray-900 font-semibold">
                  {product.proposal_total_price > 0 ? product.proposal_total_price.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                </td>
                {/* <td className="px-2 py-2 whitespace-nowrap text-gray-500 text-center">
                  {product.proposal_delivery_time || '-'}
                </td> */}
                <td className="px-2 py-2 whitespace-nowrap text-center">
                  <button
                    onClick={() => handleEditProduct(product)}
                    className="flex items-center text-blue-600 hover:text-blue-800 px-1 py-0.5 rounded hover:bg-blue-50"
                    title="Edit Product"
                  >
                    <PencilIcon className="h-3 w-3 mr-1" />
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);

  const renderTermsAndConditions = () => (
    <div className="space-y-3">
{/* <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">
        Organization Name
      </label>
      <input
        type="text"
        value={proposalData.organization_company_name || ''}
        readOnly
        className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs bg-gray-100"
      />
    </div> */}

{/* Branch Selector */}
<div className="grid grid-cols-1 lg:grid-cols-20 gap-4 mt-3">
  {/* Branch Address, Proposal Authority, and Salutation in same row */}
  <div className="lg:col-span-9">
    <label className="block text-xs font-medium text-gray-700 mb-1">Branch Address</label>
    <textarea
      value={formatBranchAddressDisplay()}
      readOnly
      rows={4}
      className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs bg-gray-100 whitespace-pre-line text-slate-900"
    />
  </div>

  {/* Proposal Authority */}
  <div className="lg:col-span-6">
    <label className="block text-xs font-medium text-gray-700 mb-1">
      Proposal Authority <span className="text-red-500">*</span>
    </label>
    <input
      type="text"
      value={proposalData.proposal_authority || ''}
      onChange={(e) => handleInputChange('proposal_authority', e.target.value)}
      placeholder="Enter proposal authority"
      required
      className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
    />
  </div>

  {/* Salutation Dropdown */}
  <div className="lg:col-span-5">
    <label className="block text-xs font-medium text-gray-700 mb-1">
      Salutation <span className="text-red-500">*</span>
    </label>
    <select
      value={proposalData.proposal_salutation || ''}
      onChange={(e) => handleInputChange('proposal_salutation', e.target.value)}
      required
      className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
    >
      <option value="">Select</option>
      <option value="Sir">Sir</option>
      <option value="Madam">Madam</option>
    </select>
  </div>
</div>

{/* Phone, Email, and GST Number in separate row with more spacing */}
<div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-3">
  {/* Phone */}
  <div>
    <label className="block text-xs font-medium text-gray-700 mb-1">Phone</label>
    <input
      type="text"
      value={displayBranchField(proposalData.branch_phone)}
      readOnly
      className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs bg-gray-100 text-slate-900"
    />
  </div>

  {/* Email */}
  <div>
    <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
    <input
      type="text"
      inputMode="email"
      value={displayBranchField(proposalData.branch_email)}
      readOnly
      autoComplete="off"
      className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs bg-gray-100 text-slate-900"
    />
  </div>

  {/* GST Number */}
  <div>
    <label className="block text-xs font-medium text-gray-700 mb-1">GST Number</label>
    <input
      type="text"
      value={displayBranchField(proposalData.branch_gst_number)}
      readOnly
      className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs bg-gray-100 text-slate-900"
    />
  </div>
</div>



      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Payment Terms</label>
          <input
            type="text"
            value={proposalData.proposal_payment_terms}
            onChange={(e) => handleInputChange('proposal_payment_terms', e.target.value)}
            placeholder="e.g., 100% Advance"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Delivery Terms</label>
          <input
            type="text"
            value={proposalData.proposal_delivery_terms}
            onChange={(e) => handleInputChange('proposal_delivery_terms', e.target.value)}
            placeholder="e.g., 3-6 Weeks from PO"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Installation</label>
          <input
            type="text"
            value={proposalData.proposal_installation}
            onChange={(e) => handleInputChange('proposal_installation', e.target.value)}
            placeholder="e.g., Free of Cost"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Warranty</label>
          <input
            type="text"
            value={proposalData.proposal_warranty}
            onChange={(e) => handleInputChange('proposal_warranty', e.target.value)}
            placeholder="e.g., One Year"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>
      </div>

      {/* New individual terms fields */}
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Validity of Quotation</label>
          <textarea
            value={proposalData.proposal_validity_of_quotation}
            onChange={(e) => handleInputChange('proposal_validity_of_quotation', e.target.value)}
            rows={2}
            placeholder="Quote shall remain valid for the specified period."
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Rights</label>
          <textarea
            value={proposalData.proposal_rights}
            onChange={(e) => handleInputChange('proposal_rights', e.target.value)}
            rows={2}
            placeholder="All rights, title or interest in respect of the intellectual property rights..."
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Licensing</label>
          <textarea
            value={proposalData.proposal_licensing}
            onChange={(e) => handleInputChange('proposal_licensing', e.target.value)}
            rows={2}
            placeholder="Licensing is subject to change based on the licensing policy..."
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Order Cancellation</label>
          <textarea
            value={proposalData.proposal_order_cancellation}
            onChange={(e) => handleInputChange('proposal_order_cancellation', e.target.value)}
            rows={2}
            placeholder="Purchase Orders once placed cannot be cancelled."
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">TechFluent Technical Support</label>
          <textarea
            value={proposalData.proposal_techfluent_support}
            onChange={(e) => handleInputChange('proposal_techfluent_support', e.target.value)}
            rows={2}
            placeholder="The rates quoted do not include any (extra) implementation/support/service/consulting charges..."
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Payment Mode</label>
          <textarea
            value={proposalData.proposal_payment_mode}
            onChange={(e) => handleInputChange('proposal_payment_mode', e.target.value)}
            rows={2}
            placeholder="Through DD/Cheques (OR) Wire transfer NEFT/RTGS payment..."
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>
      </div>
    </div>
  );

 // Updated renderFinancialSummary function for the ProposalPage component

const renderFinancialSummary = () => {
  // Calculate totals from products
  const productSubtotal = products.reduce((sum, product) => sum + product.proposal_subtotal, 0);
  const productGSTTotal = products.reduce((sum, product) => sum + product.proposal_gst_amount, 0);
  const productGrandTotal = products.reduce((sum, product) => sum + product.proposal_total_price, 0);

  return (
    <div className="space-y-3">
      {/* Product-wise breakdown table */}
      {products.length > 0 && (
        <div className="border rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-2 py-2 text-left font-medium text-gray-500">Product</th>
                  <th className="px-2 py-2 text-right font-medium text-gray-500">Subtotal (₹)</th>
                  <th className="px-2 py-2 text-right font-medium text-gray-500">GST Rate</th>
                  <th className="px-2 py-2 text-right font-medium text-gray-500">GST Amount (₹)</th>
                  <th className="px-2 py-2 text-right font-medium text-gray-500">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {products.map((product, index) => (
                  <tr key={`summary-product-${product.id}-${index}`} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-2 py-2">
                      <div className="font-medium text-gray-900">{product.product_name}</div>
                      <div className="text-xs text-gray-500">
                        Qty: {product.proposal_product_qty} {product.product_uom} × ₹{product.proposal_unit_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                    </td>
                    <td className="px-2 py-2 text-right font-medium text-gray-900">
                      {product.proposal_subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-2 py-2 text-right text-gray-600">
                      {product.proposal_gst_rate}%
                    </td>
                    <td className="px-2 py-2 text-right text-gray-600">
                      {product.proposal_gst_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-2 py-2 text-right font-semibold text-gray-900">
                      {product.proposal_total_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Summary totals */}
      <div className="border rounded overflow-hidden">
        
        <table className="min-w-full divide-y divide-gray-200">
          <tbody className="bg-white divide-y divide-gray-200">
            <tr>
              <td className="px-3 py-2 text-xs font-medium text-gray-900 bg-gray-50">Total Subtotal (Before GST)</td>
              <td className="px-3 py-2 text-xs text-right font-medium text-gray-900">
                ₹{productSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 text-xs font-medium text-gray-900 bg-gray-50">
                Total GST Amount
              </td>
              <td className="px-3 py-2 text-xs text-right font-medium text-gray-900">
                ₹{productGSTTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </td>
            </tr>
            <tr className="bg-blue-50">
              <td className="px-3 py-2 text-sm font-bold text-blue-900">Grand Total</td>
              <td className="px-3 py-2 text-sm text-right font-bold text-blue-900">
                ₹{productGrandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Amount in words */}
      {/* <div className="p-3 bg-gray-50 rounded border">
        <p className="text-xs">
          <span className="font-medium text-gray-700">Amount in Words: </span>
          <span className="text-gray-900 capitalize font-medium">
            Rupees {productGrandTotal.toLocaleString('en-IN')} Only
          </span>
        </p>
      </div> */}

      {/* Additional notes */}
      {/* <div className="text-xs text-gray-600 space-y-1">
        <p><strong>Note:</strong> GST is calculated individually for each product and may vary based on product type.</p>
        <p>Total products: {products.length} | Average GST Rate: {products.length > 0 ? (productGSTTotal / productSubtotal * 100).toFixed(2) : 0}%</p>
      </div> */}
    </div>
  );
};

  const renderAttachments = () => (
    <div className="space-y-3">
      <div
        className={`border-2 border-dashed rounded p-4 text-center transition-colors ${
          dragActive
            ? 'border-blue-400 bg-blue-50'
            : 'border-gray-300 hover:border-gray-400'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          type="file"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          id="file-upload"
          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.txt,.xls,.xlsx,.ppt,.pptx"
        />
        <label
          htmlFor="file-upload"
          className="cursor-pointer flex flex-col items-center space-y-2"
        >
          <PaperClipIcon className="h-8 w-8 text-gray-400" />
          <div className="text-xs">
            <span className="font-medium text-blue-600 hover:text-blue-500">
              Click to upload
            </span>{' '}
            <span className="text-gray-500">or drag files here</span>
          </div>
          <p className="text-xs text-gray-500">PDF, Word, Excel, Images</p>
        </label>
      </div>

      {attachments.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-gray-900">Files ({attachments.length})</h4>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {attachments.map((attachment) => (
              <div
                key={attachment.id}
                className="flex items-center justify-between p-2 bg-gray-50 rounded border hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center space-x-2 flex-1 min-w-0">
                  <PaperClipIcon className="h-3 w-3 text-gray-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-900 truncate">
                      {attachment.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatFileSize(attachment.size)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => removeAttachment(attachment.id)}
                  className="ml-2 p-0.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded flex-shrink-0"
                  title="Remove file"
                >
                  <XMarkIcon className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderRemarks = () => (
    <div className="space-y-2">
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Remarks</label>
        <textarea
          value={proposalData.proposal_remarks}
          onChange={(e) => handleInputChange('proposal_remarks', e.target.value)}
          rows={6}
          placeholder="Enter any additional remarks or special notes..."
          className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
        />
      </div>
    </div>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'basic':
        return renderBasicInformation();
      case 'products':
        return renderProducts();
      case 'terms':
        return renderTermsAndConditions();
      case 'financial':
        return renderFinancialSummary();
      case 'attachments':
        return renderAttachments();
      case 'remarks':
        return renderRemarks();
      default:
        return renderBasicInformation();
    }
  };

  return (
    
      <div className="container mx-auto px-3 text-xs">
        {/* Breadcrumb */}
        <div className="mb-4">
          <nav className="flex items-center space-x-2 text-sm text-gray-600">
            <Link
              href="/proposal/list"
              className="text-blue-600 hover:text-blue-800 transition-colors font-medium"
            >
              All
            </Link>
            <ChevronRight size={16} className="text-gray-400" />
            <span className="text-gray-900 font-semibold">Add</span>
          </nav>
        </div>

        <h1 className="text-xl font-semibold text-gray-900 mb-3">Proposal</h1>

        <div className="proposal-form-panel bg-white border rounded shadow-sm mb-4">
          <div className="border-b">
            <nav className="flex space-x-0" aria-label="Tabs">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600 bg-blue-50'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  } whitespace-nowrap py-2 px-3 border-b-2 font-medium text-xs flex items-center space-x-1 transition-colors duration-200 flex-1 justify-center md:flex-none md:justify-start`}
                >
                  <span className="text-sm">{tab.icon}</span>
                  <span className="hidden md:inline">{tab.label}</span>
                  {tab.id === 'basic' && !proposalData.enquiry_number && (
                    <span className="ml-1 inline-flex items-center px-1 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">
                      Required
                    </span>
                  )}
                  {tab.id === 'products' && products.length === 0 && proposalData.enquiry_number && (
                    <span className="ml-1 inline-flex items-center px-1 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                      Empty
                    </span>
                  )}
                  {tab.id === 'attachments' && attachments.length > 0 && (
                    <span className="ml-1 inline-flex items-center px-1 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                      {attachments.length}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="p-4">
            <div className="mb-3">
              <h2 className="text-sm font-semibold text-gray-900">
                {tabs.find(tab => tab.id === activeTab)?.label}
              </h2>
            </div>
            {renderTabContent()}
          </div>
        </div>

        <div className="flex justify-center gap-3 pb-6">
          <button
            type="button"
            onClick={handleSaveProposalClick}
            disabled={loading || !proposalData.enquiry_number}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {loading ? 'Saving...' : 'Save Proposal'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/proposal/list/';
              }
            }}
            className="bg-red-500 text-white px-6 py-2 rounded hover:bg-red-600 transition text-xs font-medium shadow-sm"
          >
            Cancel
          </button>
        </div>

      {/* Edit Product Modal */}
     
{isEditModalOpen && editingProduct && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div className="proposal-form-panel bg-white rounded p-4 w-full max-w-lg m-3 max-h-[90vh] overflow-y-auto">
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-sm font-semibold text-gray-900">Edit Product</h2>
        <button
          onClick={() => setIsEditModalOpen(false)}
          className="text-gray-400 hover:text-gray-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium mb-1">Product Name</label>
            <input
              type="text"
              value={dashIfEmpty(editingProduct?.product_name)}
              readOnly
              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed text-neutral-900"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Customer Description</label>
            <input
              type="text"
              value={dashIfEmpty(editingProduct?.customer_description)}
              readOnly
              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed text-neutral-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* BOM Cost (editable) */}
          <div>
            <label className="block font-medium mb-1">BOM Cost (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={editingProduct?.fsn_product_bom_cost ?? ''}
              onChange={(e) => {
                const v = e.target.value === '' ? undefined : Number(e.target.value);
                setEditingProduct((prev) =>
                  prev ? { ...prev, fsn_product_bom_cost: v } : null
                );
              }}
              placeholder="—"
              className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          {/* Feasibility (read-only): Not Feasible only when regretted, else Feasible */}
          <div>
            <label className="block font-medium mb-1">Feasibility</label>
            <input
              type="text"
              readOnly
              value={feasibilityLabel(editingProduct?.fsn_product_feasibility)}
              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-medium text-neutral-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium mb-1">Quantity</label>
            <div className="flex items-center space-x-2">
              <input
                type="number"
                value={editingProduct.proposal_product_qty}
                onChange={(e) =>
                  setEditingProduct((prev) => {
                    if (!prev) return null;
                    const qty = parseFloat(e.target.value) || 0;
                    const subtotal = qty * prev.proposal_unit_price;
                    const gstAmount = (subtotal * prev.proposal_gst_rate) / 100;
                    const totalPrice = subtotal + gstAmount;
                    return { 
                      ...prev, 
                      proposal_product_qty: qty,
                      proposal_subtotal: subtotal,
                      proposal_gst_amount: gstAmount,
                      proposal_total_price: totalPrice
                    };
                  })
                }
                min="0"
                step="0.1"
                className="flex-1 px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <span className="text-xs text-neutral-700 min-w-[2rem]">{dashIfEmpty(editingProduct.product_uom)}</span>
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">Unit Price (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={editingProduct.proposal_unit_price}
              onChange={(e) =>
                setEditingProduct((prev) => {
                  if (!prev) return null;
                  const unitPrice = parseFloat(e.target.value) || 0;
                  const subtotal = prev.proposal_product_qty * unitPrice;
                  const gstAmount = (subtotal * prev.proposal_gst_rate) / 100;
                  const totalPrice = subtotal + gstAmount;
                  return { 
                    ...prev, 
                    proposal_unit_price: unitPrice,
                    proposal_subtotal: subtotal,
                    proposal_gst_amount: gstAmount,
                    proposal_total_price: totalPrice
                  };
                })
              }
              placeholder="—"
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
            value={editingProduct.proposal_gst_rate}
            onChange={(e) =>
              setEditingProduct((prev) => {
                if (!prev) return null;
                const gstRate = parseFloat(e.target.value) || 0;
                const subtotal = prev.proposal_product_qty * prev.proposal_unit_price;
                const gstAmount = (subtotal * gstRate) / 100;
                const totalPrice = subtotal + gstAmount;
                return { 
                  ...prev, 
                  proposal_gst_rate: gstRate,
                  proposal_subtotal: subtotal,
                  proposal_gst_amount: gstAmount,
                  proposal_total_price: totalPrice
                };
              })
            }
            placeholder="—"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block font-medium mb-1">Subtotal (₹)</label>
            <input
              type="text"
              value={inrOrDash(editingProduct.proposal_subtotal)}
              readOnly
              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-medium text-neutral-900"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">GST Amount (₹)</label>
            <input
              type="text"
              value={inrOrDash(editingProduct.proposal_gst_amount)}
              readOnly
              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-medium text-neutral-900"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Total Price (₹)</label>
            <input
              type="text"
              value={inrOrDash(editingProduct.proposal_total_price)}
              readOnly
              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 cursor-not-allowed font-semibold text-neutral-900"
            />
          </div>
        </div>

        <div>
          <label className="block font-medium mb-1">Delivery Time</label>
          <input
            type="text"
            value={editingProduct.proposal_delivery_time}
            onChange={(e) =>
              setEditingProduct((prev) =>
                prev ? { ...prev, proposal_delivery_time: e.target.value } : null
              )
            }
            placeholder="—"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div className="flex gap-4">
  {/* Extra Information */}
<div className="w-1/2">
  <label className="block font-medium mb-1">Extra Information</label>
  <textarea
    value={editingProduct.proposal_extra_information || ""}
    onChange={(e) =>
      setEditingProduct((prev) =>
        prev ? { ...prev, proposal_extra_information: e.target.value } : null
      )
    }
    rows={3}
    placeholder="—"
    className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
  />
</div>


  {/* Comments */}
  <div className="w-1/2">
    <label className="block font-medium mb-1">Comments</label>
    <textarea
      value={editingProduct.proposal_comments}
      onChange={(e) =>
        setEditingProduct((prev) =>
          prev ? { ...prev, proposal_comments: e.target.value } : null
        )
      }
      rows={3}
      placeholder="—"
      className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
    />
  </div>
</div>

      </div>

      <div className="flex justify-end gap-2 pt-3">
        <button
          type="button"
          onClick={handleCancelProductEdit}
          className="px-4 py-1.5 text-xs font-medium text-gray-700 bg-gray-200 rounded hover:bg-gray-300 transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSaveProductEdit}
          className="px-4 py-1.5 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700 transition-colors"
        >
          Save Changes
        </button>
      </div>
    </div>
  </div>
)}    </div>
  );
};

export default ProposalPage;
