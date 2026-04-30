//app/fsn/edit/[id]/page.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Edit, X, Paperclip, Download, FileText, Package, FileCheck, DollarSign, Calendar } from 'lucide-react';
import { PencilIcon, TrashIcon } from '@heroicons/react/24/solid';
import { useParams, useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../../hooks/useEmployeeSession';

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
  attachments: FileAttachment[];
  department_id?: number;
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
  id?: number;
}

// New interfaces for attachments
interface EnquiryAttachment {
  enquiry_attachment_id: number;
  enquiry_attachment_file_name: string;
  enquiry_attachment_file_path: string;
  enquiry_attachment_uploaded_on: string;
  enquiry_attachment_uploaded_by: number;
}

interface FSNAttachment {
  fsn_attachment_id: number;
  fsn_attachment_file_name: string;
  fsn_attachment_file_size: number;
  fsn_attachment_file_type: string;
  fsn_attachment_file_url: string;
  fsn_attachment_file_path: string;
  fsn_attachment_uploaded_at: string;
  fsn_attachment_uploaded_by: number;
}

interface FSNData {
  fsn_id?: number;
  enquiry_number: string;
  fsn_enquiry_date: string;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  fsn_required_delivery_schedules: string;
  fsn_test_procedures: string;
  fsn_status?: string;
  fsn_flag_status?: number;
  fsn_branch_id?: number;
  fsn_branch_name?: string;
  fsn_payment_terms: string;
  fsn_delivery_schedules: string;
  fsn_statutory_remarks: string;
  fsn_other_info: string;
}

