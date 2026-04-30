// app/customerorder/review/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEmployeeSession } from "../../hooks/useEmployeeSession";
import ComparisonModal from "../../components/ComparisonModal";
import {
  FileText,
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Calendar,
  Package,
  RefreshCw,
  Clock,
  AlertTriangle,
  CheckSquare,
  UserCheck,
  Building,
  DollarSign,
  GitCompare,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Building2,
  User,
  AlertCircle
} from "lucide-react";

const COMMERCIAL_CHECKLIST_ITEMS = [
  { key: "basic_price_confirmed", label: "Basic price structure reviewed and confirmed" },
  { key: "basic_price_details_documented", label: "Basic price supporting details documented" },
  { key: "duties_terms_clarified", label: "Customs and statutory duties terms clarified" },
  { key: "duties_details_documented", label: "Duty-related documentation completed" },
  { key: "taxes_terms_confirmed", label: "Taxes and GST implications confirmed" },
  { key: "taxes_details_documented", label: "Tax calculation and details documented" },
  { key: "insurance_coverage_defined", label: "Insurance coverage requirements finalised" },
  { key: "insurance_details_documented", label: "Insurance coverage details documented" },
  { key: "pf_requirements_agreed", label: "PF/EPF requirements reviewed and agreed" },
  { key: "pf_details_documented", label: "PF/EPF details documented" },
  { key: "dispatch_plan_confirmed", label: "Dispatch and logistics plan confirmed" },
  { key: "dispatch_details_documented", label: "Dispatch instructions documented" },
  { key: "payment_terms_confirmed", label: "Payment terms agreed with customer" },
  { key: "payment_terms_details_documented", label: "Payment term details documented" },
  { key: "delivery_schedule_confirmed", label: "Delivery schedule confirmed commercially" },
  { key: "delivery_schedule_details_documented", label: "Delivery schedule details documented" },
  { key: "warranty_terms_finalized", label: "Warranty terms finalised" },
  { key: "warranty_details_documented", label: "Warranty details documented" },
  { key: "bank_guarantee_required_reviewed", label: "Bank guarantee requirements reviewed" },
  { key: "bank_guarantee_type_agreed", label: "Bank guarantee type agreed" },
  { key: "bank_guarantee_details_documented", label: "Bank guarantee details documented" },
  { key: "penalty_ld_terms_reviewed", label: "Penalty / LD clauses reviewed" },
  { key: "penalty_details_documented", label: "Penalty / LD details documented" },
  { key: "road_permit_arrangements", label: "Road permit requirements addressed" },
  { key: "statutory_compliance_clarified", label: "Statutory compliance obligations clarified" },
  { key: "statutory_details_documented", label: "Statutory compliance details documented" },
  { key: "additional_requirements_captured", label: "Additional customer requirements captured" },
  { key: "additional_requirements_details_documented", label: "Additional requirement details documented" },
  { key: "route_logistics_details_confirmed", label: "Route / logistics details confirmed" },
  { key: "special_tolerances_reviewed", label: "Special tolerance requirements reviewed" },
  { key: "special_tolerances_details_documented", label: "Special tolerance details documented" },
  { key: "customer_drawings_reviewed", label: "Customer drawings reviewed" },
  { key: "customer_drawings_details_documented", label: "Customer drawing details documented" },
  { key: "test_frequencies_reviewed", label: "Test frequency requirements reviewed" },
  { key: "test_frequencies_details_documented", label: "Test frequency details documented" },
  { key: "special_tests_reviewed", label: "Special test requirements reviewed" },
  { key: "special_tests_details_documented", label: "Special test details documented" },
  { key: "other_technical_requirements_reviewed", label: "Other technical / commercial requirements reviewed" },
  { key: "other_technical_details_documented", label: "Other technical / commercial details documented" },
  { key: "feasible_specification_confirmed", label: "Feasibility of specifications confirmed" },
  { key: "feasible_delivery_schedule_confirmed", label: "Feasibility of delivery schedule confirmed" },
  { key: "technical_remarks_addressed", label: "Commercial review technical remarks addressed" },
  { key: "new_technology_risk_assessed", label: "New technology risk assessed" },
  { key: "additional_requirements_intended_captured", label: "Additional intended requirements captured" },
  { key: "review_stage1_completed", label: "Commercial review stage 1 completed" },
  { key: "review_stage2_completed", label: "Commercial review stage 2 completed" },
  { key: "review_stage3_completed", label: "Commercial review stage 3 completed" },
  { key: "review_stage4_completed", label: "Commercial review stage 4 completed" },
  { key: "review_stage5_completed", label: "Commercial review stage 5 completed" },
  { key: "post_delivery_activity_defined", label: "Post-delivery commercial activities defined" },
] as const;

type CommercialChecklistKey = typeof COMMERCIAL_CHECKLIST_ITEMS[number]["key"];
type ChecklistStatus = "compliance" | "non_compliance" | null;

interface ChecklistItemState {
  status: ChecklistStatus;
  comments: string;
}

type CommercialChecklist = Record<CommercialChecklistKey, ChecklistItemState>;

