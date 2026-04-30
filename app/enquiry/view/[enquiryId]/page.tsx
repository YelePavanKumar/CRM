// app/enquiry/view/[enquiryId]/page.tsx
'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Building2, 
  User, 
  Tag, 
  TrendingUp, 
  Calendar, 
  DollarSign, 
  Target, 
  FileText, 
  MessageSquare, 
  Package, 
  Paperclip,
  Briefcase,
  BarChart3,
  UserCircle,
  MapPin,
  ChevronRight
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type Attachment = { file_name: string; file_path: string };
type Comment = { comment_text: string; commented_on: string; commented_by_name: string };
type Product = { product_name: string };

type Lead = {
  enquiryId: number;
  enquiryNumber?: string;
  opportunityName: string;
  contactName?: string;
  type?: string;
  leadSource?: string;
  assignedToName?: string;
  campaignSource?: string;
  weightedRevenue?: number;
  organizationName?: string;
  customerName?: string;
  amount?: number;
  expectedCloseDate?: string;
  nextStep?: string;
  salesStage?: string;
  probability?: number;
  description?: string;
  attachments?: Attachment[];
  comments?: Comment[];
  products?: Product[];
};

type ApiLead = {
  crm_enquiry_id: number;
  crm_enquiry_number?: string;
  crm_opportunity_name: string;
  crm_contact_name?: string;
  crm_type?: string;
  crm_lead_source?: string;
  assignedToName?: string;
  crm_campaign_source?: string;
  crm_weighted_revenue?: number;
  crm_organization_name?: string;
  crm_customer_name?: string;
  crm_amount?: number;
  crm_expected_close_date?: string;
  crm_next_step?: string;
  crm_sales_stage?: string;
  crm_probability?: number;
  crm_description?: string;
  attachments?: Attachment[];
  comments?: Comment[];
  products?: Product[];
};

interface Props {
  params: Promise<{ enquiryId: string }>;
}

