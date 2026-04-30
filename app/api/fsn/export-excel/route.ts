import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function POST(request: NextRequest) {
  try {
    const { records, searchTerm } = await request.json();

    // Prepare data for Excel
    const excelData = records.map((record: any) => ({
      'FSN Number': record.fsn_num || 'N/A',
      'Enquiry Number': record.crm_enquiry_number || 'N/A',
      'Organization': record.fsn_organization_name || 'N/A',
      'Contact Name': record.fsn_contact_name || 'N/A',
      'FSN Date': record.fsn_date ? new Date(record.fsn_date).toLocaleDateString() : 'N/A',
      'Target Date': record.fsn_target_date ? new Date(record.fsn_target_date).toLocaleDateString() : 'N/A',
      'Status': record.status || 'N/A',
      'Products': record.product_names || 'No Products',
      'Products Count': record.products_count || 0,
      'Required Delivery Schedules': record.fsn_required_delivery_schedules || 'N/A',
      'Test Procedures': record.fsn_test_procedures || 'N/A',
      'Created On': record.created_on ? new Date(record.created_on).toLocaleDateString() : 'N/A',
      'Modified On': record.modified_on ? new Date(record.modified_on).toLocaleDateString() : 'N/A'
    }));

    // Create workbook and worksheet
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // Set column widths
    const columnWidths = [
      { wch: 15 }, // FSN Number
      { wch: 15 }, // Enquiry Number
      { wch: 25 }, // Organization
      { wch: 20 }, // Contact Name
      { wch: 12 }, // FSN Date
      { wch: 12 }, // Target Date
      { wch: 12 }, // Status
      { wch: 30 }, // Products
      { wch: 15 }, // Products Count
      { wch: 30 }, // Required Delivery Schedules
      { wch: 30 }, // Test Procedures
      { wch: 12 }, // Created On
      { wch: 12 }  // Modified On
    ];
    worksheet['!cols'] = columnWidths;

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'FSN Records');

    // Add metadata sheet
    const metadata = [
      { 'Report Title': 'FSN Records Report' },
      { 'Generated On': new Date().toLocaleDateString() },
      { 'Generated At': new Date().toLocaleTimeString() },
      { 'Total Records': records.length },
      { 'Search Term': searchTerm || 'All Records' }
    ];
    const metadataSheet = XLSX.utils.json_to_sheet(metadata);
    XLSX.utils.book_append_sheet(workbook, metadataSheet, 'Report Info');

    // Generate Excel buffer
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    return new NextResponse(excelBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="fsn-records-${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Error generating Excel:', error);
    return NextResponse.json({ error: 'Failed to generate Excel file' }, { status: 500 });
  }
}
