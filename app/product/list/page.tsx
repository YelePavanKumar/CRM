'use client';

import { Suspense, useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSearchParams, usePathname } from 'next/navigation';
import { saveAs } from 'file-saver';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Search,
  Plus,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  AlertCircle,
  Download,
  FileText,
  Printer,
  Package,
  Hash,
  Tag,
  Box,
  Ruler
} from 'lucide-react';

type Product = {
  product_id: number;
  product_name: string;
  product_code: string;
  product_short_name: string | null;
  product_type: string;
  product_model_number: string | null;
  product_uom: string | null;
};

interface RawProduct {
  product_id: number;
  product_name: string;
  product_code: string;
  product_short_name: string | null;
  product_type: string;
  product_model_number: string | null;
  product_uom: string | null;
}

const Breadcrumb = () => {
  return null;
};

function ProductListContent() {
  const router = useRouter();
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [sortBy, setSortBy] = useState('product_id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const searchParams = useSearchParams();
  const success = searchParams.get('success');

  useEffect(() => {
    async function fetchProducts() {
      try {
        setLoading(true);
        const res = await fetch('/api/product/list');
        if (!res.ok) throw new Error('Failed to fetch products');
        const data = await res.json();

        const mappedProducts: Product[] = data.products.map((p: RawProduct) => ({
          product_id: p.product_id,
          product_name: p.product_name,
          product_code: p.product_code,
          product_short_name: p.product_short_name,
          product_type: p.product_type,
          product_model_number: p.product_model_number,
          product_uom: p.product_uom,
        }));

        setAllProducts(mappedProducts);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }

    fetchProducts();
  }, []);

  useEffect(() => {
    setSearchInput(searchTerm);
    setCurrentPage(1);
  }, [searchTerm]);

  // Sorting and filtering
  const sortedAndFilteredProducts = useMemo(() => {
    let filtered = allProducts;

    // Apply search filter
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = allProducts.filter(product =>
        Object.values(product).some(value =>
          value?.toString().toLowerCase().includes(lower)
        )
      );
    }

    // Apply sorting
    const sorted = [...filtered].sort((a, b) => {
      const aValue = a[sortBy as keyof Product];
      const bValue = b[sortBy as keyof Product];

      if (aValue === null || aValue === undefined) return 1;
      if (bValue === null || bValue === undefined) return -1;

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortOrder === 'asc' ? aValue - bValue : bValue - aValue;
      }

      const aStr = String(aValue).toLowerCase();
      const bStr = String(bValue).toLowerCase();

      if (sortOrder === 'asc') {
        return aStr.localeCompare(bStr);
      } else {
        return bStr.localeCompare(aStr);
      }
    });

    return sorted;
  }, [allProducts, searchTerm, sortBy, sortOrder]);

  // Pagination
  const totalRecords = sortedAndFilteredProducts.length;
  const totalPages = Math.ceil(totalRecords / itemsPerPage);
  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedAndFilteredProducts.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedAndFilteredProducts, currentPage, itemsPerPage]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const renderSortIndicator = (field: string) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="w-3 h-3 ml-1 text-gray-300 group-hover:text-gray-400" />;
    }
    return (
      <span className="ml-1 text-gray-500">
        {sortOrder === 'asc' ? '▲' : '▼'}
      </span>
    );
  };

  const handleDelete = async (row: Product) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete this product?`);
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/product/${row.product_id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete product');
      }

      setAllProducts(prev => prev.filter((p) => p.product_id !== row.product_id));
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleExportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(sortedAndFilteredProducts);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');
    const excelBuffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const data = new Blob([excelBuffer], { type: 'application/octet-stream' });
    saveAs(data, `products_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const columns = ['ID', 'Name', 'Code', 'Short Name', 'Type', 'Model No.', 'UOM'];
    const rows = sortedAndFilteredProducts.map((prod) => [
      prod.product_id.toString(),
      prod.product_name || '',
      prod.product_code || '',
      prod.product_short_name || '',
      prod.product_type.replace('_', ' ') || '',
      prod.product_model_number || '',
      prod.product_uom || '',
    ]);

    autoTable(doc, {
      startY: 30,
      head: [columns],
      body: rows,
      styles: {
        fontSize: 7,
        cellPadding: 2
      },
      headStyles: {
        fillColor: [59, 130, 246],
        textColor: 255,
        fontStyle: 'bold' as const
      },
      alternateRowStyles: {
        fillColor: [249, 250, 251]
      },
      margin: { top: 30, left: 5, right: 5 },
      tableWidth: 'wrap'
    });

    doc.save(`products_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const handlePrint = () => {
    const printContent = document.getElementById('print-table')?.innerHTML;
    const printWindow = window.open('', '_blank');
    if (printWindow && printContent) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Products Report</title>
            <style>
              @media print {
                @page {
                  margin: 1cm;
                  size: A4 landscape;
                }
              }
              body {
                font-family: Arial, sans-serif;
                margin: 20px;
                font-size: 11px;
              }
              h1 {
                font-size: 24px;
                font-weight: bold;
                margin-bottom: 10px;
                text-align: center;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                font-size: 10px;
                margin-top: 10px;
              }
              th, td {
                border: 1px solid #ccc;
                padding: 6px 8px;
                text-align: left;
              }
              th {
                background-color: #3b82f6;
                color: white;
                font-weight: bold;
              }
              tr:nth-child(even) td {
                background-color: #f9fafb;
              }
            </style>
          </head>
          <body>
            ${printContent}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 250);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading products...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-2 sm:p-3 lg:p-4 max-w-7xl mx-auto mb-4 sm:mb-6">
      <Breadcrumb />

      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Products</h1>
          </div>
          <button
            onClick={() => router.push('/product/add')}
            className="w-full sm:w-auto bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 text-sm sm:text-base"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Product</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>

        {/* Search and Records Info */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4 mt-4">
          <div className="flex flex-col gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search..."
                className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearchTerm(searchInput.trim());
                  }
                }}
              />
            </div>
            <div className="text-xs sm:text-sm text-gray-600">
              Showing {totalRecords > 0 ? (((currentPage - 1) * itemsPerPage) + 1) : 0} to{' '}
              {Math.min(currentPage * itemsPerPage, totalRecords)} of{' '}
              {totalRecords} records
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs sm:text-sm w-full sm:w-auto">
            <span className="text-gray-600 whitespace-nowrap">Rows per page</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm flex-1 sm:flex-none"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>

      {/* Success Message */}
      {success === 'added' && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-green-600 text-sm">Product added successfully!</p>
        </div>
      )}

      {/* Export Buttons */}
      <div className="mb-4 sm:mb-6 flex justify-end gap-1">
        <button
          onClick={handleExportExcel}
          className="px-2 py-1 text-xs text-white bg-green-600 hover:bg-green-700 rounded flex items-center gap-1 transition-colors"
          title="Export to Excel"
        >
          <FileText className="w-3 h-3" />
          <span className="hidden sm:inline">Excel</span>
        </button>
        <button
          onClick={handleExportPDF}
          className="px-2 py-1 text-xs text-white bg-red-600 hover:bg-red-700 rounded flex items-center gap-1 transition-colors"
          title="Export to PDF"
        >
          <Download className="w-3 h-3" />
          <span className="hidden sm:inline">PDF</span>
        </button>
        <button
          onClick={handlePrint}
          className="px-2 py-1 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 transition-colors"
          title="Print"
        >
          <Printer className="w-3 h-3" />
          <span className="hidden sm:inline">Print</span>
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600 text-sm">{error}</p>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('product_id')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    ID
                    {renderSortIndicator('product_id')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => handleSort('product_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Product Name
                    {renderSortIndicator('product_name')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('product_code')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Code
                    {renderSortIndicator('product_code')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('product_short_name')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Short Name
                    {renderSortIndicator('product_short_name')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('product_type')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Type
                    {renderSortIndicator('product_type')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('product_model_number')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    Model No.
                    {renderSortIndicator('product_model_number')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('product_uom')}
                    className="group flex items-center gap-1 hover:text-gray-700"
                  >
                    UOM
                    {renderSortIndicator('product_uom')}
                  </button>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedProducts.map((product) => (
                <tr
                  key={product.product_id}
                  className="hover:bg-gray-50"
                >
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                    <div className="text-xs sm:text-sm font-medium text-gray-900">
                      {product.product_id}
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
                    <div className="flex items-center gap-2 min-w-0">
                      <Package className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                          {product.product_name}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden md:table-cell">
                    <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                      <Hash className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{product.product_code || '—'}</span>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden lg:table-cell">
                    <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                      <Tag className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{product.product_short_name || '—'}</span>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden lg:table-cell">
                    <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                      <Box className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{product.product_type.replace('_', ' ') || '—'}</span>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden xl:table-cell">
                    <div className="text-xs sm:text-sm text-gray-900">
                      {product.product_model_number || '—'}
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 min-w-0 hidden xl:table-cell">
                    <div className="text-xs sm:text-sm text-gray-900 flex items-center gap-2">
                      <Ruler className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
                      <span>{product.product_uom || '—'}</span>
                    </div>
                  </td>
                  <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-center text-xs sm:text-sm font-medium">
                    <div className="flex items-center justify-center gap-1 sm:gap-2">
                      <Link
                        href={`/product/view/${product.product_id}`}
                        className="p-1 text-blue-600 hover:text-blue-900"
                        title="View"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                      </Link>
                      <Link
                        href={`/product/edit/${product.product_id}`}
                        className="p-1 text-green-600 hover:text-green-900"
                        title="Edit"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                      </Link>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(product);
                        }}
                        className="p-1 text-red-600 hover:text-red-900"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {paginatedProducts.length === 0 && !loading && (
          <div className="text-center py-12">
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
            <p className="text-gray-500">
              {searchTerm
                ? "Try adjusting your search"
                : "No products available"}
            </p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-3 sm:px-6 py-3 border-t flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-gray-600">
              Page {currentPage} of {totalPages}
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <ChevronLeft className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>

              {/* Page Numbers */}
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }

                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`px-2 sm:px-3 py-2 border rounded-md text-xs sm:text-sm ${
                      pageNum === currentPage
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-2 sm:px-3 py-2 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hidden Print Table */}
      <div id="print-table" style={{ display: 'none' }}>
        <h1>Products List</h1>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Code</th>
              <th>Short Name</th>
              <th>Type</th>
              <th>Model No.</th>
              <th>UOM</th>
            </tr>
          </thead>
          <tbody>
            {sortedAndFilteredProducts.map((product) => (
              <tr key={product.product_id}>
                <td>{product.product_id}</td>
                <td>{product.product_name}</td>
                <td>{product.product_code}</td>
                <td>{product.product_short_name || ''}</td>
                <td>{product.product_type.replace('_', ' ')}</td>
                <td>{product.product_model_number || ''}</td>
                <td>{product.product_uom || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ProductListPage() {
  return (
    <Suspense fallback={
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading products...</p>
        </div>
      </div>
    }>
      <ProductListContent />
    </Suspense>
  );
}
