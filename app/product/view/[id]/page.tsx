'use client';

import React, { use, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Package,
  Hash,
  Tag,
  Box,
  Ruler,
  Edit,
  FileText,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type Product = {
  product_id: number;
  product_name: string;
  product_code: string;
  product_short_name: string | null;
  product_type: string;
  product_model_number: string | null;
  product_description: string | null;
  product_uom: string | null;
};

export default function ProductViewPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const productId = resolvedParams.id;

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchProduct() {
      try {
        const res = await fetch(`/api/product/${productId}`);
        if (!res.ok) throw new Error('Product not found');
        const data = await res.json();
        setProduct(data.product);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }

    if (productId) fetchProduct();
  }, [productId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Package className="text-blue-600" size={24} />
            </div>
          </div>
          <p className="mt-6 text-gray-600 font-medium text-lg">Loading product details...</p>
          <p className="mt-2 text-gray-400 text-sm">Please wait</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-xl shadow-lg border border-red-200 p-8">
            <div className="text-center mb-6">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <XCircle className="text-red-600" size={32} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Error</h2>
              <p className="text-red-600 font-medium">{error || 'Product not found.'}</p>
            </div>
            <Link 
              href="/product/list" 
              className="block w-full text-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold shadow-md hover:shadow-lg"
            >
              ← Back to Products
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
            href="/product/list" 
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 transition-all duration-200 group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
            <span className="font-medium">Back to Products</span>
          </Link>
          
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Package className="text-blue-600" size={24} />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 font-medium">Product #{product.product_id}</p>
                  </div>
                </div>
                <h1 className="text-4xl font-bold text-gray-900 mb-4 leading-tight">{product.product_name}</h1>
                {product.product_short_name && (
                  <p className="text-lg text-gray-600 mb-4">{product.product_short_name}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content - Left Column (2/3 width on large screens) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Product Information */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Package size={20} className="text-blue-600" />
                  </div>
                  Product Information
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                      <Hash size={18} className="text-blue-600" />
                      <span>Product Code</span>
                    </div>
                    <p className="text-base font-semibold text-gray-900 font-mono">
                      {product.product_code}
                    </p>
                  </div>

                  {product.product_short_name && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <Tag size={18} className="text-blue-600" />
                        <span>Short Name</span>
                      </div>
                      <p className="text-base font-semibold text-gray-900">
                        {product.product_short_name}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                      <Box size={18} className="text-blue-600" />
                      <span>Product Type</span>
                    </div>
                    <p className="text-base font-semibold text-gray-900 capitalize">
                      {product.product_type.replace('_', ' ')}
                    </p>
                  </div>

                  {product.product_description != null && product.product_description !== '' ? (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors md:col-span-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <FileText size={18} className="text-blue-600" />
                        <span>Product Description</span>
                      </div>
                      <p className="text-base text-gray-900 whitespace-pre-line">
                        {product.product_description}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors md:col-span-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <FileText size={18} className="text-blue-600" />
                        <span>Product Description</span>
                      </div>
                      <p className="text-base text-gray-500">—</p>
                    </div>
                  )}

                  {product.product_model_number && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <FileText size={18} className="text-blue-600" />
                        <span>Model Number</span>
                      </div>
                      <p className="text-base font-semibold text-gray-900">
                        {product.product_model_number}
                      </p>
                    </div>
                  )}

                  {product.product_uom && (
                    <div className="space-y-2 p-4 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
                        <Ruler size={18} className="text-blue-600" />
                        <span>Unit of Measure</span>
                      </div>
                      <p className="text-base font-semibold text-gray-900">
                        {product.product_uom}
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
                  <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Product ID</p>
                  <p className="text-lg font-bold text-gray-900">#{product.product_id}</p>
                </div>

                <div className="space-y-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <p className="text-xs text-gray-600 uppercase tracking-wide font-semibold">Type</p>
                  <p className="text-base font-semibold text-gray-900 capitalize">
                    {product.product_type.replace('_', ' ')}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <Card className="border-gray-200 shadow-md hover:shadow-lg transition-shadow duration-300 mb-6">
              <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-50 border-b border-gray-200">
                <CardTitle className="text-lg font-bold">Actions</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-3">
                <Link
                  href={`/product/edit/${product.product_id}`}
                  className="block w-full text-center px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-semibold shadow-md hover:shadow-lg transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
                >
                  <Edit size={18} />
                  Edit Product
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