const TECHNICAL_CHECKLIST_ITEMS = [
  { key: "order_received_logged", label: "Customer order received and logged for technical review" },
  { key: "source_department_identified", label: "Originating department identified" },
  { key: "destination_department_assigned", label: "Receiving department assigned" },
  { key: "reference_document_date_recorded", label: "Reference document / receipt date recorded" },
  { key: "final_confirmation_date_recorded", label: "Final confirmation date captured" },
  { key: "technical_target_date_defined", label: "Technical target completion date defined" },
  { key: "technical_hod_assigned", label: "Technical HOD assigned for review" },
  { key: "technical_hod_approval_date_recorded", label: "Technical HOD approval date recorded" },
  { key: "marketing_remarks_provided", label: "Marketing remarks provided" },
  { key: "marketing_hod_reviewed", label: "Marketing HOD involvement confirmed" },
  { key: "forwarded_date_recorded", label: "Order forwarded date recorded" },
  { key: "hod_remarks_captured", label: "HOD remarks captured" },
  { key: "final_approver_identified", label: "Final approver identified" },
  { key: "final_approval_date_recorded", label: "Final approval date recorded" },
  { key: "approval_remarks_captured", label: "Final approval remarks captured" },
  { key: "approval_status_updated", label: "Approval status updated in system" },
  { key: "review_number_generated", label: "Technical review number generated" },
  { key: "technical_hod_remarks_documented", label: "Technical HOD remarks documented" },
  { key: "sequence_number_updated", label: "Technical review running number updated" },
] as const;

type TechnicalChecklistKey = typeof TECHNICAL_CHECKLIST_ITEMS[number]["key"];
type TechnicalChecklist = Record<TechnicalChecklistKey, ChecklistItemState>;

interface CustomerOrderReview {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_date: string;
  customerorder_expected_delivery_date: string;
  customerorder_subtotal: number;
  customerorder_total_gst: number;
  customerorder_grand_total: number;
  customerorder_status: string;
  customerorder_payment_status: string;
  proposal_id: number;
  enquiry_id: number;
  customer_name: string;
  customer_short_name: string;
  customer_contact_person: string | null;
  branch_name: string;
  customerorder_created_on: string;
  customerorder_created_by: number;
  employee_first_name: string;
  employee_last_name: string;
  product_count: number;
  technical_review_approved: boolean;
  commercial_review_approved: boolean;
  technical_review_date: string | null;
  commercial_review_date: string | null;
  technical_review_by: number | null;
  commercial_review_by: number | null;
  sales_hod_approval_date: string | null;
  sales_hod_approval_by: number | null;
}

interface ReviewChecklist {
  technical: TechnicalChecklist;
  commercial: CommercialChecklist;
}

const createEmptyTechnicalChecklist = (): TechnicalChecklist => {
  const checklist: Partial<TechnicalChecklist> = {};
  TECHNICAL_CHECKLIST_ITEMS.forEach((item) => {
    checklist[item.key] = {
      status: null,
      comments: "",
    };
  });
  return checklist as TechnicalChecklist;
};

const createEmptyCommercialChecklist = (): CommercialChecklist => {
  const checklist: Partial<CommercialChecklist> = {};
  COMMERCIAL_CHECKLIST_ITEMS.forEach((item) => {
    checklist[item.key] = {
      status: null,
      comments: "",
    };
  });
  return checklist as CommercialChecklist;
};

const mergeChecklistWithDefaults = (existing?: ReviewChecklist): ReviewChecklist => {
  const technical = createEmptyTechnicalChecklist();
  const commercial = createEmptyCommercialChecklist();

  if (existing) {
    TECHNICAL_CHECKLIST_ITEMS.forEach(({ key }) => {
      const item = existing.technical?.[key];
      if (item) {
        technical[key] = {
          status: typeof item.status !== "undefined" ? item.status : null,
          comments: item.comments ?? "",
        };
      }
    });
    COMMERCIAL_CHECKLIST_ITEMS.forEach(({ key }) => {
      const item = existing.commercial?.[key];
      if (item) {
        commercial[key] = {
          status: typeof item.status !== "undefined" ? item.status : null,
          comments: item.comments ?? "",
        };
      }
    });
  }

  return { technical, commercial };
};

