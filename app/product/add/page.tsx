'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { FaChevronRight, FaCheckCircle, FaExclamationCircle, FaBox, FaTag, FaCode, FaCog, FaRuler } from 'react-icons/fa';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

// Breadcrumb Component
const Breadcrumb = () => {
  const pathname = usePathname();

  const breadcrumbItems = [
    { label: 'All', href: '/product/list' },
  ];

  if (pathname === '/product/add' || pathname === '/product/add/') {
    breadcrumbItems.push({ label: 'Form', href: '/product/add/' });
  }

  return (
    <nav className="flex items-center space-x-2 text-sm text-gray-600">
      {breadcrumbItems.map((item, index) => (
        <div key={index} className="flex items-center">
          {index > 0 && (
            <FaChevronRight className="mx-2 text-gray-400" size={12} />
          )}
          <Link
            href={item.href}
            className="text-blue-600 hover:text-blue-800 transition-colors"
          >
            {item.label}
          </Link>
        </div>
      ))}
    </nav>
  );
};

export default function ProductFormPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    product_name: '',
    product_code: '',
    product_short_name: '',
    product_type: '',
    product_model_number: '',
    product_description: '',
    product_uom: '',
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/product/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to add product');
      }

      setSuccessMsg('Product added successfully!');
      setForm({
        product_name: '',
        product_code: '',
        product_short_name: '',
        product_type: '',
        product_model_number: '',
        product_description: '',
        product_uom: '',
      });

      setTimeout(() => router.push('/product/add'), 1500);
    } catch (error: unknown) {
      if (error instanceof Error) {
        setErrorMsg(error.message);
      } else {
        setErrorMsg(String(error));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-6">
      <Breadcrumb />

      <div className="mt-6 mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          <FaBox className="text-blue-600" />
          Add Product
        </h1>
        <p className="text-gray-600">Fill in the details below to add a new product to the system</p>
      </div>

      {/* Alert Messages */}
      {errorMsg && (
        <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg flex items-start gap-3 animate-in slide-in-from-top-2 duration-300">
          <FaExclamationCircle className="text-red-500 mt-0.5 flex-shrink-0" />
          <p className="text-red-700 font-medium">{errorMsg}</p>
        </div>
      )}
      {successMsg && (
        <div className="mb-6 p-4 bg-green-50 border-l-4 border-green-500 rounded-r-lg flex items-start gap-3 animate-in slide-in-from-top-2 duration-300">
          <FaCheckCircle className="text-green-500 mt-0.5 flex-shrink-0" />
          <p className="text-green-700 font-medium">{successMsg}</p>
        </div>
      )}

      <Card className="shadow-lg border-0 mb-6">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
          <CardTitle className="text-2xl text-gray-800">Product Information</CardTitle>
          <CardDescription className="text-gray-600">
            Enter the product details. Fields marked with * are required.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Row 1: Product Name & Product Code */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="product_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaTag className="text-blue-600 text-xs" />
                  Product Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="product_name"
                  type="text"
                  name="product_name"
                  value={form.product_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter product name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="product_code" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaCode className="text-blue-600 text-xs" />
                  Product Code
                </label>
                <Input
                  id="product_code"
                  type="text"
                  name="product_code"
                  value={form.product_code}
                  onChange={handleChange}
                  placeholder="Enter product code"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
            </div>

            {/* Row 2: Short Name & Product Type */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="product_short_name" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaTag className="text-blue-600 text-xs" />
                  Short Name <span className="text-red-500">*</span>
                </label>
                <Input
                  id="product_short_name"
                  type="text"
                  name="product_short_name"
                  value={form.product_short_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter short name"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="product_type" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaCog className="text-blue-600 text-xs" />
                  Product Type <span className="text-red-500">*</span>
                </label>
                <select
                  id="product_type"
                  name="product_type"
                  value={form.product_type}
                  onChange={handleChange}
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300"
                >
                  <option value="">Select Type</option>
                  <option value="trading">Trading</option>
                  <option value="manufacturing">Manufacturing</option>
                  <option value="service">Service</option>
                </select>
              </div>
            </div>

            {/* Row 3: Product Description (full width) */}
            <div className="space-y-2">
              <label htmlFor="product_description" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <FaBox className="text-blue-600 text-xs" />
                Product Description
              </label>
              <textarea
                id="product_description"
                name="product_description"
                value={form.product_description}
                onChange={(e) => setForm((prev) => ({ ...prev, product_description: e.target.value }))}
                placeholder="Enter product description"
                rows={3}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300"
              />
            </div>

            {/* Row 4: Model Number & UOM */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="product_model_number" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaBox className="text-blue-600 text-xs" />
                  Model Number
                </label>
                <Input
                  id="product_model_number"
                  type="text"
                  name="product_model_number"
                  value={form.product_model_number}
                  onChange={handleChange}
                  placeholder="Enter model number"
                  className="transition-all duration-200 hover:border-blue-300"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="product_uom" className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <FaRuler className="text-blue-600 text-xs" />
                  Unit of Measure (UOM) <span className="text-red-500">*</span>
                </label>
                <select
                  id="product_uom"
                  name="product_uom"
                  value={form.product_uom}
                  onChange={handleChange}
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all duration-200 hover:border-blue-300"
                >
                  <option value="">Select UOM</option>
                  <option value="kg">Kilogram (kg)</option>
                  <option value="g">Gram (g)</option>
                  <option value="ltr">Liter (ltr)</option>
                  <option value="bundle">Bundle (bundle)</option>
                  <option value="nos">Nos (nos)</option>
                  <option value="users">Users (users)</option>
                  <option value="pcs">Pieces (pcs)</option>
                  <option value="m">Meter (m)</option>
                  <option value="s">Sets (s)</option>
                  <option value="box">Box (box)</option>
                </select>
              </div>
            </div>

            <CardFooter className="px-0 pt-4 pb-0 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={() => router.push('/product')}
                className="min-w-[100px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="min-w-[100px] bg-blue-600 hover:bg-blue-700 text-white"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Submitting...
                  </span>
                ) : (
                  'Submit'
                )}
              </Button>
            </CardFooter>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
