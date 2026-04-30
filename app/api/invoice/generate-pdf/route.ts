// app/api/invoice/generate-pdf/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from '../../../lib/db';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface PDFRequest {
  invoiceId: number;
}

// Number to words conversion function (helper returns words without " Rupees Only"; we add it once at the end)
function numberToWords(num: number): string {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  
  if (num === 0) return 'Zero';
  
  const convertLessThanThousand = (n: number): string => {
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '');
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + convertLessThanThousand(n % 100) : '');
    return '';
  };
  
  // Internal: return words without " Rupees Only" to avoid duplicate when recursing
  const toWordsOnly = (n: number): string => {
    if (n < 1000) return convertLessThanThousand(n);
    if (n < 100000) {
      const thousands = Math.floor(n / 1000);
      const remainder = n % 1000;
      return convertLessThanThousand(thousands) + ' Thousand' + (remainder !== 0 ? ' ' + convertLessThanThousand(remainder) : '');
    }
    if (n < 10000000) {
      const lakhs = Math.floor(n / 100000);
      const remainder = n % 100000;
      return convertLessThanThousand(lakhs) + ' Lakh' + (remainder !== 0 ? ' ' + toWordsOnly(remainder) : '');
    }
    return n.toString();
  };
  
  return toWordsOnly(num) + ' Rupees Only';
}

