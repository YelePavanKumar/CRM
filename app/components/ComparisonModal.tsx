// app/components/ComparisonModal.tsx
"use client";

import { useEffect, useState } from "react";
import { X, FileText, Package, DollarSign, Calendar, AlertCircle, CheckCircle, ArrowRight } from "lucide-react";

interface Product {
  product_id: number;
  product_name: string;
  product_code: string;
  product_model_number: string;
  product_uom: string;
}

interface ProposalProduct extends Product {
  proposal_product_qty: number;
  proposal_unit_price: number;
  proposal_subtotal: number;
  proposal_gst_rate: number;
  proposal_gst_amount: number;
  proposal_total_price: number;
  proposal_delivery_time: string;
}

interface CustomerOrderProduct extends Product {
  customerorder_product_qty: number;
  customerorder_unit_price: number;
  customerorder_subtotal: number;
  customerorder_gst_rate: number;
  customerorder_gst_amount: number;
  customerorder_total_price: number;
}

interface Proposal {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_subtotal: number;
  proposal_tax_amount: number;
  proposal_grand_total: number;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_warranty: string;
  products: ProposalProduct[];
}

interface CustomerOrder {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_date: string;
  customerorder_subtotal: number;
  customerorder_total_gst: number;
  customerorder_grand_total: number;
  customerorder_delivery_terms: string;
  customerorder_payment_terms: string;
  customerorder_warranty_terms: string;
  customer_name: string;
  organization_company_name: string;
  products: CustomerOrderProduct[];
}

interface ComparisonData {
  proposal: Proposal;
  customerOrder: CustomerOrder;
}

interface ComparisonModalProps {
  orderId: number;
  onClose: () => void;
}

