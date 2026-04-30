'use client';

import React, { use, useState, useEffect } from "react";
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  Globe,
  FileText,
  Edit,
  Briefcase,
  Hash,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type Customer = {
  customer_id: number;
  customer_name: string;
  customer_short_name: string;
  customer_contact_person: string;
  customer_address: string;
  customer_mail_id: string;
  customer_contact_number: string;
  customer_gst_num: string;
  customer_country: string;
  customer_active: number;
};

export default function ViewCustomer({ params }: { params: Promise<{ customerId: string }> }) {
  const resolvedParams = use(params);
  const customerId = resolvedParams.customerId;

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchCustomer() {
      try {
        const res = await fetch(`/api/customer/view/${customerId}`);
        if (!res.ok) throw new Error("Failed to fetch customer");

        const data = await res.json();
        setCustomer(data.customer);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }

    fetchCustomer();
  }, [customerId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Building2 className="text-blue-600" size={24} />
            </div>
          </div>
          <p className="mt-6 text-gray-600 font-medium text-lg">Loading customer details...</p>
          <p className="mt-2 text-gray-400 text-sm">Please wait</p>
        </div>
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-xl shadow-lg border border-red-200 p-8">
            <div className="text-center mb-6">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <Building2 className="text-red-600" size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Error</h2>
              <p className="text-red-600 font-medium">{error || 'Customer not found.'}</p>
            </div>
            <Link 
              href="/customer/list" 
              className="block w-full text-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold shadow-md hover:shadow-lg"
            >
              ← Back to Customers
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <div className="p-6 max-w-7xl mx-auto mb-6">
        {/* Header with Back Button */}
        <div className="mb-8">
          <Link 
            href="/customer/list" 
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 transition-all duration-200 group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
            <span className="font-medium">Back to Customers</span>
          </Link>
          
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Building2 className="text-blue-600" size={24} />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 font-medium">Customer #{customer.customer_id}</p>
                  </div>
                </div>
                <h1 className="text-4xl font-bold text-gray-900 mb-4 leading-tight">{customer.customer_name}</h1>
                {customer.customer_short_name && (
                  <p className="text-lg text-gray-600 mb-4">{customer.customer_short_name}</p>
                )}
                <div className="flex items-center gap-3 flex-wrap">
                  <Badge 
                    className={customer.customer_active === 1 
                      ? "bg-green-100 text-green-700 px-3 py-1.5 text-sm font-semibold shadow-sm" 
                      : "bg-red-100 text-red-700 px-3 py-1.5 text-sm font-semibold shadow-sm"
                    }
                  >
                    {customer.customer_active === 1 ? (
                      <>
                        <CheckCircle size={14} className="mr-1.5" />
                        Active
                      </>
                    ) : (
                      <>
                        <XCircle size={14} className="mr-1.5" />
                        Inactive
                      </>
                    )}
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content - Left Column (2/3 width on large screens) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Contact Information */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <User size={20} className="text-blue-600" />
                  </div>
                  Contact Information
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {customer.customer_contact_person && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <User size={18} className="text-blue-600" />
                        <span>Contact Person</span>
                      </div>
                      <p className="text-base font-semibold text-gray-900">
                        {customer.customer_contact_person}
                      </p>
                    </div>
                  )}

                  {customer.customer_mail_id && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <Mail size={18} className="text-blue-600" />
                        <span>Email</span>
                      </div>
                      <a 
                        href={`mailto:${customer.customer_mail_id}`}
                        className="text-base font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        {customer.customer_mail_id}
                      </a>
                    </div>
                  )}

                  {customer.customer_contact_number && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <Phone size={18} className="text-blue-600" />
                        <span>Phone</span>
                      </div>
                      <a 
                        href={`tel:${customer.customer_contact_number}`}
                        className="text-base font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        {customer.customer_contact_number}
                      </a>
                    </div>
                  )}

                  {customer.customer_country && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <Globe size={18} className="text-blue-600" />
                        <span>Country</span>
                      </div>
                      <p className="text-base font-semibold text-gray-900">
                        {customer.customer_country}
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Address Information */}
            {customer.customer_address && (
              <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
                <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 border-b border-gray-200">
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <div className="p-2 bg-green-100 rounded-lg">
                      <MapPin size={20} className="text-green-600" />
                    </div>
                    Address
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                      {customer.customer_address}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Business Information */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300 mb-6">
              <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Briefcase size={20} className="text-purple-600" />
                  </div>
                  Business Information
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {customer.customer_gst_num && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <Hash size={18} className="text-purple-600" />
                        <span>GST Number</span>
                      </div>
                      <p className="text-base font-semibold text-gray-900 font-mono">
                        {customer.customer_gst_num}
                      </p>
                    </div>
                  )}

                  {customer.customer_short_name && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <FileText size={18} className="text-purple-600" />
                        <span>Short Name</span>
                      </div>
                      <p className="text-base font-semibold text-gray-900">
                        {customer.customer_short_name}
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar - Right Column (1/3 width on large screens) */}
          <div className="space-y-6">
            {/* Quick Info Card */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-50 border-b border-gray-200">
                <CardTitle className="text-lg font-bold">Quick Info</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-5">
                <div className="space-y-2 p-3 bg-blue-50 rounded-lg border border-blue-100">
                  <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Customer ID</p>
                  <p className="text-lg font-bold text-gray-900">#{customer.customer_id}</p>
                </div>
                
                <div className="space-y-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Status</p>
                  <Badge 
                    className={customer.customer_active === 1 
                      ? "bg-green-100 text-green-700 px-3 py-1.5 text-sm font-semibold" 
                      : "bg-red-100 text-red-700 px-3 py-1.5 text-sm font-semibold"
                    }
                  >
                    {customer.customer_active === 1 ? (
                      <>
                        <CheckCircle size={14} className="mr-1.5" />
                        Active
                      </>
                    ) : (
                      <>
                        <XCircle size={14} className="mr-1.5" />
                        Inactive
                      </>
                    )}
                  </Badge>
                </div>

                {customer.customer_country && (
                  <div className="space-y-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Country</p>
                    <p className="text-base font-semibold text-gray-900">{customer.customer_country}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-50 border-b border-gray-200">
                <CardTitle className="text-lg font-bold">Actions</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-3">
                <Link
                  href={`/customer/edit/${customer.customer_id}`}
                  className="block w-full text-center px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-semibold shadow-md hover:shadow-lg transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
                >
                  <Edit size={18} />
                  Edit Customer
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