const FSNEditPage = () => {
  // Use Next.js useParams to get route parameters
  const params = useParams();
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [accessState, setAccessState] = useState<'unknown' | 'allowed' | 'denied'>('unknown');
  const [unauthorizedMessage, setUnauthorizedMessage] = useState<string>('Unauthorized access');
  const fsnId = params?.id as string;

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
    fsn_branch_id: undefined,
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
  const [pageLoading, setPageLoading] = useState(true);
  const [departments, setDepartments] = useState<{ department_id: number; department_name: string }[]>([]);

  // New state for attachments
  const [enquiryAttachments, setEnquiryAttachments] = useState<EnquiryAttachment[]>([]);
  const [fsnAttachments, setFsnAttachments] = useState<FSNAttachment[]>([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [uploadingEnquiryAttachment, setUploadingEnquiryAttachment] = useState(false);
  const [uploadingFsnAttachment, setUploadingFsnAttachment] = useState(false);
  const enquiryAttachmentInputRef = useRef<HTMLInputElement | null>(null);
  const fsnAttachmentInputRef = useRef<HTMLInputElement | null>(null);
  
  // Refs for date picker
  const fsnDateInputRef = useRef<HTMLInputElement>(null);
  const fsnDatePickerRef = useRef<HTMLInputElement>(null);
  const fsnTargetDateInputRef = useRef<HTMLInputElement>(null);
  const fsnTargetDatePickerRef = useRef<HTMLInputElement>(null);

  // New state for confirmation dialog
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [dialogType, setDialogType] = useState<'hod' | 'nishanth_sham' | null>(null);

  // State for technical FSN required checkbox
  const [technicalFsnRequired, setTechnicalFsnRequired] = useState(false);

  // State for proposal price popup
  const [showProposalPriceDialog, setShowProposalPriceDialog] = useState(false);
  const [proposalPrice, setProposalPrice] = useState('');
  const [proposalComments, setProposalComments] = useState('');
  const [proposalPriceProducts, setProposalPriceProducts] = useState<Array<{fsn_product_id: number, product_name: string, proposal_price: string, proposal_comments: string}>>([]);
  const [loadingProposalProducts, setLoadingProposalProducts] = useState(false);

  // Tab state
  const [activeTab, setActiveTab] = useState<'basic' | 'products' | 'attachments' | 'commercial'>('basic');

  const tabs = [
    { id: 'basic' as const, label: 'Basic Information', icon: <FileText className="w-4 h-4" /> },
    { id: 'products' as const, label: 'Products', icon: <Package className="w-4 h-4" /> },
    { id: 'attachments' as const, label: 'Attachments', icon: <FileCheck className="w-4 h-4" /> },
    { id: 'commercial' as const, label: 'Commercial FSN', icon: <DollarSign className="w-4 h-4" /> },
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
    if (accessState === 'denied') {
      setPageLoading(false);
    }
  }, [accessState]);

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

  // Format date to custom format (dd-month-yy)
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

  // New function to fetch attachments
  const fetchAttachments = async (enquiryId?: string) => {
    try {
      setAttachmentsLoading(true);
     
      if (enquiryId) {
        const enquiryResponse = await fetch(`/api/fsn/enquiry-attachments/${enquiryId}`);
        if (await handleUnauthorized(enquiryResponse)) {
          setEnquiryAttachments([]);
          setFsnAttachments([]);
          return;
        }
        if (enquiryResponse.ok) {
          const enquiryAttachmentsData = await enquiryResponse.json();
          setEnquiryAttachments(Array.isArray(enquiryAttachmentsData) ? enquiryAttachmentsData : []);
        }
      } else {
        setEnquiryAttachments([]);
      }
     
      // Fetch FSN attachments
      const fsnResponse = await fetch(`/api/fsn/fsn-attachments/${fsnId}`);
      if (await handleUnauthorized(fsnResponse)) {
        setFsnAttachments([]);
        return;
      }
      if (fsnResponse.ok) {
        const fsnAttachmentsData = await fsnResponse.json();
        setFsnAttachments(Array.isArray(fsnAttachmentsData) ? fsnAttachmentsData : []);
      }
     
    } catch (error) {
      console.error('Error fetching attachments:', error);
    } finally {
      setAttachmentsLoading(false);
    }
  };

  const handleEnquiryAttachmentInputChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!fsnData.enquiry_number) {
      event.target.value = '';
      return;
    }

    const files = event.target.files;
    if (!files || files.length === 0) {
      return;
    }

    setUploadingEnquiryAttachment(true);
    try {
      const formData = new FormData();
      Array.from(files).forEach(file => formData.append('files', file));

      const response = await fetch(`/api/fsn/enquiry-attachments/${fsnData.enquiry_number}`, {
        method: 'POST',
        body: formData
      });

      if (await handleUnauthorized(response)) {
        throw new Error('Unauthorized access');
      }

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody?.error || 'Failed to upload enquiry attachments');
      }

      await fetchAttachments(fsnData.enquiry_number);
    } catch (error) {
      console.error('Error uploading enquiry attachments:', error);
      alert(error instanceof Error ? error.message : 'Failed to upload enquiry attachments');
    } finally {
      setUploadingEnquiryAttachment(false);
      if (event.target) {
        event.target.value = '';
      }
    }
  };

  const handleFsnAttachmentInputChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = event.target.files;
    if (!files || files.length === 0) {
      return;
    }

    setUploadingFsnAttachment(true);
    try {
      const formData = new FormData();
      Array.from(files).forEach(file => formData.append('files', file));

      const response = await fetch(`/api/fsn/fsn-attachments/${fsnId}`, {
        method: 'POST',
        body: formData
      });

      if (await handleUnauthorized(response)) {
        throw new Error('Unauthorized access');
      }

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody?.error || 'Failed to upload FSN attachments');
      }

      await fetchAttachments(fsnData.enquiry_number);
    } catch (error) {
      console.error('Error uploading FSN attachments:', error);
      alert(error instanceof Error ? error.message : 'Failed to upload FSN attachments');
    } finally {
      setUploadingFsnAttachment(false);
      if (event.target) {
        event.target.value = '';
      }
    }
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
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return 'Invalid Date';
    }
  };

  // Load FSN data when component mounts and fsnId is available
  useEffect(() => {
    if (!mounted || !fsnId || accessState !== 'allowed') return;
    loadFSNData();
    fetchEnquiries();
    fetchAvailableProducts();
  }, [mounted, fsnId, accessState]);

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

  // Handler when department dropdown changes
  const handleDepartmentChange = (deptId: number) => {
    setEditingProduct(prev => prev ? { ...prev, department_id: deptId } : null);
  };

  const loadFSNData = async () => {
    try {
      setPageLoading(true);
      const response = await fetch(`/api/fsn/edit/${fsnId}`);

      if (await handleUnauthorized(response)) {
        setPageLoading(false);
        return;
      }

      console.log('FSN fetch response:', response);
      if (!response.ok) {
        throw new Error(`Failed to fetch FSN: ${response.status}`);
      }
     
      const data = await response.json();
      console.log('FSN data loaded:', data);
     
      // Format dates for input fields
      const formatDateForInput = (dateString: string) => {
        if (!dateString) return '';
        try {
          return new Date(dateString).toISOString().split('T')[0];
        } catch {
          return '';
        }
      };
     
      setFsnData({
        fsn_id: data.fsn_id,
        enquiry_number: data.enquiry_id?.toString() || '',
        fsn_enquiry_date: formatDateForInput(data.enquiry_date),
        fsn_num: data.fsn_num || '',
        fsn_date: formatDateForInput(data.fsn_date),
        fsn_organization_name: data.fsn_organization_name || '',
        fsn_contact_name: data.fsn_contact_name || '',
        fsn_target_date: formatDateForInput(data.fsn_target_date),
        fsn_required_delivery_schedules: data.fsn_required_delivery_schedules || '',
        fsn_test_procedures: data.fsn_test_procedures || '',
        fsn_status: data.fsn_status,
        fsn_flag_status: data.fsn_flag_status,
        fsn_branch_id: data.fsn_branch_id,
        fsn_branch_name: data.branch_name || '',
        fsn_payment_terms: data.fsn_payment_terms || '',
        fsn_delivery_schedules: data.fsn_delivery_schedules || '',
        fsn_statutory_remarks: data.fsn_statutory_remarks || '',
        fsn_other_info: data.fsn_other_info || '',
      });
     
      // Load products
      if (data.products && Array.isArray(data.products)) {
        const formattedProducts: Product[] = data.products.map((product: any) => ({
          id: product.fsn_product_id,
          crmtf_product_id: product.product_id,
          product_name: product.product_name,
          product_type: product.product_type,
          product_model_num: product.product_model_num,
          product_uom: product.product_uom,
          fsn_product_qty: product.fsn_product_qty,
          fsn_feasibility: product.fsn_product_feasibility || '',
          fsn_bom_cost: product.fsn_product_bom_cost || 0,
          fsn_comments: product.fsn_product_comments || '',
          attachments: product.attachments || [],
          department_id: product.department_id
        }));
        setProducts(formattedProducts);
        
        // Set technical FSN required based on whether any product has a department assigned
        const hasProductsWithDepartment = formattedProducts.some(product => 
          product.department_id !== undefined && product.department_id !== null
        );
        setTechnicalFsnRequired(hasProductsWithDepartment);
      }

      // Fetch attachments if enquiry_id is available
      if (data.enquiry_id) {
        await fetchAttachments(data.enquiry_id.toString());
      }
     
    } catch (error) {
      console.error('Error loading FSN data:', error);
      alert('Failed to load FSN data. Please try again.');
    } finally {
      setPageLoading(false);
    }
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
    return products.length > 0 && products.every(product =>
      product.department_id &&
      product.fsn_comments?.trim()
    );
  };

  // Get department name by ID for display
  const getDepartmentName = (departmentId?: number) => {
    if (!departmentId) return 'Not assigned';
    const dept = departments.find(d => d.department_id === departmentId);
    return dept ? dept.department_name : 'Unknown';
  };

  // Show confirmation dialog when Update FSN is clicked
  const handleUpdateFSNClick = () => {
    // Validate required fields first
    if (!fsnData.enquiry_number) {
      alert('Please select an enquiry number');
      return;
    }

    if (!fsnData.fsn_num) {
      alert('FSN number is missing');
      return;
    }

    // Validate commercial fields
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

    if (products.length === 0) {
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
      setDialogType('nishanth_sham');
    }
    setShowConfirmDialog(true);
  };

  // Handle FSN update based on user choice
  const handleUpdateFSN = async (sendToTechnical: boolean) => {
    try {
      setLoading(true);

      const marketingDepartments = ['marketing', 'hr', 'sales'];
      const resolvedBranchId = fsnData.fsn_branch_id ? Number(fsnData.fsn_branch_id) : null;

      const isMarketingDepartment = (departmentId?: number) => {
        if (!departmentId) return false;
        const departmentName = getDepartmentName(departmentId);
        return departmentName ? marketingDepartments.includes(departmentName.toLowerCase()) : false;
      };

      const shouldSendToTechnical =
        sendToTechnical && products.some(product => !isMarketingDepartment(product.department_id));

      // Check if we're sending to nishanth and sham
      const isSendingToNishanthSham = dialogType === 'nishanth_sham' && !sendToTechnical;

      // If sending to nishanth and sham, show proposal price popup first (don't save yet)
      if (isSendingToNishanthSham) {
        setShowProposalPriceDialog(true);
        setShowConfirmDialog(false);
        setDialogType(null);
        setLoading(false);
        return;
      }

      // For other cases (HOD or draft), save immediately
      const payload = {
        fsn_id: fsnData.fsn_id,
        enquiry_number: fsnData.enquiry_number,
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_organization_name: fsnData.fsn_organization_name,
        fsn_contact_name: fsnData.fsn_contact_name,
        fsn_target_date: fsnData.fsn_target_date,
        fsn_required_delivery_schedules: fsnData.fsn_required_delivery_schedules,
        fsn_test_procedures: fsnData.fsn_test_procedures,
        fsn_branch_id: resolvedBranchId,
        fsn_payment_terms: fsnData.fsn_payment_terms,
        fsn_delivery_schedules: fsnData.fsn_delivery_schedules,
        fsn_statutory_remarks: fsnData.fsn_statutory_remarks,
        fsn_other_info: fsnData.fsn_other_info,
        send_to_technical: shouldSendToTechnical,
        send_to_nishanth_sham: false,
        products: products.map(p => ({
          id: p.id,
          crmtf_product_id: p.crmtf_product_id,
          fsn_product_qty: p.fsn_product_qty,
          feasibility: p.fsn_feasibility,
          bom_cost: p.fsn_bom_cost,
          fsn_comments: p.fsn_comments,
          department_id: p.department_id,
          department_name: getDepartmentName(p.department_id) || '',
          attachments: p.attachments || []
        }))
      };

      console.log('Updating FSN payload:', payload);

      const response = await fetch(`/api/fsn/edit/${fsnId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (await handleUnauthorized(response)) {
        throw new Error('Unauthorized access');
      }

      if (response.ok) {
        const result = await response.json();
        const message = shouldSendToTechnical
          ? 'FSN submitted to technical department successfully!'
          : 'FSN updated successfully!';
       
        alert(message);
        console.log('FSN updated:', result);
       
        // Client-side navigation
        if (typeof window !== 'undefined') {
          window.location.href = '/fsn/list';
        }
      } else {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update FSN');
      }
    } catch (error) {
      console.error('FSN update failed:', error);
      alert('Failed to update FSN');
    } finally {
      setLoading(false);
      setShowConfirmDialog(false);
      setDialogType(null);
    }
  };

  // Handle proposal price submission - saves all details with proposal price
  const handleSubmitProposalPrice = async () => {
    // Validate all products have proposal prices
    const missingPrices = products.filter(p => {
      const productPrice = proposalPriceProducts.find(pp => pp.fsn_product_id === p.id);
      return !productPrice || !productPrice.proposal_price || !productPrice.proposal_price.trim();
    });

    if (missingPrices.length > 0) {
      alert(`Please enter proposal price for all products. Missing: ${missingPrices.map(p => p.product_name).join(', ')}`);
      return;
    }

    try {
      setLoading(true);

      const marketingDepartments = ['marketing', 'hr', 'sales'];
      const resolvedBranchId = fsnData.fsn_branch_id ? Number(fsnData.fsn_branch_id) : null;

      const payload = {
        fsn_id: fsnData.fsn_id,
        enquiry_number: fsnData.enquiry_number,
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_organization_name: fsnData.fsn_organization_name,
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
        products: products.map(p => {
          const productPrice = proposalPriceProducts.find(pp => pp.fsn_product_id === p.id);
          return {
            id: p.id,
            crmtf_product_id: p.crmtf_product_id,
            fsn_product_qty: p.fsn_product_qty,
            feasibility: p.fsn_feasibility,
            bom_cost: p.fsn_bom_cost,
            fsn_comments: p.fsn_comments,
            department_id: p.department_id,
            department_name: getDepartmentName(p.department_id) || '',
            attachments: p.attachments || [],
            proposal_price: productPrice?.proposal_price?.trim() || '',
            proposal_comments: productPrice?.proposal_comments?.trim() || ''
          };
        }),
      };

      const response = await fetch(`/api/fsn/edit/${fsnId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (await handleUnauthorized(response)) {
        throw new Error('Unauthorized access');
      }

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.error || 'Failed to update FSN record');
      }

      const result = await response.json();
        alert('FSN updated with proposal price and sent to Sham (CEO) for approval successfully!');
      
      // Reset state
      setShowProposalPriceDialog(false);
      setProposalPrice('');
      setProposalComments('');
      setProposalPriceProducts([]);
      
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

  // Handle save as draft from proposal price dialog
  const handleSaveAsDraftFromProposal = async () => {
    try {
      setLoading(true);

      const resolvedBranchId = fsnData.fsn_branch_id ? Number(fsnData.fsn_branch_id) : null;

      const payload = {
        fsn_id: fsnData.fsn_id,
        enquiry_number: fsnData.enquiry_number,
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_organization_name: fsnData.fsn_organization_name,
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
        products: products.map(p => ({
          id: p.id,
          crmtf_product_id: p.crmtf_product_id,
          fsn_product_qty: p.fsn_product_qty,
          feasibility: p.fsn_feasibility,
          bom_cost: p.fsn_bom_cost,
          fsn_comments: p.fsn_comments,
          department_id: p.department_id,
          department_name: getDepartmentName(p.department_id) || '',
          attachments: p.attachments || []
        })),
      };

      const response = await fetch(`/api/fsn/edit/${fsnId}`, {
        method: 'PUT',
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

      alert('FSN saved as draft successfully!');
      
      // Reset state
      setShowProposalPriceDialog(false);
      setProposalPrice('');
      setProposalComments('');
      setProposalPriceProducts([]);
      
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
    setProposalPrice('');
    setProposalComments('');
    setProposalPriceProducts([]);
  };

  // Handle save as draft (without proposal price)
  const handleSaveAsDraft = async () => {
    try {
      setLoading(true);

      const resolvedBranchId = fsnData.fsn_branch_id ? Number(fsnData.fsn_branch_id) : null;

      const payload = {
        fsn_id: fsnData.fsn_id,
        enquiry_number: fsnData.enquiry_number,
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_num: fsnData.fsn_num,
        fsn_date: fsnData.fsn_date,
        fsn_organization_name: fsnData.fsn_organization_name,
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
        products: products.map(p => ({
          id: p.id,
          crmtf_product_id: p.crmtf_product_id,
          fsn_product_qty: p.fsn_product_qty,
          feasibility: p.fsn_feasibility,
          bom_cost: p.fsn_bom_cost,
          fsn_comments: p.fsn_comments,
          department_id: p.department_id,
          department_name: getDepartmentName(p.department_id) || '',
          attachments: p.attachments || []
        })),
      };

      const response = await fetch(`/api/fsn/edit/${fsnId}`, {
        method: 'PUT',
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

      alert('FSN saved as draft successfully!');
      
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

  const getFeasibilityColor = (feasibility: string) => {
    const option = feasibilityOptions.find(opt => opt.value === feasibility);
    return option ? option.color : 'bg-gray-500';
  };

  if (!mounted || sessionLoading || accessState === 'unknown' || pageLoading) {
    return (
      <div className="container text-sm">
        <h1 className="text-xl font-semibold text-gray-900 mb-2">Edit Feasibility Study Note (FSN)</h1>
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
            {unauthorizedMessage || 'You do not have permission to edit FSN records. Please contact the administrator if you believe this is an error.'}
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
    <div className="container text-sm pb-8">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">Edit Feasibility Study Note (FSN)</h1>
     
      {/* Status indicator */}
      <div className="flex justify-end items-center mb-4">
        {(() => {
          const statusStyles: Record<string, { classes: string; label: string }> = {
            draft: { classes: 'bg-yellow-100 text-yellow-800', label: 'Draft' },
            'submitted to technical': { classes: 'bg-sky-100 text-sky-800', label: 'Submitted to Technical' },
            'assign employee': { classes: 'bg-amber-100 text-amber-800', label: 'Assign Employee' },
            'feasibility analysis': { classes: 'bg-indigo-100 text-indigo-800', label: 'Feasibility Analysis' },
            'waiting for approval': { classes: 'bg-blue-100 text-blue-800', label: 'Waiting for Approval' },
            approved: { classes: 'bg-green-100 text-green-800', label: 'Approved' },
            rejected: { classes: 'bg-red-100 text-red-800', label: 'Rejected' },
          };
          const currentStatus = fsnData.fsn_status || 'draft';
          const config = statusStyles[currentStatus] || statusStyles.draft;
          return (
            <span className={`px-2 py-1 rounded text-xs font-medium ${config.classes}`}>
              Status: {config.label}
            </span>
          );
        })()}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg border shadow-sm mb-4">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-4 px-4">
            {tabs.map((tab) => {
              let badge = null;
              if (tab.id === 'products' && products.length > 0) {
                badge = <span className="ml-1 px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">{products.length}</span>;
              } else if (tab.id === 'attachments' && (enquiryAttachments.length > 0 || fsnAttachments.length > 0)) {
                badge = <span className="ml-1 px-1.5 py-0.5 bg-green-100 text-green-800 rounded-full text-xs font-medium">{enquiryAttachments.length + fsnAttachments.length}</span>;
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
    FSN Number *
  </label>
  <input
    type="text"
    value={fsnData.fsn_num || ''}
    onChange={(e) => handleInputChange('fsn_num', e.target.value)} readOnly
    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
  />
</div>


          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Enquiry Date</label>
            <input
              type="text"
              value={fsnData.fsn_enquiry_date ? formatDateToCustomFormat(fsnData.fsn_enquiry_date) : ''}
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
                  
                  const parsedDate = parseCustomDateFormat(inputValue);
                  if (parsedDate) {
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
                    alert('Please enter date in format: dd-month-yy (e.g., 04-Dec-24)');
                    e.target.focus();
                  }
                }}
                onFocus={() => {
                  if (fsnDatePickerRef.current && 'showPicker' in HTMLInputElement.prototype) {
                    try {
                      fsnDatePickerRef.current.showPicker();
                    } catch (e) {
                      fsnDatePickerRef.current.focus();
                      fsnDatePickerRef.current.click();
                    }
                  } else if (fsnDatePickerRef.current) {
                    fsnDatePickerRef.current.focus();
                    fsnDatePickerRef.current.click();
                  }
                }}
                disabled={loading || !fsnData.fsn_enquiry_date}
                placeholder="dd-month-yy"
                className="w-full border border-gray-300 rounded-md px-2 py-1 pr-8 min-w-0 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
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
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  if (fsnDatePickerRef.current) {
                    if ('showPicker' in HTMLInputElement.prototype) {
                      try {
                        fsnDatePickerRef.current.showPicker();
                      } catch (err) {
                        fsnDatePickerRef.current.focus();
                        fsnDatePickerRef.current.click();
                      }
                    } else {
                      fsnDatePickerRef.current.focus();
                      fsnDatePickerRef.current.click();
                    }
                  }
                }}
                disabled={loading || !fsnData.fsn_enquiry_date}
                className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Open calendar"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Organization Name</label>
            <input
              value={fsnData.fsn_organization_name}
              onChange={(e) => handleInputChange('fsn_organization_name', e.target.value)} readOnly
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Contact Name</label>
            <input
              value={fsnData.fsn_contact_name} readOnly
              onChange={(e) => handleInputChange('fsn_contact_name', e.target.value)}
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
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
                disabled={loading || !fsnData.fsn_enquiry_date}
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
                disabled={loading || !fsnData.fsn_enquiry_date}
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
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Branch Name</label>
                  <input
                    value={fsnData.fsn_branch_name || ''}
                    readOnly
                    className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed text-sm"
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
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Product</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Qty</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="px-2 py-1 whitespace-nowrap font-medium text-gray-900">{product.product_name}</td>
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">{product.product_type}</td>
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">{product.fsn_product_qty}</td>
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
                        No products found for this FSN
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
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-base font-semibold text-gray-900 flex items-center">
                  <Paperclip className="h-4 w-4 mr-2" />
                  Enquiry Attachments
                </h3>
                <div className="flex items-center gap-2">
              {attachmentsLoading && (
                <div className="text-xs text-gray-500">Loading attachments...</div>
              )}
              <input
                ref={enquiryAttachmentInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleEnquiryAttachmentInputChange}
              />
              <button
                type="button"
                onClick={() => enquiryAttachmentInputRef.current?.click()}
                disabled={uploadingEnquiryAttachment}
                className={`text-xs px-3 py-1 rounded border border-gray-300 transition-colors ${
                  uploadingEnquiryAttachment
                    ? 'text-gray-400 bg-gray-100 cursor-not-allowed'
                    : 'text-blue-600 hover:text-blue-800 hover:bg-blue-50'
                }`}
              >
                {uploadingEnquiryAttachment ? 'Uploading...' : 'Add Files'}
              </button>
                </div>
              </div>

              {attachmentsLoading ? (
            <div className="border rounded p-4 text-center text-gray-500">
              Loading attachments...
            </div>
          ) : (
            <div className="border rounded overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">File Name</th>
                      {/* <th className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Uploaded On</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Actions</th> */}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {enquiryAttachments.map((attachment) => (
                      <tr key={attachment.enquiry_attachment_id}>
                        <td className="px-3 py-2 whitespace-nowrap font-medium text-gray-900">
                          {attachment.enquiry_attachment_file_name}
                        </td>
                        {/* <td className="px-3 py-2 whitespace-nowrap text-gray-500">
                          {formatDate(attachment.enquiry_attachment_uploaded_on)}
                        </td> */}
                        {/* <td className="px-3 py-2 whitespace-nowrap">
                          <button
                            onClick={() => {
                              // Handle download - you'll need to implement the download API
                              window.open(`/api/attachments/enquiry/${attachment.enquiry_attachment_id}`, '_blank');
                            }}
                            className="flex items-center text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50"
                            title="Download"
                          >
                            <Download className="h-3 w-3 mr-1" />
                            Download
                          </button>
                        </td> */}
                      </tr>
                    ))}
                    {enquiryAttachments.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-3 py-4 text-center text-gray-500">
                          No enquiry attachments found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

              {/* FSN Attachments Section */}
              <div className="mt-6">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-base font-semibold text-gray-900 flex items-center">
                    <Paperclip className="h-4 w-4 mr-2" />
                    FSN Attachments
                  </h3>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fsnAttachmentInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={handleFsnAttachmentInputChange}
                    />
                    <button
                      type="button"
                      onClick={() => fsnAttachmentInputRef.current?.click()}
                      disabled={uploadingFsnAttachment}
                      className={`text-xs px-3 py-1 rounded border border-gray-300 transition-colors ${
                        uploadingFsnAttachment
                          ? 'text-gray-400 bg-gray-100 cursor-not-allowed'
                          : 'text-blue-600 hover:text-blue-800 hover:bg-blue-50'
                      }`}
                    >
                      {uploadingFsnAttachment ? 'Uploading...' : 'Add Files'}
                    </button>
                  </div>
                </div>

                {attachmentsLoading ? (
                  <div className="border rounded p-4 text-center text-gray-500">
                    Loading attachments...
                  </div>
                ) : (
                  <div className="border rounded overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 text-xs">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">File Name</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {fsnAttachments.map((attachment) => (
                            <tr key={attachment.fsn_attachment_id}>
                              <td className="px-3 py-2 whitespace-nowrap font-medium text-gray-900">
                                {attachment.fsn_attachment_file_name}
                              </td>
                            </tr>
                          ))}
                          {fsnAttachments.length === 0 && (
                            <tr>
                              <td colSpan={1} className="px-3 py-4 text-center text-gray-500">
                                No FSN attachments found
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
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

      {/* Action Buttons */}
      <div className="flex justify-center gap-3 pt-6 pb-8 mt-6 mb-6 border-t border-gray-200">
        <button
          type="button"
          onClick={handleUpdateFSNClick}
          disabled={loading}
          className={`px-6 py-2 rounded-md transition text-sm font-medium shadow-sm ${
            loading
              ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {loading ? 'Updating...' : 'Update'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.location.href = '/fsn/list/';
            }
          }}
          className="bg-red-500 text-white px-6 py-2 rounded-md hover:bg-red-600 transition text-sm font-medium shadow-sm"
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
                {dialogType === 'hod' 
                  ? 'Send it to the HOD of the selected department?'
                  : 'Send it to Sham (CEO) for approval?'}
              </h3>
              <div className="flex justify-center gap-4">
                <button
                  onClick={() => {
                    handleUpdateFSN(dialogType === 'hod');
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
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4">
            <div className="mb-4">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Enter Proposal Price for Each Product
              </h3>
              <div className="space-y-6">
                {products.map((product, index) => (
                  <div key={product.id} className="border border-gray-200 rounded-lg p-4">
                    <h4 className="font-semibold text-gray-900 mb-3">
                      {index + 1}. {product.product_name}
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Proposal Price *
                        </label>
                        <input
                          type="text"
                          value={proposalPriceProducts.find(p => p.fsn_product_id === product.id)?.proposal_price || ''}
                          onChange={(e) => {
                            const updated = proposalPriceProducts.map(p => 
                              p.fsn_product_id === product.id 
                                ? { ...p, proposal_price: e.target.value }
                                : p
                            );
                            if (!updated.find(p => p.fsn_product_id === product.id)) {
                              updated.push({
                                fsn_product_id: product.id,
                                product_name: product.product_name,
                                proposal_price: e.target.value,
                                proposal_comments: ''
                              });
                            }
                            setProposalPriceProducts(updated);
                          }}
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
                          value={proposalPriceProducts.find(p => p.fsn_product_id === product.id)?.proposal_comments || ''}
                          onChange={(e) => {
                            const updated = proposalPriceProducts.map(p => 
                              p.fsn_product_id === product.id 
                                ? { ...p, proposal_comments: e.target.value }
                                : p
                            );
                            if (!updated.find(p => p.fsn_product_id === product.id)) {
                              updated.push({
                                fsn_product_id: product.id,
                                product_name: product.product_name,
                                proposal_price: '',
                                proposal_comments: e.target.value
                              });
                            }
                            setProposalPriceProducts(updated);
                          }}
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
                disabled={loading || proposalPriceProducts.some(p => !p.proposal_price || !p.proposal_price.trim())}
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

      {/* Edit Product Modal */}
      {isEditModalOpen && editingProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-3 w-full max-w-lg m-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-base font-semibold">Edit FSN Product Details</h2>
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
                    value={editingProduct.fsn_product_qty}
                    onChange={(e) =>
                      setEditingProduct((prev) =>
                        prev ? { ...prev, fsn_product_qty: Number(e.target.value) } : null
                      )
                    }
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* <div>
                <label className="block font-medium mb-1">Feasibility</label>
                <select
                  value={editingProduct.fsn_feasibility}
                  onChange={(e) =>
                    setEditingProduct((prev) =>
                      prev ? { ...prev, fsn_feasibility: e.target.value as any } : null
                    )
                  }
                  className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">Select Feasibility</option>
                  {feasibilityOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">BOM Cost (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingProduct.fsn_bom_cost}
                  onChange={(e) =>
                    setEditingProduct((prev) =>
                      prev ? { ...prev, fsn_bom_cost: Number(e.target.value) } : null
                    )
                  }
                  className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div> */}

              <div>
                <label className="block font-medium mb-1">
                  Department <span className="text-red-500">*</span>
                </label>
                <select
                  value={editingProduct?.department_id ?? ''}
                  onChange={e => handleDepartmentChange(Number(e.target.value))}
                  className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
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
                  Comments <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={editingProduct.fsn_comments}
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
                    className="w-full px-2 py-1 border border-gray-300 rounded-md cursor-pointer text-xs"
                  />
                  {editingProduct.attachments?.length > 0 && (
                    <div className="space-y-1">
                      {editingProduct.attachments.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between bg-gray-50 p-1 rounded"
                        >
                          <span className="text-xs truncate">{file.name}</span>
                          <button
                            onClick={() => removeAttachment(index)}
                            className="text-red-500 hover:text-red-700 ml-2"
                          >
                            <X className="w-3 h-3" />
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
                  disabled={loading}
                  className={`px-4 py-1 rounded transition text-sm font-medium ${
                    loading
                      ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  Update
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

export default FSNEditPage;