export default function ComparisonModal({ orderId, onClose }: ComparisonModalProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ComparisonData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchComparisonData();
  }, [orderId]);

  const fetchComparisonData = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/customerorder/compare/${orderId}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to fetch comparison data");
      }

      setData(result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const isChanged = (proposalValue: any, orderValue: any) => {
    if (typeof proposalValue === "number" && typeof orderValue === "number") {
      return Math.abs(proposalValue - orderValue) > 0.01;
    }
    return proposalValue !== orderValue;
  };

  const getProductMatch = (orderProduct: CustomerOrderProduct, proposalProducts: ProposalProduct[]) => {
    return proposalProducts.find((pp) => pp.product_id === orderProduct.product_id);
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl shadow-2xl p-12">
          <div className="animate-spin rounded-full h-14 w-14 border-4 border-purple-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-gray-600 font-medium">Loading comparison data...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md">
          <div className="flex items-center gap-3 mb-4">
            <AlertCircle className="w-8 h-8 text-red-500" />
            <h2 className="text-xl font-bold text-gray-900">Error</h2>
          </div>
          <p className="text-gray-600 mb-6">{error || "Failed to load comparison data"}</p>
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const { proposal, customerOrder } = data;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-[95vw] w-full max-h-[95vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-purple-600 to-purple-700 text-white p-6 flex items-center justify-between z-10">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-3">
              <FileText className="w-7 h-7" />
              Proposal vs Customer Order Comparison
            </h2>
            <p className="text-purple-100 mt-1">
              Comparing changes between proposal and final customer order
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-purple-600 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Document Info */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Proposal Info */}
            <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-5">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="w-5 h-5 text-blue-600" />
                <h3 className="text-lg font-semibold text-gray-900">Proposal</h3>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Number:</span>
                  <span className="text-sm font-semibold text-gray-900">{proposal.proposal_num}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Date:</span>
                  <span className="text-sm font-semibold text-gray-900">{formatDate(proposal.proposal_date)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Amount:</span>
                  <span className="text-sm font-bold text-blue-700">{formatCurrency(proposal.proposal_grand_total)}</span>
                </div>
              </div>
            </div>

            {/* Customer Order Info */}
            <div className="bg-green-50 border-2 border-green-200 rounded-lg p-5">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="w-5 h-5 text-green-600" />
                <h3 className="text-lg font-semibold text-gray-900">Customer Order</h3>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Number:</span>
                  <span className="text-sm font-semibold text-gray-900">{customerOrder.customerorder_num}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Date:</span>
                  <span className="text-sm font-semibold text-gray-900">{formatDate(customerOrder.customerorder_date)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Amount:</span>
                  <span className="text-sm font-bold text-green-700">{formatCurrency(customerOrder.customerorder_grand_total)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Financial Comparison */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-purple-600" />
                Financial Summary
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Item</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-gray-700 uppercase">Proposal</th>
                    <th className="px-6 py-3 text-center text-xs font-semibold text-gray-700 uppercase w-10"></th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-gray-700 uppercase">Customer Order</th>
                    <th className="px-6 py-3 text-center text-xs font-semibold text-gray-700 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr className="hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm font-medium text-gray-900">Subtotal</td>
                    <td className="px-6 py-3 text-sm text-right text-gray-700">{formatCurrency(proposal.proposal_subtotal)}</td>
                    <td className="px-6 py-3 text-center"><ArrowRight className="w-4 h-4 text-gray-400 mx-auto" /></td>
                    <td className="px-6 py-3 text-sm text-right text-gray-700">{formatCurrency(customerOrder.customerorder_subtotal)}</td>
                    <td className="px-6 py-3 text-center">
                      {isChanged(proposal.proposal_subtotal, customerOrder.customerorder_subtotal) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-amber-100 text-amber-700">
                          <AlertCircle className="w-3 h-3" />
                          Changed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-700">
                          <CheckCircle className="w-3 h-3" />
                          Same
                        </span>
                      )}
                    </td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm font-medium text-gray-900">Tax Amount</td>
                    <td className="px-6 py-3 text-sm text-right text-gray-700">{formatCurrency(proposal.proposal_tax_amount || 0)}</td>
                    <td className="px-6 py-3 text-center"><ArrowRight className="w-4 h-4 text-gray-400 mx-auto" /></td>
                    <td className="px-6 py-3 text-sm text-right text-gray-700">{formatCurrency(customerOrder.customerorder_total_gst || 0)}</td>
                    <td className="px-6 py-3 text-center">
                      {isChanged(proposal.proposal_tax_amount || 0, customerOrder.customerorder_total_gst || 0) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-amber-100 text-amber-700">
                          <AlertCircle className="w-3 h-3" />
                          Changed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-700">
                          <CheckCircle className="w-3 h-3" />
                          Same
                        </span>
                      )}
                    </td>
                  </tr>
                  <tr className="hover:bg-gray-50 bg-purple-50">
                    <td className="px-6 py-3 text-sm font-bold text-gray-900">Grand Total</td>
                    <td className="px-6 py-3 text-sm text-right font-bold text-gray-900">{formatCurrency(proposal.proposal_grand_total)}</td>
                    <td className="px-6 py-3 text-center"><ArrowRight className="w-4 h-4 text-purple-600 mx-auto" /></td>
                    <td className="px-6 py-3 text-sm text-right font-bold text-gray-900">{formatCurrency(customerOrder.customerorder_grand_total)}</td>
                    <td className="px-6 py-3 text-center">
                      {isChanged(proposal.proposal_grand_total, customerOrder.customerorder_grand_total) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-amber-100 text-amber-700">
                          <AlertCircle className="w-3 h-3" />
                          Changed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-700">
                          <CheckCircle className="w-3 h-3" />
                          Same
                        </span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Products Comparison */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-purple-600" />
                Products Comparison
              </h3>
            </div>
            <div className="p-6 space-y-4">
              {customerOrder.products.map((orderProduct, index) => {
                const proposalProduct = getProductMatch(orderProduct, proposal.products);
                
                return (
                  <div key={index} className="border border-gray-200 rounded-lg overflow-hidden">
                    <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
                      <h4 className="font-semibold text-gray-900">{orderProduct.product_name}</h4>
                      <p className="text-xs text-gray-500">{orderProduct.product_code}</p>
                    </div>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 border-b border-gray-100">
                          <tr>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700 uppercase">Field</th>
                            <th className="px-4 py-2 text-right text-xs font-semibold text-gray-700 uppercase">Proposal</th>
                            <th className="px-4 py-2 text-center text-xs font-semibold text-gray-700 uppercase w-8"></th>
                            <th className="px-4 py-2 text-right text-xs font-semibold text-gray-700 uppercase">Customer Order</th>
                            <th className="px-4 py-2 text-center text-xs font-semibold text-gray-700 uppercase">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {proposalProduct ? (
                            <>
                              <tr className="hover:bg-gray-50">
                                <td className="px-4 py-2 text-sm text-gray-700">Quantity</td>
                                <td className="px-4 py-2 text-sm text-right text-gray-700">{proposalProduct.proposal_product_qty}</td>
                                <td className="px-4 py-2 text-center"><ArrowRight className="w-3 h-3 text-gray-400 mx-auto" /></td>
                                <td className="px-4 py-2 text-sm text-right text-gray-700">{orderProduct.customerorder_product_qty}</td>
                                <td className="px-4 py-2 text-center">
                                  {isChanged(proposalProduct.proposal_product_qty, orderProduct.customerorder_product_qty) ? (
                                    <AlertCircle className="w-4 h-4 text-amber-500" />
                                  ) : (
                                    <CheckCircle className="w-4 h-4 text-green-500" />
                                  )}
                                </td>
                              </tr>
                              <tr className="hover:bg-gray-50">
                                <td className="px-4 py-2 text-sm text-gray-700">Unit Price</td>
                                <td className="px-4 py-2 text-sm text-right text-gray-700">{formatCurrency(proposalProduct.proposal_unit_price)}</td>
                                <td className="px-4 py-2 text-center"><ArrowRight className="w-3 h-3 text-gray-400 mx-auto" /></td>
                                <td className="px-4 py-2 text-sm text-right text-gray-700">{formatCurrency(orderProduct.customerorder_unit_price)}</td>
                                <td className="px-4 py-2 text-center">
                                  {isChanged(proposalProduct.proposal_unit_price, orderProduct.customerorder_unit_price) ? (
                                    <AlertCircle className="w-4 h-4 text-amber-500" />
                                  ) : (
                                    <CheckCircle className="w-4 h-4 text-green-500" />
                                  )}
                                </td>
                              </tr>
                              <tr className="hover:bg-gray-50">
                                <td className="px-4 py-2 text-sm text-gray-700">GST Rate</td>
                                <td className="px-4 py-2 text-sm text-right text-gray-700">{proposalProduct.proposal_gst_rate}%</td>
                                <td className="px-4 py-2 text-center"><ArrowRight className="w-3 h-3 text-gray-400 mx-auto" /></td>
                                <td className="px-4 py-2 text-sm text-right text-gray-700">{orderProduct.customerorder_gst_rate}%</td>
                                <td className="px-4 py-2 text-center">
                                  {isChanged(proposalProduct.proposal_gst_rate, orderProduct.customerorder_gst_rate) ? (
                                    <AlertCircle className="w-4 h-4 text-amber-500" />
                                  ) : (
                                    <CheckCircle className="w-4 h-4 text-green-500" />
                                  )}
                                </td>
                              </tr>
                              <tr className="hover:bg-gray-50 bg-purple-50">
                                <td className="px-4 py-2 text-sm font-semibold text-gray-900">Total</td>
                                <td className="px-4 py-2 text-sm text-right font-semibold text-gray-900">{formatCurrency(proposalProduct.proposal_total_price)}</td>
                                <td className="px-4 py-2 text-center"><ArrowRight className="w-3 h-3 text-purple-600 mx-auto" /></td>
                                <td className="px-4 py-2 text-sm text-right font-semibold text-gray-900">{formatCurrency(orderProduct.customerorder_total_price)}</td>
                                <td className="px-4 py-2 text-center">
                                  {isChanged(proposalProduct.proposal_total_price, orderProduct.customerorder_total_price) ? (
                                    <AlertCircle className="w-4 h-4 text-amber-500" />
                                  ) : (
                                    <CheckCircle className="w-4 h-4 text-green-500" />
                                  )}
                                </td>
                              </tr>
                            </>
                          ) : (
                            <tr>
                              <td colSpan={5} className="px-4 py-3 text-center text-sm text-amber-600 bg-amber-50">
                                <div className="flex items-center justify-center gap-2">
                                  <AlertCircle className="w-4 h-4" />
                                  This product was not in the original proposal
                                </div>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Terms Comparison */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-600" />
                Terms & Conditions Comparison
              </h3>
            </div>
            <div className="p-6 space-y-4">
              {/* Delivery Terms */}
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-gray-900">Delivery Terms</h4>
                  {isChanged(proposal.proposal_delivery_terms, customerOrder.customerorder_delivery_terms) ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-amber-100 text-amber-700">
                      <AlertCircle className="w-3 h-3" />
                      Changed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-700">
                      <CheckCircle className="w-3 h-3" />
                      Same
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded p-3">
                    <p className="text-xs font-medium text-blue-700 mb-1">Proposal</p>
                    <p className="text-sm text-gray-700">{proposal.proposal_delivery_terms || "N/A"}</p>
                  </div>
                  <div className="bg-green-50 rounded p-3">
                    <p className="text-xs font-medium text-green-700 mb-1">Customer Order</p>
                    <p className="text-sm text-gray-700">{customerOrder.customerorder_delivery_terms || "N/A"}</p>
                  </div>
                </div>
              </div>

              {/* Payment Terms */}
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-gray-900">Payment Terms</h4>
                  {isChanged(proposal.proposal_payment_terms, customerOrder.customerorder_payment_terms) ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-amber-100 text-amber-700">
                      <AlertCircle className="w-3 h-3" />
                      Changed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-700">
                      <CheckCircle className="w-3 h-3" />
                      Same
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded p-3">
                    <p className="text-xs font-medium text-blue-700 mb-1">Proposal</p>
                    <p className="text-sm text-gray-700">{proposal.proposal_payment_terms || "N/A"}</p>
                  </div>
                  <div className="bg-green-50 rounded p-3">
                    <p className="text-xs font-medium text-green-700 mb-1">Customer Order</p>
                    <p className="text-sm text-gray-700">{customerOrder.customerorder_payment_terms || "N/A"}</p>
                  </div>
                </div>
              </div>

              {/* Warranty Terms */}
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-gray-900">Warranty Terms</h4>
                  {isChanged(proposal.proposal_warranty, customerOrder.customerorder_warranty_terms) ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-amber-100 text-amber-700">
                      <AlertCircle className="w-3 h-3" />
                      Changed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-700">
                      <CheckCircle className="w-3 h-3" />
                      Same
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded p-3">
                    <p className="text-xs font-medium text-blue-700 mb-1">Proposal</p>
                    <p className="text-sm text-gray-700">{proposal.proposal_warranty || "N/A"}</p>
                  </div>
                  <div className="bg-green-50 rounded p-3">
                    <p className="text-xs font-medium text-green-700 mb-1">Customer Order</p>
                    <p className="text-sm text-gray-700">{customerOrder.customerorder_warranty_terms || "N/A"}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end pt-4 border-t border-gray-200">
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-lg hover:from-purple-700 hover:to-purple-800 transition-all shadow-md font-medium"
            >
              Close Comparison
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}