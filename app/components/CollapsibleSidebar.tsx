//app/components/collapsibleSidebar.tsx
'use client';

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode, type ReactElement } from "react";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import { isAssociateDirectorInApplication } from "../utils/accessControl";

interface SubMenuItem {
  href: string;
  label: string;
}

interface MenuItem {
  label: string;
  href?: string;
  subItems?: SubMenuItem[];
  icon?: ReactNode;
}

const IconHome = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 11 12 4l9 7"/>
    <path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9"/>
  </svg>
);

const IconFolder = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
  </svg>
);

const IconArrows = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M7 16V8m5 8V7m5 9v-4"/>
  </svg>
);

const IconChart = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 20h18"/>
    <path d="M7 16v-6M12 16V8m5 8v-4"/>
  </svg>
);

const IconSettings = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24 4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24 4.24-4.24"/>
  </svg>
);

const IconCalendar = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
    <line x1="16" y1="2" x2="16" y2="6"/>
    <line x1="8" y1="2" x2="8" y2="6"/>
    <line x1="3" y1="10" x2="21" y2="10"/>
  </svg>
);

const IconBadgeCheck = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9 12l2 2l4-4" />
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8a8.5 8.5 0 0 1-7.6 4.7a8.38 8.38 0 0 1-3.8-.9l-4.2 1.1l1.1-4.2A8.38 8.38 0 0 1 2.5 13a8.5 8.5 0 0 1 4.7-7.6a8.38 8.38 0 0 1 3.8-.9h.8a8.48 8.48 0 0 1 8 8v.5z" />
  </svg>
);

// Full menu items for all departments (except R&D and Software Development)
const allMenuItems: MenuItem[] = [
  { href: "/", label: "Dashboard", icon: IconHome },
  {
    label: "Master",
    icon: IconFolder,
    subItems: [
      { href: "/customer/list", label: "Customer" },
      { href: "/employee/list", label: "Employee" },
      { href: "/product/list", label: "Product" },
      { href: "/organization/list", label: "Organization" },
    ],
  },
  {
    label: "Transactions",
    icon: IconArrows,
    subItems: [
      { href: "/enquiry/list", label: "Enquiry" },
      { href: "/enquiry/my-assignments", label: "Assigned Enquiries" },
      { href: "/fsn/list", label: "FSN" },
      { href: "/fsn/unassigned", label: "Unassigned FSN"},
      { href: "/proposal/list", label: "Proposal" },
      { href: "/customerorder/list", label: "Customer Orders" },
      { href: "/customerorder/review", label: "Customer Order Review"},
      { href: "/invoice/list", label: "Invoice" },
      { href: "/bbc/list", label: "BBC" }
    ],
  },
  {
    label: "Approvals",
    icon: IconBadgeCheck,
    subItems: [
      { href: "/fsn/technical-approval/list", label: "Tech FSN Approval" },
      { href: "/proposal/approval", label: "Proposal CEO Approval" },
      { href: "/customerorder/approvals", label: "Order Approval" }
    ],
  },
  {
    label: "Reports",
    icon: IconChart,
    subItems: [
      { href: "/enquiry/reports", label: "Enquiry"},
      { href: "/proposal/reports", label: "Proposal" },
      { href: "/invoice/reports", label: "Invoice" },
      { href: "/bbc/reports", label: "BBC" },
    ],
  },
  {
    label: "Weekly Calendar",
    icon: IconCalendar,
    subItems: [
      { href: "/weekly-calendar", label: "My Calendar" },
      { href: "/weekly-calendar/department-report", label: "Department Report" },
    ],
  },
  {
    label: "Settings",
    icon: IconSettings,
    subItems: [
      { href: "/settings", label: "Profile" },
      { href: "/settings/change-password", label: "Change Password" },
    ],
  },
];

// Limited menu items for R&D and Software Development departments (only FSN Technical)
const limitedMenuItems: MenuItem[] = [
  { href: "/", label: "Dashboard", icon: IconHome },
  {
    label: "Transactions",
    icon: IconArrows,
    subItems: [
      { href: "/fsn/technical/list", label: "FSN Technical" },
    ],
  },
  {
    label: "Weekly Calendar",
    icon: IconCalendar,
    subItems: [
      { href: "/weekly-calendar", label: "My Calendar" },
    ],
  },
  {
    label: "Settings",
    icon: IconSettings,
    subItems: [
      { href: "/settings", label: "Profile" },
      { href: "/settings/change-password", label: "Change Password" },
    ],
  },
];

// Menu items for R&D Manager, Director, and Software Development Manager/Director (includes Unassigned FSN)
const authorizedManagerMenuItems: MenuItem[] = [
  { href: "/", label: "Dashboard", icon: IconHome },
  {
    label: "Transactions",
    icon: IconArrows,
    subItems: [
      { href: "/fsn/technical/list", label: "FSN Technical" },
      { href: "/fsn/unassigned", label: "Unassigned FSN" },
    ],
  },
  {
    label: "Approvals",
    icon: IconBadgeCheck,
    subItems: [
      { href: "/fsn/technical-approval/list", label: "Tech FSN Approval" }
    ],
  },
  {
    label: "Weekly Calendar",
    icon: IconCalendar,
    subItems: [
      { href: "/weekly-calendar", label: "My Calendar" },
      { href: "/weekly-calendar/department-report", label: "Department Report" },
    ],
  },
  {
    label: "Settings",
    icon: IconSettings,
    subItems: [
      { href: "/settings", label: "Profile" },
      { href: "/settings/change-password", label: "Change Password" },
    ],
  },
];

