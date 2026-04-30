//app/enquiry/add/page.tsx
'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { Trash2, Calendar } from "lucide-react";
import { useEmployeeSession } from '../../hooks/useEmployeeSession';

type Employee = {
  employee_id: number;
  employee_first_name: string;
  employee_last_name: string;
};

type Customer = {
  customer_id: number;
  customer_name: string;
  customer_short_name: string | null;
  customer_contact_person: string | null;
};

type Product = {
  product_id: number;          
  product_name: string;
  customer_description: string;
  product_code: string;        
  product_type: string;        
  product_model_number: string;
  product_uom: string;        
};

type Organization = {
  organization_id: number;
  organization_company_name: string;
  branch_id: number | null;
  branch_short_name: string | null;
};

type EnquiryProduct = {
  id: string;
  product_id: number;          
  product_name: string;
  customer_description: string;
  product_code: string;
  product_type: string;
  product_model_number: string;
  product_uom: string;
  enquiry_product_quantity: number;  
  enquiry_product_price: number;    
};

type FormDataType = {
  opportunityName: string;
  customerId: string;
  customerName: string; // ✅ ADD THIS
  contactName: string;
  type: string;
  leadSource: string;
  assignedTo: string;
  campaignSource: string;
  weightedRevenue: string;
  organizationId: string;
  organizationName: string;
  amount: string;
  expectedCloseDate: string;
  nextStep: string;
  salesStage: string;
  probability: string;
  description: string;
  attachments: File[];
  comment: string;
  branchId: string;
  technicalDemoRequired: boolean;
  securityDepositRequired: boolean;
  securityDepositAmount: string;
  tenderFeeRequired: boolean;
  tenderFeeAmount: string;
};


// Helper function to format date from YYYY-MM-DD to dd-month-yy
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
    const year = date.getFullYear().toString().slice(-2); // Last 2 digits
    
    return `${day}-${month}-${year}`;
  } catch {
    return dateString;
  }
};

// Helper function to parse dd-month-yy format to YYYY-MM-DD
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
    
    const monthIndex = monthNames.findIndex(
      m => m.toLowerCase() === monthName.toLowerCase()
    );
    
    if (monthIndex === -1) return null;
    
    const date = new Date(year, monthIndex, day);
    if (isNaN(date.getTime())) return null;
    
    // Validate the date is correct (handles invalid dates like Feb 30)
    if (date.getDate() !== day || date.getMonth() !== monthIndex || date.getFullYear() !== year) {
      return null;
    }
    
    // Format as YYYY-MM-DD
    const formattedMonth = (monthIndex + 1).toString().padStart(2, '0');
    const formattedDay = day.toString().padStart(2, '0');
    
    return `${year}-${formattedMonth}-${formattedDay}`;
  } catch {
    return null;
  }
};

const InlineField = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-center gap-2 flex-1 min-w-0">
    <label className="whitespace-nowrap w-40 font-medium">{label}:</label>
    <div className="flex-grow min-w-0">{children}</div>
  </div>
);

