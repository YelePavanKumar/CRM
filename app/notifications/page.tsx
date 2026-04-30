'use client';

import { useEffect, useState } from 'react';
import { useEmployeeSession } from '../hooks/useEmployeeSession';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Notification {
  notification_id: number;
  notification_type: string;
  notification_title: string;
  notification_message: string;
  notification_link_url: string | null;
  notification_created_on: string;
  notification_read_on: string | null;
}

export default function NotificationsPage() {
  const { employee, loading } = useEmployeeSession();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [fetching, setFetching] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    if (!loading && !employee) {
      router.push('/login');
      return;
    }

    if (employee?.employee_id) {
      fetchNotifications();
    }
  }, [employee, loading, router, filter]);

  const fetchNotifications = async () => {
    setFetching(true);
    try {
      const unreadParam = filter === 'unread' ? '&unread_only=true' : '';
      const res = await fetch(`/api/notifications?employee_id=${employee!.employee_id}${unreadParam}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setFetching(false);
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
      }
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const markAllAsRead = async () => {
    if (!employee) return;
    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee_id: employee.employee_id, mark_all: true }),
      });

      if (res.ok) {
        fetchNotifications();
      }
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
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
      default:
        return (
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4m0-4h.01" />
          </svg>
        );
    }
  };

  if (loading || !employee) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-gray-500">Loading notifications...</div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-8 px-4">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
          <p className="text-gray-600 mt-1">Stay updated with your activity</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | 'unread')}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All</option>
            <option value="unread">Unread</option>
          </select>
          <button
            onClick={markAllAsRead}
            className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition"
          >
            Mark all as read
          </button>
        </div>
      </div>

      {fetching ? (
        <div className="text-center py-12 text-gray-500">Loading...</div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-lg shadow border border-gray-200 p-12 text-center">
          <svg className="mx-auto h-12 w-12 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0 1 18 14.158V11a6.002 6.002 0 0 0-4-5.659V5a2 2 0 1 0-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">No notifications</h3>
          <p className="mt-1 text-gray-500">You&apos;re all caught up!</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow border border-gray-200 divide-y divide-gray-200">
          {notifications.map((notification) => {
            const isUnread = !notification.notification_read_on;
            return (
              <div
                key={notification.notification_id}
                className={`p-2.5 hover:bg-gray-50 transition ${isUnread ? 'bg-blue-50/30' : ''}`}
              >
                <div className="flex items-start gap-2.5">
                  <div className={`flex-shrink-0 p-1.5 rounded-full ${isUnread ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'}`}>
                    {getNotificationIcon(notification.notification_type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <h3 className="text-xs font-semibold text-gray-900">{notification.notification_title}</h3>
                        {notification.notification_message && (
                          <p className="mt-0.5 text-xs text-gray-600">{notification.notification_message}</p>
                        )}
                        {notification.notification_link_url && (
                          <Link
                            href={notification.notification_link_url}
                            className="mt-1 inline-flex items-center text-xs text-blue-600 hover:text-blue-700"
                          >
                            View details
                            <svg className="ml-0.5 h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="m9 18 6-6-6-6" />
                            </svg>
                          </Link>
                        )}
                      </div>
                      {isUnread && (
                        <button
                          onClick={() => markAsRead(notification.notification_id)}
                          className="flex-shrink-0 text-xs text-blue-600 hover:text-blue-700 font-medium"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-gray-500">
                      {new Date(notification.notification_created_on).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