export default function CustomerOrderReviewList() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [orders, setOrders] = useState<CustomerOrderReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState('customerorder_created_on');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const [comparisonOrderId, setComparisonOrderId] = useState<number | null>(null);
  const [checklists, setChecklists] = useState<Record<number, ReviewChecklist>>({});
  const [processing, setProcessing] = useState<number | null>(null);
  const [canAccessCommercialReview, setCanAccessCommercialReview] = useState(false);
  const [canAccessTechnicalReview, setCanAccessTechnicalReview] = useState(false);

  // Check access on mount and when employee/session changes
  useEffect(() => {
    const checkAuthorization = async () => {
      if (!sessionLoading && employee) {
        // Wait for designation to be loaded before checking
        if (employee.employee_designation === undefined || employee.employee_designation === null) {
          // Designation not loaded yet, keep checking
          return;
        }
        let departmentId = employee.department_id ? Number(employee.department_id) : null;
        
        // FIRST CHECK: Top Management (department_id = 5 or 6) ALWAYS has access
        const deptNameFromEmployee = employee.department_name || '';
        const isTopManagementByName = deptNameFromEmployee.toLowerCase().includes('top management');
        
        // ALWAYS fetch from API to ensure we have the latest employee data including designation
        let fetchedDeptId: number | null = null;
        let fetchedDeptName = '';
        let fetchedDesignation = '';
        
        if (employee.employee_number) {
          try {
            const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
            if (res.ok) {
              const data = await res.json();
              fetchedDeptId = data.employee?.department_id ? Number(data.employee.department_id) : null;
              fetchedDeptName = data.employee?.department_name || '';
              fetchedDesignation = data.employee?.employee_designation || '';
              
              // Update departmentId if we got it from API
              if (fetchedDeptId !== null) {
                departmentId = fetchedDeptId;
              }
            }
          } catch (error) {
            console.error('Error checking access:', error);
          }
        }
        
        const designation = fetchedDesignation || employee.employee_designation || '';
        const normalizedDesignation = designation.toLowerCase().trim();
        const deptName = fetchedDeptName || deptNameFromEmployee || '';
        const normalizedDeptName = deptName.toLowerCase().trim();
        
        // FIRST CHECK: Top Management (department_id = 5 or 6) or by name
        const isTopManagement = departmentId === 5 || departmentId === 6 || normalizedDeptName.includes('top management');
        
        // Check technical review access
        // Technical review can be done by:
        // 1. Marketing department (department_id = 3)
        // 2. Application department
        // 3. HR department (department_id = 2)
        // 4. Top Management (department_id = 5 or 6): Can do both reviews
        // 5. The employee who created the customer order (can do both reviews)
        const isApplicationDept = normalizedDeptName === 'application';
        const isMarketing = departmentId === 3 || normalizedDeptName.includes('marketing');
        const isHR = departmentId === 2 || normalizedDeptName.includes('hr') || normalizedDeptName.includes('human resource');
        
        // Technical review access: Marketing, Application, HR, Top Management
        // Note: Order creator access will be checked per-order in the component
        const canAccessTechnical = isMarketing || isApplicationDept || isHR || isTopManagement;
        setCanAccessTechnicalReview(canAccessTechnical);
        
        // Check commercial review access
        // Commercial review can be done by:
        // 1. Marketing (department_id = 3)
        // 2. HR (department_id = 2)
        // 3. Application department: Only Associate Director (not R&D or Software Development)
        // 4. Top Management (department_id = 5 or 6): Can do both reviews
        // 5. The employee who created the customer order (can do both reviews)
        // Note: R&D (department_id = 4) and Software Development (department_id = 1) CANNOT do commercial review
        const isAssociateDirector = isApplicationDept && 
                                   (normalizedDesignation === 'associate director' || normalizedDesignation.includes('associate director'));
        const isRD = departmentId === 4 || normalizedDeptName.includes('r&d') || normalizedDeptName.includes('research');
        const isSoftwareDev = departmentId === 1 || normalizedDeptName.includes('software development');
        
        // Explicitly exclude R&D and Software Development from commercial review
        // Note: Order creator access will be checked per-order in the component
        const canAccessCommercial = !isRD && !isSoftwareDev && (
          departmentId === 2 || // HR
          departmentId === 3 || // Marketing
          isTopManagement || // Top Management
          isAssociateDirector // Associate Director in Application
        );
        
        setCanAccessCommercialReview(canAccessCommercial);
        console.log('Review access:', {
          technical: canAccessTechnical,
          commercial: canAccessCommercial,
          departmentId,
          departmentName: normalizedDeptName,
          designation: normalizedDesignation,
          isTopManagement,
          isAssociateDirector,
          isRD,
          isSoftwareDev
        });
        
        // Now check access and allow/deny
        if (isTopManagement) {
          console.log('✅ Top Management detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }
        
        // SECOND CHECK: HR (department_id = 2)
        if (departmentId === 2) {
          console.log('✅ HR detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }
        
        // THIRD CHECK: Business Head in Marketing (department_id = 3 and designation is Business Head)
        const isBusinessHeadInMarketing = (departmentId === 3 || normalizedDeptName.includes('marketing')) && 
                                         (normalizedDesignation === 'business head' || normalizedDesignation.includes('business head'));
        
        if (isBusinessHeadInMarketing) {
          console.log('✅ Business Head in Marketing detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }
        
        // FOURTH CHECK: Marketing department (department_id = 3) - allow Marketing employees to access
        if (departmentId === 3 || normalizedDeptName.includes('marketing')) {
          console.log('✅ Marketing department detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }
        
        // FIFTH CHECK: Associate Director in Application department
        if (isAssociateDirector) {
          console.log('✅ Associate Director in Application detected - ALLOWING ACCESS');
          setCheckingAccess(false);
          return;
        }
        
        // SIXTH CHECK: Sales Manager - redirect to approvals page (they should use approvals, not review)
        if (normalizedDesignation === 'sales manager' || normalizedDesignation.includes('sales manager')) {
          console.log('⚠️ Sales Manager detected - Redirecting to approvals page');
          router.push('/customerorder/approvals');
          return;
        }
        
        setCheckingAccess(false);
      } else if (!sessionLoading && !employee) {
        router.push('/login');
      }
    };

    checkAuthorization();
  }, [employee, sessionLoading, router, employee?.department_id]);

  // Fetch orders when access is confirmed and page/search changes
  useEffect(() => {
    if (!checkingAccess && !sessionLoading && employee) {
      fetchOrders();
    }
  }, [page, search, itemsPerPage, sortBy, sortOrder, checkingAccess, sessionLoading, employee]);

  useEffect(() => {
    setSearchInput(search);
    setPage(1);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [itemsPerPage, sortBy, sortOrder]);

  const fetchOrders = async () => {
    if (!employee?.employee_id) {
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        employee_id: employee.employee_id.toString(),
        page: page.toString(),
        limit: itemsPerPage.toString(),
        search,
        sortBy,
        sortOrder,
      });

      const response = await fetch(`/api/customerorder/review?${params}`);
      const result = await response.json();

      if (!response.ok) {
        // If unauthorized (403), show error but don't redirect (let user see the error)
        if (response.status === 403) {
          setError(result.message || 'Unauthorized access');
          setLoading(false);
          setOrders([]);
          return;
        }
        setError(result.message || 'Failed to fetch orders');
        setLoading(false);
        setOrders([]);
        return;
      }

      if (result.success) {
        setOrders(result.data);
        setTotalPages(result.pagination.totalPages);
        setTotal(result.pagination.total);

        // Initialize checklists for all orders
        setChecklists((prev) => {
          const updated = { ...prev };
          result.data.forEach((order: CustomerOrderReview) => {
            updated[order.customerorder_id] = mergeChecklistWithDefaults(prev[order.customerorder_id]);
          });
          return updated;
        });
      }
    } catch (error: any) {
      console.error("Error fetching orders:", error);
      setError(error.message || 'Failed to fetch orders. Please try again.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  function handleChecklistStatusChange(
    orderId: number,
    type: "technical",
    field: TechnicalChecklistKey,
    status: ChecklistStatus
  ): void;
  function handleChecklistStatusChange(
    orderId: number,
    type: "commercial",
    field: CommercialChecklistKey,
    status: ChecklistStatus
  ): void;
  function handleChecklistStatusChange(
    orderId: number,
    type: "technical" | "commercial",
    field: TechnicalChecklistKey | CommercialChecklistKey,
    status: ChecklistStatus
  ) {
    setChecklists((prev) => {
      const existing = mergeChecklistWithDefaults(prev[orderId]);
      if (type === "technical") {
        const previousItem = existing.technical[field as TechnicalChecklistKey];
        const updatedTechnical = {
          ...existing.technical,
          [field as TechnicalChecklistKey]: {
            status,
            comments: status === "non_compliance" ? previousItem?.comments ?? "" : "",
          },
        };
        return {
          ...prev,
          [orderId]: {
            ...existing,
            technical: updatedTechnical,
          },
        };
      }

      const previousItem = existing.commercial[field as CommercialChecklistKey];
      const updatedCommercial = {
        ...existing.commercial,
        [field as CommercialChecklistKey]: {
          status,
          comments: status === "non_compliance" ? previousItem?.comments ?? "" : "",
        },
      };

      return {
        ...prev,
        [orderId]: {
          ...existing,
          commercial: updatedCommercial,
        },
      };
    });
  }

  function handleChecklistCommentsChange(
    orderId: number,
    type: "technical",
    field: TechnicalChecklistKey,
    comments: string
  ): void;
  function handleChecklistCommentsChange(
    orderId: number,
    type: "commercial",
    field: CommercialChecklistKey,
    comments: string
  ): void;
  function handleChecklistCommentsChange(
    orderId: number,
    type: "technical" | "commercial",
    field: TechnicalChecklistKey | CommercialChecklistKey,
    comments: string
  ) {
    setChecklists((prev) => {
      const existing = mergeChecklistWithDefaults(prev[orderId]);
      if (type === "technical") {
        const updatedTechnical = {
          ...existing.technical,
          [field as TechnicalChecklistKey]: {
            ...existing.technical[field as TechnicalChecklistKey],
            comments,
          },
        };
        return {
          ...prev,
          [orderId]: {
            ...existing,
            technical: updatedTechnical,
          },
        };
      }

      const updatedCommercial = {
        ...existing.commercial,
        [field as CommercialChecklistKey]: {
          ...existing.commercial[field as CommercialChecklistKey],
          comments,
        },
      };

      return {
        ...prev,
        [orderId]: {
          ...existing,
          commercial: updatedCommercial,
        },
      };
    });
  }

  // Check if current employee is the creator of the order
  const isOrderCreator = (order: CustomerOrderReview) => {
    return employee?.employee_id && order.customerorder_created_by === employee.employee_id;
  };

  // Check if user can access technical review for a specific order
  const canAccessTechnicalReviewForOrder = (order: CustomerOrderReview) => {
    return canAccessTechnicalReview || isOrderCreator(order);
  };

  // Check if user can access commercial review for a specific order
  const canAccessCommercialReviewForOrder = (order: CustomerOrderReview) => {
    return canAccessCommercialReview || isOrderCreator(order);
  };

  const allTechnicalChecked = (orderId: number) => {
    const checklist = checklists[orderId]?.technical;
    if (!checklist) return false;
    return TECHNICAL_CHECKLIST_ITEMS.every(({ key }) => checklist[key]?.status !== null);
  };

  const allCommercialChecked = (orderId: number) => {
    const checklist = checklists[orderId]?.commercial;
    if (!checklist) return false;
    return COMMERCIAL_CHECKLIST_ITEMS.every(({ key }) => checklist[key]?.status !== null);
  };

  const isAllCompliance = (orderId: number, type: "technical" | "commercial") => {
    const orderChecklist = checklists[orderId];
    if (!orderChecklist) return false;

    if (type === "technical") {
      const checklist = orderChecklist.technical;
      return TECHNICAL_CHECKLIST_ITEMS.every(
        ({ key }) => checklist?.[key]?.status === "compliance"
      );
    }

    const checklist = orderChecklist.commercial;
    return COMMERCIAL_CHECKLIST_ITEMS.every(
      ({ key }) => checklist?.[key]?.status === "compliance"
    );
  };

  function handleToggleAllCompliance(
    orderId: number,
    type: "technical",
    checked: boolean
  ): void;
  function handleToggleAllCompliance(
    orderId: number,
    type: "commercial",
    checked: boolean
  ): void;
  function handleToggleAllCompliance(
    orderId: number,
    type: "technical" | "commercial",
    checked: boolean
  ) {
    setChecklists((prev) => {
      const existing = mergeChecklistWithDefaults(prev[orderId]);
      const items =
        type === "technical" ? TECHNICAL_CHECKLIST_ITEMS : COMMERCIAL_CHECKLIST_ITEMS;
      const updatedEntries = items.reduce<Record<string, ChecklistItemState>>((acc, item) => {
        acc[item.key] = {
          status: checked ? "compliance" : null,
          comments: "",
        };
        return acc;
      }, {});

      if (type === "technical") {
        return {
          ...prev,
          [orderId]: {
            ...existing,
            technical: updatedEntries as TechnicalChecklist,
          },
        };
      }

      return {
        ...prev,
        [orderId]: {
          ...existing,
          commercial: updatedEntries as CommercialChecklist,
        },
      };
    });
  }

  const handleReviewAction = async (
    orderId: number,
    reviewType: "technical" | "commercial",
    action: "approve"
  ) => {

    setProcessing(orderId);

    try {
      if (!employee?.employee_id) {
        alert("Please login to submit reviews");
        return;
      }

      const response = await fetch("/api/customerorder/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerorder_id: orderId,
          review_type: reviewType,
          action: action,
          reviewed_by: employee.employee_id,
          comments: "",
        }),
      });

      const result = await response.json();

      if (result.success) {
        alert(`${reviewType} review submitted successfully`);
        fetchOrders();
      } else {
        alert(result.message || "Failed to process review");
      }
    } catch (error) {
      console.error("Error processing review:", error);
      alert("Failed to process review");
    } finally {
      setProcessing(null);
    }
  };

  const handleSubmitBothReviews = async (orderId: number) => {
    const order = orders.find((o) => o.customerorder_id === orderId);
    if (!order || !employee?.employee_id) {
      alert("Please login to submit reviews");
      return;
    }

    const canDoTechnical = canAccessTechnicalReviewForOrder(order);
    const canDoCommercial = canAccessCommercialReviewForOrder(order);

    const technicalComplete = canDoTechnical && allTechnicalChecked(orderId);
    const commercialComplete = canDoCommercial && allCommercialChecked(orderId);

    if (!technicalComplete && !commercialComplete) {
      alert("Please complete at least one review checklist before submitting");
      return;
    }

    setProcessing(orderId);

    try {
      const submissions: string[] = [];

      // Submit technical review if user has access, checklist is complete and not already submitted
      if (canDoTechnical && technicalComplete && !order.technical_review_approved) {
        const response = await fetch("/api/customerorder/review", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            customerorder_id: orderId,
            review_type: "technical",
            action: "approve",
            reviewed_by: employee.employee_id,
            comments: "",
            technical_checklist: checklists[orderId]?.technical ?? {},
          }),
        });

        const result = await response.json();
        if (result.success) {
          submissions.push("Technical");
        } else {
          alert(`Failed to submit technical review: ${result.message}`);
          setProcessing(null);
          return;
        }
      }

      // Submit commercial review if user has access, checklist is complete and not already submitted
      if (canDoCommercial && commercialComplete && !order.commercial_review_approved) {
        const response = await fetch("/api/customerorder/review", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            customerorder_id: orderId,
            review_type: "commercial",
            action: "approve",
            reviewed_by: employee.employee_id,
            comments: "",
            commercial_checklist: checklists[orderId]?.commercial ?? {},
          }),
        });

        const result = await response.json();
        if (result.success) {
          submissions.push("Commercial");
        } else {
          alert(`Failed to submit commercial review: ${result.message}`);
          setProcessing(null);
          return;
        }
      }

      if (submissions.length > 0) {
        alert(`${submissions.join(" and ")} review${submissions.length > 1 ? "s" : ""} submitted successfully`);
        fetchOrders();
        closeReviewModal();
      } else {
        alert("No reviews to submit. Please complete the checklists first.");
      }
    } catch (error) {
      console.error("Error processing reviews:", error);
      alert("Failed to process reviews");
    } finally {
      setProcessing(null);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Handle sort
  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  // Render sort indicator
  const renderSortIndicator = (field: string) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="w-3 h-3 ml-1 text-gray-300 group-hover:text-gray-400" />;
    }

    return (
      <span className="ml-1 text-gray-500">
        {sortOrder === 'asc' ? '▲' : '▼'}
      </span>
    );
  };

  const openReviewModal = (orderId: number) => {
    setSelectedOrder(orderId);
    setShowReviewModal(true);
  };

  const closeReviewModal = () => {
    setSelectedOrder(null);
    setShowReviewModal(false);
  };

  const openComparisonModal = (orderId: number) => {
    setComparisonOrderId(orderId);
    setShowComparisonModal(true);
  };

  const closeComparisonModal = () => {
    setComparisonOrderId(null);
    setShowComparisonModal(false);
  };

  const currentOrder = selectedOrder ? orders.find((o) => o.customerorder_id === selectedOrder) : null;

  // Show loading or access denied message
  if (sessionLoading || checkingAccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-14 w-14 border-4 border-purple-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // If user is Sales Manager (not Business Head in Marketing), redirect them
  // Business Head in Marketing is already allowed by the authorization check above
  const designation = employee?.employee_designation || '';
  const normalizedDesignation = designation.toLowerCase().trim();
  const departmentId = employee?.department_id ? Number(employee.department_id) : null;
  const deptName = employee?.department_name || '';
  const normalizedDeptName = deptName.toLowerCase().trim();
  
  const isBusinessHeadInMarketing = (departmentId === 3 || normalizedDeptName.includes('marketing')) && 
                                   (normalizedDesignation === 'business head' || normalizedDesignation.includes('business head'));
  
  // Only redirect Sales Manager, not Business Head in Marketing
  if ((normalizedDesignation === 'sales manager' || normalizedDesignation.includes('sales manager')) && !isBusinessHeadInMarketing) {
    // Will redirect via useEffect, but show loading while redirecting
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-14 w-14 border-4 border-purple-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Redirecting...</p>
        </div>
      </div>
    );
  }

  // Show error message if there's an error
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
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
            <h2 className="text-2xl font-bold text-red-800 mb-2">Error</h2>
            <p className="text-red-600 mb-6">{error}</p>
            <button
              onClick={() => {
                setError(null);
                setLoading(true);
                fetchOrders();
              }}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show loading state while fetching orders
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-14 w-14 border-4 border-purple-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Loading orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">
      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Customer Order Review</h1>
          </div>
        </div>

        {/* Search and Records Info */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4 mt-4">
           <div className="flex flex-col gap-2 w-full sm:w-auto">
             <div className="relative w-full sm:max-w-xs">
               <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                 placeholder="Search..."
                 className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearch(searchInput.trim());
                  }
                }}
              />
            </div>
            <div className="text-xs sm:text-sm text-gray-600">
              Showing {total > 0 ? ((page - 1) * itemsPerPage) + 1 : 0} to{' '}
              {Math.min(page * itemsPerPage, total)} of {total} records
            </div>
          </div>
          
          <div className="flex items-center gap-2 text-xs sm:text-sm w-full sm:w-auto">
            <span className="text-gray-600 whitespace-nowrap">Rows per page</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm flex-1 sm:flex-none"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>

      {/* Export Buttons */}
      <div className="mb-4 sm:mb-6 flex justify-end gap-1">
        <button
          onClick={() => {
            // Export to Excel - you can implement this
            alert('Excel export coming soon');
          }}
          className="px-2 py-1 text-xs text-white bg-green-600 hover:bg-green-700 rounded flex items-center gap-1 transition-colors"
          title="Export to Excel"
        >
          <FileText className="w-3 h-3" />
          <span className="hidden sm:inline">Excel</span>
        </button>
        <button
          onClick={() => {
            // Export to PDF - you can implement this
            alert('PDF export coming soon');
          }}
          className="px-2 py-1 text-xs text-white bg-red-600 hover:bg-red-700 rounded flex items-center gap-1 transition-colors"
          title="Export to PDF"
        >
          <Download className="w-3 h-3" />
          <span className="hidden sm:inline">PDF</span>
        </button>
        <button
          onClick={() => window.print()}
          className="px-2 py-1 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 transition-colors"
          title="Print"
        >
          <Printer className="w-3 h-3" />
          <span className="hidden sm:inline">Print</span>
        </button>
      </div>

      {/* Orders Table */}
      {loading && orders.length === 0 ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="bg-white rounded-lg border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      <button
                        type="button"
                        onClick={() => handleSort('customerorder_num')}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Order Details
                        {renderSortIndicator('customerorder_num')}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                      <button
                        type="button"
                        onClick={() => handleSort('customer_name')}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Customer Info
                        {renderSortIndicator('customer_name')}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      <button
                        type="button"
                        onClick={() => handleSort('customerorder_grand_total')}
                        className="group flex items-center gap-1 hover:text-gray-700"
                      >
                        Amount
                        {renderSortIndicator('customerorder_grand_total')}
                      </button>
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                      STATUS
                    </th>
                    <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      ACTIONS
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {orders.map((order) => (
                    <tr key={order.customerorder_id} className="hover:bg-gray-50 cursor-pointer" onClick={() => router.push(`/customerorder/view/${order.customerorder_id}`)}>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                          <div className="flex-shrink-0 h-8 w-8 sm:h-10 sm:w-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center shadow-md">
                            <FileText className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">{order.customerorder_num}</div>
                            <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                              <Package className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{order.product_count} item{order.product_count !== 1 ? "s" : ""}</span>
                            </div>
                            <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3 flex-shrink-0" />
                              <span>{formatDate(order.customerorder_date)}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                        <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">{order.customer_name}</div>
                        {order.customer_contact_person && (
                          <div className="text-xs text-gray-500 mt-0.5 truncate flex items-center gap-1">
                            <User className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{order.customer_contact_person}</span>
                          </div>
                        )}
                        {order.branch_name && (
                          <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Building className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{order.branch_name}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                        <div className="text-xs sm:text-sm font-medium text-gray-900">{formatCurrency(order.customerorder_grand_total)}</div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          Tax: {formatCurrency(order.customerorder_total_gst || 0)}
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-center hidden lg:table-cell">
                        <div className="flex flex-col items-center gap-1.5">
                          <div className="flex items-center gap-1 sm:gap-1.5">
                            {canAccessTechnicalReviewForOrder(order) && (
                              order.technical_review_approved ? (
                                <span className="inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded text-xs font-medium bg-green-50 border border-green-200 text-green-700">
                                  <CheckCircle className="w-2.5 h-2.5" />
                                  <span className="hidden sm:inline">Technical</span>
                                  <span className="sm:hidden">T</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 border border-gray-300 text-gray-600">
                                  <Clock className="w-2.5 h-2.5" />
                                  <span className="hidden sm:inline">Technical</span>
                                  <span className="sm:hidden">T</span>
                                </span>
                              )
                            )}
                            {canAccessCommercialReviewForOrder(order) && (
                              order.commercial_review_approved ? (
                                <span className="inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded text-xs font-medium bg-green-50 border border-green-200 text-green-700">
                                  <CheckCircle className="w-2.5 h-2.5" />
                                  <span className="hidden sm:inline">Commercial</span>
                                  <span className="sm:hidden">C</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 border border-gray-300 text-gray-600">
                                  <Clock className="w-2.5 h-2.5" />
                                  <span className="hidden sm:inline">Commercial</span>
                                  <span className="sm:hidden">C</span>
                                </span>
                              )
                            )}
                          </div>
                          {((canAccessTechnicalReviewForOrder(order) && !order.technical_review_approved) || 
                            (canAccessCommercialReviewForOrder(order) && !order.commercial_review_approved)) && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openReviewModal(order.customerorder_id);
                              }}
                              className="text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded hover:from-purple-700 hover:to-purple-800 transition-all shadow-sm font-medium"
                            >
                              <span className="hidden sm:inline">Review & Submit</span>
                              <span className="sm:hidden">Review</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-right text-xs sm:text-sm font-medium">
                        <div className="flex items-center justify-end gap-1 sm:gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => router.push(`/customerorder/view/${order.customerorder_id}`)}
                            className="p-1 text-blue-600 hover:text-blue-900"
                            title="View Details"
                          >
                            <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                          </button>
                          <button
                            onClick={() => openComparisonModal(order.customerorder_id)}
                            className="p-1 text-green-600 hover:text-green-900"
                            title="Compare with Proposal"
                          >
                            <GitCompare className="w-3 h-3 sm:w-4 sm:h-4" />
                          </button>
                          <button
                            onClick={() => openReviewModal(order.customerorder_id)}
                            className="p-1 text-purple-600 hover:text-purple-900"
                            title="Review Order"
                          >
                            <CheckSquare className="w-3 h-3 sm:w-4 sm:h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {orders.length === 0 && !loading && (
              <div className="text-center py-12">
                <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No orders found</h3>
                <p className="text-gray-500">
                  {search
                    ? "Try adjusting your search"
                    : "No customer orders available for review"}
                </p>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="bg-white px-3 sm:px-6 py-3 border-t flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-gray-600">
                  Page {page} of {totalPages}
                </div>
                
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-3 h-3 sm:w-4 sm:h-4" />
                  </button>
                  
                  {/* Page Numbers */}
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (page <= 3) {
                      pageNum = i + 1;
                    } else if (page >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = page - 2 + i;
                    }
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPage(pageNum)}
                        className={`px-2 sm:px-3 py-2 border rounded-md text-xs sm:text-sm ${
                          pageNum === page
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      {/* Comparison Modal */}
      {showComparisonModal && comparisonOrderId && (
        <ComparisonModal
          orderId={comparisonOrderId}
          onClose={closeComparisonModal}
        />
      )}

      {/* Review Modal */}
      {showReviewModal && currentOrder && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Review Order: {currentOrder.customerorder_num}</h2>
                  <p className="text-sm text-gray-600 mt-1">
                    Customer: {currentOrder.customer_name} • Amount: {formatCurrency(currentOrder.customerorder_grand_total)}
                  </p>
                </div>
                <button
                  onClick={closeReviewModal}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* Technical Review Checklist - Only show if user has access */}
                {canAccessTechnicalReviewForOrder(currentOrder) && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                      <CheckSquare className="w-5 h-5 text-blue-600" />
                      Technical Review Checklist
                    </h3>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-blue-700">
                        <input
                          type="checkbox"
                          checked={isAllCompliance(currentOrder.customerorder_id, "technical")}
                          onChange={(e) =>
                            handleToggleAllCompliance(
                              currentOrder.customerorder_id,
                              "technical",
                              e.target.checked
                            )
                          }
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 rounded"
                        />
                        Compliance All
                      </label>
                      {allTechnicalChecked(currentOrder.customerorder_id) && (
                        <span className="text-xs font-medium text-green-700 bg-green-100 px-2 py-1 rounded">
                          Complete
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-3">
                    {TECHNICAL_CHECKLIST_ITEMS.map((item) => {
                      const itemState = checklists[currentOrder.customerorder_id]?.technical[item.key];
                      const status = itemState?.status ?? null;
                      const comments = itemState?.comments ?? "";
                      return (
                        <div
                          key={item.key}
                          className="p-3 bg-white rounded-lg border border-gray-200 hover:border-blue-300 transition-colors"
                        >
                          <div className="flex flex-col gap-2">
                            <span className="text-sm font-medium text-gray-800">{item.label}</span>
                            <div className="flex flex-wrap items-center gap-4 text-sm">
                              <label className="inline-flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={status === "compliance"}
                                  onChange={(e) =>
                                    handleChecklistStatusChange(
                                      currentOrder.customerorder_id,
                                      "technical",
                                      item.key,
                                      e.target.checked ? "compliance" : null
                                    )
                                  }
                                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 rounded"
                                />
                                <span className="text-gray-700">Compliance</span>
                              </label>
                              <label className="inline-flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={status === "non_compliance"}
                                  onChange={(e) =>
                                    handleChecklistStatusChange(
                                      currentOrder.customerorder_id,
                                      "technical",
                                      item.key,
                                      e.target.checked ? "non_compliance" : null
                                    )
                                  }
                                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 rounded"
                                />
                                <span className="text-gray-700">Not Compliance</span>
                              </label>
                            </div>
                            {status === "non_compliance" && (
                              <textarea
                                value={comments}
                                onChange={(e) =>
                                  handleChecklistCommentsChange(
                                    currentOrder.customerorder_id,
                                    "technical",
                                    item.key,
                                    e.target.value
                                  )
                                }
                                placeholder="Add comments for non-compliance"
                                className="w-full mt-1 text-sm text-gray-700 border border-red-200 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                                rows={2}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  </div>
                )}

                {/* Commercial Review Checklist - Only show if user has access */}
                {canAccessCommercialReviewForOrder(currentOrder) && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                        <DollarSign className="w-5 h-5 text-green-600" />
                        Commercial Review Checklist
                      </h3>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-green-700">
                          <input
                            type="checkbox"
                            checked={isAllCompliance(currentOrder.customerorder_id, "commercial")}
                            onChange={(e) =>
                              handleToggleAllCompliance(
                                currentOrder.customerorder_id,
                                "commercial",
                                e.target.checked
                              )
                            }
                            className="h-4 w-4 text-green-600 focus:ring-green-500 rounded"
                          />
                          Compliance All
                        </label>
                        {allCommercialChecked(currentOrder.customerorder_id) && (
                          <span className="text-xs font-medium text-green-700 bg-green-100 px-2 py-1 rounded">
                            Complete
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="space-y-3">
                      {COMMERCIAL_CHECKLIST_ITEMS.map((item) => {
                        const itemState = checklists[currentOrder.customerorder_id]?.commercial[item.key];
                        const status = itemState?.status ?? null;
                        const comments = itemState?.comments ?? "";
                        return (
                          <div
                            key={item.key}
                            className="p-3 bg-white rounded-lg border border-gray-200 hover:border-green-300 transition-colors"
                          >
                            <div className="flex flex-col gap-2">
                              <span className="text-sm font-medium text-gray-800">{item.label}</span>
                              <div className="flex flex-wrap items-center gap-4 text-sm">
                                <label className="inline-flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={status === "compliance"}
                                    onChange={(e) =>
                                      handleChecklistStatusChange(
                                        currentOrder.customerorder_id,
                                        "commercial",
                                        item.key,
                                        e.target.checked ? "compliance" : null
                                      )
                                    }
                                    className="h-4 w-4 text-green-600 focus:ring-green-500 rounded"
                                  />
                                  <span className="text-gray-700">Compliance</span>
                                </label>
                                <label className="inline-flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={status === "non_compliance"}
                                    onChange={(e) =>
                                      handleChecklistStatusChange(
                                        currentOrder.customerorder_id,
                                        "commercial",
                                        item.key,
                                        e.target.checked ? "non_compliance" : null
                                      )
                                    }
                                    className="h-4 w-4 text-green-600 focus:ring-green-500 rounded"
                                  />
                                  <span className="text-gray-700">Not Compliance</span>
                                </label>
                              </div>
                              {status === "non_compliance" && (
                                <textarea
                                  value={comments}
                                  onChange={(e) =>
                                    handleChecklistCommentsChange(
                                      currentOrder.customerorder_id,
                                      "commercial",
                                      item.key,
                                      e.target.value
                                    )
                                  }
                                  placeholder="Add comments for non-compliance"
                                  className="w-full mt-1 text-sm text-gray-700 border border-red-200 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                                  rows={2}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Submit Button */}
                <div className="flex justify-end pt-4 border-t border-gray-200">
                  <button
                    onClick={() => handleSubmitBothReviews(currentOrder.customerorder_id)}
                    disabled={
                      processing === currentOrder.customerorder_id ||
                      ((canAccessTechnicalReviewForOrder(currentOrder) ? currentOrder.technical_review_approved : true) && 
                       (canAccessCommercialReviewForOrder(currentOrder) ? currentOrder.commercial_review_approved : true))
                    }
                    className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-lg hover:from-purple-700 hover:to-purple-800 transition-all shadow-md font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {processing === currentOrder.customerorder_id ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                        Processing...
                      </>
                    ) : (canAccessTechnicalReviewForOrder(currentOrder) ? currentOrder.technical_review_approved : true) && 
                         (canAccessCommercialReviewForOrder(currentOrder) ? currentOrder.commercial_review_approved : true) ? (
                      (canAccessTechnicalReviewForOrder(currentOrder) && canAccessCommercialReviewForOrder(currentOrder)) ? "Both Reviews Submitted" : "Review Submitted"
                    ) : (
                      <>
                        <CheckSquare className="w-4 h-4" />
                        Submit Reviews
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}