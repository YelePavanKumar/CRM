//app/fsn/technical/edit/[Id]/page.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Edit, X, Paperclip, Download, Calendar, FileText, Package, FileCheck } from 'lucide-react';
import { PencilIcon, TrashIcon } from '@heroicons/react/24/solid';
import { toast } from "react-hot-toast";
import { useEmployeeSession } from '../../../../hooks/useEmployeeSession';

// Define interfaces
interface Enquiry {
  crm_enquiry_id: number;
  crm_enquiry_number: string;
  crm_opportunity_name: string;
  crm_organization_name?: string;
  crm_contact_name?: string;
  created_on?: string;
}

interface Product {
  fsn_product_id: number;
  crmtf_product_id: number;
  product_name: string;
  product_type: string;
  product_model_num: string;
  product_uom: string;
  fsn_product_qty: number;
  fsn_product_feasibility: 'feasible' | 'feasible_with_deviations' | 'regretted' | '';
  fsn_product_bom_cost: number;
  fsn_product_comments: string;
  fsn_technical_comments?: string; // Add technical comments field
  customer_description?: string; // Add customer description field
  attachments: FileAttachment[];
  hasChanges?: boolean;
  fsn_department_id?: number | null;
  fsn_product_assign_to?: number | null;
  fsn_status?: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for approval' | 'approved' | 'rejected';
}

interface FileAttachment {
  name: string;
  size: number;
  type: string;
  url?: string;
  file?: File;
  fsn_attachment_id?: number;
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
  fsn_id: number;
  enquiry_number: string;
  fsn_enquiry_date: string;
  fsn_num: string;
  fsn_date: string;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  fsn_required_delivery_schedules: string;
  fsn_test_procedures: string;
  fsn_status: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for approval' | 'approved' | 'rejected';
  fsn_flag_status: number;
  fsn_attachment_id?: number;
  fsn_branch_id?: number;      // Add this
  fsn_branch_name?: string;    // Add this
  fsn_technical_comments?: string; // Add technical comments field
}

type SessionEmployee = {
  employee_id: number;
  department_id?: number | null;
  employee_designation?: string | null;
};

