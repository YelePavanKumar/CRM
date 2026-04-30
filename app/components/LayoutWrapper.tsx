"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import CollapsibleSidebar from "./CollapsibleSidebar";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import { useTheme } from "../hooks/useTheme";
import { useEffect, useRef, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

interface Notification {
  notification_id: number;
  notification_type: string;
  notification_title: string;
  notification_message: string;
  notification_link_url: string | null;
  notification_created_on: string;
  notification_read_on: string | null;
}

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { employee, logout, loading: sessionLoading } = useEmployeeSession();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const profileDropdownRef = useRef<HTMLDivElement | null>(null);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const [hasMounted, setHasMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ type: string; id: number; title: string; subtitle: string; url: string }>>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement | null>(null);
  const [profileButtonRect, setProfileButtonRect] = useState<DOMRect | null>(null);
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const [notificationButtonRect, setNotificationButtonRect] = useState<DOMRect | null>(null);
  const notificationButtonRef = useRef<HTMLButtonElement | null>(null);
  const notificationsDropdownRef = useRef<HTMLDivElement | null>(null);
  const [departmentName, setDepartmentName] = useState<string | null>(null);
  const [currentYear, setCurrentYear] = useState<number | null>(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [passwordFormData, setPasswordFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    setCurrentYear(new Date().getUTCFullYear());
  }, []);

  const getEmployeePhotoSrc = (raw?: string | null) => {
    if (!raw) return '/window.svg';
    try {
      let src = String(raw).replace(/\\\\/g, '/').replace(/\\/g, '/');
      const idx = src.lastIndexOf('/uploads/');
      if (idx !== -1) src = src.slice(idx);
      if (!src.startsWith('http') && !src.startsWith('/')) src = `/${src}`;
      return src;
    } catch {
      return '/window.svg';
    }
  };

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      // Check if click is outside profile button and dropdown
      if (profileOpen) {
        const isClickInProfileButton = profileRef.current?.contains(target);
        const isClickInProfileDropdown = profileDropdownRef.current?.contains(target);
        if (!isClickInProfileButton && !isClickInProfileDropdown) {
          setProfileOpen(false);
        }
      }
      // Check if click is outside notifications
      if (notificationsOpen) {
        const isClickInNotificationButton = notificationButtonRef.current?.contains(target);
        const isClickInNotificationsDropdown = notificationsDropdownRef.current?.contains(target);
        if (!isClickInNotificationButton && !isClickInNotificationsDropdown) {
          setNotificationsOpen(false);
        }
      }
      // Check if click is outside search
      if (searchOpen && searchRef.current && !searchRef.current.contains(target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [profileOpen, notificationsOpen, searchOpen]);

  useEffect(() => {
    setProfileOpen(false);
    setNotificationsOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  // Search functionality
  useEffect(() => {
    const performSearch = async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        setSearchOpen(false);
        return;
      }

      setSearchLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}&limit=8`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.results || []);
          setSearchOpen(true);
        }
      } catch (error) {
        console.error('Search error:', error);
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    };

    const timeoutId = setTimeout(performSearch, 300); // Debounce search
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // Update profile button position when window resizes or scrolls
  useEffect(() => {
    if (!profileOpen || !profileButtonRef.current) return;

    const updatePosition = () => {
      if (profileButtonRef.current) {
        const rect = profileButtonRef.current.getBoundingClientRect();
        setProfileButtonRect(rect);
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [profileOpen]);

  // Update notification button position when window resizes or scrolls
  useEffect(() => {
    if (!notificationsOpen || !notificationButtonRef.current) return;

    const updatePosition = () => {
      if (notificationButtonRef.current) {
        const rect = notificationButtonRef.current.getBoundingClientRect();
        setNotificationButtonRect(rect);
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [notificationsOpen]);

  // Fetch department name if missing
  useEffect(() => {
    if (employee?.department_id && !employee.department_name && !departmentName) {
      const fetchDepartmentName = async () => {
        try {
          const res = await fetch(`/api/department/${employee.department_id}`);
          if (res.ok) {
            const data = await res.json();
            setDepartmentName(data.department_name || null);
          }
        } catch (error) {
          console.error('Failed to fetch department name:', error);
        }
      };
      fetchDepartmentName();
    } else if (employee?.department_name) {
      setDepartmentName(employee.department_name);
    }
  }, [employee?.department_id, employee?.department_name, departmentName]);

  // Check fullscreen state
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      // Enter fullscreen
      const docEl = document.documentElement as any;
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      } else if (docEl.mozRequestFullScreen) {
        docEl.mozRequestFullScreen();
      } else if (docEl.msRequestFullscreen) {
        docEl.msRequestFullscreen();
      }
    } else {
      // Exit fullscreen
      const doc = document as any;
      if (doc.exitFullscreen) {
        doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      } else if (doc.mozCancelFullScreen) {
        doc.mozCancelFullScreen();
      } else if (doc.msExitFullscreen) {
        doc.msExitFullscreen();
      }
    }
  };

  const toggleTheme = () => {
    if (resolvedTheme === 'light') {
      setTheme('dark');
    } else {
      setTheme('light');
    }
  };

  useEffect(() => {
    if (employee?.employee_id) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000); // Poll every 30 seconds
      return () => clearInterval(interval);
    }
  }, [employee]);

  const fetchUnreadCount = async () => {
    if (!employee?.employee_id) return;
    try {
      const res = await fetch(`/api/notifications/unread-count?employee_id=${employee.employee_id}`, {
        cache: 'no-store',
        credentials: 'include'
      });
      
      if (res.ok) {
        try {
          const data = await res.json();
          setUnreadCount(data.unread_count || 0);
        } catch (parseError) {
          // Silently handle JSON parse errors
          setUnreadCount(0);
        }
      } else {
        setUnreadCount(0);
      }
    } catch (error) {
      // Silently handle network errors - don't log to console
      setUnreadCount(0);
    }
  };

  const fetchNotifications = async () => {
    if (!employee?.employee_id) return;
    setLoadingNotifications(true);
    try {
      const res = await fetch(`/api/notifications?employee_id=${employee.employee_id}&limit=10`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setLoadingNotifications(false);
    }
  };

  const markAsRead = async (notificationId: number) => {
    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notification_id: notificationId }),
      });

      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.notification_id === notificationId ? { ...n, notification_read_on: new Date().toISOString() } : n
          )
        );
        fetchUnreadCount();
      }
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const markAllAsRead = async () => {
    if (!employee?.employee_id) return;
    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee_id: employee.employee_id, mark_all: true }),
      });

      if (res.ok) {
        fetchNotifications();
        fetchUnreadCount();
      }
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  };

  const deleteNotification = async (notificationId: number) => {
    if (!employee?.employee_id) return;
    try {
      const res = await fetch(`/api/notifications?employee_id=${employee.employee_id}&notification_id=${notificationId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => n.notification_id !== notificationId));
        fetchUnreadCount();
      }
    } catch (error) {
      console.error('Failed to delete notification:', error);
    }
  };

  const clearAllNotifications = async () => {
    if (!employee?.employee_id) return;
    try {
      const res = await fetch(`/api/notifications?employee_id=${employee.employee_id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch (error) {
      console.error('Failed to clear all notifications:', error);
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPasswordFormData({ ...passwordFormData, [e.target.name]: e.target.value });
    setPasswordError('');
    setPasswordSuccess('');
  };

  const handlePasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    setChangingPassword(true);

    // Validation
    if (!passwordFormData.currentPassword || !passwordFormData.newPassword || !passwordFormData.confirmPassword) {
      setPasswordError('All fields are required');
      setChangingPassword(false);
      return;
    }

    if (passwordFormData.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long');
      setChangingPassword(false);
      return;
    }

    if (passwordFormData.newPassword !== passwordFormData.confirmPassword) {
      setPasswordError('New password and confirm password do not match');
      setChangingPassword(false);
      return;
    }

    if (passwordFormData.currentPassword === passwordFormData.newPassword) {
      setPasswordError('New password must be different from current password');
      setChangingPassword(false);
      return;
    }

    try {
      const res = await fetch('/api/settings/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: employee?.employee_id,
          currentPassword: passwordFormData.currentPassword,
          newPassword: passwordFormData.newPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        let errorMessage = data.message || 'Failed to change password';
        if (errorMessage.includes('Current password is incorrect')) {
          errorMessage = 'The current password you entered is incorrect. Please make sure you are entering the exact same password you use to log in.';
        }
        setPasswordError(errorMessage);
        setChangingPassword(false);
        return;
      }

      setPasswordSuccess('Password changed successfully!');
      setPasswordFormData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });

      // Close modal after 2 seconds
      setTimeout(() => {
        setChangePasswordOpen(false);
        setPasswordSuccess('');
      }, 2000);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'An error occurred');
      setChangingPassword(false);
    } finally {
      setChangingPassword(false);
    }
  };

  const toggleNotifications = async () => {
    if (!notificationsOpen) {
      // First fetch notifications
      await fetchNotifications();
      // Automatically mark all notifications as read when opening the dropdown
      if (employee?.employee_id) {
        try {
          const res = await fetch('/api/notifications/mark-read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ employee_id: employee.employee_id, mark_all: true }),
          });
          
          if (res.ok) {
            // Update unread count immediately
            setUnreadCount(0);
            // Update local state to mark all as read
            setNotifications((prev) =>
              prev.map((n) => ({ ...n, notification_read_on: new Date().toISOString() }))
            );
            // Refresh unread count from server to ensure sync
            fetchUnreadCount();
          }
        } catch (error) {
          console.error('Failed to mark notifications as read:', error);
        }
      }
    }
    setNotificationsOpen((v) => !v);
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'enquiry':
        return (
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z" />
          </svg>
        );
      case 'fsn':
        return (
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
          </svg>
        );
      case 'order_approval':
      case 'order_review':
        return (
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      default:
        return (
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4m0-4h.01" />
          </svg>
        );
    }
  };

  // ✅ Check if we are on login, register, or forgot password page
  const isAuthPage =
    pathname === "/login" ||
    pathname === "/employee/add" ||
    pathname === "/forgot-password";

  // ✅ If on root path and not authenticated, redirect immediately without showing layout
  useEffect(() => {
    if (pathname === "/" && !sessionLoading && !employee) {
      window.location.href = '/login';
    }
  }, [pathname, sessionLoading, employee]);

  if (isAuthPage) {
    // ✅ Show only the login/register page without sidebar, header, footer
    return (
      <main className="w-full min-h-screen flex items-center justify-center bg-white">
        {children}
      </main>
    );
  }

  // ✅ If on root path and not authenticated (or still loading), don't render layout
  if (pathname === "/" && (!employee || sessionLoading)) {
    return null;
  }

  // ✅ Default Layout with Header, Sidebar, Footer
  return (
    <div
      className="h-screen overflow-hidden flex flex-col"
      suppressHydrationWarning
    >
      <div
        className="flex-1 grid grid-rows-[auto_1fr] grid-cols-[auto_1fr] overflow-hidden"
        style={{ gridTemplateColumns: hasMounted ? (sidebarCollapsed ? '64px 1fr' : '256px 1fr') : '256px 1fr' }}
        suppressHydrationWarning
      >
      {/* Header */}
      <header className="col-span-2 flex items-center justify-between px-6 py-2 bg-gradient-to-r from-slate-900 via-blue-900 to-slate-900 text-white shadow-2xl border-b border-blue-800/30 backdrop-blur-sm relative z-50" suppressHydrationWarning>
        {/* Left Section: Branding */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg ring-2 ring-blue-400/20">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <path d="M9 22V12h6v10" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold text-white tracking-tight">Techfluent CRM</span>
              <span className="text-[9px] text-blue-200 font-medium">Enterprise Solution</span>
            </div>
          </div>
        </div>

        {/* Middle Section: Search Bar */}
        <div className="flex-1 max-w-xl mx-4 relative" ref={searchRef}>
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none z-10">
              {searchLoading ? (
                <svg className="animate-spin h-4 w-4 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                  <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m11.31 11.31l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m11.31-11.31l2.83-2.83" />
                </svg>
              ) : (
                <svg className="h-4 w-4 text-blue-300 group-hover:text-blue-400 group-focus-within:text-blue-400 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
              )}
            </div>
            <input
              type="text"
              placeholder="Search customers, orders, enquiries..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => {
                if (searchResults.length > 0) {
                  setSearchOpen(true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchOpen(false);
                  setSearchQuery('');
                } else if (e.key === 'Enter' && searchResults.length > 0) {
                  e.preventDefault();
                  router.push(searchResults[0].url);
                  setSearchOpen(false);
                  setSearchQuery('');
                }
              }}
              className="w-full pl-10 pr-4 py-1.5 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg text-xs text-white placeholder-blue-200/70 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400/50 transition-all shadow-lg hover:bg-white/15"
            />
          </div>

          {/* Search Results Dropdown */}
          {searchOpen && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 max-h-96 overflow-y-auto z-[9999] backdrop-blur-sm">
              <div className="p-1.5">
                {searchResults.map((result, index) => (
                  <Link
                    key={`${result.type}-${result.id}-${index}`}
                    href={result.url}
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-gradient-to-r hover:from-blue-50 hover:to-purple-50 transition-all cursor-pointer border border-transparent hover:border-blue-200"
                  >
                    <div className="flex-shrink-0 mt-0.5">
                      <div className={`h-7 w-7 rounded-lg flex items-center justify-center shadow-sm ${
                        result.type === 'Customer' ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white' :
                        result.type === 'Employee' ? 'bg-gradient-to-br from-green-500 to-green-600 text-white' :
                        result.type === 'Product' ? 'bg-gradient-to-br from-purple-500 to-purple-600 text-white' :
                        result.type === 'Enquiry' ? 'bg-gradient-to-br from-yellow-500 to-yellow-600 text-white' :
                        result.type === 'FSN' ? 'bg-gradient-to-br from-orange-500 to-orange-600 text-white' :
                        result.type === 'Proposal' ? 'bg-gradient-to-br from-indigo-500 to-indigo-600 text-white' :
                        'bg-gradient-to-br from-gray-400 to-gray-500 text-white'
                      }`}>
                        <span className="text-[10px] font-bold">{result.type.charAt(0)}</span>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-gray-900 truncate">{result.title}</div>
                      {result.subtitle && (
                        <div className="text-[10px] text-gray-500 truncate mt-0.5">{result.subtitle}</div>
                      )}
                      <div className="text-[10px] text-gray-400 mt-1 font-medium">{result.type}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {searchOpen && searchQuery.trim().length >= 2 && searchResults.length === 0 && !searchLoading && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-lg shadow-xl border border-gray-200 z-[9999]">
              <div className="p-4 text-center text-sm text-gray-500">
                No results found
              </div>
            </div>
          )}
        </div>

        {/* Right Section: Icons and Profile */}
        <div className="flex items-center gap-2">
          {hasMounted && employee && (
            <>
              {/* Notifications Dropdown */}
              <div className="relative">
              <button
                ref={notificationButtonRef}
                aria-label="Notifications"
                onClick={(e) => {
                  if (notificationButtonRef.current) {
                    const rect = notificationButtonRef.current.getBoundingClientRect();
                    setNotificationButtonRect(rect);
                  }
                  toggleNotifications();
                }}
                className="relative p-2 rounded-lg hover:bg-white/10 transition-all hover:scale-105"
                title="Notifications"
              >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0 1 18 14.158V11a6.002 6.002 0 0 0-4-5.659V5a2 2 0 1 0-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
                  </svg>
                  {unreadCount > 0 && (
                    <span className="absolute top-0 right-0 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-red-500 to-red-600 rounded-full min-w-[1.25rem] shadow-lg ring-2 ring-white/20">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && hasMounted && notificationButtonRect && typeof window !== 'undefined' && createPortal(
                  <div
                    ref={notificationsDropdownRef}
                    className="fixed w-[360px] max-h-[calc(100vh-5rem)] rounded-2xl border border-gray-200/80 bg-white/95 backdrop-blur-xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] z-[99999] overflow-hidden flex flex-col transition-all duration-300 ease-out"
                    style={{
                      right: `${Math.max(16, window.innerWidth - notificationButtonRect.right)}px`,
                      top: `${notificationButtonRect.bottom + 8}px`,
                      maxWidth: `${Math.min(360, window.innerWidth - 32)}px`,
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-gray-200/60 bg-gradient-to-r from-white to-gray-50/50">
                      <div className="flex items-center gap-1.5">
                        <div className="h-6 w-6 rounded-lg bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
                          <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0 1 18 14.158V11a6.002 6.002 0 0 0-4-5.659V5a2 2 0 1 0-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
                          </svg>
                        </div>
                        <h3 className="text-[9px] font-bold text-gray-900 tracking-tight">Notifications</h3>
                        {unreadCount > 0 && (
                          <span className="px-1 py-0.5 text-[9px] font-bold text-white bg-gradient-to-r from-purple-500 to-blue-600 rounded-full shadow-md">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllAsRead}
                            className="px-1.5 py-0.5 text-[9px] text-purple-600 hover:text-purple-700 hover:bg-purple-50 font-semibold rounded-lg transition-all duration-200"
                          >
                            Mark all read
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <button
                            onClick={clearAllNotifications}
                            className="px-1.5 py-0.5 text-[9px] text-red-500 hover:text-red-600 hover:bg-red-50 font-semibold rounded-lg transition-all duration-200"
                            title="Clear all notifications"
                          >
                            Clear all
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Notifications List */}
                    <div className="overflow-y-auto flex-1 bg-gradient-to-b from-gray-50/50 to-white">
                      {loadingNotifications ? (
                        <div className="p-12 text-center">
                          <div className="inline-flex items-center gap-1.5 text-gray-500">
                            <div className="h-3.5 w-3.5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-[10px] font-medium">Loading...</span>
                          </div>
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="p-12 text-center">
                          <div className="mx-auto h-10 w-10 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center mb-2">
                            <svg className="h-5 w-5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0 1 18 14.158V11a6.002 6.002 0 0 0-4-5.659V5a2 2 0 1 0-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
                            </svg>
                          </div>
                          <p className="text-[10px] font-semibold text-gray-600 mb-0.5">No notifications</p>
                          <p className="text-[9px] text-gray-500">You're all caught up!</p>
                        </div>
                      ) : (
                        <div>
                          {notifications.slice(0, 5).map((notification) => {
                            const isUnread = !notification.notification_read_on;
                            const notificationDate = new Date(notification.notification_created_on);
                            const now = new Date();
                            const diffInHours = Math.floor((now.getTime() - notificationDate.getTime()) / (1000 * 60 * 60));
                            const timeAgo = diffInHours < 1 
                              ? 'Just now' 
                              : diffInHours === 1 
                              ? '1 hour ago' 
                              : `${diffInHours} hours ago`;
                            const dateStr = notificationDate.toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            });

                            return (
                              <div
                                key={notification.notification_id}
                                className={`group relative px-2.5 py-1.5 hover:bg-gradient-to-r hover:from-purple-50/50 hover:to-blue-50/30 transition-all duration-300 border-l-4 ${
                                  isUnread 
                                    ? 'bg-gradient-to-r from-blue-50/40 to-purple-50/20 border-l-purple-500 shadow-sm' 
                                    : 'bg-white border-l-transparent hover:border-l-gray-300'
                                }`}
                              >
                                <div className="flex items-start gap-2">
                                  {/* Icon with enhanced styling */}
                                  <div className="flex-shrink-0 relative">
                                    <div className={`h-7 w-7 rounded-xl flex items-center justify-center shadow-md transition-transform duration-300 group-hover:scale-110 ${
                                      isUnread 
                                        ? 'bg-gradient-to-br from-purple-500 to-blue-600 text-white' 
                                        : 'bg-gradient-to-br from-gray-100 to-gray-200 text-gray-600'
                                    }`}>
                                      <div className="scale-65">
                                        {getNotificationIcon(notification.notification_type)}
                                      </div>
                                    </div>
                                    {isUnread && (
                                      <div className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 bg-gradient-to-br from-green-400 to-green-500 rounded-full border-2 border-white shadow-lg flex items-center justify-center">
                                        <div className="h-0.5 w-0.5 bg-white rounded-full animate-pulse"></div>
                                      </div>
                                    )}
                                  </div>

                                  {/* Content */}
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-1.5 mb-0.5">
                                      <div className="flex-1">
                                        <h4 className={`text-[10px] font-bold leading-tight mb-0.5 ${
                                          isUnread ? 'text-gray-900' : 'text-gray-800'
                                        }`}>
                                          {notification.notification_title}
                                        </h4>
                                        <div className="flex items-center gap-1 mb-0.5">
                                          <div className="flex items-center gap-0.5 text-[9px] text-gray-500">
                                            <svg className="w-2 h-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                              <circle cx="12" cy="12" r="10" />
                                              <polyline points="12 6 12 12 16 14" />
                                            </svg>
                                            <span>{timeAgo}</span>
                                          </div>
                                          <span className="text-gray-300 text-[9px]">•</span>
                                          <div className="flex items-center gap-0.5 text-[9px] text-gray-500">
                                            <svg className="w-2 h-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                              <line x1="16" y1="2" x2="16" y2="6" />
                                              <line x1="8" y1="2" x2="8" y2="6" />
                                              <line x1="3" y1="10" x2="21" y2="10" />
                                            </svg>
                                            <span>{dateStr}</span>
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                        {isUnread && (
                                          <button
                                            onClick={() => markAsRead(notification.notification_id)}
                                            className="p-0.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-all duration-200"
                                            title="Mark as read"
                                          >
                                            <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                              <path d="M5 13l4 4L19 7" />
                                            </svg>
                                          </button>
                                        )}
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            deleteNotification(notification.notification_id);
                                          }}
                                          className="p-0.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all duration-200"
                                          title="Delete notification"
                                        >
                                          <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                          </svg>
                                        </button>
                                      </div>
                                    </div>

                                    {/* Message Box with enhanced styling */}
                                    {notification.notification_message && (
                                      <div className="mt-1 p-1.5 bg-white/80 backdrop-blur-sm rounded-lg border border-gray-200/60 shadow-sm hover:shadow-md transition-shadow duration-200">
                                        <p className="text-[9px] text-gray-700 leading-relaxed">{notification.notification_message}</p>
                                      </div>
                                    )}

                                    {/* Action Buttons for approval notifications */}
                                    {notification.notification_type === 'order_approval' && (
                                      <div className="mt-0.5 flex items-center gap-0.5">
                                        <button
                                          onClick={async () => {
                                            // Cancel: Just mark as read and close
                                            await markAsRead(notification.notification_id);
                                            setNotificationsOpen(false);
                                          }}
                                          className="px-1 py-0.5 text-[9px] font-medium text-gray-700 bg-gray-200 rounded hover:bg-gray-300 transition"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          onClick={async () => {
                                            if (!employee?.employee_id) {
                                              alert('Please login to approve orders');
                                              return;
                                            }

                                            try {
                                              // Extract order number from notification message (e.g., "Order CO-0001")
                                              const orderMatch = notification.notification_message?.match(/Order\s+([A-Z]+-\d+)/i);
                                              if (!orderMatch) {
                                                // If can't extract, navigate to approvals page
                                                router.push('/customerorder/approvals');
                                                setNotificationsOpen(false);
                                                return;
                                              }

                                              const orderNum = orderMatch[1];
                                              
                                              // Get all pending orders from approvals API
                                              const ordersRes = await fetch(`/api/customerorder/approvals?employee_id=${employee.employee_id}&limit=100`);
                                              const ordersData = await ordersRes.json();
                                              
                                              if (ordersData.success) {
                                                // Find the order by order number
                                                const order = ordersData.data?.find((o: any) => o.customerorder_num === orderNum);
                                                
                                                if (order) {
                                                  // Approve the order directly
                                                  const approveRes = await fetch('/api/customerorder/approvals', {
                                                    method: 'POST',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({
                                                      customerorder_id: order.customerorder_id,
                                                      employee_id: employee.employee_id,
                                                      action: 'approve'
                                                    })
                                                  });
                                                  
                                                  const result = await approveRes.json();
                                                  if (result.success) {
                                                    // Mark notification as read and refresh
                                                    await markAsRead(notification.notification_id);
                                                    fetchNotifications();
                                                    fetchUnreadCount();
                                                    setNotificationsOpen(false);
                                                    alert('Order approved successfully!');
                                                  } else {
                                                    alert(result.message || 'Failed to approve order');
                                                  }
                                                } else {
                                                  // Order not found or already approved, navigate to approvals page
                                                  router.push('/customerorder/approvals');
                                                  setNotificationsOpen(false);
                                                }
                                              } else {
                                                // If API fails, navigate to approvals page
                                                router.push('/customerorder/approvals');
                                                setNotificationsOpen(false);
                                              }
                                            } catch (error) {
                                              console.error('Error approving order:', error);
                                              // On error, navigate to approvals page
                                              router.push('/customerorder/approvals');
                                              setNotificationsOpen(false);
                                            }
                                          }}
                                          className="px-1 py-0.5 text-[9px] font-medium text-white bg-purple-600 rounded hover:bg-purple-700 transition"
                                        >
                                          Approve
                                        </button>
                                      </div>
                                    )}

                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Footer - See More */}
                    {notifications.length > 5 && (
                      <div className="px-2.5 py-1.5 bg-gradient-to-r from-white to-gray-50/50 border-t border-gray-200/60 text-center">
                        <Link
                          href="/notifications"
                          onClick={() => setNotificationsOpen(false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold text-white bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 transform hover:scale-105"
                        >
                          See More
                          <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </Link>
                      </div>
                    )}
                  </div>,
                  document.body
                )}
              </div>

              {/* Theme Toggle */}
              <button
                aria-label="Theme"
                onClick={toggleTheme}
                className="p-2 rounded-lg hover:bg-white/10 transition-all hover:scale-105"
                title={resolvedTheme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              >
                {resolvedTheme === 'light' ? (
                  // Moon icon for dark mode (clicking will switch to dark)
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                ) : (
                  // Sun icon for light mode (clicking will switch to light)
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="5" />
                    <path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                  </svg>
                )}
              </button>

              {/* Expand/Fullscreen Icon */}
              <button
                aria-label="Fullscreen"
                onClick={toggleFullscreen}
                className="p-2 rounded-lg hover:bg-white/10 transition-all hover:scale-105"
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              >
                {isFullscreen ? (
                  // Exit fullscreen icon
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
                  </svg>
                ) : (
                  // Enter fullscreen icon
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                  </svg>
                )}
              </button>

              {/* Profile Dropdown */}
              <div className="relative" ref={profileRef}>
              <button
                ref={profileButtonRef}
                aria-label="Profile"
                onClick={(e) => {
                  if (profileButtonRef.current) {
                    const rect = profileButtonRef.current.getBoundingClientRect();
                    setProfileButtonRect(rect);
                  }
                  setProfileOpen((v) => !v);
                }}
                className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white/10 transition-all hover:scale-105"
              >
                <div className="h-7 w-7 rounded-full overflow-hidden ring-2 ring-white/40 shadow-lg">
                  <img
                    src={getEmployeePhotoSrc(employee.employee_photo)}
                    alt="Employee photo"
                    width={28}
                    height={28}
                    className="object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/window.svg'; }}
                  />
                </div>
                <div className="leading-tight hidden sm:block text-left">
                  <div className="text-[11px] font-semibold text-white">
                    {employee.employee_first_name}
                  </div>
                  <div className="text-[9px] text-blue-200 font-medium">
                    {employee.employee_designation}
                  </div>
                </div>
                <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 text-white transition ${profileOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {profileOpen && hasMounted && profileButtonRect && typeof window !== 'undefined' && createPortal(
                <div 
                  ref={profileDropdownRef}
                  className="fixed w-64 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 backdrop-blur-xl shadow-2xl p-3 z-[9999] max-h-[calc(100vh-5rem)] overflow-y-auto"
                  style={{
                    right: `${Math.max(16, window.innerWidth - profileButtonRect.right)}px`,
                    top: `${profileButtonRect.bottom + 8}px`,
                    maxWidth: `${Math.min(256, window.innerWidth - 32)}px`,
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                    <div className="h-12 w-12 rounded-xl overflow-hidden shadow-lg">
                      <img
                        src={getEmployeePhotoSrc(employee.employee_photo)}
                        alt="Employee photo"
                        width={48}
                        height={48}
                        className="object-cover"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/window.svg'; }}
                      />
                    </div>
                    <div className="leading-tight flex-1">
                      <div className="text-sm font-bold text-white">
                        {employee.employee_first_name} {employee.employee_last_name}
                      </div>
                      <div className="text-xs text-blue-300 font-medium">{employee.employee_number}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{employee.employee_designation}</div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    {/* Edit Profile */}
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        setTimeout(() => {
                          router.push('/settings');
                        }, 0);
                      }}
                      className="w-full px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10 rounded-lg flex items-center gap-3 transition-all duration-200"
                      
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                        <path d="M16 11l2 2 4-4" />
                      </svg>
                      <span>Edit Profile</span>
                    </button>

                    {/* Change Password */}
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        setChangePasswordOpen(true);
                      }}
                      className="w-full px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10 rounded-lg flex items-center gap-3 transition-all duration-200"
                      
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      <span>Change Password</span>
                    </button>

                    {/* Separator */}
                    <div className="border-t border-white/10 my-1"></div>

                    {/* Logout */}
                    <button
                      onClick={async () => {
                        setProfileOpen(false);
                        try {
                          await fetch('/api/logout', { method: 'POST' });
                        } catch (error) {
                          console.error('Logout API error:', error);
                        }
                        logout();
                      }}
                      className="w-full px-3 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/20 hover:text-red-300 rounded-lg flex items-center gap-3 transition-all duration-200"
                      
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                      </svg>
                      <span>Logout</span>
                    </button>
                  </div>
                </div>,
                document.body
              )}
              </div>
            </>
          )}
        </div>
      </header>

      {/* Sidebar */}
      <CollapsibleSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((v) => !v)} />

      {/* Main Content */}
      <main className={`p-4 overflow-y-auto min-h-0 ${
        resolvedTheme === 'dark' 
          ? 'bg-gray-900 text-gray-100' 
          : 'bg-gradient-to-br from-gray-50 via-white to-gray-50 text-gray-900'
      }`}>
        {children}
      </main>
      </div>

      {/* Footer */}
      <footer className="flex-shrink-0 w-full bg-gradient-to-r from-slate-900 via-blue-900 to-slate-900 text-gray-300 py-1 px-3 border-t border-blue-800/30 shadow-2xl" suppressHydrationWarning>
        <div className="flex items-center justify-center gap-2 flex-wrap max-w-7xl mx-auto text-[9px]">
          <div className="flex items-center gap-1">
            <svg viewBox="0 0 24 24" className="h-2.5 w-2.5 text-blue-400" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
            <span className="font-semibold text-white">Techfluent Solutions</span>
          </div>
          <span className="text-gray-500">•</span>
          <span className="text-gray-400">© {currentYear || new Date().getUTCFullYear()} All rights reserved</span>
          <span className="text-gray-500">•</span>
          <Link href="/privacy-policy" className="text-blue-300 hover:text-blue-200 transition-colors">
            Privacy Policy
          </Link>
          <span className="text-gray-600">•</span>
          <Link href="/terms-and-conditions" className="text-blue-300 hover:text-blue-200 transition-colors">
            Terms and Conditions
          </Link>
        </div>
      </footer>

      {/* Change Password Modal */}
      {changePasswordOpen && hasMounted && typeof window !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99999] flex items-center justify-center p-4"
          onClick={() => setChangePasswordOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 px-6 py-4 border-b border-blue-700/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center backdrop-blur-sm">
                    <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Change Password</h2>
                    <p className="text-sm text-blue-100">Update your account password</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setChangePasswordOpen(false);
                    setPasswordFormData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                    setPasswordError('');
                    setPasswordSuccess('');
                  }}
                  className="text-white/80 hover:text-white transition-colors p-1"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <form onSubmit={handlePasswordSubmit} className="p-6 space-y-4">
              {/* Current Password */}
              <div>
                <label htmlFor="modalCurrentPassword" className="block text-sm font-semibold text-gray-700 mb-2">
                  Current Password
                </label>
                <input
                  type="password"
                  name="currentPassword"
                  id="modalCurrentPassword"
                  value={passwordFormData.currentPassword}
                  onChange={handlePasswordChange}
                  className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  placeholder="Enter your current password"
                  required
                  autoComplete="current-password"
                />
              </div>

              {/* New Password */}
              <div>
                <label htmlFor="modalNewPassword" className="block text-sm font-semibold text-gray-700 mb-2">
                  New Password
                </label>
                <input
                  type="password"
                  name="newPassword"
                  id="modalNewPassword"
                  value={passwordFormData.newPassword}
                  onChange={handlePasswordChange}
                  className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  placeholder="Enter new password (minimum 6 characters)"
                  required
                  minLength={6}
                />
                <p className="mt-1 text-xs text-gray-500">Password must be at least 6 characters long</p>
              </div>

              {/* Confirm New Password */}
              <div>
                <label htmlFor="modalConfirmPassword" className="block text-sm font-semibold text-gray-700 mb-2">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  name="confirmPassword"
                  id="modalConfirmPassword"
                  value={passwordFormData.confirmPassword}
                  onChange={handlePasswordChange}
                  className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  placeholder="Confirm new password"
                  required
                  minLength={6}
                />
              </div>

              {/* Error Message */}
              {passwordError && (
                <div className="p-3 bg-red-50 border-l-4 border-red-500 rounded-lg">
                  <p className="text-sm text-red-600">{passwordError}</p>
                </div>
              )}

              {/* Success Message */}
              {passwordSuccess && (
                <div className="p-3 bg-green-50 border-l-4 border-green-500 rounded-lg">
                  <p className="text-sm text-green-600">{passwordSuccess}</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-4 border-t border-gray-200">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="flex-1 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed transition-all duration-200 font-semibold shadow-lg hover:shadow-xl"
                >
                  {changingPassword ? 'Changing Password...' : 'Change Password'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChangePasswordOpen(false);
                    setPasswordFormData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                    setPasswordError('');
                    setPasswordSuccess('');
                  }}
                  className="px-6 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-all duration-200 font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
