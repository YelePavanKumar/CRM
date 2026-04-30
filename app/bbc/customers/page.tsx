'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';
import { ArrowLeft, Building2, Filter, Loader2 } from 'lucide-react';

interface BBCCustomerRow {
  customer_id: number;
  customer_name: string;
  customer_short_name: string | null;
  booking_total: number;
  booking_count: number;
  billing_total: number;
  billing_count: number;
  confirmation_total: number;
  confirmation_count: number;
  backlog: number;
  stage: string;
}

const stageOptions = [
  'All',
  'Booked (no billing)',
  'Billed (no confirmation)',
  'Partially confirmed',
  'Fully confirmed',
  'Billed & confirmed',
  'Only billed',
  'Only confirmed',
];

export default function BBCCustomerSegmentationPage() {
  const router = useRouter();
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const [rows, setRows] = useState<BBCCustomerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [search, setSearch] = useState<string>('');

  useEffect(() => {
    if (sessionLoading) return;
    if (!employee) {
      router.replace('/login');
      return;
    }
    fetchRows();
  }, [employee, sessionLoading, router]);

  const fetchRows = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/bbc/customers');
      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Failed to load BBC customer segmentation');
      }
      setRows(result.data || []);
    } catch (err: any) {
      console.error('Error loading BBC customer segmentation:', err);
      setError(err.message || 'Failed to load BBC customer segmentation');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0);
  };

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      if (stageFilter !== 'All' && row.stage !== stageFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !row.customer_name.toLowerCase().includes(q) &&
          !(row.customer_short_name || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [rows, stageFilter, search]);

  if (sessionLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-4 max-w-6xl mx-auto pb-12 min-h-full">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            title="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              BBC Customer Segmentation
            </h1>
            <p className="text-sm text-gray-600">
              View customers segmented by their Bookings, Billings, and Confirmations lifecycle.
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
        <div className="flex flex-col md:flex-row md:items-end gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search Customer
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer name or short name..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div className="w-full md:w-64">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <span className="inline-flex items-center gap-1">
                <Filter className="w-4 h-4 text-gray-500" />
                Stage
              </span>
            </label>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {stageOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white border rounded-lg overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">
                Customer
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">
                Bookings
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">
                Billings
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">
                Confirmations
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">
                Backlog
              </th>
              <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">
                Stage
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    <span>Loading customers...</span>
                  </div>
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                  <div className="flex flex-col items-center gap-2">
                    <Building2 className="w-8 h-8 text-gray-300" />
                    <span>No customers found for the selected criteria.</span>
                  </div>
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.customer_id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-2">
                    <div className="flex flex-col">
                      <span className="font-medium text-gray-900">
                        {row.customer_name}
                      </span>
                      {row.customer_short_name && (
                        <span className="text-xs text-gray-500">
                          {row.customer_short_name}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex flex-col items-end">
                      <span className="font-medium text-gray-900">
                        {formatCurrency(row.booking_total)}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {row.booking_count} order{row.booking_count === 1 ? '' : 's'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex flex-col items-end">
                      <span className="font-medium text-gray-900">
                        {formatCurrency(row.billing_total)}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {row.billing_count} invoice{row.billing_count === 1 ? '' : 's'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex flex-col items-end">
                      <span className="font-medium text-gray-900">
                        {formatCurrency(row.confirmation_total)}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {row.confirmation_count} payment
                        {row.confirmation_count === 1 ? '' : 's'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <span className="font-semibold text-orange-700">
                      {formatCurrency(row.backlog)}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-center">
                    <span
                      className="inline-flex items-center px-2 py-1 rounded-full text-[11px] font-medium
                      bg-blue-50 text-blue-700 border border-blue-100"
                    >
                      {row.stage}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}



















