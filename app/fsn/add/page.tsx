
//app/fsn/add/page.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Edit, X, Download, Eye, FileText, Package, Calendar, FileCheck, DollarSign, ChevronRight } from 'lucide-react';
import { PencilIcon, TrashIcon } from '@heroicons/react/24/solid';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

// Define interfaces
interface Enquiry {
  crm_enquiry_id: number;
  crm_enquiry_number: string;
  crm_opportunity_name: string;
  crm_organization_name?: string;
  crm_contact_name?: string;
  created_on?: string;
  enquiry_branch_id?: number;
  branch_name?: string;
}

interface ProductRaw {
  enquiry_product_id: number;
  crmtf_product_id: number;
  product_name: string;
  customer_description: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
  crm_quantity: number;
}

interface Product {
  id: number;
  crmtf_product_id: number;
  product_name: string;
  customer_description: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
  fsn_product_qty: number;
  fsn_feasibility: 'feasible' | 'feasible_with_deviations' | 'regretted' | '';
  fsn_bom_cost: number;
  fsn_comments: string;
  attachments: FileAttachment[];
  department_id?: number;
  department_name?: string;
  proposal_price?: string;
  proposal_comments?: string;
}

interface AvailableProduct {
  crmtf_product_id: number;
  product_name: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
}

interface FileAttachment {
  name: string;
  size: number;
  type: string;
  url: string;
}

interface EnquiryAttachment {
  enquiry_attachment_id: number;
  enquiry_attachment_file_name: string;
  enquiry_attachment_file_path: string;
  enquiry_attachment_uploaded_on: string;
  enquiry_attachment_uploaded_by: number;
  uploader_name?: string;
}