export async function POST(req: NextRequest) {
  const client = await pool.connect();
  
  try {
    const body: PDFRequest = await req.json();
    const { invoiceId } = body;

    if (!invoiceId) {
      return NextResponse.json(
        { error: "Invoice ID is required" },
        { status: 400 }
      );
    }

    // Fetch invoice details
    const invoiceQuery = `
      SELECT 
        inv.*,
        co.customerorder_num,
        co.customerorder_so_no,
        co.customerorder_order_reference,
        co.customerorder_date,
        c.customer_name,
        c.customer_short_name,
        c.customer_contact_person,
        c.customer_mail_id,
        c.customer_contact_number,
        c.customer_gst_num,
        o.organization_company_name as organization_name,
        b.branch_short_name as branch_name,
        b.branch_address_line1,
        b.branch_address_line2,
        b.branch_city,
        b.branch_state,
        b.branch_postal_code,
        b.branch_country,
        b.branch_phone,
        b.branch_email,
        b.branch_gst_number,
        co.customerorder_billing_address_line1,
        co.customerorder_billing_address_line2,
        co.customerorder_billing_city,
        co.customerorder_billing_state,
        co.customerorder_billing_postal_code,
        co.customerorder_billing_country,
        co.customerorder_shipping_address_line1,
        co.customerorder_shipping_address_line2,
        co.customerorder_shipping_city,
        co.customerorder_shipping_state,
        co.customerorder_shipping_postal_code,
        co.customerorder_shipping_country
      FROM public."crm_invoice" inv
      LEFT JOIN crm_customerorder co ON inv.customerorder_id = co.customerorder_id
      LEFT JOIN crm_customer c ON inv.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON inv.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON inv.branch_id = b.branch_id
      WHERE inv.invoice_id = $1
    `;

    const invoiceResult = await client.query(invoiceQuery, [invoiceId]);
    
    if (invoiceResult.rows.length === 0) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      );
    }

    const invoice = invoiceResult.rows[0];

    // Fetch invoice products
    const productsQuery = `
      SELECT 
        ip.*,
        p.product_name,
        p.product_code,
        p.product_code as product_hsn_code,
        p.product_uom,
        p.product_model_number as product_model_number,
        p.product_description
      FROM public."crm_invoice_products" ip
      LEFT JOIN crm_product p ON ip.product_id = p.product_id
      WHERE ip.invoice_id = $1
      ORDER BY ip.invoice_product_id
    `;

    const productsResult = await client.query(productsQuery, [invoiceId]);
    const products = productsResult.rows;

    // Prepare company info
    const companyInfo = {
      organization_company_name: invoice.organization_name || "TECHFLUENT SOLUTIONS PVT. LTD.",
      branch_address_line1: invoice.branch_address_line1 || "12-1-2/3, 2nd Floor, Srinivasa Colony",
      branch_address_line2: invoice.branch_address_line2 || "Opp. PMR Convention, Nagole - Bandlaguda Main Road",
      branch_city: invoice.branch_city || "Hyderabad",
      branch_state: invoice.branch_state || "Telangana State",
      branch_postal_code: invoice.branch_postal_code || "500 068",
      branch_country: invoice.branch_country || "India",
      branch_phone: invoice.branch_phone || "+91 40 2422 8229",
      branch_email: "accounts@techfluent.in",
      branch_gst_number: invoice.branch_gst_number,
      cin: "U30300TG2017PTC114253",
      msme: "UDYAM-TS-02-0021678"
    };

    // Generate PDF
    const pdfBuffer = await generateInvoicePDF(invoice, products, companyInfo);

    // Convert Buffer to Uint8Array for NextResponse
    const pdfData = new Uint8Array(pdfBuffer);

    // Return PDF as response
    return new NextResponse(pdfData, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="Invoice_${invoice.invoice_num}.pdf"`
      }
    });

  } catch (error) {
    console.error("Generate Invoice PDF API Error:", error);
    return NextResponse.json(
      { 
        error: "Failed to generate PDF",
        message: "An unexpected error occurred while generating the PDF.",
        details: error instanceof Error ? error.message : "Unknown error"
      }, 
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

async function generateInvoicePDF(invoice: any, products: any[], companyInfo: any): Promise<Buffer> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  let currentY = 15;

  // Helper function to format currency
  const formatINR = (amount: number): string => {
    const num = Math.round(amount * 100) / 100;
    const parts = num.toFixed(2).split('.');
    const intPart = parts[0];
    
    // Indian numbering system: comma after first 3 digits, then every 2 digits
    let formatted = '';
    const len = intPart.length;
    
    if (len <= 3) {
      formatted = intPart;
    } else {
      // First 3 digits
      formatted = intPart.substring(len - 3);
      // Then every 2 digits
      for (let i = len - 3; i > 0; i -= 2) {
        const start = Math.max(0, i - 2);
        formatted = intPart.substring(start, i) + ',' + formatted;
      }
    }
    
    return formatted + '.' + parts[1];
  };

  // Format date
  const formatDate = (dateString: string | null): string => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.getDate().toString().padStart(2, '0') + '-' + 
           (date.getMonth() + 1).toString().padStart(2, '0') + '-' + 
           date.getFullYear();
  };

  // Load logo
  const fs = require('fs').promises;
  const path = require('path');
  let logoDataUrl: string | null = null;
  
  try {
    const logoPath = path.join(process.cwd(), 'public', 'techfluent-logo.png');
    const logoBuffer = await fs.readFile(logoPath);
    logoDataUrl = 'data:image/png;base64,' + logoBuffer.toString('base64');
  } catch (error) {
    console.warn('Logo could not be loaded:', error);
  }

  // Load Rajesh sir signature image (try public first, then project root)
  let signatureDataUrl: string | null = null;
  const signaturePaths = [
    path.join(process.cwd(), 'public', 'Rajesh sir sign.jpg'),
    path.join(process.cwd(), 'Rajesh sir sign.jpg')
  ];
  for (const signPath of signaturePaths) {
    try {
      const signBuffer = await fs.readFile(signPath);
      signatureDataUrl = 'data:image/jpeg;base64,' + signBuffer.toString('base64');
      break;
    } catch {
      // try next path
    }
  }
  if (!signatureDataUrl) {
    console.warn('Rajesh sir sign.jpg could not be loaded from public/ or project root.');
  }

  // Company Header with Logo and Address - Separate box
  const headerBoxLeftX = 14;
  const headerBoxRightX = pageWidth - 14;
  const headerBoxWidth = headerBoxRightX - headerBoxLeftX;
  const companyInfoBoxTopY = currentY - 5; // Start box from logo position
  
  // Add logo on left side if available
  let logoWidth = 0;
  let logoHeight = 0;
  if (logoDataUrl) {
    try {
      logoWidth = 35;
      logoHeight = 12;
      doc.addImage(logoDataUrl, 'PNG', headerBoxLeftX + 2, currentY - 5, logoWidth, logoHeight);
    } catch (err) {
      console.warn('Could not add logo image');
    }
  }
  
  // Company name next to logo
  const companyNameX = logoWidth > 0 ? headerBoxLeftX + logoWidth + 7 : headerBoxLeftX + 2;
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text(companyInfo.organization_company_name.toUpperCase(), companyNameX, currentY);
  
  currentY += 5;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  const addressLine = `${companyInfo.branch_address_line1}, ${companyInfo.branch_address_line2}, ${companyInfo.branch_city} - ${companyInfo.branch_postal_code}, ${companyInfo.branch_state}, ${companyInfo.branch_country}.`;
  // Calculate available width within the box (accounting for left padding and right padding)
  const addressAvailableWidth = headerBoxRightX - companyNameX - 4;
  const addressLines = doc.splitTextToSize(addressLine, addressAvailableWidth);
  doc.text(addressLines, companyNameX, currentY);
  currentY += addressLines.length * 4 + 2;

  // Draw box around company name and address
  const companyInfoBoxBottomY = currentY + 2;
  const companyInfoBoxHeight = companyInfoBoxBottomY - companyInfoBoxTopY;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.1);
  doc.rect(headerBoxLeftX, companyInfoBoxTopY, headerBoxWidth, companyInfoBoxHeight);
  
  // Add spacing between boxes
  currentY = companyInfoBoxBottomY + 4;

  // Company details in table-like format with borders - Separate box
  const companyDetailsStartY = currentY;
  const tableLeftX = headerBoxLeftX + 2;
  const tableRightX = headerBoxRightX - 2;
  const tableWidth = tableRightX - tableLeftX;
  const tableMidX = tableLeftX + tableWidth / 2;
  const rowHeight = 6;
  const totalTableHeight = rowHeight * 3;
  const contactDetailsBoxHeight = totalTableHeight + 6;
  
  // Draw outer border for contact details table
  doc.rect(headerBoxLeftX, companyDetailsStartY - 4, headerBoxWidth, contactDetailsBoxHeight);
  
  // Draw inner borders for contact details table
  // Draw vertical line in the middle (for first two rows)
  doc.line(tableMidX, companyDetailsStartY - 3, tableMidX, companyDetailsStartY - 3 + rowHeight * 2);
  
  // Draw horizontal lines between rows
  doc.line(tableLeftX, companyDetailsStartY - 3 + rowHeight, tableRightX, companyDetailsStartY - 3 + rowHeight);
  doc.line(tableLeftX, companyDetailsStartY - 3 + rowHeight * 2, tableRightX, companyDetailsStartY - 3 + rowHeight * 2);
  
  // Row 1: Board No and Email - centered
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  const leftColCenterX = tableLeftX + (tableMidX - tableLeftX) / 2;
  const rightColCenterX = tableMidX + (tableRightX - tableMidX) / 2;
  doc.text(`Board No: ${companyInfo.branch_phone}`, leftColCenterX, companyDetailsStartY, { align: 'center' });
  doc.text(`Email: ${companyInfo.branch_email}`, rightColCenterX, companyDetailsStartY, { align: 'center' });
  
  // Row 2: GST and CIN - centered
  doc.text(`GST: ${companyInfo.branch_gst_number}`, leftColCenterX, companyDetailsStartY + rowHeight, { align: 'center' });
  doc.text(`CIN: ${companyInfo.cin}`, rightColCenterX, companyDetailsStartY + rowHeight, { align: 'center' });
  
  // Row 3: MSME (full width, centered)
  const msmeText = `MSME: ${companyInfo.msme}`;
  doc.text(msmeText, tableLeftX + tableWidth / 2, companyDetailsStartY + rowHeight * 2, { align: 'center' });
  
  currentY = companyDetailsStartY + contactDetailsBoxHeight;

  // TAX INVOICE Header with box and grey background
  const taxInvoiceBoxHeight = 10;
  const taxInvoiceBoxLeftX = 14;
  const taxInvoiceBoxRightX = pageWidth - 14;
  const taxInvoiceBoxWidth = taxInvoiceBoxRightX - taxInvoiceBoxLeftX;
  const taxInvoiceBoxStartY = currentY - 4;
  
  // Draw grey background
  doc.setFillColor(240, 240, 240); // Light grey
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.1);
  doc.rect(taxInvoiceBoxLeftX, taxInvoiceBoxStartY, taxInvoiceBoxWidth, taxInvoiceBoxHeight, 'FD'); // 'FD' = fill and draw
  
  // Draw text with underline
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  const taxInvoiceTextY = taxInvoiceBoxStartY + taxInvoiceBoxHeight / 2 + 2;
  doc.text("TAX INVOICE", pageWidth / 2, taxInvoiceTextY, { align: 'center' });
  
  // Draw underline
  const textWidth = doc.getTextWidth("TAX INVOICE");
  const underlineStartX = (pageWidth - textWidth) / 2;
  const underlineEndX = (pageWidth + textWidth) / 2;
  doc.line(underlineStartX, taxInvoiceTextY + 1, underlineEndX, taxInvoiceTextY + 1);
  
  currentY = taxInvoiceBoxStartY + taxInvoiceBoxHeight + 4;

  // Invoice Details in Box
  const invoiceDate = formatDate(invoice.invoice_date);
  const orderDate = invoice.customerorder_date ? formatDate(invoice.customerorder_date) : '';
  
  const invoiceDetailsStartY = currentY;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  
  // Draw box for invoice details
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.1);
  const invoiceBoxHeight = 12;
  doc.rect(14, currentY - 4, pageWidth - 28, invoiceBoxHeight);
  
  // Left column
  doc.text(`Invoice No : ${invoice.invoice_num}`, 16, currentY);
  doc.text(`Dated : ${invoiceDate}`, 16, currentY + 4);
  
  // Right column: Order Reference (SO No / PO No / Contract No) and Date
  const orderRefLabel = (invoice.customerorder_order_reference && ['SO No', 'PO No', 'Contract No'].includes(invoice.customerorder_order_reference))
    ? invoice.customerorder_order_reference
    : 'SO No';
  const orderRefValue = (invoice.customerorder_so_no && String(invoice.customerorder_so_no).trim()) ? invoice.customerorder_so_no : 'N/A';
  doc.text(`${orderRefLabel} : ${orderRefValue}`, pageWidth / 2 + 2, currentY);
  doc.text(`Date : ${orderDate}`, pageWidth / 2 + 2, currentY + 4);
  
  currentY += invoiceBoxHeight + 4;

  // Invoice To and Ship To Boxes
  const leftColX = 14;
  const rightColX = pageWidth / 2;
  const colWidth = (pageWidth - 28) / 2;
  const boxStartY = currentY;

  const customerName = invoice.customer_name || invoice.organization_name || '';
  const billingAddress = [
    customerName,
    invoice.customerorder_billing_address_line1 || '',
    invoice.customerorder_billing_address_line2 || '',
    [
      invoice.customerorder_billing_city,
      invoice.customerorder_billing_state,
      invoice.customerorder_billing_postal_code
    ].filter(Boolean).join(', '),
    invoice.customerorder_billing_country || ''
  ].filter(Boolean);

  const shippingAddress = [
    customerName,
    invoice.customerorder_shipping_address_line1 || invoice.customerorder_billing_address_line1 || '',
    invoice.customerorder_shipping_address_line2 || invoice.customerorder_billing_address_line2 || '',
    [
      invoice.customerorder_shipping_city || invoice.customerorder_billing_city,
      invoice.customerorder_shipping_state || invoice.customerorder_billing_state,
      invoice.customerorder_shipping_postal_code || invoice.customerorder_billing_postal_code
    ].filter(Boolean).join(', '),
    invoice.customerorder_shipping_country || invoice.customerorder_billing_country || ''
  ].filter(Boolean);

  // Calculate content height - need to account for all content
  const billingLines = doc.splitTextToSize(billingAddress.join(', '), colWidth - 8);
  const shippingLines = doc.splitTextToSize(shippingAddress.join(', '), colWidth - 8);
  
  // Calculate height needed for address only
  const addressHeight = Math.max(billingLines.length, shippingLines.length) * 4;
  const headerHeight = 5;
  const padding = 4;
  const addressBoxHeight = headerHeight + addressHeight + padding;

  // Draw Invoice To and Ship To boxes (address only)
  doc.rect(leftColX, boxStartY - 4, colWidth, addressBoxHeight);
  doc.rect(rightColX, boxStartY - 4, colWidth, addressBoxHeight);

  // Headers
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  let textY = boxStartY;
  doc.text("Invoice To", leftColX + 2, textY);
  doc.text("Ship To:", rightColX + 2, textY);
  textY += 5;

  // Address Content
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(billingLines, leftColX + 2, textY);
  doc.text(shippingLines, rightColX + 2, textY);
  
  // Update currentY to after the address boxes
  currentY = boxStartY + addressBoxHeight + 4;

  // Customer Details in separate boxes - each row has its own boxes
  const customerDetailsStartY = currentY;
  const detailRowHeight = 6;
  const detailRowSpacing = 2;
  
  // Row 1: Kind Attn (left) and Mobile No/E-Mail (right) - same row, separate boxes
  let rowY = customerDetailsStartY;
  const firstRowHeight = detailRowHeight * 2; // Taller box for two lines
  doc.rect(leftColX, rowY - 4, colWidth, firstRowHeight);
  doc.rect(rightColX, rowY - 4, colWidth, firstRowHeight);
  
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`Kind Attn: ${invoice.customer_contact_person || invoice.customer_name || invoice.organization_name || 'Sir'}`, leftColX + 2, rowY);
  // Mobile No and E-Mail on separate lines
  doc.text(`Mobile No: ${invoice.customer_contact_number || ''}`, rightColX + 2, rowY);
  doc.text(`E-Mail: ${invoice.customer_mail_id || ''}`, rightColX + 2, rowY + 4);
  
  // Row 2: Customer GST No and Customer PAN No (left, combined in one box) and Payment Terms (right) - separate boxes
  rowY += firstRowHeight + detailRowSpacing;
  const combinedLeftBoxHeight = detailRowHeight * 2 + 2; // Taller box for two lines with spacing
  doc.rect(leftColX, rowY - 4, colWidth, combinedLeftBoxHeight);

  // Customer GST No and Customer PAN No in the same left box
  doc.text(`Customer GST No: ${(invoice.customer_gst_num || '').trim()}`, leftColX + 2, rowY);
  doc.text(`Customer PAN No: ${invoice.invoice_customer_pan || ''}`, leftColX + 2, rowY + 6);

  // Payment Terms: avoid duplicate "Payment Terms:" and wrap text to fit box
  const paymentTermsRaw = (invoice.invoice_payment_terms || '').trim();
  const paymentTermsValue = paymentTermsRaw.replace(/^Payment Terms:\s*/i, '').trim() || 'N/A';
  const paymentTermsLabelAndValue = `Payment Terms: ${paymentTermsValue}`;
  const paymentTermsMaxWidth = colWidth - 4;
  const paymentTermsLines = doc.splitTextToSize(paymentTermsLabelAndValue, paymentTermsMaxWidth);
  const paymentTermsBoxHeight = Math.max(detailRowHeight, paymentTermsLines.length * 4 + 2);

  doc.setFillColor(240, 240, 240);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.1);
  doc.rect(rightColX, rowY - 4, colWidth, paymentTermsBoxHeight, 'FD');
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  paymentTermsLines.forEach((line: string, index: number) => {
    doc.text(line, rightColX + 2, rowY + index * 4);
  });

  // Row 3: Payment Mode (right only) - place below Payment Terms box
  rowY += paymentTermsBoxHeight + detailRowSpacing;
  doc.setFillColor(240, 240, 240);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.1);
  doc.rect(rightColX, rowY - 4, colWidth, detailRowHeight, 'FD');
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  doc.text(`Payment Mode: ${invoice.invoice_payment_mode || ''}`, rightColX + 2, rowY);

  // Update currentY to after the customer details boxes (use the bottom of Payment Terms row + Payment Mode row)
  currentY = rowY + detailRowHeight + 4;

  // Bank Details Box
  const bankDetails = invoice.invoice_bank_details || 
    "Account No: 33260200000708, Account Type: Current, IFSC Code: BARB0TARNAK Bank : Bank of Baroda, Tarnaka Branch, Secunderabad - 500017 Hyderabad - 500 035";
  
  // Split bank details at "Bank :" to separate account details from bank info
  const bankSplitIndex = bankDetails.indexOf(' Bank :');
  let accountDetails = '';
  let bankInfo = '';
  
  if (bankSplitIndex > -1) {
    accountDetails = bankDetails.substring(0, bankSplitIndex).trim();
    bankInfo = bankDetails.substring(bankSplitIndex + ' Bank :'.length).trim();
  } else {
    // Fallback: try to find "Bank:" without space
    const bankIndex = bankDetails.indexOf('Bank:');
    if (bankIndex > -1) {
      accountDetails = bankDetails.substring(0, bankIndex).trim();
      bankInfo = bankDetails.substring(bankIndex + 'Bank:'.length).trim();
    } else {
      // If no "Bank" found, put everything in account details
      accountDetails = bankDetails;
      bankInfo = '';
    }
  }
  
  // Format lines: "Remit Payment To: [account details]" and "Bank: [bank info]"
  const line1 = `Remit Payment To: ${accountDetails}`;
  const line2 = bankInfo ? `Bank: ${bankInfo}` : '';
  
  // Check if lines need to wrap
  const line1Wrapped = doc.splitTextToSize(line1, pageWidth - 32);
  const line2Wrapped = line2 ? doc.splitTextToSize(line2, pageWidth - 32) : [];
  
  const bankBoxHeight = (line1Wrapped.length + line2Wrapped.length) * 4 + 6;
  const bankBoxStartY = currentY;
  
  // Draw grey background and border
  doc.setFillColor(240, 240, 240); // Light grey
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.1);
  doc.rect(14, bankBoxStartY - 4, pageWidth - 28, bankBoxHeight, 'FD'); // 'FD' = fill and draw
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  
  // Draw first line(s): "Remit Payment To: [account details]"
  let currentLineY = bankBoxStartY;
  line1Wrapped.forEach((line: string, index: number) => {
    doc.text(line, pageWidth / 2, currentLineY + (index * 4), { align: 'center' });
  });
  
  // Draw second line(s): "Bank: [bank info]"
  if (line2Wrapped.length > 0) {
    const startY = bankBoxStartY + (line1Wrapped.length * 4);
    line2Wrapped.forEach((line: string, index: number) => {
      doc.text(line, pageWidth / 2, startY + (index * 4), { align: 'center' });
    });
  }
  
  currentY = bankBoxStartY + bankBoxHeight + 4;

  // Products Table
  const tableData = products.map((product, index) => {
    const hsnCode = product.product_hsn_code || product.product_code || '';
    const description = (product.product_name || '') +
      (product.product_description ? '\n' + product.product_description : '');
    const qty = product.invoice_product_qty || 1;
    const uom = product.product_uom || 'No';
    const unitPrice = product.invoice_unit_price || 0;
    const totalPrice = product.invoice_subtotal || 0;

    return [
      (index + 1).toString(),
      hsnCode,
      description,
      qty.toString(),
      uom,
      formatINR(unitPrice),
      formatINR(totalPrice)
    ];
  });

  // Add totals row to table data
  const subtotal = invoice.invoice_subtotal || 0;
  const totalGst = invoice.invoice_total_gst || 0;
  const grandTotal = invoice.invoice_grand_total || 0;
  const gstRate = products.length > 0 && products[0].invoice_gst_rate ? products[0].invoice_gst_rate : 18;

  const totalsRow1 = ['', '', '', '', '', 'Net Price without TAX', formatINR(subtotal)];
  const totalsRow2 = ['', '', '', '', '', 'Total GST', formatINR(totalGst)];
  const totalsRow3 = ['', '', '', '', '', 'Grand Total', formatINR(grandTotal)];

  autoTable(doc, {
    startY: currentY,
    head: [['Sl. No', 'HSN/SAC Code', 'Description of the Material', 'Qty', 'UOM', 'Unit Re Price', 'Total Re Price']],
    body: [...tableData, totalsRow1, totalsRow2, totalsRow3],
    styles: { 
      fontSize: 8, 
      cellPadding: 2,
      lineColor: [200, 200, 200], // Lighter grey borders
      lineWidth: 0.1
    },
    headStyles: { 
      fillColor: [74, 111, 165], // Blue background (same as proposal)
      textColor: [255, 255, 255], // White text
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 8
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 15 },
      1: { halign: 'center', cellWidth: 25 },
      2: { cellWidth: 60 },
      3: { halign: 'center', cellWidth: 15 },
      4: { halign: 'center', cellWidth: 20 },
      5: { halign: 'right', cellWidth: 25 },
      6: { halign: 'right', cellWidth: 25 }
    },
    bodyStyles: {
      fontSize: 8
    },
    didParseCell: function(data: any) {
      // Style the totals rows
      if (data.row.index >= tableData.length) {
        const totalsRowIndex = data.row.index - tableData.length;
        
        // Basic Total and IGST rows (index 0 and 1) - light grey background (same as proposal)
        if (totalsRowIndex === 0 || totalsRowIndex === 1) {
          data.cell.styles.fillColor = [248, 249, 250]; // Light grey (same as proposal)
          data.cell.styles.textColor = [0, 0, 0]; // Black text
        }
        
        // GRAND TOTAL row (index 2) - blue background with white text (same as proposal)
        if (totalsRowIndex === 2) {
          data.cell.styles.fillColor = [74, 111, 165]; // Blue (same as proposal header)
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [255, 255, 255]; // White text
        }
        
        // Align Unit Re Price column (column 5) to right for totals labels
        if (data.column.index === 5) {
          data.cell.styles.halign = 'right';
        }
        // Align totals amount (column 6) to right
        if (data.column.index === 6) {
          data.cell.styles.halign = 'right';
        }
      }
    },
    margin: { left: 14, right: 14 }
  });

  currentY = (doc as any).lastAutoTable.finalY + 5;

  // Amount in Words Box with grey background
  const amountInWords = numberToWords(Math.round(grandTotal));
  const amountText = `In Words Rs. : ${amountInWords}`;
  const amountLines = doc.splitTextToSize(amountText, pageWidth - 32);
  const amountBoxHeight = amountLines.length * 4 + 6;
  const amountBoxStartY = currentY;
  
  // Draw grey background and border
  doc.setFillColor(240, 240, 240); // Light grey
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.1);
  doc.rect(14, amountBoxStartY - 4, pageWidth - 28, amountBoxHeight, 'FD'); // 'FD' = fill and draw
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0); // Black text for visibility on grey background
  doc.text(amountLines, 16, amountBoxStartY);
  currentY = amountBoxStartY + amountBoxHeight + 4;

  // Footer section with boxes
  const footerStartY = currentY;
  
  // GST Certificate text
  let gstCertText = "";
  if (invoice.invoice_gst_certificate_text) {
    gstCertText = "Goods & Service Tax Certificate: " + invoice.invoice_gst_certificate_text;
  } else {
    // Default GST certificate text
    gstCertText = "Goods & Service Tax Certificate: I/We hereby certify that our Registration Certificate under the Indian GST Act is in force on the date on which the sale of the goods specified in this Invoice is made by me/us and that the transaction of sale covered by this Invoice has been effected by me/us and it shall be accounted for in the turnover of sales.";
  }
  
  // Calculate GST Certificate box height
  const gstLines = doc.splitTextToSize(gstCertText, pageWidth - 28);
  const gstBoxHeight = gstLines.length * 4 + 6;
  const gstBoxStartY = footerStartY;
  
  // Draw GST Certificate box (full width, separate box)
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.1);
  doc.rect(14, gstBoxStartY - 4, pageWidth - 28, gstBoxHeight);
  
  // Draw GST Certificate text
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(gstLines, 16, gstBoxStartY);
  
  // Calculate Signature and Terms boxes (same row below GST Certificate)
  const signatureBoxStartY = gstBoxStartY + gstBoxHeight + 4;
  const signatureBoxHeight = 35; // Increased height to accommodate signature space
  
  // Calculate Terms and Conditions box height with spacing
  let termsText = invoice.invoice_terms_and_conditions || 
    "1) Disputes restricted to jurisdiction of twin cities of Hyderabad and Secunderabad\n2) Overdue Payments will attract 24% Interest\n3) Goods once sold cannot be taken back or exchanged";
  
  // Split by newlines to get individual points
  const termsPoints = termsText.split('\n');
  let allTermsLines: string[] = [];
  termsPoints.forEach((point: string) => {
    const pointLines = doc.splitTextToSize(point, pageWidth / 2 - 20);
    allTermsLines = allTermsLines.concat(pointLines);
  });
  
  const termsBoxHeight = allTermsLines.length * 4 + 6;
  
  // Both boxes should be in the same row - use the taller one's height
  const rowBoxHeight = Math.max(signatureBoxHeight, termsBoxHeight);
  
  // Draw Signature box (left side, separate box)
  doc.rect(14, signatureBoxStartY - 4, pageWidth / 2 - 18, rowBoxHeight);
  
  // Draw Signature content
  let signatureContentY = signatureBoxStartY;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(`For ${companyInfo.organization_company_name.toUpperCase()}`, 16, signatureContentY);
  doc.setFont("helvetica", "normal");
  signatureContentY += 6;

  // Add Rajesh sir signature image if loaded
  const signatureBoxLeftX = 14;
  const signatureBoxWidth = pageWidth / 2 - 18;
  if (signatureDataUrl) {
    try {
      const signImgWidth = 32;
      const signImgHeight = 14;
      const signImgX = signatureBoxLeftX + (signatureBoxWidth - signImgWidth) / 2;
      doc.addImage(signatureDataUrl, 'JPEG', signImgX, signatureContentY, signImgWidth, signImgHeight);
      signatureContentY += signImgHeight + 4;
    } catch (err) {
      console.warn('Could not add signature image to PDF');
    }
  }

  // Position "Rajesh K" and "Authorised Signatory" at the bottom of the box
  const signatureBoxBottom = signatureBoxStartY - 4 + rowBoxHeight;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Rajesh K", 16, signatureBoxBottom - 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Authorised Signatory", 16, signatureBoxBottom - 2);
  
  // Draw Terms and Conditions box (right side, same row, separate box)
  doc.rect(pageWidth / 2 + 2, signatureBoxStartY - 4, pageWidth / 2 - 18, rowBoxHeight);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  // Draw each point with little spacing
  let termsY = signatureBoxStartY;
  let currentPointIndex = 0;
  termsPoints.forEach((point: string) => {
    const pointLines = doc.splitTextToSize(point, pageWidth / 2 - 20);
    pointLines.forEach((line: string) => {
      doc.text(line, pageWidth / 2 + 4, termsY);
      termsY += 4; // Normal line height
    });
    // Add little space after each point (except the last one)
    if (currentPointIndex < termsPoints.length - 1) {
      termsY += 2; // Small spacing between points
    }
    currentPointIndex++;
  });
  
  currentY = signatureBoxStartY + rowBoxHeight + 4;

  return Buffer.from(doc.output('arraybuffer'));
}