const FSNEditPage = () => {
  const params = useParams();
  const router = useRouter();
  const fsnId = params.Id as string;
  console.log('FSNEditPage rendered with fsnId:', fsnId);
  
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [mounted, setMounted] = useState(false);
  const [fsnData, setFsnData] = useState<FSNData>({
  fsn_id: 0,
  enquiry_number: '',
  fsn_enquiry_date: '',
  fsn_num: '',
  fsn_date: '',
  fsn_organization_name: '',
  fsn_contact_name: '',
  fsn_target_date: '',
  fsn_required_delivery_schedules: '',
  fsn_test_procedures: '',
  fsn_status: 'draft',
  fsn_flag_status: 0,
  fsn_branch_id: undefined,    // Add this
  fsn_branch_name: '',         // Add this
});

  const [products, setProducts] = useState<Product[]>([]);
  const [originalProducts, setOriginalProducts] = useState<Product[]>([]);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  // Tab state
  const [activeTab, setActiveTab] = useState<'basic' | 'products' | 'attachments'>('basic');

  const tabs = [
    { id: 'basic' as const, label: 'Basic Information', icon: <FileText className="w-4 h-4" /> },
    { id: 'products' as const, label: 'Products', icon: <Package className="w-4 h-4" /> },
    { id: 'attachments' as const, label: 'Attachments', icon: <FileCheck className="w-4 h-4" /> },
  ];

  // New state for attachments
  const [enquiryAttachments, setEnquiryAttachments] = useState<EnquiryAttachment[]>([]);
  const [fsnAttachments, setFsnAttachments] = useState<FSNAttachment[]>([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  
  // Refs for date picker
  const fsnDateInputRef = useRef<HTMLInputElement>(null);
  const fsnDatePickerRef = useRef<HTMLInputElement>(null);
  const fsnTargetDateInputRef = useRef<HTMLInputElement>(null);
  const fsnTargetDatePickerRef = useRef<HTMLInputElement>(null);

  const feasibilityOptions = [
    { value: 'feasible' as const, label: 'Feasible', color: 'bg-green-500' },
    { value: 'feasible_with_deviations' as const, label: 'Feasible with Deviations', color: 'bg-yellow-500' },
    { value: 'regretted' as const, label: 'Regretted', color: 'bg-red-500' }
  ];

  useEffect(() => {
    setMounted(true);
  }, []);

  // Fetch FSN data and products once session is ready
  useEffect(() => {
    if (!mounted || !fsnId || sessionLoading) return;
    if (!employee) {
      router.push('/login');
      return;
    }
    fetchFSNData(employee);
  }, [mounted, fsnId, sessionLoading, employee, router]);

  // Helper functions for attachments
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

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

  // New function to fetch attachments
  const fetchAttachments = async (enquiryId: string) => {
    try {
      setAttachmentsLoading(true);
      
      // Fetch enquiry attachments
      const enquiryResponse = await fetch(`/api/fsn/enquiry-attachments/${enquiryId}`);
      if (enquiryResponse.ok) {
        const enquiryAttachmentsData = await enquiryResponse.json();
        setEnquiryAttachments(Array.isArray(enquiryAttachmentsData) ? enquiryAttachmentsData : []);
      }
      
      // Fetch FSN attachments
      const fsnResponse = await fetch(`/api/fsn/fsn-attachments/${fsnId}`);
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

  // Validation function to check if all required fields are filled
  const isFormValid = () => {
    const fsnFieldsValid = 
      fsnData.fsn_num.trim() !== '' &&
      fsnData.fsn_date.trim() !== '' &&
      fsnData.fsn_organization_name.trim() !== '' &&
      fsnData.fsn_contact_name.trim() !== '' &&
      fsnData.fsn_target_date.trim() !== '';

    const hasProducts = products.length > 0;

    const allProductsValid = products.every(product => 
      product.fsn_product_feasibility && 
      product.fsn_product_feasibility.trim() !== '' &&
      product.fsn_technical_comments && 
      product.fsn_technical_comments.trim() !== '' &&
      product.fsn_product_bom_cost !== undefined &&
      product.fsn_product_bom_cost !== null &&
      product.fsn_product_bom_cost > 0
    );

    return fsnFieldsValid && hasProducts && allProductsValid;
  };

  const fetchFSNData = async (currentEmployee: SessionEmployee) => {
    if (!fsnId || !currentEmployee) return;
    
    setLoading(true);
    try {
      // Fetch FSN main data
      const fsnResponse = await fetch(`/api/fsn/technical/edit/${fsnId}`);
      console.log('Fetching FSN data for ID:', fsnId);
      if (!fsnResponse.ok) {
        throw new Error(`Failed to fetch FSN: ${fsnResponse.status}`);
      }
      
      const fsnResult = await fsnResponse.json();
      
      // Format dates for input fields
      const formatDateForInput = (dateString: string) => {
        if (!dateString) return '';
        try {
          return new Date(dateString).toISOString().split('T')[0];
        } catch {
          return '';
        }
      };
      
      const resolvedBranchId =
        fsnResult.fsn_branch_id ??
        fsnResult.branch_id ??
        null;

      setFsnData({
        fsn_id: fsnResult.fsn_id,
        enquiry_number: fsnResult.enquiry_id?.toString() || '',
        fsn_enquiry_date: formatDateForInput(fsnResult.enquiry_date),
        fsn_num: fsnResult.fsn_num || '',
        fsn_date: formatDateForInput(fsnResult.fsn_date),
        fsn_organization_name: fsnResult.fsn_organization_name || '',
        fsn_contact_name: fsnResult.fsn_contact_name || '',
        fsn_target_date: formatDateForInput(fsnResult.fsn_target_date),
        fsn_required_delivery_schedules: fsnResult.fsn_required_delivery_schedules || '',
        fsn_test_procedures: fsnResult.fsn_test_procedures || '',
        fsn_status: fsnResult.fsn_status || 'draft',
        fsn_flag_status: fsnResult.fsn_flag_status || 0,
        fsn_branch_id: resolvedBranchId ?? undefined,
        fsn_branch_name: fsnResult.branch_name || '',
      });
      console.log('Fetched FSN data:', fsnResult);
      
      // Fetch FSN products with attachments
      const productParams = new URLSearchParams();
      const designation = currentEmployee.employee_designation?.toLowerCase() || '';
      const isManager = designation.includes('manager') || designation.includes('hod');

      if (!isManager && currentEmployee.employee_id) {
        productParams.append('employeeId', currentEmployee.employee_id.toString());
      }
      if (currentEmployee.department_id) {
        productParams.append('departmentId', currentEmployee.department_id.toString());
      }

      const productQueryString = productParams.toString();
      const productsResponse = await fetch(`/api/fsn/technical/edit/${fsnResult.fsn_id}/products${productQueryString ? `?${productQueryString}` : ''}`);
      console.log('Fetching products for FSN ID:', fsnResult.fsn_id);
      if (!productsResponse.ok) {
        throw new Error(`Failed to fetch products: ${productsResponse.status}`);
      }
      
      const productsData = await productsResponse.json();
      console.log('Fetched products data:', productsData);

      // Transform products for display and fetch attachments for each
      const displayProducts = Array.isArray(productsData) ? await Promise.all(
        productsData.map(async (product: any) => {
          try {
            const attachmentResponse = await fetch(`/api/fsn/technical/edit/${fsnResult.fsn_id}/products/${product.fsn_product_id}`);
            const productWithAttachments = attachmentResponse.ok ? await attachmentResponse.json() : product;
            
            return {
              ...product,
              fsn_product_bom_cost: product.fsn_product_bom_cost || 0,
              fsn_product_feasibility: product.fsn_product_feasibility || '',
              fsn_product_comments: product.fsn_product_comments || '',
              customer_description: product.customer_description || '', // Add customer description
              fsn_status: product.fsn_status || 'draft',
              fsn_department_id: product.fsn_department_id ?? null,
              fsn_product_assign_to: product.fsn_product_assign_to ?? null,
              attachments: productWithAttachments.attachments || [],
              hasChanges: false
            };
          } catch (error) {
            console.error(`Error fetching attachments for product ${product.fsn_product_id}:`, error);
            return {
              ...product,
              fsn_product_bom_cost: product.fsn_product_bom_cost || 0,
              fsn_product_feasibility: product.fsn_product_feasibility || '',
              fsn_product_comments: product.fsn_product_comments || '',
              customer_description: product.customer_description || '',
              fsn_status: product.fsn_status || 'draft',
              fsn_department_id: product.fsn_department_id ?? null,
              fsn_product_assign_to: product.fsn_product_assign_to ?? null,
              attachments: [],
              hasChanges: false
            };
          }
        })
      ) : [];
      
      setProducts(displayProducts);
      setOriginalProducts(displayProducts);

      // Fetch attachments if enquiry_id is available
      if (fsnResult.enquiry_id) {
        await fetchAttachments(fsnResult.enquiry_id.toString());
      }
      
    } catch (error) {
      console.error('Error fetching FSN data:', error);
      alert('Failed to load FSN data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof FSNData, value: string) => {
    setFsnData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Update the handleEditProduct function to normalize attachment structure
  const handleEditProduct = (product: Product) => {
    // Normalize attachments to have consistent structure
    const normalizedAttachments = (product.attachments || []).map(attachment => {
      if ('fsn_attachment_id' in attachment) {
        return {
          name: attachment.name || (attachment as any).fsn_attachment_file_name,
          size: attachment.size || (attachment as any).fsn_attachment_file_size,
          type: attachment.type || (attachment as any).fsn_attachment_file_type,
          url: attachment.url || (attachment as any).fsn_attachment_file_url,
          fsn_attachment_id: (attachment as any).fsn_attachment_id,
        };
      }
      return attachment;
    });

    setEditingProduct({ 
      ...product, 
      attachments: normalizedAttachments,
      fsn_technical_comments: (fsnData as any).fsn_technical_comments || product.fsn_technical_comments || ''
    });
    setIsEditModalOpen(true);
  };

  // Update the handleSaveProductEdit function - only updates local state, doesn't save to database
  const handleSaveProductEdit = () => {
    if (!editingProduct) return;
    
    // Validate required fields
    if (
      editingProduct.fsn_product_bom_cost === null ||
      editingProduct.fsn_product_bom_cost === undefined ||
      Number.isNaN(editingProduct.fsn_product_bom_cost) ||
      editingProduct.fsn_product_bom_cost <= 0
    ) {
      alert('Please enter a valid BOM cost before saving.');
      return;
    }

    if (!editingProduct.fsn_product_feasibility) {
      alert('Please select feasibility before saving.');
      return;
    }

    if (!editingProduct.fsn_technical_comments?.trim()) {
      alert('Please enter technical comments before saving.');
      return;
    }

    // Update products state with the edited product and mark as having changes
    setProducts(prev => prev.map(p => 
      p.fsn_product_id === editingProduct.fsn_product_id ? 
      { ...editingProduct, hasChanges: true } : p
    ));
    
    // Update fsnData with technical comments if they were set
    if (editingProduct.fsn_technical_comments !== undefined) {
      setFsnData(prev => ({
        ...prev,
        fsn_technical_comments: editingProduct.fsn_technical_comments || ''
      }));
    }
    
    // Close the modal
    setIsEditModalOpen(false);
    setEditingProduct(null);
  };

  const handleAttachmentUpload = (files: FileList | null) => {
    if (!files || !editingProduct) return;
    
    const fileList = Array.from(files).map(file => ({
      name: file.name,
      size: file.size,
      type: file.type,
      url: URL.createObjectURL(file),
      file: file
    }));
    
    setEditingProduct(prev => prev ? ({
      ...prev,
      attachments: [...(prev.attachments || []), ...fileList],
      hasChanges: true,
    }) : null);
  };

  const removeAttachment = async (index: number) => {
    if (!editingProduct) return;

    const attachmentToRemove = editingProduct.attachments?.[index];
    if (!attachmentToRemove) return;

    if (attachmentToRemove.fsn_attachment_id) {
      try {
        const res = await fetch(
          `/api/fsn/technical/edit/${fsnId}/products/${editingProduct.fsn_product_id}/attachments/${attachmentToRemove.fsn_attachment_id}`,
          {
            method: "DELETE",
          }
        );

        const data = await res.json();

        if (!res.ok) {
          alert(data.error || "Failed to delete attachment");
          return;
        }

        console.log("Attachment deleted from DB:", data.message);
      } catch (error) {
        console.error("Error deleting attachment:", error);
        alert("Something went wrong while deleting attachment");
        return;
      }
    }

    setEditingProduct((prev) =>
      prev
        ? {
            ...prev,
            attachments: (prev.attachments || []).filter((_, i) => i !== index),
            hasChanges: true,
          }
        : null
    );

    if (attachmentToRemove?.url && attachmentToRemove.url.startsWith("blob:")) {
      URL.revokeObjectURL(attachmentToRemove.url);
    }
  };

  const handleSaveFSNClick = () => {
    if (!isFormValid()) {
      let missingFields = [];
      
      if (!fsnData.fsn_num.trim()) missingFields.push('FSN Number');
      if (!fsnData.fsn_date.trim()) missingFields.push('FSN Date');
      if (!fsnData.fsn_organization_name.trim()) missingFields.push('Organization Name');
      if (!fsnData.fsn_contact_name.trim()) missingFields.push('Contact Name');
      if (!fsnData.fsn_target_date.trim()) missingFields.push('FSN Target Date');
      if (products.length === 0) {
        missingFields.push('At least one product');
      } else {
        const incompleteProducts = products.filter(p => 
          !p.fsn_product_feasibility ||
          !p.fsn_technical_comments?.trim() ||
          p.fsn_product_bom_cost === undefined ||
          p.fsn_product_bom_cost === null ||
          p.fsn_product_bom_cost <= 0
        );
        if (incompleteProducts.length > 0) {
          missingFields.push(`Complete product details (feasibility, BOM cost and technical comments) for ${incompleteProducts.length} product(s)`);
        }
      }
      
      if (missingFields.length > 0) {
        alert(`Please fill in the following required fields:\n\n• ${missingFields.join('\n• ')}`);
        return;
      }
    }

    setShowConfirmDialog(true);
  };

  const handleSubmitFSN = async (sendToTechnical: boolean) => {
    try {
      setLoading(true);
      setShowConfirmDialog(false);

      // When submitting for approval, only include products that have been updated/edited
      // Only these products will change from 'feasibility analysis' to 'waiting for Tech Approval'
      const submittedProductIds = sendToTechnical
        ? products
            .filter(product => 
              product.hasChanges && 
              typeof product.fsn_product_id === 'number' &&
              (product.fsn_status === 'feasibility analysis' || 
               product.fsn_status === 'assign employee' ||
               product.fsn_status === 'submitted to technical')
            )
            .map(product => product.fsn_product_id)
        : [];

      // Validate that at least one updated product is ready for submission
      if (sendToTechnical && submittedProductIds.length === 0) {
        setLoading(false);
        const hasChangedProducts = products.some(p => p.hasChanges);
        if (!hasChangedProducts) {
          alert('Please update at least one product before submitting for Technical Approval.');
        } else {
          alert('Updated products must be in "feasibility analysis", "assign employee", or "submitted to technical" status to be submitted for approval.');
        }
        return;
      }

      const fsnPayload = {
        fsn_enquiry_date: fsnData.fsn_enquiry_date,
        fsn_date: fsnData.fsn_date,
        fsn_organization_name: fsnData.fsn_organization_name,
        fsn_contact_name: fsnData.fsn_contact_name,
        fsn_target_date: fsnData.fsn_target_date,
        fsn_required_delivery_schedules: fsnData.fsn_required_delivery_schedules,
        fsn_test_procedures: fsnData.fsn_test_procedures,
        fsn_branch_id: fsnData.fsn_branch_id,  
        send_to_technical: sendToTechnical,
        submitted_product_ids: submittedProductIds
      };

      const fsnResponse = await fetch(`/api/fsn/technical/edit/${fsnData.fsn_id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(fsnPayload),
      });

      if (!fsnResponse.ok) {
        const error = await fsnResponse.json();
        throw new Error(error.error || 'Failed to update FSN');
      }

      // Save all products with changes to database
      const productUpdatePromises = products
        .filter(product => product.hasChanges)
        .map(async (product) => {
          // Check if product has file attachments that need FormData
          const newFiles = (product.attachments || []).filter(att => att.file);
          
          if (newFiles.length > 0) {
            // Use FormData for products with file attachments
            const formData = new FormData();
            formData.append('fsn_product_qty', product.fsn_product_qty.toString());
            formData.append('fsn_product_feasibility', product.fsn_product_feasibility);
            formData.append('fsn_product_bom_cost', product.fsn_product_bom_cost.toString());
            formData.append('fsn_product_comments', product.fsn_product_comments);
            formData.append('fsn_technical_comments', product.fsn_technical_comments || '');
            
            newFiles.forEach(attachment => {
              if (attachment.file) {
                formData.append('attachments', attachment.file);
              }
            });
            
            const response = await fetch(`/api/fsn/technical/edit/${fsnData.fsn_id}/products/${product.fsn_product_id}`, {
              method: 'PUT',
              body: formData,
            });

            if (!response.ok) {
              const error = await response.json();
              throw new Error(`Failed to update product ${product.product_name}: ${error.error}`);
            }

            return response.json();
          } else {
            // Use JSON for products without file attachments
            const response = await fetch(`/api/fsn/technical/edit/${fsnData.fsn_id}/products/${product.fsn_product_id}`, {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                fsn_product_qty: product.fsn_product_qty,
                fsn_product_feasibility: product.fsn_product_feasibility,
                fsn_product_bom_cost: product.fsn_product_bom_cost,
                fsn_product_comments: product.fsn_product_comments,
                fsn_technical_comments: product.fsn_technical_comments || '',
                attachments: product.attachments || []
              }),
            });

            if (!response.ok) {
              const error = await response.json();
              throw new Error(`Failed to update product ${product.product_name}: ${error.error}`);
            }

            return response.json();
          }
        });

      await Promise.all(productUpdatePromises);

      const message = sendToTechnical 
        ? 'FSN and products submitted for Technical Approval successfully!'
        : 'FSN and products updated successfully!';
      
      toast.success(message);
      
      if (sendToTechnical) {
        // Redirect to tech FSN approval page after submitting for approval
        router.push('/fsn/technical/list');
      } else {
        // Redirect to technical list when saving as draft
        router.push('/fsn/technical/list');
      }

    } catch (error) {
      console.error('FSN update failed:', error);
      alert(`Failed to update FSN: ${typeof error === 'object' && error !== null && 'message' in error ? (error as any).message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const getFeasibilityColor = (feasibility: string) => {
    const option = feasibilityOptions.find(opt => opt.value === feasibility);
    return option ? option.color : 'bg-gray-500';
  };

  const getFeasibilityLabel = (feasibility: string) => {
    const option = feasibilityOptions.find(opt => opt.value === feasibility);
    return option ? option.label : 'Not Set';
  };

  if (!mounted || sessionLoading || loading) {
    return (
      <div className="container text-sm">
        <h1 className="text-xl font-semibold text-gray-900 mb-2">Edit Feasibility Study Note (FSN)</h1>
        <div className="flex justify-center py-8">
          <div className="text-gray-500">Loading...</div>
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="container text-sm">
        <div className="mx-auto max-w-md rounded-lg border border-red-200 bg-red-50 p-8 text-center">
          <h1 className="text-xl font-semibold text-red-700 mb-3">Access Restricted</h1>
          <p className="text-sm text-red-600 mb-6">
            Your session is not available. Please sign in again to continue.
          </p>
          <button
            onClick={() => router.push('/login')}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  // Check if user is from Marketing department (department_id = 3)
  if (employee.department_id === 3) {
    return (
      <div className="container text-sm">
        <div className="mx-auto max-w-md rounded-lg border border-red-200 bg-red-50 p-8 text-center">
          <h1 className="text-xl font-semibold text-red-700 mb-3">Access Denied</h1>
          <p className="text-sm text-red-600 mb-6">
            You do not have permission to access the FSN Technical Edit page. This page is restricted to authorized departments only.
          </p>
          <button
            onClick={() => router.push('/fsn/list')}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Go to FSN List
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container text-sm pb-8">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">Edit Feasibility Study Note (FSN)</h1>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 mb-4">
        <nav className="flex space-x-4" aria-label="Tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors
                ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }
              `}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="space-y-4">
        {activeTab === 'basic' && (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">FSN Number</label>
            <input
              value={fsnData.fsn_num}
              readOnly
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Enquiry Date
            </label>
            <input
              type="text"
              value={fsnData.fsn_enquiry_date ? formatDateToCustomFormat(fsnData.fsn_enquiry_date) : ''}
              readOnly
              disabled
              className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 text-gray-500 cursor-not-allowed text-sm"
              placeholder="dd-month-yy"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              FSN Date <span className="text-red-500">*</span>
            </label>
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
                    setFsnData(prev => ({
                      ...prev,
                      fsn_date: parsedDate
                    }));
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
                placeholder="dd-month-yy"
                className="w-full border border-gray-300 rounded-md px-2 py-1 pr-8 min-w-0 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <input
                type="date"
                ref={fsnDatePickerRef}
                value={fsnData.fsn_date && /^\d{4}-\d{2}-\d{2}$/.test(fsnData.fsn_date) 
                  ? fsnData.fsn_date 
                  : ''}
                onChange={(e) => {
                  const selectedDate = e.target.value;
                  if (selectedDate) {
                    setFsnData(prev => ({
                      ...prev,
                      fsn_date: selectedDate
                    }));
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
                className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 focus:outline-none cursor-pointer"
                title="Open calendar"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Organization Name <span className="text-red-500">*</span>
            </label>
            <input
              value={fsnData.fsn_organization_name} readOnly
              onChange={(e) => handleInputChange('fsn_organization_name', e.target.value)}
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Contact Name <span className="text-red-500">*</span>
            </label>
            <input
              value={fsnData.fsn_contact_name} readOnly
              onChange={(e) => handleInputChange('fsn_contact_name', e.target.value)}
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              FSN Target Date <span className="text-red-500">*</span>
            </label>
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
                    setFsnData(prev => ({
                      ...prev,
                      fsn_target_date: parsedDate
                    }));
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
                placeholder="dd-month-yy"
                className="w-full border border-gray-300 rounded-md px-2 py-1 pr-8 min-w-0 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <input
                type="date"
                ref={fsnTargetDatePickerRef}
                value={fsnData.fsn_target_date && /^\d{4}-\d{2}-\d{2}$/.test(fsnData.fsn_target_date) 
                  ? fsnData.fsn_target_date 
                  : ''}
                onChange={(e) => {
                  const selectedDate = e.target.value;
                  if (selectedDate) {
                    setFsnData(prev => ({
                      ...prev,
                      fsn_target_date: selectedDate
                    }));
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
                className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 focus:outline-none cursor-pointer"
                title="Open calendar"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Required Delivery Schedules
            </label>
            <textarea
              value={fsnData.fsn_required_delivery_schedules}
              onChange={(e) => handleInputChange('fsn_required_delivery_schedules', e.target.value)}
              rows={2}
              placeholder="Enter delivery schedule requirements..."
              className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Test Procedures
            </label>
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
          </div>
        )}

        {activeTab === 'products' && (
          <div>
            <div className="mb-4">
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
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">
                      Feasibility <span className="text-red-500">*</span>
                    </th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">BOM Cost</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {products.map((product) => (
                    <tr key={product.fsn_product_id} className={product.hasChanges ? 'bg-yellow-50' : ''}>
                      <td className="px-2 py-1 whitespace-nowrap font-medium text-gray-900">
                        {product.product_name}
                        {product.hasChanges && <span className="ml-1 text-xs text-orange-600">●</span>}
                      </td>
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">{product.product_type}</td>
                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">{product.fsn_product_qty}</td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] text-white ${getFeasibilityColor(product.fsn_product_feasibility)}`}
                        >
                          {getFeasibilityLabel(product.fsn_product_feasibility)}
                        </span>
                      </td>

                      <td className="px-2 py-1 whitespace-nowrap text-gray-500">
                        {product.fsn_product_bom_cost > 0 ? `₹${product.fsn_product_bom_cost.toLocaleString()}` : '-'}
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
                        No products found for this FSN
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
            </div>
          </div>
        )}

        {activeTab === 'attachments' && (
          <div>
            {/* Enquiry Attachments Section */}
            <div className="mb-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-base font-semibold text-gray-900 flex items-center">
                  <Paperclip className="h-4 w-4 mr-2" />
                  Enquiry Attachments
                </h3>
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
            </div>

            {/* FSN Attachments Section */}
            <div className="mb-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-base font-semibold text-gray-900 flex items-center">
                  <Paperclip className="h-4 w-4 mr-2" />
                  FSN Attachments
                </h3>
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
                          {/* <th className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">File Type</th>
                          <th className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Size</th>
                          <th className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Uploaded On</th>
                          <th className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Actions</th> */}
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {fsnAttachments.map((attachment) => (
                          <tr key={attachment.fsn_attachment_id}>
                            <td className="px-3 py-2 whitespace-nowrap font-medium text-gray-900">
                              {attachment.fsn_attachment_file_name}
                            </td>
                            {/* <td className="px-3 py-2 whitespace-nowrap text-gray-500">
                              {attachment.fsn_attachment_file_type}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-gray-500">
                              {formatFileSize(attachment.fsn_attachment_file_size)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-gray-500">
                              {formatDate(attachment.fsn_attachment_uploaded_at)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <button
                                onClick={() => {
                                  if (attachment.fsn_attachment_file_url) {
                                    window.open(attachment.fsn_attachment_file_url, '_blank');
                                  } else {
                                    window.open(`/api/attachments/fsn/${attachment.fsn_attachment_id}`, '_blank');
                                  }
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
                        {fsnAttachments.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-3 py-4 text-center text-gray-500">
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

        {/* Action Buttons - Always visible */}
        <div className="flex justify-center gap-2 pt-6 pb-6 mb-6 border-t border-gray-200">
          <button
            type="button"
            onClick={handleSaveFSNClick}
            disabled={loading || !isFormValid()}
            className={`px-4 py-2 rounded transition text-sm font-medium ${
              loading || !isFormValid()
                ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {loading ? 'Updating...' : 'Update FSN'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/fsn/list/';
              }
            }}
            className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 transition text-sm font-medium"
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
                Update FSN Status
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Choose "Submit for Tech Approval" or "Save Draft" to keep in Technical.
                {/* {products.some(p => p.hasChanges) && (
                  <span className="block mt-2 text-orange-600">
                    Only updated products will be submitted and their status will change to "waiting for Tech Approval".
                  </span>
                )} */}
              </p>
              <div className="flex justify-center gap-4">
                <button
                  onClick={() => handleSubmitFSN(true)}
                  disabled={loading}
                  className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Submitting...' : 'Submit'}
                </button>
                <button
                  onClick={() => handleSubmitFSN(false)}
                  disabled={loading}
                  className="bg-gray-600 text-white px-6 py-2 rounded-md hover:bg-gray-700 transition text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Saving...' : 'Save Draft'}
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

      {/* Edit Product Modal */}
      {isEditModalOpen && editingProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-3 w-full max-w-md m-4 max-h-[65vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-sm font-semibold">Edit Product Details</h2>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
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
                  <label className="block font-medium mb-1">Product Type</label>
                  <input
                    type="text"
                    value={editingProduct?.product_type || ''}
                    readOnly
                    className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Customer Description and Product Quantity in same row */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium mb-1 text-xs">Customer Description</label>
                  <textarea
                    value={editingProduct?.customer_description || ''}
                    readOnly
                    rows={2}
                    className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed text-gray-600 text-xs"
                    placeholder="No customer description available"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Product Quantity</label>
                  <input
                    type="number"
                    value={editingProduct.fsn_product_qty}
                    readOnly
                    className="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 text-gray-600 cursor-default"
                  />
                </div>
              </div>

              {/* BOM Cost and Feasibility in same row */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium mb-1">
                    BOM Cost (₹) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={editingProduct.fsn_product_bom_cost}
                    onChange={(e) => {
                      const { value } = e.target;
                      setEditingProduct(prev =>
                        prev
                          ? {
                              ...prev,
                              fsn_product_bom_cost: Number(value),
                              hasChanges: true,
                            }
                          : null
                      );
                    }}
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Feasibility <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={editingProduct.fsn_product_feasibility}
                    onChange={(e) =>
                      setEditingProduct(prev =>
                        prev
                          ? {
                              ...prev,
                              fsn_product_feasibility: e.target.value as any,
                              hasChanges: true,
                            }
                          : null
                      )
                    }
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">Select Feasibility</option>
                    {feasibilityOptions.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Comments and Technical Comments in same row */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium mb-1">
                    Comments
                  </label>
                  <textarea
                    value={editingProduct.fsn_product_comments} readOnly
                    onChange={(e) =>
                      setEditingProduct((prev) =>
                        prev
                          ? {
                              ...prev,
                              fsn_product_comments: e.target.value,
                              hasChanges: true,
                            }
                          : null
                      )
                    }
                    rows={2}
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1 text-xs">
                    Technical Comments <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={editingProduct.fsn_technical_comments || ''}
                    onChange={(e) =>
                      setEditingProduct((prev) =>
                        prev
                          ? {
                              ...prev,
                              fsn_technical_comments: e.target.value,
                              hasChanges: true,
                            }
                          : null
                      )
                    }
                    rows={2}
                    className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
                    placeholder="Enter technical comments..."
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Attachments</label>
                <div className="space-y-2">
                  <input
                    type="file"
                    multiple
                    onChange={(e) => handleAttachmentUpload(e.target.files)}
                    className="w-full px-2 py-1 border border-gray-300 rounded-md cursor-pointer"
                  />
                  {editingProduct.attachments?.length > 0 && (
                    <div className="space-y-1">
                      {editingProduct.attachments.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between bg-gray-50 p-2 rounded"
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

              <div className="flex justify-center gap-2 pt-3">
                <button
                  type="button"
                  onClick={handleSaveProductEdit}
                  disabled={
                    !editingProduct?.fsn_technical_comments?.trim() ||
                    !editingProduct?.fsn_product_feasibility ||
                    editingProduct?.fsn_product_bom_cost === null ||
                    editingProduct?.fsn_product_bom_cost === undefined ||
                    editingProduct?.fsn_product_bom_cost <= 0
                  }
                  className={`px-6 py-2 rounded transition text-sm font-medium ${
                    !editingProduct?.fsn_technical_comments?.trim() ||
                    !editingProduct?.fsn_product_feasibility ||
                    editingProduct?.fsn_product_bom_cost === null ||
                    editingProduct?.fsn_product_bom_cost === undefined ||
                    editingProduct?.fsn_product_bom_cost <= 0
                      ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {loading ? 'Updating...' : 'Update Product'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="bg-red-500 text-white px-6 py-2 rounded hover:bg-red-600 transition text-sm font-medium"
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