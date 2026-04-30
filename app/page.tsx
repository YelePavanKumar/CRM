'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  BarChart3,
  Users,
  FileText,
  ShoppingCart,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  Package,
  DollarSign,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Activity
} from 'lucide-react';
import DashboardListModal from './components/DashboardListModal';

type Employee = {
  employee_id: number;
  employee_first_name: string;
  employee_last_name: string;
  employee_email: string;
  department_id: number;
};

type DashboardMetrics = {
  totalEnquiries: number;
  activeEnquiries: number;
  totalProposals: number;
  pendingApprovalProposals: number;
  totalOrders: number;
  pendingOrders: number;
  totalRevenue: number;
  monthlyRevenue: number;
  fsnPending: number;
  fsnCompleted: number;
};

type StageSummary = {
  stage: string;
  count: number;
};

type RecentActivity = {
  id: number;
  type: string;
  title: string;
  timestamp: string;
  status: string;
};

export default function CRMDashboard() {
  const router = useRouter();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalEnquiries: 0,
    activeEnquiries: 0,
    totalProposals: 0,
    pendingApprovalProposals: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalRevenue: 0,
    monthlyRevenue: 0,
    fsnPending: 0,
    fsnCompleted: 0
  });
  const [stageSummary, setStageSummary] = useState<StageSummary[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [stageScope, setStageScope] = useState<'all' | 'assigned' | 'assigned_or_created' | 'none'>('none');
  const [enquiryPipeline, setEnquiryPipeline] = useState<Array<{
    enquiry_id: number;
    enquiry_number: string;
    enquiry_name: string;
    sales_stage: string;
    probability: number;
    amount: number;
    expected_close_date: string | null;
    assigned_to: string | null;
    customer_name: string | null;
  }>>([]);
  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [staleAlerts, setStaleAlerts] = useState<Array<{
    enquiry_id: number;
    enquiry_number: string;
    enquiry_name: string;
    enquiry_sales_stage: string | null;
    assigned_to_name: string;
    department_name: string;
    days_since_update: number;
    last_updated_date: string | null;
    is_assigned_to_me?: boolean;
  }>>([]);
  const [staleAlertsLoading, setStaleAlertsLoading] = useState(false);
  const [staleAlertsHODView, setStaleAlertsHODView] = useState(false);
  const [noFsnAlerts, setNoFsnAlerts] = useState<Array<{
    enquiry_id: number;
    enquiry_number: string;
    enquiry_name: string;
    days_since_created: number;
    created_on: string | null;
    creator_name: string;
    department_name: string;
    is_created_by_me?: boolean;
  }>>([]);
  const [noFsnAlertsLoading, setNoFsnAlertsLoading] = useState(false);
  const [noFsnAlertsHODView, setNoFsnAlertsHODView] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [noFsnAlertsError, setNoFsnAlertsError] = useState<string | null>(null);

  // Modal state
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    title: string;
    items: Array<{ name: string; id?: number; number?: string }>;
    loading: boolean;
  }>({
    isOpen: false,
    title: '',
    items: [],
    loading: false
  });

  useEffect(() => {
    // Check authentication
    const checkAuth = async () => {
      try {
        const response = await fetch('/api/auth/session');
        if (!response.ok) {
          // Use window.location.href for immediate redirect without showing UI
          window.location.href = '/login';
          return;
        }
        const data = await response.json();
        setEmployee(data.employee);
      } catch (error) {
        console.error('Auth check failed:', error);
        // Use window.location.href for immediate redirect without showing UI
        window.location.href = '/login';
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  const getApiUrl = useCallback((path: string) => {
    if (typeof window === 'undefined') return path;
    return window.location.origin + path;
  }, []);

  const loadEnquiryPipeline = useCallback(async () => {
    try {
      setPipelineError(null);
      setPipelineLoading(true);
      const response = await fetch(getApiUrl('/api/dashboard/enquiry-pipeline'));
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setEnquiryPipeline(data.enquiries || []);
          setStageScope(data.scope || 'assigned');
        } else {
          setPipelineError('Failed to load pipeline');
        }
      } else {
        setPipelineError(`Request failed (${response.status})`);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to fetch';
      setPipelineError(msg);
      console.error('Failed to load enquiry pipeline:', error);
    } finally {
      setPipelineLoading(false);
    }
  }, [getApiUrl]);

  const loadNoFsnAlerts = useCallback(async () => {
    try {
      setNoFsnAlertsError(null);
      setNoFsnAlertsLoading(true);
      const response = await fetch(getApiUrl('/api/dashboard/no-fsn-alerts'));
      if (response.ok) {
        const data = await response.json();
        if (data.success && Array.isArray(data.alerts)) {
          setNoFsnAlerts(data.alerts);
          setNoFsnAlertsHODView(!!data.is_hod_view);
        }
      } else {
        setNoFsnAlertsError(`Request failed (${response.status})`);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to fetch';
      setNoFsnAlertsError(msg);
      console.error('Failed to load no-FSN alerts:', error);
    } finally {
      setNoFsnAlertsLoading(false);
    }
  }, [getApiUrl]);

  useEffect(() => {
    if (!employee) return;

    const loadMetrics = async () => {
      try {
        const response = await fetch(getApiUrl('/api/dashboard/metrics'));
        if (response.ok) {
          const data = await response.json();
          setMetrics(data);
        }
      } catch (error) {
        console.error('Failed to load metrics:', error);
      }
    };

    const loadStages = async () => {
      try {
        const response = await fetch(getApiUrl('/api/dashboard/enquiry-sales-stages'));
        if (response.ok) {
          const body = await response.json();
          setStageScope(body.scope || 'assigned');
          setStageSummary(body.stages || []);
        }
      } catch (error) {
        console.error('Failed to load stages:', error);
      }
    };

    const loadActivities = async () => {
      try {
        const response = await fetch(getApiUrl('/api/dashboard/recent-activities'));
        if (response.ok) {
          const data = await response.json();
          setRecentActivities(data.activities || []);
        }
      } catch (error) {
        console.error('Failed to load activities:', error);
      }
    };

    const loadStaleAlerts = async () => {
      try {
        setStaleAlertsLoading(true);
        const response = await fetch(getApiUrl('/api/dashboard/stale-enquiry-alerts'));
        if (response.ok) {
          const data = await response.json();
          if (data.success && Array.isArray(data.alerts)) {
            setStaleAlerts(data.alerts);
            setStaleAlertsHODView(!!data.is_hod_view);
          }
        }
      } catch (error) {
        console.error('Failed to load stale enquiry alerts:', error);
      } finally {
        setStaleAlertsLoading(false);
      }
    };

    loadMetrics();
    loadStages();
    loadActivities();
    loadEnquiryPipeline();
    loadStaleAlerts();
    loadNoFsnAlerts();
  }, [employee, getApiUrl, loadEnquiryPipeline, loadNoFsnAlerts]);

  const totalEnquiries = useMemo(
    () => stageSummary.reduce((total, stage) => total + stage.count, 0),
    [stageSummary]
  );

  // Return null immediately while checking auth to prevent any UI from rendering
  // This ensures sidebar/header/footer don't show before redirect
  if (loading || !employee) {
    return null;
  }

  const fetchListData = async (type: 'enquiries' | 'fsn-pending' | 'proposals' | 'customer-orders') => {
    setModalState({
      isOpen: true,
      title: type === 'enquiries' ? 'Total Enquiries' : 
             type === 'fsn-pending' ? 'FSN Pending' :
             type === 'proposals' ? 'Proposals' : 'Customer Orders',
      items: [],
      loading: true
    });

    try {
      const endpoint = `/api/dashboard/${type}-list`;
      const response = await fetch(endpoint);
      
      // Check if response is ok
      if (!response.ok) {
        let errorMessage = `HTTP ${response.status} error`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch {
          // If response is not JSON, use default error message
        }
        console.error(`HTTP error! status: ${response.status}`, errorMessage);
        setModalState(prev => ({
          ...prev,
          items: [],
          loading: false
        }));
        alert(`Failed to load ${type}: ${errorMessage}`);
        return;
      }

      // Check content type to ensure it's JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error(`Non-JSON response for ${type}:`, text);
        setModalState(prev => ({
          ...prev,
          items: [],
          loading: false
        }));
        return;
      }

      // Get response text first to check if it's empty
      const text = await response.text();
      if (!text || text.trim().length === 0) {
        // Empty response - treat as no data
        setModalState(prev => ({
          ...prev,
          items: [],
          loading: false
        }));
        return;
      }

      // Parse JSON
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseError) {
        console.error(`Failed to parse JSON for ${type}:`, parseError);
        setModalState(prev => ({
          ...prev,
          items: [],
          loading: false
        }));
        return;
      }

      if (data.success && Array.isArray(data.data)) {
        setModalState(prev => ({
          ...prev,
          items: data.data.map((item: any) => ({
            name: item.name,
            id: item.enquiry_id || item.fsn_id || item.proposal_id || item.customerorder_id,
            number: item.enquiry_number || item.fsn_num || item.proposal_num || item.customerorder_num
          })),
          loading: false
        }));
      } else {
        setModalState(prev => ({
          ...prev,
          items: [],
          loading: false
        }));
      }
    } catch (error) {
      console.error(`Error fetching ${type} list:`, error);
      setModalState(prev => ({
        ...prev,
        items: [],
        loading: false
      }));
    }
  };

  const MetricCard = ({
    title,
    value,
    icon: Icon,
    trend,
    trendValue,
    color = "blue",
    onClick
  }: any) => {
    // Explicit maps so Tailwind sees all color classes
    const cardBg: Record<string, string> = {
      blue: 'bg-sky-50 border-sky-100',
      red: 'bg-rose-50 border-rose-100',
      purple: 'bg-violet-50 border-violet-100',
      green: 'bg-emerald-50 border-emerald-100',
      emerald: 'bg-emerald-50 border-emerald-100',
      orange: 'bg-amber-50 border-amber-100',
    };

    const iconBg: Record<string, string> = {
      blue: 'bg-sky-100 text-sky-700',
      red: 'bg-rose-100 text-rose-700',
      purple: 'bg-violet-100 text-violet-700',
      green: 'bg-emerald-100 text-emerald-700',
      emerald: 'bg-emerald-100 text-emerald-700',
      orange: 'bg-amber-100 text-amber-700',
    };

    const cardBgClass = cardBg[color] || cardBg.blue;
    const iconBgClass = iconBg[color] || iconBg.blue;

    return (
      <div
        onClick={onClick}
        className={`relative overflow-hidden rounded-xl border ${cardBgClass} p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 ${onClick ? 'cursor-pointer' : ''}`}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-700">{title}</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
            {trend && (
              <div className="mt-2 flex items-center gap-1 text-xs">
                {trend === 'up' ? (
                  <ArrowUpRight className="h-4 w-4 text-emerald-500" />
                ) : (
                  <ArrowDownRight className="h-4 w-4 text-rose-500" />
                )}
                <span className={`font-semibold ${trend === 'up' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {trendValue}
                </span>
                <span className="text-slate-500">vs last month</span>
              </div>
            )}
          </div>
          <div className={`rounded-xl p-3 shadow-sm ${iconBgClass}`}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </div>
    );
  };

  const StageCard = ({ stage, count }: { stage: string; count: number }) => {
    const percent = totalEnquiries > 0 ? Math.round((count / totalEnquiries) * 100) : 0;
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
        <div className="text-sm font-medium text-gray-600">{stage}</div>
        <div className="mt-3 flex items-end justify-between">
          <span className="text-2xl font-bold text-gray-900">{count}</span>
          <span className="text-xs text-gray-500">{percent}%</span>
        </div>
        <div className="mt-3 h-2 rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-600"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    );
  };

  const ActivityItem = ({ activity }: { activity: RecentActivity }) => {
    const getStatusColor = (status: string) => {
      switch (status.toLowerCase()) {
        case 'approved':
        case 'completed':
          return 'text-green-600 bg-green-50';
        case 'pending':
          return 'text-yellow-600 bg-yellow-50';
        case 'rejected':
          return 'text-red-600 bg-red-50';
        default:
          return 'text-blue-600 bg-blue-50';
      }
    };

    return (
      <div className="flex items-start gap-4 border-l-2 border-gray-200 pl-4 pb-4">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-900">{activity.title}</p>
          <p className="text-xs text-gray-500 mt-1">{activity.type}</p>
          <p className="text-xs text-gray-400 mt-1">{new Date(activity.timestamp).toLocaleString()}</p>
        </div>
        <span className={`text-xs font-medium px-2 py-1 rounded-full ${getStatusColor(activity.status)}`}>
          {activity.status}
        </span>
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-gray-50 via-white to-slate-100 p-4 sm:p-6 mb-6">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <header className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Welcome back, {employee.employee_first_name}!
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Here's what's happening with your CRM today
              </p>
            </div>
            {/* <div className="flex gap-2">
              <Link
                href="/enquiry/add"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                <FileText className="h-4 w-4" />
                New Enquiry
              </Link>
            </div> */}
          </div>
        </header>

        {/* Stale Enquiry Alerts - Employee & HOD */}
        {staleAlertsLoading ? null : staleAlerts.length > 0 ? (
          <div className="mb-6 rounded-xl border-2 border-amber-200 bg-amber-50 p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />
              <h2 className="text-base font-semibold text-amber-900">
                {staleAlertsHODView
                  ? `Department alert: ${staleAlerts.length} enquiry/enquiries not updated in 7+ days`
                  : `You have ${staleAlerts.length} enquiry/enquiries not updated in 7+ days`}
              </h2>
            </div>
            <p className="text-sm text-amber-800 mb-3">
              {staleAlertsHODView
                ? 'The following enquiries in your department need sales stage updates. Please ensure assigned employees update status.'
                : 'Please update the sales stage for your assigned enquiries to avoid reminders to you and your HOD.'}
            </p>
            <div className="overflow-x-auto rounded-lg border border-amber-200 bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-amber-200 bg-amber-100/80">
                    <th className="text-left py-2 px-3 font-semibold text-amber-900">Enquiry #</th>
                    <th className="text-left py-2 px-3 font-semibold text-amber-900">Name</th>
                    {staleAlertsHODView ? (
                      <th className="text-left py-2 px-3 font-semibold text-amber-900">Assigned To</th>
                    ) : null}
                    <th className="text-left py-2 px-3 font-semibold text-amber-900">Stage</th>
                    <th className="text-left py-2 px-3 font-semibold text-amber-900">Days since update</th>
                    <th className="text-left py-2 px-3 font-semibold text-amber-900">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {staleAlerts.map((a) => (
                    <tr key={a.enquiry_id} className="hover:bg-amber-50/50">
                      <td className="py-2 px-3">
                        <Link
                          href={`/enquiry/view/${a.enquiry_id}`}
                          className="text-blue-600 hover:underline font-medium"
                        >
                          {a.enquiry_number}
                        </Link>
                      </td>
                      <td className="py-2 px-3 text-gray-700">{a.enquiry_name}</td>
                      {staleAlertsHODView ? (
                        <td className="py-2 px-3 text-gray-700">{a.assigned_to_name}</td>
                      ) : null}
                      <td className="py-2 px-3 text-gray-700">{a.enquiry_sales_stage || '—'}</td>
                      <td className="py-2 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded font-medium bg-amber-200 text-amber-900">
                          {a.days_since_update} days
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        {a.is_assigned_to_me ? (
                          <Link
                            href={`/enquiry/update-status/${a.enquiry_id}`}
                            className="text-blue-600 hover:underline text-xs font-medium"
                          >
                            Update status
                          </Link>
                        ) : (
                          <Link
                            href={`/enquiry/view/${a.enquiry_id}`}
                            className="text-gray-600 hover:underline text-xs font-medium"
                          >
                            View
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* No-FSN Alerts - Enquiry created 6+ days ago but FSN not created */}
        {noFsnAlertsError ? (
          <div className="mb-6 rounded-xl border-2 border-red-200 bg-red-50 p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                <span className="text-sm font-medium text-red-800">Could not load no-FSN alerts: {noFsnAlertsError}</span>
              </div>
              <button
                type="button"
                onClick={() => loadNoFsnAlerts()}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          </div>
        ) : noFsnAlertsLoading ? null : noFsnAlerts.length > 0 ? (
          <div className="mb-6 rounded-xl border-2 border-orange-200 bg-orange-50 p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="h-5 w-5 text-orange-600 flex-shrink-0" />
              <h2 className="text-base font-semibold text-orange-900">
                {noFsnAlertsHODView
                  ? `Department alert: ${noFsnAlerts.length} enquiry/enquiries created 6+ days ago without FSN`
                  : `You have ${noFsnAlerts.length} enquiry/enquiries created 6+ days ago without FSN`}
              </h2>
            </div>
            <p className="text-sm text-orange-800 mb-3">
              {noFsnAlertsHODView
                ? 'The following enquiries in your department have no FSN yet. Please ensure creators create FSN at the earliest.'
                : 'Please create FSN for these enquiries at the earliest to avoid reminders to you and your HOD.'}
            </p>
            <div className="overflow-x-auto rounded-lg border border-orange-200 bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-orange-200 bg-orange-100/80">
                    <th className="text-left py-2 px-3 font-semibold text-orange-900">Enquiry #</th>
                    <th className="text-left py-2 px-3 font-semibold text-orange-900">Name</th>
                    {noFsnAlertsHODView ? (
                      <th className="text-left py-2 px-3 font-semibold text-orange-900">Created By</th>
                    ) : null}
                    <th className="text-left py-2 px-3 font-semibold text-orange-900">Days since creation</th>
                    <th className="text-left py-2 px-3 font-semibold text-orange-900">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100">
                  {noFsnAlerts.map((a) => (
                    <tr key={a.enquiry_id} className="hover:bg-orange-50/50">
                      <td className="py-2 px-3">
                        <Link
                          href={`/enquiry/view/${a.enquiry_id}`}
                          className="text-blue-600 hover:underline font-medium"
                        >
                          {a.enquiry_number}
                        </Link>
                      </td>
                      <td className="py-2 px-3 text-gray-700">{a.enquiry_name}</td>
                      {noFsnAlertsHODView ? (
                        <td className="py-2 px-3 text-gray-700">{a.creator_name}</td>
                      ) : null}
                      <td className="py-2 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded font-medium bg-orange-200 text-orange-900">
                          {a.days_since_created} days
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        {a.is_created_by_me ? (
                          <Link
                            href="/fsn/add"
                            className="text-blue-600 hover:underline text-xs font-medium"
                          >
                            Create FSN
                          </Link>
                        ) : (
                          <Link
                            href={`/enquiry/view/${a.enquiry_id}`}
                            className="text-gray-600 hover:underline text-xs font-medium"
                          >
                            View
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* Quick Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
          <MetricCard
            title="Total Enquiries"
            value={metrics.totalEnquiries}
            icon={FileText}
            color="blue"
            onClick={() => fetchListData('enquiries')}
          />
          <MetricCard
            title="FSN Pending"
            value={metrics.fsnPending}
            icon={AlertCircle}
            color="red"
            onClick={() => fetchListData('fsn-pending')}
          />
          <MetricCard
            title="Proposals"
            value={metrics.totalProposals}
            icon={BarChart3}
            color="purple"
            onClick={() => fetchListData('proposals')}
          />
          <MetricCard
            title="Customer Orders"
            value={metrics.totalOrders}
            icon={ShoppingCart}
            color="green"
            onClick={() => fetchListData('customer-orders')}
          />
          
        </div>

        {/* Secondary Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
          {/* <MetricCard
            title="Pending Approvals"
            value={metrics.pendingApprovalProposals}
            icon={Clock}
            color="orange"
            link="/proposal/list"
          /> */}
          
          
          {/* <MetricCard
            title="Monthly Revenue"
            value={`₹${(metrics.monthlyRevenue / 100000).toFixed(1)}L`}
            icon={TrendingUp}
            color="green"
          />
          <MetricCard
            title="Total Revenue"
            value={`₹${(metrics.totalRevenue / 100000).toFixed(1)}L`}
            icon={DollarSign}
            color="emerald"
          /> */}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Enquiry Pipeline - Detailed View */}
          <div className="lg:col-span-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Enquiry Pipeline</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    {stageScope === 'all' ? 'All enquiries' : stageScope === 'assigned_or_created' ? 'Your assigned and created enquiries' : 'Your assigned enquiries'} ({enquiryPipeline.length} total)
                  </p>
                </div>
                <Activity className="h-5 w-5 text-gray-400" />
              </div>

              {pipelineLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <span className="ml-3 text-gray-600">Loading pipeline...</span>
                </div>
              ) : pipelineError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
                  <p className="text-sm font-medium text-red-800">Could not load enquiry pipeline: {pipelineError}</p>
                  <button
                    type="button"
                    onClick={() => loadEnquiryPipeline()}
                    className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                  >
                    Retry
                  </button>
                </div>
              ) : enquiryPipeline.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Enquiry #</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Name</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Customer</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Sales Stage</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Probability</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Amount</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">Assigned To</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {enquiryPipeline.map((enquiry) => {
                        const getStageColor = (stage: string) => {
                          const stageLower = stage.toLowerCase();
                          if (stageLower.includes('won') || stageLower.includes('closed won')) return 'bg-green-100 text-green-800';
                          if (stageLower.includes('lost') || stageLower.includes('closed lost')) return 'bg-red-100 text-red-800';
                          if (stageLower.includes('proposal') || stageLower.includes('negotiation')) return 'bg-blue-100 text-blue-800';
                          if (stageLower.includes('qualification') || stageLower.includes('needs analysis')) return 'bg-yellow-100 text-yellow-800';
                          return 'bg-gray-100 text-gray-800';
                        };
                        return (
                          <tr 
                            key={enquiry.enquiry_id} 
                            className="hover:bg-gray-50 transition-colors cursor-pointer"
                            onClick={() => router.push(`/enquiry/view/${enquiry.enquiry_id}`)}
                          >
                            <td className="py-3 px-4">
                              <Link 
                                href={`/enquiry/view/${enquiry.enquiry_id}`}
                                className="text-sm font-medium text-blue-600 hover:text-blue-800"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {enquiry.enquiry_number}
                              </Link>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-sm font-medium text-gray-900">{enquiry.enquiry_name}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-sm text-gray-600">{enquiry.customer_name || 'N/A'}</div>
                            </td>
                            <td className="py-3 px-4">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStageColor(enquiry.sales_stage)}`}>
                                {enquiry.sales_stage}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-[100px]">
                                  <div 
                                    className="bg-blue-600 h-2 rounded-full transition-all"
                                    style={{ width: `${enquiry.probability}%` }}
                                  />
                                </div>
                                <span className="text-sm text-gray-600">{enquiry.probability}%</span>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-sm text-gray-900">
                                {enquiry.amount > 0 ? `₹${enquiry.amount.toLocaleString('en-IN')}` : 'N/A'}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-sm text-gray-600">{enquiry.assigned_to || 'Unassigned'}</div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-8 text-center">
                  <p className="text-sm font-medium text-gray-700">No enquiries found</p>
                  <p className="mt-1 text-xs text-gray-500">
                    Start by creating or getting assigned to enquiries
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Enquiry Sales Stages Summary */}
          {/* <div className="lg:col-span-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Sales Stages Summary</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Breakdown by sales stage
                  </p>
                </div>
                <BarChart3 className="h-5 w-5 text-gray-400" />
              </div>

              {stageSummary.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {stageSummary.map((stage) => (
                    <StageCard key={stage.stage} stage={stage.stage} count={stage.count} />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-8 text-center">
                  <p className="text-sm font-medium text-gray-700">No stages found</p>
                </div>
              )}
            </div>
          </div> */}

          {/* Recent Activity */}
          {/* <div className="lg:col-span-1">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
                <Calendar className="h-5 w-5 text-gray-400" />
              </div>

              <div className="space-y-4 max-h-96 overflow-y-auto">
                {recentActivities.length > 0 ? (
                  recentActivities.map((activity) => (
                    <ActivityItem key={activity.id} activity={activity} />
                  ))
                ) : (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center">
                    <p className="text-sm text-gray-600">No recent activity</p>
                  </div>
                )}
              </div>
            </div>
          </div> */}
        </div>

        {/* Quick Actions */}
        <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/enquiry/list"
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4 transition hover:border-blue-300 hover:bg-blue-50"
            >
              <FileText className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">View Enquiries</p>
                <p className="text-xs text-gray-500">Manage all enquiries</p>
              </div>
            </Link>
            <Link
              href="/customer/list"
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4 transition hover:border-green-300 hover:bg-green-50"
            >
              <Users className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">Customers</p>
                <p className="text-xs text-gray-500">View customer list</p>
              </div>
            </Link>
            <Link
              href="/proposal/list"
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4 transition hover:border-purple-300 hover:bg-purple-50"
            >
              <BarChart3 className="h-5 w-5 text-purple-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">Proposals</p>
                <p className="text-xs text-gray-500">Manage proposals</p>
              </div>
            </Link>
            <Link
              href="/customerorder/list"
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4 transition hover:border-orange-300 hover:bg-orange-50"
            >
              <ShoppingCart className="h-5 w-5 text-orange-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">Orders</p>
                <p className="text-xs text-gray-500">View all orders</p>
              </div>
            </Link>
          </div>
        </div>
      </div>
      
      {/* List Modal */}
      <DashboardListModal
        isOpen={modalState.isOpen}
        onClose={() => setModalState(prev => ({ ...prev, isOpen: false }))}
        title={modalState.title}
        items={modalState.items}
        loading={modalState.loading}
      />
    </div>
  );
}