interface FSNData {
  enquiry_number: string;
  fsn_enquiry_date: string;
  fsn_num: string;
  fsn_date: string;
  fsn_customer_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  fsn_required_delivery_schedules: string;
  fsn_test_procedures: string;
  fsn_branch_id: string;
  fsn_branch_name: string;
  fsn_status?: string;
  fsn_flag_status?: number;
  fsn_payment_terms: string;
  fsn_delivery_schedules: string;
  fsn_statutory_remarks: string;
  fsn_other_info: string;
}
const FSNPage = () => {
  // Add mounted state to prevent hydration issues
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [accessState, setAccessState] = useState<'unknown' | 'allowed' | 'denied'>('unknown');
  const [unauthorizedMessage, setUnauthorizedMessage] = useState<string>('Unauthorized access');

const [fsnData, setFsnData] = useState<FSNData>({
  enquiry_number: '',
  fsn_enquiry_date: '',
  fsn_num: '',
  fsn_date: '',
  fsn_customer_name: '',
  fsn_contact_name: '',
  fsn_target_date: '',
  fsn_required_delivery_schedules: '',
  fsn_test_procedures: '',
  fsn_branch_id: '',
  fsn_branch_name: '',
  fsn_payment_terms: '',
  fsn_delivery_schedules: '',
  fsn_statutory_remarks: '',
  fsn_other_info: '',
});

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [availableProducts, setAvailableProducts] = useState<AvailableProduct[]>([]);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState<{ department_id: number; department_name: string }[]>([]);
  
  // New state for enquiry attachments
  const [enquiryAttachments, setEnquiryAttachments] = useState<EnquiryAttachment[]>([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);

  // New state for confirmation dialog
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [dialogType, setDialogType] = useState<'hod' | 'nishanth_sham' | null>(null);

  // State for technical FSN required checkbox
  const [technicalFsnRequired, setTechnicalFsnRequired] = useState(true);

  // State for proposal price popup
  const [showProposalPriceDialog, setShowProposalPriceDialog] = useState(false);
  const [savedFsnId, setSavedFsnId] = useState<number | null>(null);

  // Refs for date picker
  const fsnDateInputRef = useRef<HTMLInputElement>(null);
  const fsnDatePickerRef = useRef<HTMLInputElement>(null);
  const fsnTargetDateInputRef = useRef<HTMLInputElement>(null);
  const fsnTargetDatePickerRef = useRef<HTMLInputElement>(null);

  // Tab state
  const [activeTab, setActiveTab] = useState<'basic' | 'products' | 'attachments' | 'commercial'>('basic');

  // Filter tabs based on technical FSN required checkbox
  // Commercial tab is only shown when technical FSN is NOT required
  const tabs = [
    { id: 'basic' as const, label: 'Basic Information', icon: <FileText className="w-4 h-4" /> },
    { id: 'products' as const, label: 'Products', icon: <Package className="w-4 h-4" /> },
    { id: 'attachments' as const, label: 'Attachments', icon: <FileCheck className="w-4 h-4" /> },
    ...(technicalFsnRequired ? [] : [{ id: 'commercial' as const, label: 'Commercial FSN', icon: <DollarSign className="w-4 h-4" /> }]),
  ];

  const feasibilityOptions = [
    { value: 'feasible' as const, label: 'Feasible', color: 'bg-green-500' },
    { value: 'feasible_with_deviations' as const, label: 'Feasible with Deviations', color: 'bg-yellow-500' },
    { value: 'regretted' as const, label: 'Regretted', color: 'bg-red-500' }
  ];

  // Set mounted to true after component mounts
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (sessionLoading) return;

    if (!employee) {
      router.replace('/login');
      return;
    }

    const restrictedDepartmentIds = new Set<number>([1, 4]);
    const deptId = employee.department_id ?? undefined;

    if (deptId && restrictedDepartmentIds.has(deptId)) {
      setAccessState('denied');
      setUnauthorizedMessage('Unauthorized access');
      return;
    }

    setAccessState('allowed');
  }, [mounted, sessionLoading, employee, router]);

  const handleUnauthorized = async (response: Response) => {
    if (response.status === 401 || response.status === 403) {
      setAccessState('denied');
      try {
        const data = await response.json();
        setUnauthorizedMessage(data?.message || 'Unauthorized access');
      } catch {
        setUnauthorizedMessage('Unauthorized access');
      }
      return true;
    }
    return false;
  };

  // Date formatting helper function - format from YYYY-MM-DD to dd-month-yy
  const formatDateToCustomFormat = (dateString: string): string => {
    if (!dateString) return '';
    
    // If already in custom format (contains short month name), return as is
    if (dateString.includes('-') && dateString.length <= 10) {
      const parts = dateString.split('-');
      if (parts.length === 3 && parts[1].length === 3 && isNaN(parseInt(parts[1], 10))) {
        return dateString; // Already in custom format (dd-month-yy)
      }
    }
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      
      const day = date.getDate().toString().padStart(2, '0');
      const monthNames = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      const month = monthNames[date.getMonth()];
      const year = date.getFullYear().toString().slice(-2);
      
      return `${day}-${month}-${year}`;
    } catch {
      return dateString;
    }
  };

  // Parse custom date format (dd-month-yy) to YYYY-MM-DD
  const parseCustomDateFormat = (dateString: string): string | null => {
    if (!dateString || !dateString.trim()) return null;
    
    // If already in YYYY-MM-DD format, return as is
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())) {
      return dateString.trim();
    }
    
    try {
      // Parse format: dd-month-yy (e.g., 04-Dec-24)
      const trimmed = dateString.trim();
      const parts = trimmed.split('-');
      if (parts.length !== 3) return null;
      
      const day = parseInt(parts[0], 10);
      const monthName = parts[1];
      const yearStr = parts[2];
      
      if (isNaN(day) || day < 1 || day > 31) return null;
      
      // Handle 2-digit year (assume 2000-2099)
      let year: number;
      if (yearStr.length === 2) {
        const yearNum = parseInt(yearStr, 10);
        if (isNaN(yearNum)) return null;
        // Convert 2-digit year to 4-digit (00-30 = 2000-2030, 31-99 = 1931-1999)
        year = yearNum <= 30 ? 2000 + yearNum : 1900 + yearNum;
      } else if (yearStr.length === 4) {
        year = parseInt(yearStr, 10);
        if (isNaN(year)) return null;
      } else {
        return null;
      }
      
      const monthNames = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      const month = monthNames.indexOf(monthName);
      if (month === -1) return null;
      
      const date = new Date(year, month, day);
      if (isNaN(date.getTime())) return null;
      
      // Validate the date is correct (handles invalid dates like Feb 30)
      if (date.getDate() !== day || date.getMonth() !== month || date.getFullYear() !== year) {
        return null;
      }
      
      return date.toISOString().split('T')[0];
    } catch {
      return null;
    }
  };

  // Legacy function for backward compatibility
  const formatDateDDMonthYY = formatDateToCustomFormat;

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
    if (!mounted || accessState !== 'allowed') return;
    fetchEnquiries();
    fetchAvailableProducts();
    // FSN number will be auto-generated on submit, not on mount
  }, [mounted, accessState]);

  // Fetch departments on component mount (only after mounted)
  useEffect(() => {
    if (!mounted || accessState !== 'allowed') return;
    
    async function fetchDepartments() {
      try {
        const res = await fetch('/api/fsn/department_dropdown');
        if (await handleUnauthorized(res)) return;
        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`);
        }
        const data = await res.json();
        setDepartments(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Failed to fetch departments', error);
        setDepartments([]);
      }
    }
    fetchDepartments();
  }, [mounted, accessState]);

  // Clear department_id in all products and editing product when checkbox is unchecked
  useEffect(() => {
    if (!technicalFsnRequired) {
      // Clear department in all products
      setProducts(prev => prev.map(product => ({
        ...product,
        department_id: undefined,
        department_name: ''
      })));
      
      // Clear department in editing product if modal is open
      if (editingProduct) {
        setEditingProduct(prev =>
          prev ? { ...prev, department_id: undefined, department_name: '' } : null
        );
      }
    }
  }, [technicalFsnRequired]);

  // Switch to a valid tab if commercial tab becomes unavailable
  useEffect(() => {
    if (technicalFsnRequired && activeTab === 'commercial') {
      setActiveTab('basic');
    }
  }, [technicalFsnRequired, activeTab]);

  // Fetch enquiry attachments when enquiry is selected
  const fetchEnquiryAttachments = async (enquiryId: string) => {
    if (!enquiryId) {
      setEnquiryAttachments([]);
      return;
    }

    setAttachmentsLoading(true);
    try {
      const response = await fetch(`/api/fsn/enquiries/attachments/${enquiryId}`);
      if (await handleUnauthorized(response)) {
        setEnquiryAttachments([]);
        return;
      }
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data: EnquiryAttachment[] = await response.json();
      setEnquiryAttachments(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching enquiry attachments:', error);
      setEnquiryAttachments([]);
    } finally {
      setAttachmentsLoading(false);
    }
  };

  // Handler when department dropdown changes
  const handleDepartmentChange = (deptId: number) => {
    const selectedDept = departments.find(d => d.department_id === deptId);

    setEditingProduct(prev =>
      prev
        ? {
            ...prev,
            department_id: deptId,
            department_name: selectedDept ? selectedDept.department_name : '',
          }
        : null
    );
  };

  const fetchEnquiries = async () => {
    try {
      const response = await fetch('/api/fsn/enquiry_dropdown');
      if (await handleUnauthorized(response)) {
        setEnquiries([]);
        return;
      }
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
      if (await handleUnauthorized(response)) {
        setAvailableProducts([]);
        return;
      }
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
      if (await handleUnauthorized(response)) return;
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
        fsn_customer_name: '',
        fsn_date: '',
        fsn_target_date: '',
        fsn_branch_id: '',
        fsn_branch_name: '',
      }));
      setProducts([]);
      setEnquiryAttachments([]);
      return;
    }
    
    setLoading(true);
    try {
      const response = await fetch(`/api/fsn/enquiries/${enquiryId}`);

      if (await handleUnauthorized(response)) {
        setFsnData(prev => ({
          ...prev,
          enquiry_number: '',
          fsn_enquiry_date: '',
          fsn_customer_name: '',
          fsn_contact_name: '',
          fsn_date: '',
          fsn_target_date: '',
          fsn_branch_id: '',
          fsn_branch_name: '',
        }));
        setProducts([]);
        setEnquiryAttachments([]);
        return;
      }
      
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
        fsn_customer_name: enquiryData.crm_customer_name || enquiryData.crm_organization_name || '',
        fsn_contact_name: enquiryData.crm_contact_name || '',
        fsn_date: '',
        fsn_target_date: '',
        fsn_branch_id: enquiryData.enquiry_branch_id ? enquiryData.enquiry_branch_id.toString() : '',
        fsn_branch_name: enquiryData.branch_name || '',
      }));

      const productsResponse = await fetch(`/api/fsn/enquiries/${enquiryId}/products`);
      if (await handleUnauthorized(productsResponse)) {
        setProducts([]);
        return;
      }
      
      if (!productsResponse.ok) {
        throw new Error(`Failed to fetch products: ${productsResponse.status}`);
      }
      
      const productsData = await productsResponse.json();
      console.log('Products data received:', productsData);
      
      const formattedProducts: Product[] = (Array.isArray(productsData) ? productsData : []).map((product: ProductRaw) => ({
        id: product.enquiry_product_id,
        crmtf_product_id: product.crmtf_product_id,
        product_name: product.product_name,
        customer_description: product.customer_description,
        product_type: product.product_type,
        product_model_num: product.product_model_num,
        product_uom: product.product_uom,
        fsn_product_qty: product.crm_quantity,
        fsn_feasibility: '',
        fsn_bom_cost: 0,
        fsn_comments: '',
        attachments: [],
        department_id: undefined,   // Initialize new field
        department_name: ''          // ✅ new field for hidden use
      }));

      setProducts(formattedProducts);
      
      // Fetch enquiry attachments
      await fetchEnquiryAttachments(enquiryId);
      
    } catch (error) {
      console.error('Error fetching enquiry data:', error);
      alert('Failed to load enquiry data. Please try again.');
      
      setFsnData(prev => ({
        ...prev,
        enquiry_number: '',
        fsn_enquiry_date: '',
        fsn_customer_name: '',
        fsn_contact_name: '',
        fsn_date: '',
        fsn_target_date: '',
        fsn_branch_id: '',
        fsn_branch_name: '',
      }));
      setProducts([]);
      setEnquiryAttachments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof FSNData, value: string) => {
    if (field === 'fsn_date' || field === 'fsn_target_date') {
      if (!validateDateOrder(field, value)) {
        let errorMessage = '';
        if (field === 'fsn_date') {
          errorMessage = 'FSN date must be greater than or equal to Target date';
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

  const handleAttachmentUpload = (files: FileList | null) => {
    if (!files || !editingProduct) return;
    
    const fileList = Array.from(files).map(file => ({
      name: file.name,
      size: file.size,
      type: file.type,
      url: URL.createObjectURL(file)
    }));
    
    setEditingProduct(prev => prev ? ({
      ...prev,
      attachments: [...prev.attachments, ...fileList]
    }) : null);
  };

  const removeAttachment = (index: number) => {
    if (!editingProduct) return;
    
    setEditingProduct(prev => prev ? ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index)
    }) : null);
  };

  const areAllProductsComplete = () => {
    return products.length > 0;
  };

  // Get department name by ID for display
  const getDepartmentName = (departmentId?: number) => {
    if (!departmentId) return 'Not assigned';
    const dept = departments.find(d => d.department_id === departmentId);
    return dept ? dept.department_name : 'Unknown';
  };


  // Helper function to format file size
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Helper function to format date
  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateString;
    }
  };

  // Helper function to handle file download/view
 // Replace the existing handleAttachmentAction function with this updated version

// Helper function to handle file download/view
const handleAttachmentAction = async (attachment: EnquiryAttachment) => {
  if (!attachment.enquiry_attachment_file_name) {
    alert('File name not available');
    return;
  }

  try {
    // Use the API route for secure file downloading
    const downloadUrl = `/api/fsn/enquiries/attachments/${fsnData.enquiry_number}/download/${encodeURIComponent(attachment.enquiry_attachment_file_name)}`;
    
    // Create a temporary anchor element to trigger download
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = attachment.enquiry_attachment_file_name;
    link.target = '_blank';
    
    // Append to body, click, and remove
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error('Error downloading file:', error);
    alert('Failed to download file. Please try again.');
  }
};

  // Show confirmation dialog when Save FSN is clicked
  const handleSaveFSNClick = () => {
    // Validate required fields first
    if (!fsnData.enquiry_number) {
      alert('Please select an enquiry number');
      return;
    }

    if (!fsnData.fsn_date) {
      alert('FSN date is not provided');
      return;
    }

    if (products.length === 0) {
      alert('Please add at least one product');
      return;
    }

    if (!areAllProductsComplete()) {
      alert('Please add at least one product');
      return;
    }

    // Show confirmation dialog based on technical FSN required checkbox
    if (technicalFsnRequired) {
      // Verify if all products have a department selected
      const allProductsHaveDepartment = products.every(product => product.department_id !== undefined && product.department_id !== null);
      
      if (!allProductsHaveDepartment) {
        alert('The department is not selected');
        return;
      }
      
      setDialogType('hod');
    } else {
      // Validate commercial fields only when technical FSN is NOT required (unchecked)
      if (!fsnData.fsn_payment_terms || !fsnData.fsn_payment_terms.trim()) {
        alert('Payment Terms is required');
        return;
      }

      if (!fsnData.fsn_delivery_schedules || !fsnData.fsn_delivery_schedules.trim()) {
        alert('Delivery Schedules is required');
        return;
      }

      if (!fsnData.fsn_statutory_remarks || !fsnData.fsn_statutory_remarks.trim()) {
        alert('Statutory Remarks is required');
        return;
      }

      if (!fsnData.fsn_other_info || !fsnData.fsn_other_info.trim()) {
        alert('Other Info is required');
        return;
      }
      
      setDialogType('nishanth_sham');
    }
    setShowConfirmDialog(true);
  };

  // Handle FSN submission based on user choice
  // Replace the existing handleSubmitFSN function with this updated version

  const handleSubmitFSN = async (sendToTechnical: boolean) => {
    try {
      setLoading(true);

      const marketingDepartments = ['marketing', 'hr', 'sales'];
      const resolvedBranchId = fsnData.fsn_branch_id ? Number(fsnData.fsn_branch_id) : null;

      const isMarketingDepartment = (departmentId?: number) => {
        if (!departmentId) return false;
        const departmentName = getDepartmentName(departmentId);
        return departmentName ? marketingDepartments.includes(departmentName.toLowerCase()) : false;
      };

      // Check if technical FSN is required and user clicked Yes
      const isTechnicalFsnYes = technicalFsnRequired && sendToTechnical && dialogType === 'hod';
      
      // Check if we're sending to nishanth and sham (only from non-technical FSN)
      const isSendingToNishanthSham = dialogType === 'nishanth_sham' && !sendToTechnical;

      // If sending to nishanth and sham (non-technical), show proposal price popup first (don't save yet)
      if (isSendingToNishanthSham) {
        setShowProposalPriceDialog(true);
        setShowConfirmDialog(false);
        setDialogType(null);
        setLoading(false);
        return;
      }

      // If sending to technical (technical FSN required and Yes clicked), send to technical HODs
      if (isTechnicalFsnYes) {
        try {
          const payload = {
            enquiry_number: fsnData.enquiry_number,
            fsn_enquiry_date: fsnData.fsn_enquiry_date,
            fsn_num: fsnData.fsn_num,
            fsn_date: fsnData.fsn_date,
            fsn_customer_name: fsnData.fsn_customer_name,
            fsn_contact_name: fsnData.fsn_contact_name,
            fsn_target_date: fsnData.fsn_target_date,
            fsn_required_delivery_schedules: fsnData.fsn_required_delivery_schedules,
            fsn_test_procedures: fsnData.fsn_test_procedures,
            fsn_branch_id: resolvedBranchId,
            fsn_payment_terms: fsnData.fsn_payment_terms,
            fsn_delivery_schedules: fsnData.fsn_delivery_schedules,
            fsn_statutory_remarks: fsnData.fsn_statutory_remarks,
            fsn_other_info: fsnData.fsn_other_info,
            send_to_technical: true, // Send to technical HODs
            send_to_nishanth_sham: false,
            is_draft: false,
            products: products.map(product => ({
              crmtf_product_id: product.crmtf_product_id,
              fsn_product_qty: product.fsn_product_qty,
              feasibility: product.fsn_feasibility,
              bom_cost: product.fsn_bom_cost,
              fsn_comments: product.fsn_comments,
              attachments: product.attachments || [],
              department_id: product.department_id,
              department_name: getDepartmentName(product.department_id) || ''
            })),
          };

          const response = await fetch('/api/fsn/add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

          if (await handleUnauthorized(response)) {
            throw new Error('Unauthorized access');
          }

          if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error?.error || 'Failed to create FSN record');
          }

          const result = await response.json();
          // Update FSN number from response if provided
          if (result.fsn_num) {
            setFsnData(prev => ({ ...prev, fsn_num: result.fsn_num }));
          }

          alert(`FSN ${result.fsn_num || ''} submitted to technical department successfully!`);
          setShowConfirmDialog(false);
          setDialogType(null);
          if (typeof window !== 'undefined') {
            window.location.href = '/fsn/list';
          }
        } catch (error) {
          console.error('FSN submission to technical failed:', error);
          alert(error instanceof Error ? error.message : 'Failed to submit FSN to technical department');
        } finally {
          setLoading(false);
        }
        return;
      }

      // For other cases (draft when technical FSN required and No clicked), save immediately
      const payload = {
        enquiry_number: fsnData.enquiry_number,
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_customer_name: fsnData.fsn_customer_name,
        fsn_contact_name: fsnData.fsn_contact_name,
        fsn_target_date: fsnData.fsn_target_date,
        fsn_required_delivery_schedules: fsnData.fsn_required_delivery_schedules,
        fsn_test_procedures: fsnData.fsn_test_procedures,
        fsn_branch_id: resolvedBranchId,
        fsn_payment_terms: fsnData.fsn_payment_terms,
        fsn_delivery_schedules: fsnData.fsn_delivery_schedules,
        fsn_statutory_remarks: fsnData.fsn_statutory_remarks,
        fsn_other_info: fsnData.fsn_other_info,
        send_to_technical: false,
        send_to_nishanth_sham: false,
        is_draft: true, // When technical FSN required and No clicked, save as draft
        fsn_status: 'draft', // Set status to draft when No is clicked
        products: products.map(product => ({
          crmtf_product_id: product.crmtf_product_id,
          fsn_product_qty: product.fsn_product_qty,
          feasibility: product.fsn_feasibility,
          bom_cost: product.fsn_bom_cost,
          fsn_comments: product.fsn_comments,
          attachments: product.attachments || [],
          department_id: product.department_id,
          department_name: getDepartmentName(product.department_id) || ''
        })),
      };

      const response = await fetch('/api/fsn/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (await handleUnauthorized(response)) {
        throw new Error('Unauthorized access');
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.error || 'Failed to create FSN record');
      }

      const result = await response.json();
      // Update FSN number from response if provided
      if (result.fsn_num) {
        setFsnData(prev => ({ ...prev, fsn_num: result.fsn_num }));
      }

      alert(`FSN ${result.fsn_num || ''} saved as draft successfully!`);
      if (typeof window !== 'undefined') {
        window.location.href = '/fsn/list';
      }
    } catch (error) {
      console.error('FSN submission failed:', error);
      alert(error instanceof Error ? error.message : 'Failed to create FSN');
    } finally {
      setLoading(false);
    }
  };

  // Handle proposal price submission - saves all details with proposal price
  const handleSubmitProposalPrice = async () => {
    // Validate that all products have proposal price
    const productsWithoutPrice = products.filter(p => !p.proposal_price || !p.proposal_price.trim());
    if (productsWithoutPrice.length > 0) {
      alert(`Please enter proposal price for all products. Missing for: ${productsWithoutPrice.map(p => p.product_name).join(', ')}`);
      return;
    }

    try {
      setLoading(true);

      const marketingDepartments = ['marketing', 'hr', 'sales'];
      const resolvedBranchId = fsnData.fsn_branch_id ? Number(fsnData.fsn_branch_id) : null;

      const isMarketingDepartment = (departmentId?: number) => {
        if (!departmentId) return false;
        const departmentName = getDepartmentName(departmentId);
        return departmentName ? marketingDepartments.includes(departmentName.toLowerCase()) : false;
      };

      const payload = {
        enquiry_number: fsnData.enquiry_number,
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_customer_name: fsnData.fsn_customer_name,
        fsn_contact_name: fsnData.fsn_contact_name,
        fsn_target_date: fsnData.fsn_target_date,
        fsn_required_delivery_schedules: fsnData.fsn_required_delivery_schedules,
        fsn_test_procedures: fsnData.fsn_test_procedures,
        fsn_branch_id: resolvedBranchId,
        fsn_payment_terms: fsnData.fsn_payment_terms,
        fsn_delivery_schedules: fsnData.fsn_delivery_schedules,
        fsn_statutory_remarks: fsnData.fsn_statutory_remarks,
        fsn_other_info: fsnData.fsn_other_info,
        send_to_technical: false,
        send_to_nishanth_sham: true,
        is_draft: false, // Always false when sending to nishanth and sham (so status is not overridden to draft)
        fsn_status: technicalFsnRequired ? 'waiting for approval' : undefined, // Set status to "waiting for approval" when technical FSN is required
        products: products.map(product => ({
          crmtf_product_id: product.crmtf_product_id,
          fsn_product_qty: product.fsn_product_qty,
          feasibility: product.fsn_feasibility,
          bom_cost: product.fsn_bom_cost,
          fsn_comments: product.fsn_comments,
          attachments: product.attachments || [],
          department_id: product.department_id,
          department_name: getDepartmentName(product.department_id) || '',
          proposal_price: product.proposal_price?.trim() || '',
          proposal_comments: product.proposal_comments || ''
        })),
      };

      const response = await fetch('/api/fsn/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (await handleUnauthorized(response)) {
        throw new Error('Unauthorized access');
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.error || 'Failed to create FSN record');
      }

      const result = await response.json();
      // Update FSN number from response if provided
      if (result.fsn_num) {
        setFsnData(prev => ({ ...prev, fsn_num: result.fsn_num }));
      }
      
      alert(`FSN ${result.fsn_num || ''} submitted with proposal price and sent to Sham (CEO) for approval successfully!`);
      
      // Reset state
      setShowProposalPriceDialog(false);
      setSavedFsnId(null);
      // Reset proposal prices and comments
      setProducts(products.map(p => ({ ...p, proposal_price: '', proposal_comments: '' })));
      
      if (typeof window !== 'undefined') {
        window.location.href = '/fsn/list';
      }
    } catch (error) {
      console.error('Proposal price submission failed:', error);
      alert(error instanceof Error ? error.message : 'Failed to submit proposal price');
    } finally {
      setLoading(false);
    }
  };

  // Handle save as draft (without proposal price)
  const handleSaveAsDraft = async () => {
    try {
      setLoading(true);

      const marketingDepartments = ['marketing', 'hr', 'sales'];
      const resolvedBranchId = fsnData.fsn_branch_id ? Number(fsnData.fsn_branch_id) : null;

      const payload = {
        enquiry_number: fsnData.enquiry_number,
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_customer_name: fsnData.fsn_customer_name,
        fsn_contact_name: fsnData.fsn_contact_name,
        fsn_target_date: fsnData.fsn_target_date,
        fsn_required_delivery_schedules: fsnData.fsn_required_delivery_schedules,
        fsn_test_procedures: fsnData.fsn_test_procedures,
        fsn_branch_id: resolvedBranchId,
        fsn_payment_terms: fsnData.fsn_payment_terms,
        fsn_delivery_schedules: fsnData.fsn_delivery_schedules,
        fsn_statutory_remarks: fsnData.fsn_statutory_remarks,
        fsn_other_info: fsnData.fsn_other_info,
        send_to_technical: false,
        send_to_nishanth_sham: false,
        is_draft: true,
        fsn_status: technicalFsnRequired ? 'draft' : undefined, // Set status to "draft" when technical FSN is required and No is clicked
        products: products.map(product => ({
          crmtf_product_id: product.crmtf_product_id,
          fsn_product_qty: product.fsn_product_qty,
          feasibility: product.fsn_feasibility,
          bom_cost: product.fsn_bom_cost,
          fsn_comments: product.fsn_comments,
          attachments: product.attachments || [],
          department_id: product.department_id,
          department_name: getDepartmentName(product.department_id) || ''
        })),
      };

      const response = await fetch('/api/fsn/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (await handleUnauthorized(response)) {
        throw new Error('Unauthorized access');
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.error || 'Failed to save FSN as draft');
      }

      const result = await response.json();
      // Update FSN number from response if provided
      if (result.fsn_num) {
        setFsnData(prev => ({ ...prev, fsn_num: result.fsn_num }));
      }

      alert(`FSN ${result.fsn_num || ''} saved as draft successfully!`);
      
      if (typeof window !== 'undefined') {
        window.location.href = '/fsn/list';
      }
    } catch (error) {
      console.error('Failed to save FSN as draft:', error);
      alert(error instanceof Error ? error.message : 'Failed to save FSN as draft');
    } finally {
      setLoading(false);
    }
  };

  // Handle save as draft from proposal price dialog
  const handleSaveAsDraftFromProposal = async () => {
    try {
      setLoading(true);

      const marketingDepartments = ['marketing', 'hr', 'sales'];
      const resolvedBranchId = fsnData.fsn_branch_id ? Number(fsnData.fsn_branch_id) : null;

      const payload = {
        enquiry_number: fsnData.enquiry_number,
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_customer_name: fsnData.fsn_customer_name,
        fsn_contact_name: fsnData.fsn_contact_name,
        fsn_target_date: fsnData.fsn_target_date,
        fsn_required_delivery_schedules: fsnData.fsn_required_delivery_schedules,
        fsn_test_procedures: fsnData.fsn_test_procedures,
        fsn_branch_id: resolvedBranchId,
        fsn_payment_terms: fsnData.fsn_payment_terms,
        fsn_delivery_schedules: fsnData.fsn_delivery_schedules,
        fsn_statutory_remarks: fsnData.fsn_statutory_remarks,
        fsn_other_info: fsnData.fsn_other_info,
        send_to_technical: false,
        send_to_nishanth_sham: false,
        is_draft: true,
        products: products.map(product => ({
          crmtf_product_id: product.crmtf_product_id,
          fsn_product_qty: product.fsn_product_qty,
          feasibility: product.fsn_feasibility,
          bom_cost: product.fsn_bom_cost,
          fsn_comments: product.fsn_comments,
          attachments: product.attachments || [],
          department_id: product.department_id,
          department_name: getDepartmentName(product.department_id) || ''
        })),
      };

      const response = await fetch('/api/fsn/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (await handleUnauthorized(response)) {
        throw new Error('Unauthorized access');
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.error || 'Failed to save FSN as draft');
      }

      const result = await response.json();
      // Update FSN number from response if provided
      if (result.fsn_num) {
        setFsnData(prev => ({ ...prev, fsn_num: result.fsn_num }));
      }

      alert(`FSN ${result.fsn_num || ''} saved as draft successfully!`);
      
      // Reset state
      setShowProposalPriceDialog(false);
      setSavedFsnId(null);
      
      if (typeof window !== 'undefined') {
        window.location.href = '/fsn/list';
      }
    } catch (error) {
      console.error('Failed to save FSN as draft:', error);
      alert(error instanceof Error ? error.message : 'Failed to save FSN as draft');
    } finally {
      setLoading(false);
    }
  };

  // Handle cancel from proposal price dialog - just closes without saving
  const handleCancelProposalPrice = () => {
    setShowProposalPriceDialog(false);
  };

  // Handle proposal price change for a product
  const handleProductProposalPriceChange = (productId: number, value: string) => {
    setProducts(products.map(p => 
      p.id === productId ? { ...p, proposal_price: value } : p
    ));
  };

  // Handle proposal comments change for a product
  const handleProductProposalCommentsChange = (productId: number, value: string) => {
    setProducts(products.map(p => 
      p.id === productId ? { ...p, proposal_comments: value } : p
    ));
  };

  const getFeasibilityColor = (feasibility: string) => {
    const option = feasibilityOptions.find((opt: { value: string; label: string; color: string }) => opt.value === feasibility);
    return option ? option.color : 'bg-gray-500';
  };

  if (!mounted || sessionLoading || accessState === 'unknown') {
    return (
      <div className="container text-sm">
        <h1 className="text-xl font-semibold text-gray-900 mb-2">Feasibility Study Note (FSN)</h1>
        <div className="flex justify-center py-8">
          <div className="text-gray-500">Loading...</div>
        </div>
      </div>
    );
  }

  if (accessState === 'denied') {
    return (
      <div className="container text-sm">
        <div className="mx-auto max-w-xl rounded-lg border border-red-200 bg-red-50 p-8 text-center">
          <h1 className="text-2xl font-semibold text-red-700 mb-3">Unauthorized Access</h1>
          <p className="text-sm text-red-600 mb-6">
            {unauthorizedMessage || 'You do not have permission to access the FSN creation page. Please contact the administrator if you believe this is an error.'}
          </p>
          <button
            onClick={() => router.push('/')}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container text-sm">
      {/* Breadcrumb */}
      <div className="mb-4">
        <nav className="flex items-center space-x-2 text-sm text-gray-600">
          <Link
            href="/fsn/list"
            className="text-blue-600 hover:text-blue-800 transition-colors font-medium"
          >
            All
          </Link>
          <ChevronRight size={16} className="text-gray-400" />
          <span className="text-gray-900 font-semibold">Add </span>
        </nav>
      </div>

      <h1 className="text-xl font-semibold text-gray-900 mb-2">Feasibility Study Note (FSN)</h1>

      {/* Tabs */}
      <div className="bg-white rounded-lg border shadow-sm mb-4">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-4 px-4">
            {tabs.map((tab) => {
              let badge = null;
              if (tab.id === 'products' && products.length > 0) {
                badge = <span className="ml-1 px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">{products.length}</span>;
              } else if (tab.id === 'attachments' && enquiryAttachments.length > 0) {
                badge = <span className="ml-1 px-1.5 py-0.5 bg-green-100 text-green-800 rounded-full text-xs font-medium">{enquiryAttachments.length}</span>;
              } else if (tab.id === 'basic' && !fsnData.enquiry_number) {
                badge = <span className="ml-1 px-1.5 py-0.5 bg-red-100 text-red-800 rounded-full text-xs font-medium">Required</span>;
              }
              
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-1 border-b-2 font-medium text-xs whitespace-nowrap flex items-center gap-1 ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {badge}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-4">
          {activeTab === 'basic' && (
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
            <label className="block text-xs font-medium text-gray-700 mb-1">FSN Number</label>
            <input
              type="text"
              value={fsnData.fsn_num || ''}
              readOnly
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed text-sm"
              placeholder="auto-generated"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Enquiry Date</label>
            <input
              type="text"
              value={formatDateDDMonthYY(fsnData.fsn_enquiry_date)}
              readOnly
              disabled
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 text-gray-500 text-sm"
              placeholder="dd-month-yy"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">FSN Date</label>
            <div className="relative flex items-center">
              <input
                type="text"
                ref={fsnDateInputRef}
                value={fsnData.fsn_date ? formatDateToCustomFormat(fsnData.fsn_date) : ''}
                onChange={(e) => {
                  const inputValue = e.target.value;
                  // Allow typing freely
                  setFsnData(prev => ({
                    ...prev,
                    fsn_date: inputValue
                  }));
                }}
                onBlur={(e) => {
                  const inputValue = e.target.value.trim();
                  if (!inputValue) {
                    setFsnData(prev => ({
                      ...prev,
                      fsn_date: ''
                    }));
                    return;
                  }
                  
                  // Try to parse the custom format
                  const parsedDate = parseCustomDateFormat(inputValue);
                  if (parsedDate) {
                    // Validate date order
                    if (validateDateOrder('fsn_date', parsedDate)) {
                      setFsnData(prev => ({
                        ...prev,
                        fsn_date: parsedDate
                      }));
                    } else {
                      alert('FSN date must be greater than or equal to enquiry date');
                      e.target.focus();
                    }
                  } else {
                    // Invalid format, show alert and keep the value for user to correct
                    alert('Please enter date in format: dd-month-yy (e.g., 04-Dec-24)');
                    e.target.focus();
                  }
                }}
                onFocus={() => {
                  // Open date picker when input is focused
                  if (fsnDatePickerRef.current && 'showPicker' in HTMLInputElement.prototype) {
                    try {
                      fsnDatePickerRef.current.showPicker();
                    } catch (e) {
                      // Fallback: just focus the hidden date input
                      fsnDatePickerRef.current.focus();
                      fsnDatePickerRef.current.click();
                    }
                  } else if (fsnDatePickerRef.current) {
                    fsnDatePickerRef.current.focus();
                    fsnDatePickerRef.current.click();
                  }
                }}
                disabled={!fsnData.fsn_enquiry_date}
                placeholder="dd-month-yy"
                className="w-full border border-gray-300 rounded-md px-2 py-1 pr-8 min-w-0 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              {/* Hidden date input for calendar picker */}
              <input
                type="date"
                ref={fsnDatePickerRef}
                value={fsnData.fsn_date && /^\d{4}-\d{2}-\d{2}$/.test(fsnData.fsn_date) 
                  ? fsnData.fsn_date 
                  : ''}
                min={getMinFsnDate()}
                onChange={(e) => {
                  const selectedDate = e.target.value;
                  if (selectedDate) {
                    // Validate date order
                    if (validateDateOrder('fsn_date', selectedDate)) {
                      setFsnData(prev => ({
                        ...prev,
                        fsn_date: selectedDate
                      }));
                    } else {
                      alert('FSN date must be greater than or equal to enquiry date');
                    }
                  }
                }}
                className="absolute opacity-0 pointer-events-none"
                style={{ width: 0, height: 0 }}
              />
              {/* Calendar icon button */}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  if (fsnDatePickerRef.current) {
                    if ('showPicker' in HTMLInputElement.prototype) {
                      try {
                        fsnDatePickerRef.current.showPicker();
                      } catch (err) {
                        // Fallback for browsers that don't support showPicker
                        fsnDatePickerRef.current.focus();
                        fsnDatePickerRef.current.click();
                      }
                    } else {
                      // Fallback for older browsers
                      fsnDatePickerRef.current.focus();
                      fsnDatePickerRef.current.click();
                    }
                  }
                }}
                disabled={!fsnData.fsn_enquiry_date}
                className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Open calendar"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Customer Name</label>
            <input
              value={fsnData.fsn_customer_name}
              onChange={(e) => handleInputChange('fsn_customer_name', e.target.value)}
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
            <label className="block text-xs font-medium text-gray-700 mb-1">Branch Name</label>
            <input
              value={fsnData.fsn_branch_name}
              readOnly
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">FSN Target Date</label>
            <div className="relative flex items-center">
              <input
                type="text"
                ref={fsnTargetDateInputRef}
                value={fsnData.fsn_target_date ? formatDateToCustomFormat(fsnData.fsn_target_date) : ''}
                onChange={(e) => {
                  const inputValue = e.target.value;
                  setFsnData(prev => ({
                    ...prev,
                    fsn_target_date: inputValue
                  }));
                }}
                onBlur={(e) => {
                  const inputValue = e.target.value.trim();
                  if (!inputValue) {
                    setFsnData(prev => ({
                      ...prev,
                      fsn_target_date: ''
                    }));
                    return;
                  }
                  
                  const parsedDate = parseCustomDateFormat(inputValue);
                  if (parsedDate) {
                    if (validateDateOrder('fsn_target_date', parsedDate)) {
                      setFsnData(prev => ({
                        ...prev,
                        fsn_target_date: parsedDate
                      }));
                    } else {
                      alert('FSN target date must be greater than or equal to both enquiry date and FSN date');
                      e.target.focus();
                    }
                  } else {
                    alert('Please enter date in format: dd-month-yy (e.g., 04-Dec-24)');
                    e.target.focus();
                  }
                }}
                onFocus={() => {
                  if (fsnTargetDatePickerRef.current && 'showPicker' in HTMLInputElement.prototype) {
                    try {
                      fsnTargetDatePickerRef.current.showPicker();
                    } catch (e) {
                      fsnTargetDatePickerRef.current.focus();
                      fsnTargetDatePickerRef.current.click();
                    }
                  } else if (fsnTargetDatePickerRef.current) {
                    fsnTargetDatePickerRef.current.focus();
                    fsnTargetDatePickerRef.current.click();
                  }
                }}
                disabled={!fsnData.fsn_enquiry_date}
                placeholder="dd-month-yy"
                className="w-full border border-gray-300 rounded-md px-2 py-1 pr-8 min-w-0 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              <input
                type="date"
                ref={fsnTargetDatePickerRef}
                value={fsnData.fsn_target_date && /^\d{4}-\d{2}-\d{2}$/.test(fsnData.fsn_target_date) 
                  ? fsnData.fsn_target_date 
                  : ''}
                min={getMinTargetDate()}
                onChange={(e) => {
                  const selectedDate = e.target.value;
                  if (selectedDate) {
                    if (validateDateOrder('fsn_target_date', selectedDate)) {
                      setFsnData(prev => ({
                        ...prev,
                        fsn_target_date: selectedDate
                      }));
                    } else {
                      alert('FSN target date must be greater than or equal to both enquiry date and FSN date');
                    }
                  }
                }}
                className="absolute opacity-0 pointer-events-none"
                style={{ width: 0, height: 0 }}
              />
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  if (fsnTargetDatePickerRef.current) {
                    if ('showPicker' in HTMLInputElement.prototype) {
                      try {
                        fsnTargetDatePickerRef.current.showPicker();
                      } catch (err) {
                        fsnTargetDatePickerRef.current.focus();
                        fsnTargetDatePickerRef.current.click();
                      }
                    } else {
                      fsnTargetDatePickerRef.current.focus();
                      fsnTargetDatePickerRef.current.click();
                    }
                  }
                }}
                disabled={!fsnData.fsn_enquiry_date}
                className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Open calendar"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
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

        <div className="mt-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={technicalFsnRequired}
              onChange={(e) => setTechnicalFsnRequired(e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <span className="text-xs font-medium text-gray-700">Technical FSN Required</span>
          </label>
        </div>
            </div>
          )}

          {activeTab === 'products' && (
            <div>
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-base font-semibold text-gray-900">Product List</h3>
              </div>

          <div className="border rounded overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-gray-50">
                  <tr>
                   
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Product Name</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Customer Description</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Qty</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="px-2 py-1 whitespace-nowrap font-medium text-gray-900">
                        {product.product_name}
                      </td>
                      <td className="px-2 py-1 whitespace-nowrap font-medium text-gray-900">
                        {product.customer_description}
                      </td>
                     
                      
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">
                        {product.product_type}
                      </td>
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">
                        {product.fsn_product_qty}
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
                      <td colSpan={4} className="px-2 py-2 text-center text-gray-500">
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
          )}

          {activeTab === 'attachments' && (
            <div>
              {fsnData.enquiry_number ? (
                <>
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-base font-semibold text-gray-900">Enquiry Attachments</h3>
                    {attachmentsLoading && (
                      <div className="text-xs text-gray-500">Loading attachments...</div>
                    )}
                  </div>

                  <div className="border rounded-lg overflow-hidden bg-gray-50">
                    {enquiryAttachments.length > 0 ? (
                      <div className="max-h-60 overflow-y-auto">
                        <table className="min-w-full divide-y divide-gray-200 text-xs">
                          <tbody className="bg-white divide-y divide-gray-200">
                            {enquiryAttachments.map((attachment) => (
                              <tr key={attachment.enquiry_attachment_id} className="hover:bg-gray-50">
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <div className="flex items-center">
                                    <FileText className="h-4 w-4 text-gray-400 mr-2" />
                                    <span className="text-gray-900 font-medium">
                                      {attachment.enquiry_attachment_file_name}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="px-4 py-6 text-center text-gray-500">
                        {attachmentsLoading ? 'Loading attachments...' : 'No attachments found for this enquiry'}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  Please select an enquiry to view attachments
                </div>
              )}
            </div>
          )}

          {activeTab === 'commercial' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Payment Terms <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={fsnData.fsn_payment_terms}
                    onChange={(e) => handleInputChange('fsn_payment_terms', e.target.value)}
                    rows={3}
                    placeholder="Enter payment terms..."
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm resize-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Delivery Schedules <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={fsnData.fsn_delivery_schedules}
                    onChange={(e) => handleInputChange('fsn_delivery_schedules', e.target.value)}
                    rows={3}
                    placeholder="Enter delivery schedules..."
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm resize-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Statutory Remarks <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={fsnData.fsn_statutory_remarks}
                    onChange={(e) => handleInputChange('fsn_statutory_remarks', e.target.value)}
                    rows={3}
                    placeholder="Enter statutory remarks..."
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm resize-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Other Info <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={fsnData.fsn_other_info}
                    onChange={(e) => handleInputChange('fsn_other_info', e.target.value)}
                    rows={3}
                    placeholder="Enter other information..."
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm resize-none"
                    required
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-center gap-2 mt-4">
        <button
          type="button"
          onClick={handleSaveFSNClick}
          disabled={loading || !fsnData.enquiry_number || !areAllProductsComplete()}
          className={`px-4 py-1 rounded transition text-sm font-medium ${
            loading || !fsnData.enquiry_number || !areAllProductsComplete()
              ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {loading ? 'Saving...' : 'Save FSN'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.location.href = '/fsn/list/';
            }
          }}
          className="bg-red-500 text-white px-4 py-1 rounded hover:bg-red-600 transition text-sm font-medium"
        >
          Cancel
        </button>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md m-4">
            <div className="text-center">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {dialogType === 'hod' && technicalFsnRequired
                  ? 'Send it to technical HODs? (Application - Associate Director, R&D - Director, Software Development - Director)'
                  : 'Send it to Sham (CEO) for approval?'}
              </h3>
              <div className="flex justify-center gap-4">
                <button
                  onClick={() => {
                    handleSubmitFSN(dialogType === 'hod');
                  }}
                  disabled={loading}
                  className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Submitting...' : 'Yes'}
                </button>
                <button
                  onClick={async () => {
                    setShowConfirmDialog(false);
                    const currentDialogType = dialogType;
                    setDialogType(null);
                    // Save as draft
                    await handleSaveAsDraft();
                  }}
                  disabled={loading}
                  className="bg-gray-600 text-white px-6 py-2 rounded-md hover:bg-gray-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Saving...' : 'No'}
                </button>
                <button
                  onClick={() => {
                    setShowConfirmDialog(false);
                    setDialogType(null);
                  }}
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

      {/* Proposal Price Dialog */}
      {showProposalPriceDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Enter Proposal Price for Each Product
              </h3>
              <div className="space-y-4">
                {products.map((product, index) => (
                  <div key={product.id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                    <div className="mb-3 pb-2 border-b border-gray-300">
                      <h4 className="font-semibold text-gray-900 text-base">
                        Product {index + 1}: {product.product_name}
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Proposal Price <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={product.proposal_price || ''}
                          onChange={(e) => handleProductProposalPriceChange(product.id, e.target.value)}
                          placeholder="Enter proposal price"
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                          disabled={loading}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Comments
                        </label>
                        <textarea
                          value={product.proposal_comments || ''}
                          onChange={(e) => handleProductProposalCommentsChange(product.id, e.target.value)}
                          placeholder="Enter comments (optional)"
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm resize-none"
                          disabled={loading}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-center gap-3 mt-6 pt-4 border-t border-gray-200">
              <button
                onClick={handleSubmitProposalPrice}
                disabled={loading || products.some(p => !p.proposal_price || !p.proposal_price.trim())}
                className="bg-green-600 text-white px-5 py-2 rounded-md hover:bg-green-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Sending...' : 'Send'}
              </button>
              <button
                onClick={handleSaveAsDraftFromProposal}
                disabled={loading}
                className="bg-blue-600 text-white px-5 py-2 rounded-md hover:bg-blue-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Saving...' : 'Save as Draft'}
              </button>
              <button
                onClick={handleCancelProposalPrice}
                disabled={loading}
                className="bg-red-500 text-white px-5 py-2 rounded-md hover:bg-red-600 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {isEditModalOpen && editingProduct && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div className="bg-white rounded-lg p-3 w-full max-w-md m-4 max-h-[85vh] overflow-y-auto">
      <div className="flex justify-between items-center mb-2">
        <h2 className="text-base font-semibold">Add FSN Details</h2>
        <button
          onClick={() => setIsEditModalOpen(false)}
          className="text-gray-400 hover:text-gray-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-2 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-medium mb-1">Product Name</label>
            <input
              type="text"
              value={editingProduct?.product_name || ''}
              readOnly
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Product Quantity</label>
            <input
              type="number"
              value={editingProduct?.fsn_product_qty || 0}
              readOnly
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed"
            />
          </div>
        </div>

        {/* Add Customer Description field */}
        <div>
          <label className="block font-medium mb-1">Customer Description</label>
          <textarea
            value={editingProduct?.customer_description || ''}
            readOnly
            rows={2}
            className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed resize-none"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">
            Department
          </label>
          <select
            value={editingProduct?.department_id ?? ''}
            onChange={e => handleDepartmentChange(Number(e.target.value))}
            disabled={!technicalFsnRequired}
            className={`w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 ${
              !technicalFsnRequired ? 'bg-gray-100 cursor-not-allowed' : ''
            }`}
          >
            <option value="">Select Department</option>
            {departments.map(dept => (
              <option key={dept.department_id} value={dept.department_id}>
                {dept.department_name}
              </option>
            ))}
          </select>
        </div>


        <div>
          <label className="block font-medium mb-1">
            Marketing Comments
          </label>
          <textarea
            value={editingProduct?.fsn_comments || ''}
            onChange={(e) =>
              setEditingProduct((prev) =>
                prev ? { ...prev, fsn_comments: e.target.value } : null
              )
            }
            rows={3}
            className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">Attachments</label>
          <div className="space-y-1">
            <input
              type="file"
              multiple
              onChange={(e) => handleAttachmentUpload(e.target.files)}
              className="w-full px-2 py-1 border border-gray-300 rounded-md cursor-pointer"
            />
            {editingProduct?.attachments && editingProduct.attachments.length > 0 && (
              <div className="space-y-1">
                {editingProduct.attachments.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between bg-gray-50 p-1 rounded"
                  >
                    <span className="text-xs">{file.name}</span>
                    <button
                      onClick={() => removeAttachment(index)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={handleSaveProductEdit}
            className="px-4 py-1 rounded transition text-sm font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setIsEditModalOpen(false)}
            className="bg-red-500 text-white px-4 py-1 rounded hover:bg-red-600 transition text-sm font-medium"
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