const ProductModal = ({
  isOpen,
  onClose,
  onSave,
  products,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: EnquiryProduct) => void;
  products: Product[];
}) => {
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState(0);
  const [price, setPrice] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [customerDescription, setCustomerDescription] = useState("");
 

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    const product = products.find(p => p.product_id === parseInt(productId, 10));
    setSelectedProduct(product || null);
  };

  const handleSave = () => {
    if (!selectedProduct || quantity <= 0 || price <= 0) {
      alert('Please fill in all required fields with valid values');
      return;
    }

    const enquiryProduct: EnquiryProduct = {
      id: Date.now().toString(),
      product_id: selectedProduct.product_id,    
      customer_description: customerDescription,
      product_name: selectedProduct.product_name,          
      product_code: selectedProduct.product_code,          
      product_type: selectedProduct.product_type,          
      product_model_number: selectedProduct.product_model_number,
      product_uom: selectedProduct.product_uom,            
      enquiry_product_quantity: quantity,                  
      enquiry_product_price: price,                        
    };

    onSave(enquiryProduct);
    handleClose();
  };

  const handleClose = () => {
    setSelectedProductId('');
    setQuantity(0);
    setPrice(0);
    setSelectedProduct(null);
    setCustomerDescription('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-4 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Add Product</h2>
          <button
            onClick={handleClose}
            className="text-gray-500 hover:text-gray-700 text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block font-medium mb-1 text-sm">Product Name*</label>
            <select
              value={selectedProductId}
              onChange={(e) => handleProductSelect(e.target.value)}
              className="w-full border border-gray-300 rounded-md p-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            >
              <option value="">-- Select Product --</option>
              {products
                .filter(product => product && product.product_id != null)
                .map((product) => (
                  <option key={product.product_id} value={product.product_id.toString()}>
                    {product.product_name || 'Unnamed Product'}  
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block font-medium mb-1 text-sm">Customer Description</label>
            <textarea
              placeholder="Enter customer description"
              value={customerDescription}
              onChange={(e) => setCustomerDescription(e.target.value)}
              className="border px-2 py-1 rounded w-full h-15 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1 text-sm">Code</label>
              <input
                type="text"
                value={selectedProduct?.product_code || ''}
                className="w-full border border-gray-300 rounded-md p-2 bg-gray-100 text-sm"
                disabled
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-sm">Type</label>
              <input
                type="text"
                value={selectedProduct?.product_type || ''}
                className="w-full border border-gray-300 rounded-md p-2 bg-gray-100 text-sm"
                disabled
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-sm">Model</label>
              <input
                type="text"
                value={selectedProduct?.product_model_number || ''}
                className="w-full border border-gray-300 rounded-md p-2 bg-gray-100 text-sm"
                disabled
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-sm">UOM</label>
              <input
                type="text"
                value={selectedProduct?.product_uom || ''}
                className="w-full border border-gray-300 rounded-md p-2 bg-gray-100 text-sm"
                disabled
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-sm">Quantity*</label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || val === '-') {
                    setQuantity(0);
                  } else {
                    const numVal = parseFloat(val);
                    setQuantity(isNaN(numVal) ? 0 : numVal);
                  }
                }}
                className="w-full border border-gray-300 rounded-md p-2 text-sm"
                min="0"
                step="0.01"
                required
                placeholder="Quantity"
              />
            </div>
            <div>
              <label className="block font-medium mb-1 text-sm">Price*</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                className="w-full border border-gray-300 rounded-md p-2 text-sm"
                min="0"
                step="0.001"
                required
                placeholder="Unit Price"
              />
            </div>
          </div>

          {quantity > 0 && price > 0 && (
            <div className="mt-2 text-sm text-blue-700 bg-blue-50 rounded p-2">
              Total: Rs {(quantity * price).toFixed(2)}
            </div>
          )}
        </div>

        <div className="flex gap-1 justify-end mt-4 pt-3">
          <button
            type="button"
            onClick={handleClose}
            className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-1.5 rounded text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!selectedProduct || quantity <= 0 || price <= 0}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-1.5 rounded text-sm"
          >
            Add Product
          </button>
        </div>
      </div>
    </div>
  );
};

