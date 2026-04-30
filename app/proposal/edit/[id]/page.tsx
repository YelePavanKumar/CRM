//app/proposal/edit/[id]/page.tsx
'use client';

import React, { useState, useEffect, use, useRef } from 'react';
import { PencilIcon, TrashIcon, PaperClipIcon, XMarkIcon } from '@heroicons/react/24/solid';
import { X, Calendar } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';
import { canAccessProposalByRole } from '../../../lib/proposalRoleAccess';
import { dashIfEmpty, inrOrDash, feasibilityLabel } from '../../_utils/displayDash';

// Define interfaces (same as add page)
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
  proposal_subtotal: number;
  proposal_gst_rate: number;
  proposal_gst_amount: number;
  proposal_total_price: number;
  proposal_delivery_time: string;
  proposal_comments: string;
  proposal_extra_information?: string;
  customer_description?: string;
  fsn_product_feasibility?: 'feasible' | 'feasible_with_deviations' | 'regretted';
  fsn_product_bom_cost?: number;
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
}

interface ProposalData {
  enquiry_number: string;
  organization_id?: number;
  organization_company_name?: string;
  proposal_branch_id?: number;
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
  proposal_authority?: string;
  proposal_salutation?: string;
  proposal_enquiry_date: string;
  proposal_num: string;
  proposal_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  proposal_validity_date: string;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_remarks: string;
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
  /** From server; drives CEO re-approval messaging */
  proposal_status?: string;
}

interface AttachmentFile {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
}

interface ExistingAttachment {
  proposal_attachment_id: number;
  proposal_file_name: string;
  proposal_file_path: string;
  proposal_file_type: string;
  proposal_file_size: number;
  proposal_uploaded_on: string;
}

const EditProposalPage = ({ params }: { params: Promise<{ id: string }> }) => {
  const resolvedParams = use(params);
  const proposalId = resolvedParams.id;
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();

  const [mounted, setMounted] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
 
  const [proposalData, setProposalData] = useState<ProposalData>({
    enquiry_number: '',
    proposal_enquiry_date: '',
    proposal_num: '',
    proposal_date: '',
    proposal_organization_name: '',
    proposal_contact_name: '',
    proposal_validity_date: '',
    proposal_delivery_terms: '',
    proposal_payment_terms: '',
    proposal_remarks: '',
    proposal_tax_amount: 0,
    proposal_subtotal: 0,
    proposal_grand_total: 0,
    proposal_validity_of_quotation: '',
    proposal_rights: '',
    proposal_licensing: '',
    proposal_order_cancellation: '',
    proposal_techfluent_support: '',
    proposal_payment_mode: '',
    proposal_validity_period: '',
    proposal_installation: '',
    proposal_warranty: '',
    proposal_cancellation_policy: '',
    proposal_status: '',
  });

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);
  const [existingAttachments, setExistingAttachments] = useState<ExistingAttachment[]>([]);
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
    const subtotal = products.reduce((sum, product) => sum + product.proposal_subtotal, 0);
    const taxAmount = products.reduce((sum, product) => sum + product.proposal_gst_amount, 0);
    const grandTotal = products.reduce((sum, product) => sum + product.proposal_total_price, 0);
    const averageTaxRate = subtotal > 0 ? (taxAmount / subtotal) * 100 : 0;

    setProposalData(prev => ({
      ...prev,
      proposal_subtotal: subtotal,
      proposal_tax_rate: averageTaxRate,
      proposal_tax_amount: taxAmount,
      proposal_grand_total: grandTotal
    }));
  }, [products]);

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

  useEffect(() => {
    if (!mounted) return;
    fetchOrganizations();
    fetchProposalData();
  }, [mounted, proposalId]);

  useEffect(() => {
    if (!mounted) return;
    // Fetch enquiries initially (without current enquiry)
    fetchEnquiries();
  }, [mounted]);

  useEffect(() => {
    if (!mounted || !proposalData.enquiry_number) return;
    // After proposal data is loaded, fetch enquiries again with current enquiry included
    fetchEnquiries(proposalData.enquiry_number);
  }, [mounted, proposalData.enquiry_number]);