export default function LeadDetailPage({ params }: Props) {
  const { enquiryId } = use(params);
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchLead = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`/api/enquiry/view/${enquiryId}`, {
          credentials: 'include',
        });

        if (!res.ok) {
          if (res.status === 404) {
            setLead(null);
            setError('Lead not found.');
            return;
          }
          throw new Error(`Failed to fetch lead: ${res.status}`);
        }

        const data: ApiLead = await res.json();
        setLead({
          enquiryId: data.crm_enquiry_id,
          enquiryNumber: data.crm_enquiry_number,
          opportunityName: data.crm_opportunity_name,
          contactName: data.crm_contact_name,
          type: data.crm_type,
          leadSource: data.crm_lead_source,
          assignedToName: data.assignedToName,
          campaignSource: data.crm_campaign_source,
          weightedRevenue: data.crm_weighted_revenue,
          organizationName: data.crm_customer_name || data.crm_organization_name,
          customerName: data.crm_customer_name,
          amount: data.crm_amount,
          expectedCloseDate: data.crm_expected_close_date,
          nextStep: data.crm_next_step,
          salesStage: data.crm_sales_stage,
          probability: data.crm_probability,
          description: data.crm_description,
          attachments: data.attachments,
          comments: data.comments,
          products: data.products,
        });
      } catch (err) {
        console.error('Failed to fetch lead:', err);
        setError('Failed to load lead details.');
        setLead(null);
      } finally {
        setLoading(false);
      }
    };

    fetchLead();
  }, [enquiryId]);

  const formatDate = (dateStr?: string) =>
    dateStr ? new Date(dateStr).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    }) : '—';

  const formatCurrency = (amount?: number) =>
    amount ? `₹${amount.toLocaleString('en-IN')}` : '—';

  const getSalesStageColor = (stage?: string) => {
    if (!stage) return 'bg-gray-100 text-gray-700';
    const stageLower = stage.toLowerCase();
    if (stageLower.includes('won') || stageLower.includes('closed')) return 'bg-green-100 text-green-700';
    if (stageLower.includes('lost') || stageLower.includes('cancelled')) return 'bg-red-100 text-red-700';
    if (stageLower.includes('proposal') || stageLower.includes('negotiation')) return 'bg-blue-100 text-blue-700';
    if (stageLower.includes('qualification') || stageLower.includes('discovery')) return 'bg-yellow-100 text-yellow-700';
    return 'bg-gray-100 text-gray-700';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Briefcase className="text-blue-600" size={24} />
            </div>
          </div>
          <p className="mt-6 text-gray-600 font-medium text-lg">Loading enquiry details...</p>
          <p className="mt-2 text-gray-400 text-sm">Please wait</p>
        </div>
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-xl shadow-lg border border-red-200 p-8">
            <div className="text-center mb-6">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <FileText className="text-red-600" size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Error</h2>
              <p className="text-red-600 font-medium">{error || 'Lead not found.'}</p>
            </div>

          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <div className="p-6 max-w-7xl mx-auto mb-6">
        {/* Breadcrumb */}
        <div className="mb-6">
          <nav className="flex items-center space-x-2 text-sm text-gray-600">
            <Link
              href="/enquiry/list"
              className="text-blue-600 hover:text-blue-800 transition-colors font-medium"
            >
              All
            </Link>
            {lead && (
              <>
                <ChevronRight size={16} className="text-gray-400" />
                <span className="text-gray-900 font-semibold truncate max-w-md">
                  {lead.opportunityName || lead.enquiryNumber || `#${lead.enquiryId}`}
                </span>
              </>
            )}
          </nav>
        </div>

        {/* Header with Back Button */}
        <div className="mb-8">
          
          
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Briefcase className="text-blue-600" size={24} />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 font-medium">Enquiry {lead.enquiryNumber || `#${lead.enquiryId}`}</p>
                  </div>
                </div>
                <h1 className="text-4xl font-bold text-gray-900 mb-4 leading-tight">{lead.opportunityName}</h1>
                <div className="flex items-center gap-3 flex-wrap">
                  {lead.salesStage && (
                    <Badge className={`${getSalesStageColor(lead.salesStage)} px-3 py-1.5 text-sm font-semibold shadow-sm`}>
                      {lead.salesStage}
                    </Badge>
                  )}
                  {lead.type && (
                    <Badge variant="outline" className="text-gray-700 border-gray-300 px-3 py-1.5 text-sm font-medium">
                      <Tag size={14} className="mr-1.5" />
                      {lead.type}
                    </Badge>
                  )}
                  {lead.probability !== null && lead.probability !== undefined && (
                    <Badge variant="outline" className="text-gray-700 border-gray-300 px-3 py-1.5 text-sm font-medium">
                      <BarChart3 size={14} className="mr-1.5" />
                      {lead.probability}% Probability
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content - Left Column (2/3 width on large screens) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Overview Card */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Briefcase size={20} className="text-blue-600" />
                  </div>
                  Overview
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                      <Building2 size={18} className="text-blue-600" />
                      <span>Organization</span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {lead.organizationName || <span className="text-gray-400 italic">Not specified</span>}
                    </p>
                  </div>
                  
                  <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                      <User size={18} className="text-blue-600" />
                      <span>Contact</span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {lead.contactName || <span className="text-gray-400 italic">Not specified</span>}
                    </p>
                  </div>

                  <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                      <UserCircle size={18} className="text-blue-600" />
                      <span>Assigned To</span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {lead.assignedToName || <span className="text-gray-400 italic">Unassigned</span>}
                    </p>
                  </div>

                  <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                      <MapPin size={18} className="text-blue-600" />
                      <span>Lead Source</span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {lead.leadSource || <span className="text-gray-400 italic">Not specified</span>}
                    </p>
                  </div>

                  {lead.campaignSource && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <TrendingUp size={18} className="text-blue-600" />
                        <span>Campaign Source</span>
                      </div>
                      <p className="text-base font-semibold text-gray-900">
                        {lead.campaignSource}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                      <Calendar size={18} className="text-blue-600" />
                      <span>Expected Close Date</span>
                    </div>
                    <p className="text-base font-semibold text-gray-900">
                      {formatDate(lead.expectedCloseDate)}
                    </p>
                  </div>
                </div>

                {lead.nextStep && (
                  <div className="mt-6 pt-6 border-t border-gray-200">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-600 mb-3">
                      <Target size={18} className="text-blue-600" />
                      <span>Next Step</span>
                    </div>
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                      <p className="text-base text-gray-900 leading-relaxed">{lead.nextStep}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Financial Information */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <DollarSign size={20} className="text-green-600" />
                  </div>
                  Financial Information
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-3 p-5 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200 shadow-sm">
                    <p className="text-sm font-medium text-gray-600 uppercase tracking-wide">Amount</p>
                    <p className="text-3xl font-bold text-gray-900">
                      {formatCurrency(lead.amount)}
                    </p>
                  </div>
                  <div className="space-y-3 p-5 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200 shadow-sm">
                    <p className="text-sm font-medium text-gray-600 uppercase tracking-wide">Weighted Revenue</p>
                    <p className="text-3xl font-bold text-gray-900">
                      {formatCurrency(lead.weightedRevenue)}
                    </p>
                  </div>
                  {lead.probability !== null && lead.probability !== undefined && (
                    <div className="space-y-3 p-5 bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl border border-orange-200 shadow-sm">
                      <p className="text-sm font-medium text-gray-600 uppercase tracking-wide">Probability</p>
                      <div className="space-y-2">
                        <p className="text-3xl font-bold text-gray-900">
                          {lead.probability}%
                        </p>
                        <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden shadow-inner">
                          <div 
                            className="h-full bg-gradient-to-r from-orange-400 to-orange-600 rounded-full transition-all duration-500 shadow-sm"
                            style={{ width: `${lead.probability}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Description */}
            {lead.description && (
              <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
                <CardHeader className="bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-gray-200">
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <div className="p-2 bg-indigo-100 rounded-lg">
                      <FileText size={20} className="text-indigo-600" />
                    </div>
                    Description
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {lead.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Products */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-amber-50 to-yellow-50 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <div className="p-2 bg-amber-100 rounded-lg">
                    <Package size={20} className="text-amber-600" />
                  </div>
                  Products
                  {lead.products && lead.products.length > 0 && (
                    <Badge variant="secondary" className="ml-2 bg-amber-200 text-amber-800 font-semibold">
                      {lead.products.length}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                {lead.products && lead.products.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {lead.products.map((p, i) => (
                      <div 
                        key={i}
                        className="flex items-center gap-3 p-4 bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg border border-gray-200 hover:bg-gradient-to-r hover:from-amber-50 hover:to-yellow-50 hover:border-amber-300 transition-all duration-200 shadow-sm hover:shadow-md group"
                      >
                        <div className="p-2 bg-white rounded-lg group-hover:bg-amber-100 transition-colors">
                          <Package size={18} className="text-gray-600 group-hover:text-amber-600" />
                        </div>
                        <span className="text-gray-900 font-semibold flex-1">{p.product_name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Package size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-500 text-sm font-medium">No products associated with this enquiry.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Comments */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-cyan-50 to-blue-50 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <div className="p-2 bg-cyan-100 rounded-lg">
                    <MessageSquare size={20} className="text-cyan-600" />
                  </div>
                  Comments
                  {lead.comments && lead.comments.length > 0 && (
                    <Badge variant="secondary" className="ml-2 bg-cyan-200 text-cyan-800 font-semibold">
                      {lead.comments.length}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                {lead.comments && lead.comments.length > 0 ? (
                  <div className="space-y-4">
                    {lead.comments.map((c, i) => (
                      <div 
                        key={i}
                        className="border-l-4 border-cyan-500 pl-5 py-4 bg-gradient-to-r from-cyan-50/50 to-blue-50/50 rounded-r-lg shadow-sm hover:shadow-md transition-shadow duration-200"
                      >
                        <p className="text-gray-900 mb-3 leading-relaxed">{c.comment_text}</p>
                        <div className="flex items-center gap-2 text-xs text-gray-600">
                          <div className="flex items-center gap-1.5">
                            <UserCircle size={14} className="text-cyan-600" />
                            <span className="font-semibold text-gray-700">{c.commented_by_name}</span>
                          </div>
                          <span className="text-gray-400">•</span>
                          <span className="text-gray-500">{formatDate(c.commented_on)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <MessageSquare size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-500 text-sm font-medium">No comments yet.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Attachments */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-pink-50 to-rose-50 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <div className="p-2 bg-pink-100 rounded-lg">
                    <Paperclip size={20} className="text-pink-600" />
                  </div>
                  Attachments
                  {lead.attachments && lead.attachments.length > 0 && (
                    <Badge variant="secondary" className="ml-2 bg-pink-200 text-pink-800 font-semibold">
                      {lead.attachments.length}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                {lead.attachments && lead.attachments.length > 0 ? (
                  <div className="space-y-3">
                    {lead.attachments.map((a, i) => (
                      <a
                        key={i}
                        href={a.file_path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-4 p-4 bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg border border-gray-200 hover:from-pink-50 hover:to-rose-50 hover:border-pink-300 transition-all duration-200 group shadow-sm hover:shadow-md"
                      >
                        <div className="p-2 bg-white rounded-lg group-hover:bg-pink-100 transition-colors">
                          <Paperclip size={18} className="text-gray-500 group-hover:text-pink-600" />
                        </div>
                        <span className="text-gray-900 font-semibold group-hover:text-pink-700 flex-1 truncate">
                          {a.file_name}
                        </span>
                        <span className="text-xs text-gray-500 group-hover:text-pink-600 font-medium px-2 py-1 bg-white rounded group-hover:bg-pink-100 transition-colors">
                          Open →
                        </span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Paperclip size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-500 text-sm font-medium">No attachments uploaded.</p>
                  </div>
                )}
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
                  <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Enquiry Number</p>
                  <p className="text-lg font-bold text-gray-900">{lead.enquiryNumber || `#${lead.enquiryId}`}</p>
                </div>
                
                {lead.salesStage && (
                  <div className="space-y-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Sales Stage</p>
                    <Badge className={`${getSalesStageColor(lead.salesStage)} px-3 py-1.5 text-sm font-semibold`}>
                      {lead.salesStage}
                    </Badge>
                  </div>
                )}

                {lead.type && (
                  <div className="space-y-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Type</p>
                    <p className="text-base font-semibold text-gray-900">{lead.type}</p>
                  </div>
                )}

                {lead.leadSource && (
                  <div className="space-y-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Lead Source</p>
                    <p className="text-base font-semibold text-gray-900">{lead.leadSource}</p>
                  </div>
                )}

                {lead.expectedCloseDate && (
                  <div className="space-y-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Expected Close</p>
                    <p className="text-base font-semibold text-gray-900">
                      {formatDate(lead.expectedCloseDate)}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            
          </div>
        </div>
      </div>
    </div>
  );
}