const LeadForm = () => {
  const { employee, loading: sessionLoading, requireAuth } = useEmployeeSession();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [enquiryProducts, setEnquiryProducts] = useState<EnquiryProduct[]>([]);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const [branches, setBranches] = useState<{ branch_id: number; branch_short_name: string }[]>([]);
  const [activeTab, setActiveTab] = useState('basic');
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const datePickerRef = useRef<HTMLInputElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const tabs = [
    { id: 'basic', label: 'Basic Info', icon: '📋' },
    { id: 'products', label: 'Products', icon: '📦' },
    { id: 'attachments', label: 'Files', icon: '📎' },
    { id: 'comments', label: 'Comments', icon: '💭' }
  ];

  const [formData, setFormData] = useState<FormDataType>({
    opportunityName: '',
    customerId: '',
    customerName: '', // ✅ ADD THIS
    contactName: '',
    type: '',
    leadSource: '',
    assignedTo: '',
    campaignSource: '',
    weightedRevenue: '',
    organizationId: '',
    organizationName: '',
    branchId: '',
    amount: '',
    expectedCloseDate: '',
    nextStep: '',
    salesStage: '',
    probability: '',
    description: '',
    attachments: [],
    comment: '',
    technicalDemoRequired: false,
    securityDepositRequired: false,
    securityDepositAmount: '',
    tenderFeeRequired: false,
    tenderFeeAmount: '',
  });

  // Check if employee has access (HR, Marketing, Top Management, or Associate Director in Application)
  useEffect(() => {
    if (sessionLoading) {
      return;
    }

    if (!employee) {
      router.push('/login');
      return;
    }

    const checkAccess = async () => {
      console.log('🔍 Checking authorization - Employee:', employee.employee_id, 'Employee Number:', employee.employee_number);
      
      // ALWAYS fetch from API to ensure we have the latest employee data including designation
      let departmentId: number | null = null;
      let deptName = '';
      let designation = '';
      
      if (!employee.employee_number) {
        console.error('❌ No employee number available');
        setIsUnauthorized(true);
        setCheckingAccess(false);
        return;
      }

      try {
        const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
        if (!res.ok) {
          console.error('❌ Failed to fetch employee data:', res.status);
          setIsUnauthorized(true);
          setCheckingAccess(false);
          return;
        }

        const data = await res.json();
        departmentId = data.employee?.department_id ? Number(data.employee.department_id) : null;
        deptName = data.employee?.department_name || '';
        designation = data.employee?.employee_designation || '';
        
        console.log('📥 Fetched employee data - Department ID:', departmentId, 'Department Name:', deptName, 'Designation:', designation);

        const normalizedDesignation = designation.toLowerCase().trim();
        const normalizedDeptName = deptName.toLowerCase().trim();

        // FIRST CHECK: Top Management (department_id = 5 or 6) or by name
        const isTopManagement = departmentId === 5 || departmentId === 6 || normalizedDeptName.includes('top management');
        
        if (isTopManagement) {
          console.log('✅ Top Management detected - ALLOWING ACCESS');
          setIsUnauthorized(false);
          setCheckingAccess(false);
          return;
        }

        // SECOND CHECK: HR (department_id = 2)
        if (departmentId === 2) {
          console.log('✅ HR detected - ALLOWING ACCESS');
          setIsUnauthorized(false);
          setCheckingAccess(false);
          return;
        }

        // THIRD CHECK: Marketing (department_id = 3) - all Marketing employees have access
        if (departmentId === 3) {
          console.log('✅ Marketing department detected - ALLOWING ACCESS');
          setIsUnauthorized(false);
          setCheckingAccess(false);
          return;
        }

        // FOURTH CHECK: Branch Head in Marketing (even if department_id is not 3, check by name)
        const isBranchHeadInMarketing = (departmentId === 3 || normalizedDeptName.includes('marketing')) && 
                                       (normalizedDesignation.includes('branch head') || normalizedDesignation === 'branch head');
        
        if (isBranchHeadInMarketing) {
          console.log('✅ Branch Head in Marketing detected - ALLOWING ACCESS');
          setIsUnauthorized(false);
          setCheckingAccess(false);
          return;
        }

        // FIFTH CHECK: Associate Director in Application
        const isAssociateDirector = normalizedDeptName === 'application' && 
                                   normalizedDesignation === 'associate director';
        
        if (isAssociateDirector) {
          console.log('✅ Associate Director in Application detected - ALLOWING ACCESS');
          setIsUnauthorized(false);
          setCheckingAccess(false);
          return;
        }

        // Not authorized
        console.log('❌ Unauthorized - Department ID:', departmentId, 'Department Name:', deptName, 'Designation:', designation);
        setIsUnauthorized(true);
        setCheckingAccess(false);
      } catch (error) {
        console.error('❌ Error fetching employee data:', error);
        setIsUnauthorized(true);
        setCheckingAccess(false);
      }
    };
    
    checkAccess();
  }, [employee, sessionLoading, router, employee?.department_id]);

  useEffect(() => {
    fetch('/api/enquiry/branch_dropdown')
      .then(res => res.json())
      .then(data => setBranches(data.branches || []))
      .catch(err => console.error('Failed to load branches:', err));
  }, []);

  useEffect(() => {
    setMounted(true);
   
    // Only fetch data if authorized (not checking access, not unauthorized, and session is loaded with employee)
    if (checkingAccess || isUnauthorized || sessionLoading || !employee) {
      return;
    }
   
    fetch('/api/enquiry/employee_dropdown')
      .then(res => {
        if (!res.ok) {
          throw new Error(`Failed to fetch employees: ${res.status}`);
        }
        return res.json();
      })
      .then((data: Employee[]) => {
        console.log('Employees loaded:', data.length, data);
        if (Array.isArray(data)) {
          setEmployees(data);
        } else {
          console.error('Invalid employee data format:', data);
          setEmployees([]);
        }
      })
      .catch(err => {
        console.error('Failed to load employees:', err);
        setEmployees([]);
      });

    fetch('/api/enquiry/customer_dropdown')
      .then(res => {
        if (!res.ok) {
          throw new Error(`Failed to fetch customers: ${res.status}`);
        }
        return res.json();
      })
      .then((data: Customer[]) => {
        console.log('Customers loaded:', data.length, data);
        if (Array.isArray(data)) {
          setCustomers(data);
        } else {
          console.error('Invalid customer data format:', data);
          setCustomers([]);
        }
      })
      .catch(err => {
        console.error('Failed to load customers:', err);
        setCustomers([]);
      });

    fetch('/api/enquiry/organization_dropdown')
      .then(res => {
        if (!res.ok) {
          throw new Error(`Failed to fetch organizations: ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (data?.success && Array.isArray(data.organizations)) {
          setOrganizations(data.organizations as Organization[]);
        } else if (Array.isArray(data)) {
          setOrganizations(data as Organization[]);
        } else {
          console.error('Invalid organization data format:', data);
          setOrganizations([]);
        }
      })
      .catch(err => {
        console.error('Failed to load organizations:', err);
        setOrganizations([]);
      });

    fetch('/api/enquiry/product_dropdown')
      .then(res => res.json())
      .then((data: Product[]) => setProducts(data))
      .catch(err => console.error('Failed to load products:', err));
  }, [checkingAccess, isUnauthorized, sessionLoading, employee]);

  const handleCustomerChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const customerId = e.target.value;
    const selectedCustomer = customers.find(c => c.customer_id === parseInt(customerId));
   
    setFormData({
      ...formData,
      customerId: customerId,
      customerName: selectedCustomer?.customer_name || '', // ✅ ADD THIS
      contactName: selectedCustomer?.customer_contact_person || '',
    });
  };

  const handleOrganizationChange = (organizationId: string) => {
    if (!organizationId) {
      setFormData(prev => ({
        ...prev,
        organizationId: '',
        organizationName: '',
        branchId: '',
      }));
      return;
    }

    const selectedOrg = organizations.find(
      org => org.organization_id.toString() === organizationId
    );

    setFormData(prev => ({
      ...prev,
      organizationId,
      organizationName: selectedOrg?.organization_company_name || '',
      branchId: selectedOrg?.branch_id ? selectedOrg.branch_id.toString() : '',
    }));
  };

  const renderBreadcrumb = () => {
    if (!mounted) return null;
   
    return (
      <div className="text-sm">
        <Link
          href="/enquiry/list"
          className="text-blue-600 hover:underline"
        >
          All
        </Link>
        <span className="mx-2 text-gray-500">→</span>
        <Link
          href="/enquiry/add"
          className="text-blue-600 hover:underline"
        >
          Add
        </Link>
      </div>
    );
  };

  // Sales stage to probability mapping
  const salesStageProbabilityMap: Record<string, string> = {
    'Prospecting': '20',
    'Qualification': '30',
    'Needs Analysis': '40',
    'Proposal': '50',
    'Revised Quote': '60',
    'Sales Order': '70',
    'Invoice': '80',
    'Payment Due': '90',
    'Closed Won': '100',
    'Closed Lost': '0',
    'Order Expected':'75',
    'Order Received':'85',
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
   
    // Handle checkbox inputs differently
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData({ ...formData, [name]: checked });
    } else {
      // Auto-fill probability when sales stage changes
      if (name === 'salesStage' && value) {
        const probability = salesStageProbabilityMap[value] || '';
        setFormData({ ...formData, [name]: value, probability });
      } else {
        setFormData({ ...formData, [name]: value });
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFormData({ ...formData, attachments: Array.from(e.target.files) });
    }
  };

  const handleAddProduct = (product: EnquiryProduct) => {
    setEnquiryProducts([...enquiryProducts, product]);
  };

  const handleProductChange = (
    index: number,
    field: 'enquiry_product_quantity' | 'enquiry_product_price',
    value: number
  ) => {
    const updatedProducts = [...enquiryProducts];
    updatedProducts[index] = {
      ...updatedProducts[index],
      [field]: value,
    };
    setEnquiryProducts(updatedProducts);
  };

  const handleRemoveProduct = (id: string) => {
    setEnquiryProducts(enquiryProducts.filter(p => p.id !== id));
  };

  const renderBasicInfo = () => (
    <div className="space-y-4">
      {/* Row 1 */}
      <div className="flex gap-4">
        <InlineField label="Enquiry Name">
          <input
            type="text"
            name="opportunityName"
            value={formData.opportunityName}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          />
        </InlineField>

        <InlineField label="Customer">
          <select
            name="customerId"
            value={formData.customerId}
            onChange={handleCustomerChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          >
            <option value="">-- Select Customer --</option>
            {customers.map((customer) => (
              <option key={customer.customer_id} value={customer.customer_id}>
                {customer.customer_name}
                {customer.customer_short_name ? ` (${customer.customer_short_name})` : ''}
              </option>
            ))}
          </select>
        </InlineField>
      </div>

      {/* Row 2 */}
      <div className="flex gap-4">
        <InlineField label="Contact Name">
          <input
            type="text"
            name="contactName"
            value={formData.contactName}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm bg-gray-50"
            required
            readOnly
          />
        </InlineField>

        <InlineField label="Type">
          <select
            name="type"
            value={formData.type}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          >
            <option value="">-- Select Type --</option>
            <option value="New Business">New Business</option>
            <option value="Existing Business">Existing Business</option>
          </select>
        </InlineField>
      </div>

      {/* Row 3 */}
      <div className="flex gap-4">
        <InlineField label="Lead Source">
          <select
            name="leadSource"
            value={formData.leadSource}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          >
            <option value="">-- Select Source --</option>
            <option value="Cold Call">Cold Call</option>
            <option value="Existing Customer">Existing Customer</option>
            <option value="Self Generated">Self Generated</option>
            <option value="Employee">Employee</option>
            <option value="Partner">Partner</option>
            <option value="Public Relations">Public Relations</option>
            <option value="Direct Mail">Direct Mail</option>
            <option value="Conference">Conference</option>
            <option value="Trade Show">Trade Show</option>
            <option value="Web Site">Web Site</option>
            <option value="Word Of Mouth">Word Of Mouth</option>
            <option value="Other">Other</option>
          </select>
        </InlineField>

        <InlineField label="Assigned To">
          <select
            name="assignedTo"
            value={formData.assignedTo}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          >
            <option value="">-- Select Employee --</option>
            {[...employees].sort((a, b) => {
              // Put the logged-in employee first
              if (employee) {
                if (a.employee_id === employee.employee_id) return -1;
                if (b.employee_id === employee.employee_id) return 1;
              }
              // Otherwise maintain alphabetical order
              const nameA = `${a.employee_first_name} ${a.employee_last_name}`;
              const nameB = `${b.employee_first_name} ${b.employee_last_name}`;
              return nameA.localeCompare(nameB);
            }).map((emp: Employee) => (
              <option key={emp.employee_id} value={emp.employee_id}>
                {employee && emp.employee_id === employee.employee_id
                  ? 'Myself'
                  : `${emp.employee_first_name} ${emp.employee_last_name}`}
              </option>
            ))}
          </select>
        </InlineField>
      </div>

      {/* Row 4 */}
      <div className="flex gap-4">
        <InlineField label="Campaign Source">
          <input
            type="text"
            name="campaignSource"
            value={formData.campaignSource}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          />
        </InlineField>

        <InlineField label="Weighted Revenue">
          <input
            type="number"
            name="weightedRevenue"
            value={formData.weightedRevenue}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          />
        </InlineField>
      </div>

      {/* Row 5 */}
      <div className="flex gap-4">
        <InlineField label="Company Name">
          <select
            name="organizationId"
            value={formData.organizationId}
            onChange={(e) => handleOrganizationChange(e.target.value)}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          >
            <option value="">-- Select Organization --</option>
            {organizations.map((organization) => (
              <option
                key={organization.organization_id}
                value={organization.organization_id.toString()}
              >
                {organization.organization_company_name}
                {organization.branch_short_name ? ` (${organization.branch_short_name})` : ''}
              </option>
            ))}
          </select>
        </InlineField>

        <InlineField label="Amount">
          <input
            type="number"
            name="amount"
            value={formData.amount}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          />
        </InlineField>
      </div>

      {/* Row 6 */}
      <div className="flex gap-4">
        <InlineField label="Expected Close Date">
          <div className="relative flex items-center">
            <input
              type="text"
              name="expectedCloseDate"
              ref={dateInputRef}
              value={formData.expectedCloseDate ? formatDateToCustomFormat(formData.expectedCloseDate) : ''}
              onChange={(e) => {
                const inputValue = e.target.value;
                // Allow typing freely
                setFormData(prev => ({
                  ...prev,
                  expectedCloseDate: inputValue
                }));
              }}
              onBlur={(e) => {
                const inputValue = e.target.value.trim();
                if (!inputValue) {
                  setFormData(prev => ({
                    ...prev,
                    expectedCloseDate: ''
                  }));
                  return;
                }
                
                // Try to parse the custom format
                const parsedDate = parseCustomDateFormat(inputValue);
                if (parsedDate) {
                  setFormData(prev => ({
                    ...prev,
                    expectedCloseDate: parsedDate
                  }));
                } else {
                  // Invalid format, show alert and keep the value for user to correct
                  alert('Please enter date in format: dd-month-yy (e.g., 04-Dec-24)');
                  e.target.focus();
                }
              }}
              onFocus={() => {
                // Open date picker when input is focused
                if (datePickerRef.current && 'showPicker' in HTMLInputElement.prototype) {
                  try {
                    datePickerRef.current.showPicker();
                  } catch (e) {
                    // Fallback: just focus the hidden date input
                    datePickerRef.current.focus();
                    datePickerRef.current.click();
                  }
                } else if (datePickerRef.current) {
                  datePickerRef.current.focus();
                  datePickerRef.current.click();
                }
              }}
              placeholder="dd-month-yy"
              className="w-full border rounded p-1 pr-8 min-w-0 text-sm"
              required
            />
            {/* Hidden date input for calendar picker */}
            <input
              type="date"
              ref={datePickerRef}
              value={formData.expectedCloseDate && /^\d{4}-\d{2}-\d{2}$/.test(formData.expectedCloseDate) 
                ? formData.expectedCloseDate 
                : ''}
              onChange={(e) => {
                const selectedDate = e.target.value;
                if (selectedDate) {
                  setFormData(prev => ({
                    ...prev,
                    expectedCloseDate: selectedDate
                  }));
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
                if (datePickerRef.current) {
                  if ('showPicker' in HTMLInputElement.prototype) {
                    try {
                      datePickerRef.current.showPicker();
                    } catch (err) {
                      // Fallback for browsers that don't support showPicker
                      datePickerRef.current.focus();
                      datePickerRef.current.click();
                    }
                  } else {
                    // Fallback for older browsers
                    datePickerRef.current.focus();
                    datePickerRef.current.click();
                  }
                }
              }}
              className="absolute right-1 p-1 text-gray-500 hover:text-gray-700 focus:outline-none cursor-pointer"
              title="Open calendar"
            >
              <Calendar className="w-4 h-4" />
            </button>
          </div>
        </InlineField>

        <InlineField label="Next Step">
          <input
            type="text"
            name="nextStep"
            value={formData.nextStep}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          />
        </InlineField>
      </div>

      {/* Row 7 */}
      <div className="flex gap-4">
        <InlineField label="Sales Stage">
          <select
            name="salesStage"
            value={formData.salesStage}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          >
            <option value="">-- Select Stage --</option>
            <option value="Prospecting">Prospecting</option>
            <option value="Qualification">Qualification</option>
            <option value="Needs Analysis">Needs Analysis</option>
            <option value="Proposal">Proposal or Price Quote</option>
            <option value="Revised Quote">Revised Quote</option>
            <option value="Sales Order">Sales Order(Client Purchase)</option>
            <option value="Invoice">Invoice</option>
            <option value="Payment Due">Payment Due</option>
            <option value="Closed Won">Closed Won</option>
            <option value="Closed Lost">Closed Lost</option>
            <option value="Order Expected">Order Expected</option>
            <option value="Order Received">Order Received</option>
          </select>
        </InlineField>

        <InlineField label="Probability (%)">
          <input
            type="number"
            name="probability"
            value={formData.probability}
            onChange={handleChange}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
            min="0"
            max="100"
            title="Auto-filled based on Sales Stage (can be edited)"
          />
        </InlineField>
      </div>

      {/* Row 8 */}
      <div className="flex gap-4">
        <InlineField label="Company Branch">
          <select
            name="branchId"
            value={formData.branchId || ''}
            onChange={(e) => {
              const branchIdValue = e.target.value;
              setFormData(prev => ({
                ...prev,
                branchId: branchIdValue,
              }));
            }}
            className="w-full border rounded p-1 min-w-0 text-sm"
            required
          >
            <option value="">-- Select Branch --</option>
            {branches.map(branch => (
              <option key={branch.branch_id} value={branch.branch_id}>
                {branch.branch_short_name}
              </option>
            ))}
          </select>
        </InlineField>
        <div className="flex-1"></div>
      </div>

      {/* Full width: Description */}
      <div>
        <label className="block font-medium mb-1">Description</label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          className="w-full border rounded p-1 h-20 resize-none"
          placeholder="Enter additional details about the lead..."
          required
        />
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          name="technicalDemoRequired"
          checked={formData.technicalDemoRequired}
          onChange={handleChange}
          className="w-4 h-4"
        />
        <label className="font-medium">Technical Demo Required</label>
      </div>

      {/* Row 9: Security Deposit */}
      <div className="flex gap-4">
        <div className="flex-1 flex items-center space-x-2">
          <input
            type="checkbox"
            name="securityDepositRequired"
            checked={formData.securityDepositRequired}
            onChange={handleChange}
            className="w-4 h-4"
          />
          <label className="font-medium">Security Deposit Required</label>
        </div>
        {formData.securityDepositRequired && (
          <InlineField label="Security Deposit Amount">
            <input
              type="number"
              name="securityDepositAmount"
              value={formData.securityDepositAmount}
              onChange={handleChange}
              className="w-full border rounded p-1 min-w-0 text-sm"
              step="0.01"
              min="0"
              placeholder="Enter amount"
            />
          </InlineField>
        )}
      </div>

      {/* Row 10: Tender Fee */}
      <div className="flex gap-4">
        <div className="flex-1 flex items-center space-x-2">
          <input
            type="checkbox"
            name="tenderFeeRequired"
            checked={formData.tenderFeeRequired}
            onChange={handleChange}
            className="w-4 h-4"
          />
          <label className="font-medium">Tender Fee Required</label>
        </div>
        {formData.tenderFeeRequired && (
          <InlineField label="Tender Fee Amount">
            <input
              type="number"
              name="tenderFeeAmount"
              value={formData.tenderFeeAmount}
              onChange={handleChange}
              className="w-full border rounded p-1 min-w-0 text-sm"
              step="0.01"
              min="0"
              placeholder="Enter amount"
            />
          </InlineField>
        )}
      </div>
    </div>
  );

  const renderProducts = () => (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setIsProductModalOpen(true)}
          className="bg-green-600 text-white px-3 py-2 rounded hover:bg-green-700 text-sm"
        >
          + Add Product
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-gray-300 text-sm">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-left">Product Name</th>
              <th className="border border-gray-300 p-2 text-left">Customer Description</th>
              <th className="border border-gray-300 p-2 text-left">Code</th>
              <th className="border border-gray-300 p-2 text-left">Type</th>
              <th className="border border-gray-300 p-2 text-left">Model</th>
              <th className="border border-gray-300 p-2 text-left">UOM</th>
              <th className="border border-gray-300 p-2 text-left">Quantity</th>
              <th className="border border-gray-300 p-2 text-left">Price</th>
              <th className="border border-gray-300 p-2 text-left">Total</th>
              <th className="border border-gray-300 p-2 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {enquiryProducts.length === 0 ? (
              <tr>
                <td colSpan={10} className="border border-gray-300 p-2 text-center text-red-500 font-medium">
                  No products added yet. Please add at least one product.
                </td>
              </tr>
            ) : (
              enquiryProducts.map((product, index) => (
                <tr key={product.id}>
                  <td className="border border-gray-300 p-2">{product.product_name}</td>
                  <td className="border border-gray-300 p-2">{product.customer_description}</td>
                  <td className="border border-gray-300 p-2">{product.product_code}</td>
                  <td className="border border-gray-300 p-2">{product.product_type}</td>
                  <td className="border border-gray-300 p-2">{product.product_model_number}</td>
                  <td className="border border-gray-300 p-2">{product.product_uom}</td>
                  <td className="border border-gray-300 p-2">
                    <input
                      type="number"
                      value={product.enquiry_product_quantity ?? ""}
                      min="0"
                      step="0.01"
                      onChange={(e) => {
                        const val = e.target.value;
                        const numVal = val === '' ? 0 : (parseFloat(val) || 0);
                        handleProductChange(
                          index,
                          "enquiry_product_quantity",
                          numVal
                        );
                      }}
                      className="w-20 border rounded p-1 text-sm"
                    />
                  </td>
                  <td className="border border-gray-300 p-2">
                    <input
                      type="number"
                      step="0.001"
                      value={product.enquiry_product_price ?? ""}
                      onChange={(e) =>
                        handleProductChange(
                          index,
                          "enquiry_product_price",
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="w-24 border rounded p-1 text-sm"
                    />
                  </td>
                  <td className="border border-gray-300 p-2 text-right font-medium">
                    Rs {(product.enquiry_product_quantity * product.enquiry_product_price).toFixed(2)}
                  </td>
                  <td className="border border-gray-300 p-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleRemoveProduct(product.id)}
                      className="bg-red-500 text-white p-1 rounded hover:bg-red-600"
                      title="Remove"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderAttachments = () => (
    <div>
      <label className="block font-medium mb-1">Attachments</label>
      <input
        type="file"
        multiple
        onChange={handleFileChange}
        className="w-full border rounded p-1 text-sm"
        required
      />
      {formData.attachments.length > 0 && (
        <ul className="mt-2 text-sm text-gray-600">
          {formData.attachments.map((file, idx) => (
            <li key={idx}>{file.name}</li>
          ))}
        </ul>
      )}
    </div>
  );

  const renderComments = () => (
    <div>
      <label className="block font-medium mb-1">Comments</label>
      <textarea
        name="comment"
        value={formData.comment}
        onChange={handleChange}
        className="w-full border rounded p-1 h-20 resize-none"
        required
        placeholder="Enter your comment..."
      />
    </div>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'basic':
        return renderBasicInfo();
      case 'products':
        return renderProducts();
      case 'attachments':
        return renderAttachments();
      case 'comments':
        return renderComments();
      default:
        return renderBasicInfo();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate Products: at least one product must be added
    if (enquiryProducts.length === 0) {
      alert('Please add at least one product before submitting.');
      setActiveTab('products'); // Switch to products tab to show the requirement
      return;
    }

    // Validate Security Deposit: if checkbox is checked, amount must be entered
    if (formData.securityDepositRequired && (!formData.securityDepositAmount || formData.securityDepositAmount.trim() === '')) {
      alert('Please enter the Security Deposit.');
      return;
    }
   
    // Validate Tender Fee: if checkbox is checked, amount must be entered
    if (formData.tenderFeeRequired && (!formData.tenderFeeAmount || formData.tenderFeeAmount.trim() === '')) {
      alert('Please enter the Tender Fees.');
      return;
    }

    // Validate and convert Expected Close Date to YYYY-MM-DD format if needed
    let expectedCloseDateValue = formData.expectedCloseDate;
    if (expectedCloseDateValue && !/^\d{4}-\d{2}-\d{2}$/.test(expectedCloseDateValue)) {
      const parsedDate = parseCustomDateFormat(expectedCloseDateValue);
      if (!parsedDate) {
        alert('Please enter a valid Expected Close Date in format: dd-month-yy (e.g., 04-Dec-24)');
        return;
      }
      expectedCloseDateValue = parsedDate;
    }

    if (!employee) {
      alert('Session expired. Please login again.');
      router.push('/login');
      return;
    }

    try {
      const payload = new FormData();

      Object.entries(formData).forEach(([key, value]) => {
        if (key !== 'attachments') {
          if (key === 'technicalDemoRequired') {
            payload.append(key, value ? 'Required' : 'Not Required');
          } else if (key === 'securityDepositRequired' || key === 'tenderFeeRequired') {
            // For checkboxes, append as 1 or 0
            payload.append(key, value ? '1' : '0');
          } else if (key === 'expectedCloseDate') {
            // Use the converted date value
            payload.append(key, expectedCloseDateValue);
          } else {
            payload.append(key, value as string);
          }
        }
      });

      formData.attachments.forEach(file => {
        payload.append('attachments', file);
      });

      payload.append('products', JSON.stringify(enquiryProducts));
      payload.append('createdBy', employee.employee_id.toString());

      const response = await fetch('/api/enquiry/add', {
        method: 'POST',
        body: payload,
      });

      if (!response.ok) {
        const errorData = await response.json();
        alert(`Failed to create lead: ${errorData.error}`);
        return;
      }

      const result = await response.json();
      alert(`Enquiry created successfully`);

      setFormData({
        opportunityName: '',
        customerId: '',
        customerName: '', // ✅ ADD THIS
        contactName: '',
        type: '',
        leadSource: '',
        assignedTo: '',
        campaignSource: '',
        weightedRevenue: '',
        organizationId: '',
        organizationName: '',
        branchId: '',
        amount: '',
        expectedCloseDate: '',
        nextStep: '',
        salesStage: '',
        probability: '',
        description: '',
        attachments: [],
        comment: '',
        technicalDemoRequired: false,
        securityDepositRequired: false,
        securityDepositAmount: '',
        tenderFeeRequired: false,
        tenderFeeAmount: '',
      });
      setEnquiryProducts([]);
      router.push('/enquiry/list');
    } catch (error) {
      console.error('Submit error:', error);
      alert('An error occurred while creating the lead.');
    }
  };

  const handleCancel = () => {
    setFormData({
      opportunityName: '',
      customerId: '',
      customerName: '', // ✅ ADD THIS
      contactName: '',
      type: '',
      leadSource: '',
      assignedTo: '',
      campaignSource: '',
      weightedRevenue: '',
      organizationId: '',
      organizationName: '',
      branchId: '',
      amount: '',
      expectedCloseDate: '',
      nextStep: '',
      salesStage: '',
      probability: '',
      description: '',
      attachments: [],
      comment: '',
      technicalDemoRequired: false,
      securityDepositRequired: false,
      securityDepositAmount: '',
      tenderFeeRequired: false,
      tenderFeeAmount: '',
    });
    setEnquiryProducts([]);
    router.push('/enquiry/list');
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
              This page is only accessible to employees from the HR, Marketing, or Top Management departments, or Associate Directors in the Application department.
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

  return (
    <div className="mt-2">
      <div className="mb-2 ml-4">
        {renderBreadcrumb()}
      </div>
     
      <div className="max-w-4xl mx-auto text-sm pb-24">
        <div className="flex justify-between items-center mb-3">
          <h1 className="text-2xl font-bold">Enquiry</h1>
          {/* <button
            type="button"
            className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1 rounded text-sm"
            onClick={() => router.push('/enquiry/list')}
          >
            Back to List
          </button> */}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" encType="multipart/form-data">
          {/* Tab Navigation */}
          <div className="bg-white border rounded shadow-sm">
            <div className="border-b">
              <nav className="flex space-x-0" aria-label="Tabs">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`${
                      activeTab === tab.id
                        ? 'border-blue-500 text-blue-600 bg-blue-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    } whitespace-nowrap py-2 px-3 border-b-2 font-medium text-xs flex items-center space-x-1 transition-colors duration-200 flex-1 justify-center md:flex-none md:justify-start`}
                  >
                    <span className="text-sm">{tab.icon}</span>
                    <span className="hidden md:inline">{tab.label}</span>
                    {tab.id === 'products' && enquiryProducts.length > 0 && (
                      <span className="ml-1 inline-flex items-center px-1 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                        {enquiryProducts.length}
                      </span>
                    )}
                    {tab.id === 'attachments' && formData.attachments.length > 0 && (
                      <span className="ml-1 inline-flex items-center px-1 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                        {formData.attachments.length}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>

            {/* Tab Content */}
            <div className="p-4">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-gray-900">
                  {tabs.find(tab => tab.id === activeTab)?.label}
                </h2>
              </div>
              {renderTabContent()}
            </div>
          </div>

          {/* Fixed Footer with Save and Cancel Buttons */}
          <div className="fixed bottom-6 left-[240px] right-0 z-5">
            <div className="px-4 py-3">
              <div className="flex gap-2 justify-center max-w-5xl mx-auto">
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition text-sm font-medium"
                >
                  Save
                </button>
                <button
                  type="button"
                  className="bg-red-500 text-white px-6 py-2 rounded hover:bg-red-600 transition text-sm font-medium"
                  onClick={handleCancel}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Product Modal (Keep as is) */}
      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSave={handleAddProduct}
        products={products}
      />
    </div>
  );
}
export default LeadForm;