type CollapsibleSidebarProps = { 
  collapsed?: boolean;
  onToggle?: () => void;
};

export default function CollapsibleSidebar({ collapsed = false, onToggle }: CollapsibleSidebarProps): ReactElement {
  const pathname = usePathname();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [hasAssignments, setHasAssignments] = useState<boolean>(false);
  const [assignedEnquiriesCount, setAssignedEnquiriesCount] = useState<number>(0);
  const [unassignedFsnCount, setUnassignedFsnCount] = useState<number>(0);
  const [fsnApprovalCount, setFsnApprovalCount] = useState<number>(0);
  const [techFsnApprovalCount, setTechFsnApprovalCount] = useState<number>(0);
  const [departmentName, setDepartmentName] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  // Check if employee is from R&D (department_id = 4), Software Development (department_id = 1), or Application
  const departmentId = employee?.department_id ? Number(employee.department_id) : null;
  const isSoftwareDevelopment = departmentId === 1; // Software Development
  const isResearchAndDevelopment = departmentId === 4; // R&D
  const isApplication = departmentName && departmentName.toLowerCase() === 'application';
  const isRandDorSoftwareDevOrApplication = isSoftwareDevelopment || isResearchAndDevelopment || isApplication;

  // Fetch department name to verify
  useEffect(() => {
    const fetchDepartmentInfo = async () => {
      if (!employee?.employee_id) {
        setDepartmentName(null);
        return;
      }

      try {
        if (employee.employee_number) {
          const res = await fetch(`/api/employee/by-number/${encodeURIComponent(employee.employee_number)}`, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            setDepartmentName(data.employee?.department_name || null);
          }
        }
      } catch (error) {
        console.error('Error fetching department info:', error);
      }
    };

    fetchDepartmentInfo();
  }, [employee?.employee_id, employee?.employee_number]);

  // Track when component has mounted on client to prevent hydration mismatch
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Determine which menu items to show based on department
  // Only filter after component has mounted and employee data is loaded to prevent hydration mismatch
  const menuItems = useMemo(() => {
    // During SSR and initial client render, show full menu to match server render
    if (!isMounted || sessionLoading || !employee) {
      return allMenuItems;
    }
    
    // Get employee designation once
    const designation = employee.employee_designation || '';
    const normalizedDesignation = designation.toLowerCase().trim();
    
    // Check if employee is R&D Manager, Director (R&D), or Software Development Manager/Director
    const isRDManager = departmentId === 4 && designation === 'Manager';
    const isRDDirector = departmentId === 4 && designation === 'Director';
    const isSoftwareDevManager = departmentId === 1 && designation === 'Manager';
    const isSoftwareDevDirector = departmentId === 1 && designation === 'Director';
    const isAuthorizedManager = isRDManager || isRDDirector || isSoftwareDevManager || isSoftwareDevDirector;
    
    // Check if employee is Application Engineer or Senior Application Engineer
    const isApplicationDept = departmentName && departmentName.toLowerCase() === 'application';
    const isApplicationEngineer = isApplicationDept && (
      normalizedDesignation === 'application engineer' || 
      normalizedDesignation.includes('application engineer') ||
      normalizedDesignation === 'senior application engineer' ||
      normalizedDesignation.includes('senior application engineer')
    );
    
    // Check if employee is Associate Director in Application department
    const isAssociateDirector = isApplicationDept && (
      normalizedDesignation === 'associate director' || 
      normalizedDesignation.includes('associate director')
    );
    
    // If employee is R&D Manager, Director, or Software Development Manager/Director, show menu with Unassigned FSN
    if (isAuthorizedManager) {
      // Filter the menu items based on department
      return authorizedManagerMenuItems.map((item) => {
        if (item.label === "Approvals" && item.subItems) {
          // Show "FSN Approval" for Software Development Manager/Director and R&D Manager/Director
          const filteredSubItems = item.subItems.filter((sub) => {
            if (sub.href === "/fsn/technical-approval/list") {
              return isSoftwareDevManager || isSoftwareDevDirector || isRDManager || isRDDirector;
            }
            // Hide all other approval items
            return false;
          });
          
          // If no sub-items remain, hide the entire Approvals menu
          if (filteredSubItems.length === 0) {
            return null;
          }
          
          return {
            ...item,
            subItems: filteredSubItems,
          };
        }
        return item;
      }).filter((item) => item !== null); // Remove null items
    }
    
    // If employee is from R&D, Software Development, or Application but NOT an authorized manager/director, show limited menu
    // For Application department, only show FSN Technical if they are Application Engineer or Senior Application Engineer
    if (isRandDorSoftwareDevOrApplication || (departmentName && (departmentName.toLowerCase() === 'r&d' || departmentName.toLowerCase() === 'software development' || departmentName.toLowerCase() === 'application'))) {
      // For Application department, only show FSN Technical if they are Application Engineer or Senior Application Engineer
      // Associate Directors and other Application employees who are not Application Engineers get the full menu (filtered)
      if (isApplicationDept && !isApplicationEngineer) {
        // Application employees who are not Application Engineers (including Associate Directors) get the full menu (filtered)
        // This will be handled by the default menu logic below
      } else {
        return limitedMenuItems;
      }
    }
    
    // Filter out "Unassigned FSN" and "FSN Approval" for Marketing, HR departments
    // For Application department, only hide these for non-Application Engineers and non-Associate Directors
    const isMarketing = departmentId === 3;
    const isHR = departmentId === 2;
    // Hide FSN menus for Marketing, HR, and Application employees who are NOT Application Engineers or Associate Directors
    const shouldHideFSNMenus = isMarketing || isHR || (isApplicationDept && !isApplicationEngineer && !isAssociateDirector);
    
    // Filter out "Assigned Enquiries" and "Unassigned FSN" for Top Management (department_id = 5 or 6)
    // Check both department_id and department_name as fallback
    const isTopManagement = departmentId === 5 || departmentId === 6 || (departmentName && departmentName.toLowerCase().includes('top management'));
    
    // Always filter menu items to apply department-specific filters
    return allMenuItems.map((item) => {
      // Skip null items (filtered out)
      if (item === null) {
        return null;
      }
      if (item.label === "Transactions" && item.subItems) {
        // Filter out "Unassigned FSN" from Transactions (for Marketing, HR, Application, and Top Management)
        // Exception: Show "Unassigned FSN" for Associate Director in Application
        // Filter out "Assigned Enquiries" from Transactions (for Top Management)
        // Add "FSN Technical" for Associate Director in Application
        let filteredSubItems = item.subItems.filter(
          (sub) => {
            // Hide "Unassigned FSN" for Marketing, HR, Application (except Associate Directors), and Top Management
            // But show it for Associate Directors in Application department
            if (sub.href === "/fsn/unassigned") {
              // Show for Associate Directors in Application
              if (isAssociateDirector) {
                return true;
              }
              // Hide for others based on existing rules
              if (shouldHideFSNMenus || isTopManagement) {
                return false;
              }
            }
            // Hide "Assigned Enquiries" for Top Management
            if (isTopManagement && sub.href === "/enquiry/my-assignments") {
              return false;
            }
            return true;
          }
        );
        
        // Add "FSN Technical" menu item for Associate Director in Application
        if (isAssociateDirector) {
          const hasFSNTechnical = filteredSubItems.some(sub => sub.href === "/fsn/technical/list");
          if (!hasFSNTechnical) {
            filteredSubItems.push({ href: "/fsn/technical/list", label: "FSN Technical" });
          }
        }
        
        // Add "FSN Technical" menu item for Product Engineer and Senior Product Engineer in Marketing
        const isMarketingProductEngineer = isMarketing && (
          normalizedDesignation === 'product engineer' || 
          normalizedDesignation.includes('product engineer') ||
          normalizedDesignation === 'senior product engineer' ||
          normalizedDesignation.includes('senior product engineer')
        );
        if (isMarketingProductEngineer) {
          const hasFSNTechnical = filteredSubItems.some(sub => sub.href === "/fsn/technical/list");
          if (!hasFSNTechnical) {
            filteredSubItems.push({ href: "/fsn/technical/list", label: "FSN Technical" });
          }
        }
        
        // Add "FSN Technical" menu item for Pre Sales Manager in Marketing
        // Match various formats: "Pre Sales Manager", "Pre-Sales Manager", "PreSales Manager", etc.
        const isMarketingPreSalesManager = isMarketing && (
          normalizedDesignation.includes('pre sales') ||
          normalizedDesignation.includes('pre-sales') ||
          normalizedDesignation.includes('presales')
        );
        if (isMarketingPreSalesManager) {
          const hasFSNTechnical = filteredSubItems.some(sub => sub.href === "/fsn/technical/list");
          if (!hasFSNTechnical) {
            filteredSubItems.push({ href: "/fsn/technical/list", label: "FSN Technical" });
          }
        }
        
        return {
          ...item,
          subItems: filteredSubItems,
        };
      }
      if (item.label === "Approvals" && item.subItems) {
        // Hide entire "Approvals" menu for Marketing Product Engineer and Manager
        const isMarketingProductEngineer = isMarketing && (normalizedDesignation === 'product engineer' || normalizedDesignation.includes('product engineer'));
        const isMarketingManager = isMarketing && (normalizedDesignation === 'manager' || normalizedDesignation.includes('manager'));
        
        if (isMarketingProductEngineer || isMarketingManager) {
          // Hide entire Approvals menu for Marketing Product Engineer and Manager
          return null;
        }
        
        // Check if user is Software Development Manager/Director or R&D Manager/Director
        const isSoftwareDevManager = departmentId === 1 && designation === 'Manager';
        const isSoftwareDevDirector = departmentId === 1 && designation === 'Director';
        const isRDManager = departmentId === 4 && designation === 'Manager';
        const isRDDirector = departmentId === 4 && designation === 'Director';
        const normalizedDeptName = (departmentName || '').toLowerCase().trim();
        const isBranchHeadInMarketing = (departmentId === 3 || normalizedDeptName.includes('marketing')) && 
                                       (normalizedDesignation.includes('branch head') || normalizedDesignation === 'branch head' ||
                                        normalizedDesignation.includes('business head') || normalizedDesignation === 'business head');
        // Check if user is Business Head (any department)
        const isBusinessHead = normalizedDesignation === 'business head' || normalizedDesignation.includes('business head');
        // FSN Approval: Software Development Manager/Director, R&D Manager/Director, Top Management, and Business Head
        const canSeeFSNApproval = isSoftwareDevManager || isSoftwareDevDirector || isRDManager || isRDDirector || isTopManagement || isBusinessHead;
        
        // Filter menu items: Show approvals based on role
        const employeeShortName = (employee.employee_short_name || '').toLowerCase().trim();
        const filteredSubItems = item.subItems.filter(
          (sub) => {
            // Show "FSN Approval" for Software Development Manager/Director, R&D Manager/Director, Top Management, and Business Head
            if (sub.href === "/fsn/technical-approval/list") {
              return canSeeFSNApproval;
            }
            if (sub.href === "/proposal/approval") {
              return normalizedDesignation === 'ceo' || employeeShortName === 'sham';
            }
            // Show "Order Approval" for Top Management, Branch Head/Business Head in Marketing, HR, and Associate Director in Application
            if (sub.href === "/customerorder/approvals") {
              const isHR = departmentId === 2;
              return isTopManagement || isBranchHeadInMarketing || isHR || isAssociateDirector;
            }
            // Hide all other approval items
            return false;
          }
        ).map((sub) => {
          // Check if employee is Balu
          const employeeFirstName = (employee.employee_first_name || '').toLowerCase().trim();
          const employeeShortName = (employee.employee_short_name || '').toLowerCase().trim();
          const isBalu = employeeFirstName === 'balu' || employeeShortName === 'balu';
          
          // For Balu, keep "Tech FSN Approval" and link to /fsn/technical-approval/list
          if (sub.href === "/fsn/technical-approval/list" && isBalu) {
            return { ...sub, label: "Tech FSN Approval", href: "/fsn/technical-approval/list" };
          }
          
          // Change label from "Tech FSN Approval" to "FSN Approval" for Business Head and CEO (Top Management)
          // Also change href to /fsn/approval/list for these roles (but not for Balu)
          if (sub.href === "/fsn/technical-approval/list" && (isBusinessHead || isTopManagement) && !isBalu) {
            return { ...sub, label: "FSN Approval", href: "/fsn/approval/list" };
          }
          return sub;
        });
        
        // If no sub-items remain, hide the entire Approvals menu
        if (filteredSubItems.length === 0) {
          return null;
        }
        
        return {
          ...item,
          subItems: filteredSubItems,
        };
      }
      if (item.label === "Master" && item.subItems) {
        // Only show "Employee" menu for HR (department_id = 2) and Top Management (department_id = 5 or 6)
        const isHR = departmentId === 2;
        const isTopManagement = departmentId === 5 || departmentId === 6 || (departmentName && departmentName.toLowerCase().includes('top management'));
        const canAccessEmployeeMenu = isHR || isTopManagement;
        
        if (!canAccessEmployeeMenu) {
          const filteredSubItems = item.subItems.filter(
            (sub) => sub.href !== "/employee/list"
          );
          
          return {
            ...item,
            subItems: filteredSubItems,
          };
        }
      }
      // Filter Weekly Calendar - only HODs can see Department Report
      if (item.label === "Weekly Calendar" && item.subItems) {
        const isTopManagement = departmentId === 5 || departmentId === 6 || (departmentName && departmentName.toLowerCase().includes('top management'));
        // Check if employee is HOD (Manager, Director, Associate Director, Business Head, Branch Head, CEO)
        const isHODRole = normalizedDesignation.includes('manager') || 
                          normalizedDesignation.includes('director') || 
                          normalizedDesignation.includes('head') ||
                          normalizedDesignation === 'ceo' ||
                          isTopManagement;
        
        if (!isHODRole) {
          // Non-HODs only see "My Calendar"
          const filteredSubItems = item.subItems.filter(
            (sub) => sub.href !== "/weekly-calendar/department-report"
          );
          
          return {
            ...item,
            subItems: filteredSubItems,
          };
        }
      }
      return item;
    }).filter((item) => item !== null); // Remove null items (filtered out menus)
  }, [isRandDorSoftwareDevOrApplication, departmentName, departmentId, sessionLoading, employee, employee?.employee_designation, isMounted]);

  // Role checks for other features
  const isBusinessHeadOrSalesManager = true;
  const isHOD = employee?.employee_designation === 'Manager';
  const isMarketing = departmentId === 3;
  const isTopManagement = departmentId === 5 || departmentId === 6;
  const isHR = departmentId === 2;
  const canAccessEmployeeManagement = true;
  const isSoftwareOrRandD = isRandDorSoftwareDevOrApplication;
  const isSalesLeadership = true;
  const canAccessCustomerOrders = true;

  // Check if employee has assigned enquiries and fetch count
  useEffect(() => {
    const checkAssignments = async () => {
      // Don't fetch if session is loading or employee is not available
      if (sessionLoading || !employee?.employee_id) {
        setHasAssignments(false);
        setAssignedEnquiriesCount(0);
        return;
      }

      try {
        // Get seen enquiry IDs from localStorage
        const storageKey = `seen_assigned_enquiries_${employee.employee_id}`;
        let seenIds: number[] = [];
        try {
          const seenIdsStr = localStorage.getItem(storageKey);
          if (seenIdsStr) {
            seenIds = JSON.parse(seenIdsStr);
          }
        } catch (err) {
          // Silently handle localStorage errors
        }

        // Fetch count with seen IDs filter
        const url = seenIds.length > 0 
          ? `/api/enquiry/my-assignments/count?seen_ids=${encodeURIComponent(JSON.stringify(seenIds))}`
          : '/api/enquiry/my-assignments/count';
        
        const res = await fetch(url, { 
          cache: 'no-store',
          credentials: 'include'
        });
        
        if (res.ok) {
          try {
            const data = await res.json();
            const count = data.count || 0;
            setHasAssignments(count > 0);
            setAssignedEnquiriesCount(count);
          } catch (parseError) {
            // Silently handle JSON parse errors
            setHasAssignments(false);
            setAssignedEnquiriesCount(0);
          }
        } else {
          setHasAssignments(false);
          setAssignedEnquiriesCount(0);
        }
      } catch (error) {
        // Silently handle network errors - don't log to console for sham logins
        setHasAssignments(false);
        setAssignedEnquiriesCount(0);
      }
    };

    checkAssignments();
    // Refresh count every 30 seconds
    const interval = setInterval(checkAssignments, 30000);
    return () => clearInterval(interval);
  }, [employee?.employee_id, sessionLoading]);

  // Fetch unassigned FSN notification count for HODs, Managers, Directors, HR, Top Management
  useEffect(() => {
    if (!employee?.employee_id || typeof window === 'undefined') {
      setUnassignedFsnCount(0);
      return;
    }

    const abortController = new AbortController();
    
    const fetchUnassignedFsnNotificationCount = async () => {
      if (!employee?.employee_id || abortController.signal.aborted) {
        return;
      }

      try {
        const res = await fetch('/api/fsn/unassigned/notification-count', { 
          cache: 'no-store',
          signal: abortController.signal,
        }).catch(() => null);
        
        if (res?.ok) {
          try {
            const data = await res.json();
            if (data.success) {
              setUnassignedFsnCount(data.count || 0);
            } else {
              setUnassignedFsnCount(0);
            }
          } catch {
            setUnassignedFsnCount(0);
          }
        } else {
          setUnassignedFsnCount(0);
        }
      } catch (error) {
        // Silently handle fetch errors (network issues, aborted requests, etc.)
        if (error instanceof Error && error.name !== 'AbortError') {
          // Only log non-abort errors, and only in development
          if (process.env.NODE_ENV === 'development') {
            console.error('Error fetching unassigned FSN notification count:', error);
          }
        }
        setUnassignedFsnCount(0);
      }
    };

    fetchUnassignedFsnNotificationCount();
    const interval = setInterval(fetchUnassignedFsnNotificationCount, 30000);
    
    return () => {
      abortController.abort();
      clearInterval(interval);
    };
  }, [employee?.employee_id]);

  // Fetch FSN approval count for Software Development Manager/Director and R&D Manager/Director
  useEffect(() => {
    if (!employee?.employee_id || typeof window === 'undefined') {
      setFsnApprovalCount(0);
      return;
    }

    const abortController = new AbortController();
    
    const fetchFsnApprovalCount = async () => {
      if (!employee?.employee_id || abortController.signal.aborted) {
        return;
      }

      const designation = employee.employee_designation || '';
      const normalizedDesignation = designation.toLowerCase().trim();
      const normalizedDeptName = (departmentName || '').toLowerCase().trim();
      const isRDManager = departmentId === 4 && designation === 'Manager';
      const isRDDirector = departmentId === 4 && designation === 'Director';
      const isSoftwareDevManager = departmentId === 1 && designation === 'Manager';
      const isSoftwareDevDirector = departmentId === 1 && designation === 'Director';
      const isHR = departmentId === 2;
      const isTopManagement = departmentId === 5 || departmentId === 6;
      const isBranchHeadInMarketing = (departmentId === 3 || normalizedDeptName.includes('marketing')) && 
                                     (normalizedDesignation.includes('branch head') || normalizedDesignation === 'branch head' ||
                                      normalizedDesignation.includes('business head') || normalizedDesignation === 'business head');
      // Check if user is Business Head (any department)
      const isBusinessHead = normalizedDesignation === 'business head' || normalizedDesignation.includes('business head');
      // FSN Approval: Software Development Manager/Director, R&D Manager/Director, HR, Top Management, and Business Head
      const canSeeFSNApproval = isSoftwareDevManager || isSoftwareDevDirector || isRDManager || isRDDirector || isHR || isTopManagement || isBusinessHead;

      if (!canSeeFSNApproval) {
        setFsnApprovalCount(0);
        return;
      }

      try {
        const url = departmentId 
          ? `/api/fsn/approval/count?departmentId=${employee.department_id}`
          : '/api/fsn/approval/count';
        
        const res = await fetch(url, { 
          cache: 'no-store',
          credentials: 'include',
          signal: abortController.signal,
        }).catch(() => null);
        
        if (res?.ok) {
          try {
            const data = await res.json();
            setFsnApprovalCount(data.count || 0);
          } catch {
            // Silently handle JSON parse errors
            setFsnApprovalCount(0);
          }
        } else {
          setFsnApprovalCount(0);
        }
      } catch (error) {
        // Silently handle network errors - don't log to console
        if (error instanceof Error && error.name !== 'AbortError') {
          if (process.env.NODE_ENV === 'development') {
            console.error('Error fetching FSN approval count:', error);
          }
        }
        setFsnApprovalCount(0);
      }
    };

    fetchFsnApprovalCount();
    // Refresh count every 30 seconds
    const interval = setInterval(fetchFsnApprovalCount, 30000);
    return () => {
      abortController.abort();
      clearInterval(interval);
    };
  }, [employee?.employee_id, employee?.department_id, employee?.employee_designation, departmentId]);

  // Fetch Technical Approval FSN count for Associate Directors in Application, R&D Manager/Director, and Software Development Manager/Director
  useEffect(() => {
    if (!employee?.employee_id || typeof window === 'undefined') {
      setTechFsnApprovalCount(0);
      return;
    }

    const abortController = new AbortController();
    
    const fetchTechFsnApprovalCount = async () => {
      if (!employee?.employee_id || abortController.signal.aborted) {
        return;
      }

      const designation = employee.employee_designation || '';
      const normalizedDesignation = designation.toLowerCase().trim();
      const normalizedDeptName = (departmentName || '').toLowerCase().trim();
      
      // Check authorization - same as technical approval page
      const isAssociateDirectorInApplication = normalizedDeptName === 'application' && 
                                               normalizedDesignation === 'associate director';
      const isRDDirector = departmentId === 4 && (normalizedDesignation === 'director' || normalizedDesignation.includes('director'));
      const isRDManager = departmentId === 4 && (normalizedDesignation === 'manager' || normalizedDesignation.includes('manager'));
      const isSoftwareDevDirector = departmentId === 1 && (normalizedDesignation === 'director' || normalizedDesignation.includes('director'));
      const isSoftwareDevManager = departmentId === 1 && (normalizedDesignation === 'manager' || normalizedDesignation.includes('manager'));
      
      const canSeeTechFsnApproval = isAssociateDirectorInApplication || isRDDirector || isRDManager || isSoftwareDevDirector || isSoftwareDevManager;

      if (!canSeeTechFsnApproval) {
        setTechFsnApprovalCount(0);
        return;
      }

      try {
        const res = await fetch('/api/fsn/technical-approval/count', {
          cache: 'no-store',
          signal: abortController.signal,
        }).catch(() => null);
        
        if (res?.ok) {
          try {
            const data = await res.json();
            setTechFsnApprovalCount(data.count || 0);
          } catch {
            setTechFsnApprovalCount(0);
          }
        } else {
          setTechFsnApprovalCount(0);
        }
      } catch (error) {
        // Silently handle errors - only log in development
        if (error instanceof Error && error.name !== 'AbortError') {
          if (process.env.NODE_ENV === 'development') {
            console.error('Error checking technical approval FSN count:', error);
          }
        }
        setTechFsnApprovalCount(0);
      }
    };

    fetchTechFsnApprovalCount();
    // Refresh count every 30 seconds
    const interval = setInterval(fetchTechFsnApprovalCount, 30000);
    return () => {
      abortController.abort();
      clearInterval(interval);
    };
  }, [employee?.employee_id, employee?.department_id, employee?.employee_designation, departmentId, departmentName]);

  useEffect(() => {
    // Auto-open the group that matches the current path (only one group at a time)
    const next: Record<string, boolean> = {};
    // Find the first matching group and open only that one
    for (const m of menuItems) {
      if (m.subItems?.some((s) => pathname?.startsWith(s.href))) {
        next[m.label] = true;
        break; // Only open the first matching group
      }
    }
    setOpenGroups(next); // Replace all groups, only open the matching one
  }, [pathname, menuItems]);

  const isActive = useMemo(() => {
    return (href?: string, isSubItem: boolean = false) => {
      if (!href || !pathname) return false;
      // For root path, require exact match
      if (href === '/') {
        return pathname === '/';
      }
      // For submenu items, require exact match to prevent parent paths from matching
      if (isSubItem) {
        return pathname === href;
      }
      // For top-level menu items, allow matching if pathname starts with href
      return pathname === href || pathname.startsWith(href + '/');
    };
  }, [pathname]);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => {
      // If the clicked group is already open, close it
      if (prev[label]) {
        return { [label]: false };
      }
      // Otherwise, close all groups and open only the clicked one
      return { [label]: true };
    });
  };

  // Handle click on assigned enquiries - clear seen items and reset count
  const handleAssignedEnquiriesClick = () => {
    if (employee?.employee_id) {
      const storageKey = `seen_assigned_enquiries_${employee.employee_id}`;
      try {
        localStorage.removeItem(storageKey);
        setAssignedEnquiriesCount(0);
        setHasAssignments(false);
      } catch (err) {
        console.error('Error clearing seen assigned enquiries:', err);
      }
    }
  };

  // Handle click on unassigned FSN - clear seen items and reset count
  const handleUnassignedFsnClick = () => {
    if (employee?.employee_id) {
      const storageKey = `seen_unassigned_fsn_${employee.employee_id}`;
      try {
        localStorage.removeItem(storageKey);
        setUnassignedFsnCount(0);
      } catch (err) {
        console.error('Error clearing seen unassigned FSN:', err);
      }
    }
  };

  return (
    <aside
      className={`relative border-r border-blue-200/30 bg-gradient-to-b from-slate-50 via-white to-slate-50 shadow-2xl transition-all duration-300 h-screen ${collapsed ? 'w-16' : 'w-64'}`}
      aria-hidden={collapsed}
      suppressHydrationWarning
    >
      {collapsed ? (
        // Collapsed state: Show hamburger button and navigation icons
        <nav className="flex flex-col items-center py-4 h-full gap-3 bg-gradient-to-b from-slate-50 to-white">
          {onToggle && (
            <button
              aria-label="Toggle sidebar"
              onClick={onToggle}
              className="inline-flex items-center justify-center h-10 w-10 rounded-xl hover:bg-blue-50 transition-all hover:scale-105 text-blue-600 mb-2"
              title="Toggle menu"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
          <Image
            src="/techfluent-logo.png"
            alt="Techfluent Logo"
            width={48}
            height={48}
            className="object-contain h-12 mb-2"
            onError={(e) => {
              const target = e.currentTarget as HTMLImageElement;
              target.style.display = 'none';
              const parent = target.parentElement;
              if (parent) {
                parent.innerHTML = `
                  <svg viewBox="0 0 24 24" class="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <path d="M9 22V12h6v10" />
                  </svg>
                `;
              }
            }}
          />
          <div className="flex flex-col gap-2 w-full px-2">
            {menuItems.map((item) => {
              const topActive = isActive(item.href);
              // Use menu items already filtered based on department
              const filteredSubItems = item.subItems;

              if (item.subItems && (!filteredSubItems || filteredSubItems.length === 0)) {
                return null;
              }

              if (item.href) {
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="no-underline hover:no-underline focus:no-underline active:no-underline visited:no-underline"
                    style={{ textDecoration: 'none' }}
                    title={item.label}
                  >
                    <div
                      className={`flex items-center justify-center h-11 w-11 rounded-xl transition-all ${
                        topActive
                          ? 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg'
                          : 'text-gray-600 hover:bg-blue-50 hover:text-blue-600'
                      }`}
                    >
                      <span className="flex h-5 w-5 items-center justify-center">
                        {item.icon}
                      </span>
                    </div>
                  </Link>
                );
              } else {
                // For items with subItems, show the icon but clicking expands (we'll handle this differently)
                return (
                  <div
                    key={item.label}
                    className={`flex items-center justify-center h-11 w-11 rounded-xl transition-all cursor-pointer ${
                      openGroups[item.label]
                        ? 'bg-blue-50 text-blue-600'
                        : 'text-gray-600 hover:bg-blue-50 hover:text-blue-600'
                    }`}
                    title={item.label}
                  >
                    <span className="flex h-5 w-5 items-center justify-center">
                      {item.icon}
                    </span>
                  </div>
                );
              }
            })}
          </div>
        </nav>
      ) : (
        // Expanded state: Show full sidebar
        <nav className="flex flex-col gap-2 h-full overflow-y-auto p-4 bg-gradient-to-b from-slate-50 via-white to-slate-50">
          {/* Company Logo and Hamburger Menu Section */}
          <div className="flex flex-col py-2 mb-1 px-2" suppressHydrationWarning>
            <div className="flex items-center justify-between mb-4" suppressHydrationWarning>
              <div className="flex items-center gap-3">
                <Image
                  src="/techfluent-logo.png"
                  alt="Techfluent Logo"
                  width={120}
                  height={40}
                  className="object-contain h-10"
                  onError={(e) => {
                    // Fallback to icon if logo doesn't exist
                    const target = e.currentTarget as HTMLImageElement;
                    target.style.display = 'none';
                    const parent = target.parentElement;
                    if (parent) {
                      parent.innerHTML = `
                        <svg viewBox="0 0 24 24" class="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" stroke-width="2.5">
                          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                          <path d="M9 22V12h6v10" />
                        </svg>
                      `;
                    }
                  }}
                />
              </div>
              {onToggle && (
                <button
                  aria-label="Toggle sidebar"
                  onClick={onToggle}
                  className="inline-flex items-center justify-center h-8 w-8 rounded-lg hover:bg-blue-50 transition-all hover:scale-105 text-gray-600 hover:text-blue-600"
                  title="Toggle menu"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
              )}
            </div>
          </div>
          
          {/* Navigation Section */}
          <div className="flex-1">
            <div className="flex flex-col gap-1">
        {menuItems.map((item) => {
          const open = !!openGroups[item.label];
          const topActive = isActive(item.href);
          // Use menu items already filtered based on department
          const filteredSubItems = item.subItems;

          if (item.subItems && (!filteredSubItems || filteredSubItems.length === 0)) {
            return null;
          }

          return (
            <div className="relative" key={item.label}>
              {item.href ? (
                <Link
                  href={item.href}
                  className="no-underline hover:no-underline focus:no-underline active:no-underline visited:no-underline"
                  style={{ textDecoration: 'none' }}
                >
                  <span
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
                      topActive
                        ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg'
                        : 'text-gray-700 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 hover:text-blue-700'
                    }`}
                  >
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all ${
                      topActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600 group-hover:bg-blue-100 group-hover:text-blue-600'
                    }`}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                </Link>
              ) : (
                <>
                  <button
                    onClick={() => toggleGroup(item.label)}
                    className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-bold transition-all ${
                      open 
                        ? 'text-blue-700 bg-gradient-to-r from-blue-50 to-indigo-50' 
                        : 'text-gray-700 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 hover:text-blue-700'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                        open ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600 group-hover:bg-blue-100 group-hover:text-blue-600'
                      }`}>{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className={`transition-transform text-gray-400 ${open ? 'rotate-90 text-blue-600' : ''}`}>
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="m9 6 6 6-6 6"/>
                      </svg>
                    </span>
                  </button>

                  {filteredSubItems && (
                    <div className={`${open ? 'mt-2 ml-8 space-y-1' : 'hidden'}`}>
                      {filteredSubItems.map((sub) => {
                        const active = isActive(sub.href, true);
                        return (
                          <Link
                            href={sub.href}
                            key={sub.href}
                            className="no-underline hover:no-underline focus:no-underline active:no-underline visited:no-underline"
                            style={{ textDecoration: 'none' }}
                            onClick={() => {
                              if (sub.href === "/enquiry/my-assignments") {
                                handleAssignedEnquiriesClick();
                              } else if (sub.href === "/fsn/unassigned") {
                                handleUnassignedFsnClick();
                              }
                            }}
                          >
                            <span
                              className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                                active
                                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-md'
                                  : 'text-gray-600 hover:bg-blue-50 hover:text-blue-700'
                              }`}
                            >
                              <span className="truncate">
                                {sub.label}
                              </span>
                              {sub.href === "/enquiry/my-assignments" && assignedEnquiriesCount > 0 && (
                                <span className={`flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[10px] font-bold ${
                                  active 
                                    ? 'bg-white/20 text-white ring-1 ring-white/30' 
                                    : 'bg-blue-500 text-white shadow-sm'
                                }`}>
                                  {assignedEnquiriesCount > 99 ? '99+' : assignedEnquiriesCount}
                                </span>
                              )}
                              {sub.href === "/fsn/unassigned" && unassignedFsnCount > 0 && (
                                <span className={`flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[10px] font-bold ${
                                  active 
                                    ? 'bg-white/20 text-white ring-1 ring-white/30' 
                                    : 'bg-red-500 text-white shadow-sm'
                                }`}>
                                  {unassignedFsnCount > 99 ? '99+' : unassignedFsnCount}
                                </span>
                              )}
                              {sub.href === "/fsn/technical-approval/list" && techFsnApprovalCount > 0 && (
                                <span className={`flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[10px] font-bold ${
                                  active 
                                    ? 'bg-white/20 text-white ring-1 ring-white/30' 
                                    : 'bg-orange-500 text-white shadow-sm'
                                }`}>
                                  {techFsnApprovalCount > 99 ? '99+' : techFsnApprovalCount}
                                </span>
                              )}
                              {sub.href === "/fsn/approval/list" && fsnApprovalCount > 0 && (
                                <span className={`flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[10px] font-bold ${
                                  active 
                                    ? 'bg-white/20 text-white ring-1 ring-white/30' 
                                    : 'bg-orange-500 text-white shadow-sm'
                                }`}>
                                  {fsnApprovalCount > 99 ? '99+' : fsnApprovalCount}
                                </span>
                              )}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
            </div>
          </div>
        </nav>
      )}
    </aside>
  );
}