// Update your fetchProposalData function in page.tsx
const fetchProposalData = async () => {
  try {
    setInitialLoading(true);
    const response = await fetch(`/api/proposal/edit/${proposalId}`);
   
    // Check if response is ok first
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
   
    // Check content type to ensure it's JSON
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const textResponse = await response.text();
      console.error('Non-JSON response received:', textResponse);
      throw new Error('Server returned non-JSON response. Check server logs for details.');
    }
   
    const data = await response.json();
   
    // Validate data structure
    if (!data.proposal) {
      throw new Error('Invalid response: missing proposal data');
    }
   
    // Set proposal data
    setProposalData(data.proposal);
   
    // Set products with validation
    if (data.products && Array.isArray(data.products)) {
      const formattedProducts: Product[] = data.products.map((product: any, index: number) => ({
        id: product.proposal_product_id || index,
        crmtf_product_id: product.product_id || 0,
        product_name: product.product_name || 'Unknown Product',
        product_type: product.product_type || '',
        product_model_num: product.product_model_num || product.product_model_number || '',
        product_uom: product.product_uom || 'pcs',
        proposal_product_qty: parseFloat(product.proposal_product_qty) || 0,
        proposal_unit_price: parseFloat(product.proposal_unit_price) || 0,
        proposal_subtotal: parseFloat(product.proposal_subtotal) || 0,
        proposal_gst_rate: parseFloat(product.proposal_gst_rate) || 18,
        proposal_gst_amount: parseFloat(product.proposal_gst_amount) || 0,
        proposal_total_price: parseFloat(product.proposal_total_price) || 0,
        proposal_delivery_time: product.proposal_delivery_time || '',
        proposal_comments: product.proposal_comments || '',
        proposal_extra_information: product.proposal_extra_information || '',
        customer_description: product.customer_description || '',
        fsn_product_feasibility: product.fsn_product_feasibility || 'feasible',
        fsn_product_bom_cost: product.fsn_product_bom_cost != null ? Number(product.fsn_product_bom_cost) : undefined,
      }));
      setProducts(formattedProducts);
    } else {
      setProducts([]);
    }
   
    // Set existing attachments
    if (data.attachments && Array.isArray(data.attachments)) {
      setExistingAttachments(data.attachments);
    } else {
      setExistingAttachments([]);
    }
   
  } catch (error) {
    console.error('Error fetching proposal data:', error);
   
    let errorMessage = 'Failed to load proposal data. ';
    if (error instanceof Error) {
      if (error.message.includes('non-JSON response')) {
        errorMessage += 'The server encountered an error. Please check the console and server logs for details.';
      } else {
        errorMessage += error.message;
      }
    }
   
    alert(errorMessage);
   
    // Optionally redirect back to list if proposal not found
    if (error instanceof Error && error.message.includes('404')) {
      if (typeof window !== 'undefined') {
        window.location.href = '/proposal/list';
      }
    }
  } finally {
    setInitialLoading(false);
  }
};

  const fetchOrganizations = async () => {
    try {
      const response = await fetch('/api/proposal/organization_dropdown');
      if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
      const data: Organization[] = await response.json();
      setOrganizations(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching organizations:', error);
      setOrganizations([]);
    }
  };

  const fetchEnquiries = async (currentEnquiryId?: string) => {
    try {
      const response = await fetch('/api/proposal/enquiry_dropdown');
      if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
      const data: Enquiry[] = await response.json();
     
      // If we have a current enquiry ID, fetch it separately and add it to the list
      if (currentEnquiryId) {
        try {
          const currentEnquiryResponse = await fetch(`/api/proposal/enquiries/${currentEnquiryId}`);
          if (currentEnquiryResponse.ok) {
            const currentEnquiryData = await currentEnquiryResponse.json();
            const currentEnquiry: Enquiry = {
              crm_enquiry_id: parseInt(currentEnquiryId),
              crm_enquiry_number: currentEnquiryData.crm_enquiry_number || currentEnquiryId,
              crm_opportunity_name: currentEnquiryData.crm_opportunity_name || '',
              crm_organization_name: currentEnquiryData.crm_organization_name,
              crm_contact_name: currentEnquiryData.crm_contact_name,
              created_on: currentEnquiryData.created_on
            };
           
            // Check if it already exists in the list
            const enquiryExists = data.some(e => e.crm_enquiry_id === currentEnquiry.crm_enquiry_id);
            if (!enquiryExists) {
              // Add current enquiry to the beginning of the list
              setEnquiries([currentEnquiry, ...data]);
              return;
            }
          }
        } catch (err) {
          console.error('Error fetching current enquiry:', err);
        }
      }
     
      setEnquiries(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching enquiries:', error);
      setEnquiries([]);
    }
  };

  const handleEnquiryChange = async (enquiryId: string) => {
    if (!enquiryId) {
      return;
    }
   
    setLoading(true);
    try {
      const response = await fetch(`/api/proposal/enquiries/${enquiryId}`);
      if (!response.ok) throw new Error(`Failed to fetch enquiry: ${response.status}`);
     
      const enquiryData = await response.json();
     
      const formatDateForInput = (dateString: string) => {
        if (!dateString) return '';
        try {
          return new Date(dateString).toISOString().split('T')[0];
        } catch {
          return '';
        }
      };
     
      setProposalData(prev => ({
        ...prev,
        enquiry_number: enquiryId,
        proposal_enquiry_date: formatDateForInput(enquiryData.created_on),
        proposal_organization_name: enquiryData.crm_organization_name || '',
        proposal_contact_name: enquiryData.crm_contact_name || '',
      }));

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
    } finally {
      setLoading(false);
    }
  };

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

  const removeExistingAttachment = async (attachmentId: number) => {
    try {
      const response = await fetch(`/api/proposal/${proposalId}?attachmentId=${attachmentId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setExistingAttachments(prev =>
          prev.filter(att => att.proposal_attachment_id !== attachmentId)
        );
      } else {
        alert('Failed to delete attachment');
      }
    } catch (error) {
      console.error('Error deleting attachment:', error);
      alert('Failed to delete attachment');
    }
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
   
    const subtotal = editingProduct.proposal_product_qty * editingProduct.proposal_unit_price;
    const gstAmount = (subtotal * editingProduct.proposal_gst_rate) / 100;
    const totalPrice = subtotal + gstAmount;
   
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

  const handleUpdateProposalClick = () => {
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

    if (!proposalData.organization_id) {
      alert('Please select an organization');
      setActiveTab('terms');
      return;
    }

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

      const proposalPayload = {
        ...proposalData,
        organization_id: proposalData.organization_id,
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

      const formData = new FormData();
      formData.append('proposalData', JSON.stringify(proposalPayload));
     
      attachments.forEach((attachment) => {
        formData.append('attachments', attachment.file);
      });

      const response = await fetch(`/api/proposal/edit/${proposalId}`, {
        method: 'PUT',
        body: formData,
      });

      const result = await response.json();

      if (response.ok && result.success) {
        const message =
          typeof result.message === 'string' && result.message.trim()
            ? result.message
            : sendToCustomer
              ? 'Proposal updated and sent to customer successfully!'
              : 'Proposal updated successfully!';

        alert(message);
       
        if (typeof window !== 'undefined') {
          window.location.href = '/proposal/list';
        }
      } else {
        throw new Error(result.error || result.details || 'Failed to update proposal');
      }
     
    } catch (error) {
      console.error('Proposal update failed:', error);
     
      let errorMessage = 'Failed to update proposal. ';
      if (error instanceof Error) {
        errorMessage += error.message;
      }
     
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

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
            This page is only accessible to employees from HR, Marketing, Top Management, or Associate Directors in the Application department.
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

  if (!mounted || initialLoading) {
    return (
      <div className="min-h-screen bg-gray-50 pt-12">
        <div className="container mx-auto px-3 text-xs">
          <h1 className="text-lg font-semibold text-gray-900 mb-2">Edit Proposal</h1>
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
          <input
            type="text"
            value={enquiries.find(e => e.crm_enquiry_id.toString() === proposalData.enquiry_number)?.crm_enquiry_number || proposalData.enquiry_number}
            disabled
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 text-slate-900 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Enquiry Date</label>
          <input
            type="text"
            value={formatDateToCustomFormat(proposalData.proposal_enquiry_date)}
            readOnly
            disabled
            className="w-full px-2 py-1.5 border border-gray-300 rounded bg-gray-100 text-slate-900 text-xs"
            placeholder="dd-month-yyyy"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Proposal Number *</label>
          <input
            type="text"
            value={proposalData.proposal_num}
            onChange={(e) => handleInputChange('proposal_num', e.target.value)}
            placeholder="Enter proposal number"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs text-slate-900 bg-white"
          />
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
            value={proposalData.proposal_contact_name}
            onChange={(e) => handleInputChange('proposal_contact_name', e.target.value)}
            placeholder="Enter contact name"
            className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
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
              <span className="font-medium text-green-700">Products: {products.length}</span>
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
      {/* Branch Address, Proposal Authority, and Salutation in same row */}
      <div className="grid grid-cols-1 lg:grid-cols-20 gap-4 mt-3">
        {/* Branch Address */}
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

  const renderFinancialSummary = () => {
    const productSubtotal = products.reduce((sum, product) => sum + product.proposal_subtotal, 0);
    const productGSTTotal = products.reduce((sum, product) => sum + product.proposal_gst_amount, 0);
    const productGrandTotal = products.reduce((sum, product) => sum + product.proposal_total_price, 0);

    return (
      <div className="space-y-3">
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
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
      >
        <input
          id="file-upload"
          type="file"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.jpg,.jpeg,.png,.gif"
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          <PaperClipIcon className="h-6 w-6 mx-auto text-gray-400 mb-1" />
          <p className="text-xs text-gray-500">
            Drag and drop files here or <span className="text-blue-500">browse</span>
          </p>
          <p className="text-xs text-gray-400 mt-1">
            PDF, DOC, XLS, PPT, TXT, Images (Max 10MB each)
          </p>
        </label>
      </div>

      {/* Existing Attachments */}
      {existingAttachments.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-gray-700">Existing Files:</h4>
          {existingAttachments.map((attachment) => (
            <div
              key={attachment.proposal_attachment_id}
              className="flex items-center justify-between p-2 bg-gray-50 rounded border text-xs"
            >
              <div className="flex items-center flex-1 min-w-0">
                <PaperClipIcon className="h-3 w-3 text-gray-400 mr-1 flex-shrink-0" />
                <span className="text-gray-700 truncate mr-1">{attachment.proposal_file_name}</span>
                <span className="text-gray-500 flex-shrink-0">
                  ({formatFileSize(attachment.proposal_file_size)})
                </span>
              </div>
              <button
                onClick={() => removeExistingAttachment(attachment.proposal_attachment_id)}
                className="text-red-500 hover:text-red-700 ml-2 flex-shrink-0"
                title="Remove file"
              >
                <XMarkIcon className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* New Attachments */}
      {attachments.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-gray-700">New Files to Upload:</h4>
          {attachments.map((attachment) => (
            <div
              key={attachment.id}
              className="flex items-center justify-between p-2 bg-blue-50 rounded border border-blue-200 text-xs"
            >
              <div className="flex items-center flex-1 min-w-0">
                <PaperClipIcon className="h-3 w-3 text-blue-400 mr-1 flex-shrink-0" />
                <span className="text-gray-700 truncate mr-1">{attachment.name}</span>
                <span className="text-gray-500 flex-shrink-0">
                  ({formatFileSize(attachment.size)})
                </span>
              </div>
              <button
                onClick={() => removeAttachment(attachment.id)}
                className="text-red-500 hover:text-red-700 ml-2 flex-shrink-0"
                title="Remove file"
              >
                <XMarkIcon className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderRemarks = () => (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">Additional Remarks</label>
        <textarea
          value={proposalData.proposal_remarks}
          onChange={(e) => handleInputChange('proposal_remarks', e.target.value)}
          rows={4}
          placeholder="Any additional comments or special instructions..."
          className="w-full px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
        />
      </div>
    </div>
  );

  // Product Edit Modal
  const renderEditModal = () => {
    if (!isEditModalOpen || !editingProduct) return null;

    return (
<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
  <div className="proposal-form-panel relative mx-auto p-3 border w-10/12 md:w-2/5 lg:w-1/3 shadow-md rounded bg-white text-xs
                  max-h-[80vh] overflow-y-auto">
    <div className="mt-2">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold text-gray-900">Edit Product</h3>
        <button
          onClick={handleCancelProductEdit}
          className="text-gray-400 hover:text-gray-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-gray-700 mb-1">Product</label>
              <input
                type="text"
                value={dashIfEmpty(editingProduct.product_name)}
                readOnly
                className="w-full px-1.5 py-1 border border-gray-300 rounded bg-gray-100 text-xs text-neutral-900"
              />
            </div>
             <div>
              <label className="block font-medium text-gray-700 mb-1">Customer Description</label>
              <textarea
                value={dashIfEmpty(editingProduct.customer_description)}
                readOnly
                rows={2}
                className="w-full px-1.5 py-1 border border-gray-300 rounded bg-gray-100 text-xs text-neutral-900 resize-y min-h-[2.5rem]"
              />
           
          </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-gray-700 mb-1">BOM Cost (₹)</label>
              <input
                type="number"
                value={editingProduct.fsn_product_bom_cost ?? ''}
                onChange={(e) => {
                  const v = e.target.value === '' ? undefined : Number(e.target.value);
                  setEditingProduct(prev =>
                    prev ? { ...prev, fsn_product_bom_cost: v } : null
                  );
                }}
                min="0"
                step="0.01"
                placeholder="—"
                className="w-full px-1.5 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
              />
            </div>
            <div>
              <label className="block font-medium text-gray-700 mb-1">Feasibility</label>
              <input
                type="text"
                readOnly
                value={feasibilityLabel(editingProduct.fsn_product_feasibility)}
                className="w-full px-1.5 py-1 border border-gray-300 rounded bg-gray-100 text-neutral-900 text-xs cursor-not-allowed"
              />
            </div>
          </div>
         
           
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-medium text-gray-700 mb-1">Qty *</label>
            <div className="flex items-center">
              <input
                type="number"
                value={editingProduct.proposal_product_qty}
                onChange={(e) =>
                  setEditingProduct(prev =>
                    prev ? { ...prev, proposal_product_qty: Number(e.target.value) } : null
                  )
                }
                min="0.01"
                step="0.01"
                className="flex-1 px-1.5 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
              />
              <span className="ml-1 text-neutral-700 text-[11px] min-w-[1.5rem]">
                {dashIfEmpty(editingProduct.product_uom)}
              </span>
            </div>
          </div>

          <div>
            <label className="block font-medium text-gray-700 mb-1">Unit Price (₹)</label>
            <input
              type="number"
              value={editingProduct.proposal_unit_price}
              onChange={(e) =>
                setEditingProduct(prev =>
                  prev ? { ...prev, proposal_unit_price: Number(e.target.value) } : null
                )
              }
              min="0"
              step="0.01"
              className="w-full px-1.5 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
            />
          </div>

          <div>
            <label className="block font-medium text-gray-700 mb-1">GST %</label>
            <input
              type="number"
              value={editingProduct.proposal_gst_rate}
              onChange={(e) =>
                setEditingProduct(prev =>
                  prev ? { ...prev, proposal_gst_rate: Number(e.target.value) } : null
                )
              }
              min="0"
              step="0.01"
              className="w-full px-1.5 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
            />
          </div>

          <div>
            <label className="block font-medium text-gray-700 mb-1">Delivery</label>
            <input
              type="text"
              value={editingProduct.proposal_delivery_time}
              onChange={(e) =>
                setEditingProduct(prev =>
                  prev ? { ...prev, proposal_delivery_time: e.target.value } : null
                )
              }
              placeholder="—"
              className="w-full px-1.5 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block font-medium text-gray-700 mb-1">Additional Info</label>
          <textarea
            value={editingProduct.proposal_extra_information || ""}
            onChange={(e) =>
              setEditingProduct(prev =>
                prev ? { ...prev, proposal_extra_information: e.target.value } : null
              )
            }
            rows={2}
            placeholder="—"
            className="w-full px-1.5 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div>
          <label className="block font-medium text-gray-700 mb-1">Comments</label>
          <textarea
            value={editingProduct.proposal_comments}
            onChange={(e) =>
              setEditingProduct(prev =>
                prev ? { ...prev, proposal_comments: e.target.value } : null
              )
            }
            rows={2}
            placeholder="—"
            className="w-full px-1.5 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
          />
        </div>

        <div className="bg-gray-50 p-2 rounded text-xs">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-gray-600">Subtotal</p>
              <p className="font-semibold text-neutral-900">
                ₹
                {inrOrDash(
                  editingProduct.proposal_product_qty * editingProduct.proposal_unit_price
                )}
              </p>
            </div>
            <div>
              <p className="text-gray-600">
                GST (
                {Number.isFinite(editingProduct.proposal_gst_rate)
                  ? `${editingProduct.proposal_gst_rate}%`
                  : '—'}
                )
              </p>
              <p className="font-semibold text-neutral-900">
                ₹
                {inrOrDash(
                  (editingProduct.proposal_product_qty *
                    editingProduct.proposal_unit_price *
                    editingProduct.proposal_gst_rate) /
                    100
                )}
              </p>
            </div>
            <div>
              <p className="text-gray-600">Total</p>
              <p className="font-semibold text-blue-600">
                ₹
                {inrOrDash(
                  editingProduct.proposal_product_qty *
                    editingProduct.proposal_unit_price *
                    (1 + editingProduct.proposal_gst_rate / 100)
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end space-x-2 mt-3">
        <button
          onClick={handleCancelProductEdit}
          className="px-2 py-1 text-[11px] border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          onClick={handleSaveProductEdit}
          className="px-2 py-1 text-[11px] bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Save
        </button>
      </div>
    </div>
  </div>
</div>

    );
  };

  return (
   
      <div className="container mx-auto px-3 text-xs">
        {/* Header */}
        <div className="mb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-lg font-semibold text-gray-900">Edit Proposal</h1>
             
            </div>
           
          </div>
        </div>

        {proposalData.proposal_status === 'ceo_approved' && (
          <div
            className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
            role="status"
          >
            This proposal is <strong>CEO approved</strong>. You can still edit it; when you save, it is
            resubmitted as a <strong>revised</strong> version and goes to the CEO for approval again
            before it can be emailed to the customer.
          </div>
        )}

        {proposalData.proposal_status === 'pending_ceo_approval' && (
          <div
            className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
            role="status"
          >
            This proposal is <strong>pending CEO approval</strong>. Editing and saving updates the draft
            in the approval queue; the customer cannot be emailed until the CEO approves.
          </div>
        )}

        {/* Tabs */}
        <div className="proposal-form-panel bg-white rounded-lg shadow-sm border">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-4 px-4">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-1 border-b-2 font-medium text-xs whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <span className="mr-1">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-4">
            {activeTab === 'basic' && renderBasicInformation()}
            {activeTab === 'products' && renderProducts()}
            {activeTab === 'terms' && renderTermsAndConditions()}
            {activeTab === 'financial' && renderFinancialSummary()}
            {activeTab === 'attachments' && renderAttachments()}
            {activeTab === 'remarks' && renderRemarks()}
          </div>
        </div>

        {/* Footer Action Buttons */}
        <div className="mt-6 flex justify-end space-x-3 pb-6">
          <button
            onClick={() => window.location.href = '/proposal/list'}
            className="px-4 py-2 text-sm border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleUpdateProposalClick}
            disabled={loading}
            className="px-4 py-2 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
          >
            {loading ? 'Updating...' : 'Update Proposal'}
          </button>
        </div>
     

      {/* Modals */}
      {renderEditModal()}
    </div>
  );
};

export default EditProposalPage;
