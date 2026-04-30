// hooks/useEmployeeSession.ts
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';

interface Employee {
  employee_id: number;
  employee_number: string;
  employee_short_name?: string;
  employee_email: string;
  employee_first_name: string;
  employee_last_name: string;
  employee_dob?: string;
  employee_photo?: string | null;
  employee_designation?: string | null;
  department_id?: number | null;
  department_name?: string | null;
}

export const useEmployeeSession = () => {
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const loadEmployee = async () => {
      try {
        // First, try to load from sessionStorage
        const employeeData = sessionStorage.getItem('loggedInEmployee');
        if (employeeData) {
          const parsed = JSON.parse(employeeData) as Employee;
          setEmployee(parsed);

          // If DOB, photo, designation, or department_id is missing, fetch by employee number to enrich
          if ((!parsed.employee_dob || !parsed.employee_photo || !parsed.employee_designation || !parsed.department_id) && parsed.employee_number) {
            try {
              const res = await fetch(`/api/employee/by-number/${encodeURIComponent(parsed.employee_number)}`, { cache: 'no-store' });
              if (res.ok) {
                const data = await res.json();
                const enriched: Employee = { ...parsed, ...data.employee };
                setEmployee(enriched);
                sessionStorage.setItem('loggedInEmployee', JSON.stringify(enriched));
              }
            } catch (e) {
              // ignore network errors, keep minimal session
            }
          }
        } else {
          // If sessionStorage is empty, try to fetch from server using cookies
          try {
            const res = await fetch('/api/auth/session', { cache: 'no-store' });
            if (res.ok) {
              const data = await res.json();
              if (data.employee) {
                setEmployee(data.employee);
                // Store in sessionStorage for future use
                sessionStorage.setItem('loggedInEmployee', JSON.stringify(data.employee));
              }
            }
          } catch (e) {
            // ignore network errors, user will be redirected to login if not authenticated
          }
        }
      } catch (error) {
        console.error('Error loading employee session:', error);
      } finally {
        setLoading(false);
      }
    };

    loadEmployee();
  }, []);

  // Re-check session on route change (e.g., after navigating from /login to /)
  useEffect(() => {
    if (employee) return;
    const checkSession = async () => {
      try {
        const employeeData = sessionStorage.getItem('loggedInEmployee');
        if (employeeData) {
          const parsed = JSON.parse(employeeData) as Employee;
          setEmployee(parsed);
        } else {
          // If sessionStorage is empty, try to fetch from server using cookies
          try {
            const res = await fetch('/api/auth/session', { cache: 'no-store' });
            if (res.ok) {
              const data = await res.json();
              if (data.employee) {
                setEmployee(data.employee);
                sessionStorage.setItem('loggedInEmployee', JSON.stringify(data.employee));
              }
            }
          } catch (e) {
            // ignore network errors
          }
        }
      } catch {}
    };
    checkSession();
  }, [pathname, employee]);

  // Listen for explicit session update events from login page
  useEffect(() => {
    const onUpdated = async () => {
      try {
        const employeeData = sessionStorage.getItem('loggedInEmployee');
        if (employeeData) {
          const parsed = JSON.parse(employeeData) as Employee;
          setEmployee(parsed);

          // Enrich employee data if DOB, photo, designation, or department_id is missing
          if ((!parsed.employee_dob || !parsed.employee_photo || !parsed.employee_designation || !parsed.department_id) && parsed.employee_number) {
            try {
              const res = await fetch(`/api/employee/by-number/${encodeURIComponent(parsed.employee_number)}`, { cache: 'no-store' });
              if (res.ok) {
                const data = await res.json();
                const enriched: Employee = { ...parsed, ...data.employee };
                setEmployee(enriched);
                sessionStorage.setItem('loggedInEmployee', JSON.stringify(enriched));
              }
            } catch (e) {
              // ignore network errors, keep minimal session
            }
          }
        }
      } catch {}
    };
    window.addEventListener('employee-session-updated', onUpdated as EventListener);
    return () => window.removeEventListener('employee-session-updated', onUpdated as EventListener);
  }, []);

  const logout = useCallback(() => {
    // Clear session storage first
    try {
      sessionStorage.removeItem('loggedInEmployee');
    } catch (e) {
      // Ignore errors if sessionStorage is not available
    }
    // Clear employee state
    setEmployee(null);
    // Force a hard navigation to ensure state is completely reset
    window.location.href = '/login';
  }, []);

  const requireAuth = useCallback(() => {
    if (!loading && !employee) {
      router.push('/login');
      return false;
    }
    return true;
  }, [loading, employee, router]);

  return {
    employee,
    loading,
    logout,
    requireAuth,
    isLoggedIn: !!employee,
  };
};