//api/proposal/generate-pdf/route.ts

import { NextRequest, NextResponse } from "next/server";
import pool from '../../../lib/db';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { checkProposalAuthorization } from '../_utils/auth';
import { fetchProposalPdfContext } from '../_utils/fetchProposalPdfContext';
import type { ProposalPdfCompanyInfo, ProposalPdfCreatorInfo } from '../_utils/fetchProposalPdfContext';

interface PDFRequest {
  proposalId: number;
}

export async function POST(req: NextRequest) {
  // Check authorization - only Marketing and Top Management can generate proposal PDFs
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const client = await pool.connect();
  
  try {
    const body: PDFRequest = await req.json();
    const { proposalId } = body;

    if (!proposalId) {
      return NextResponse.json(
        { error: "Proposal ID is required" },
        { status: 400 }
      );
    }

    const ctx = await fetchProposalPdfContext(client, proposalId);
    if (!ctx) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    const { proposal, products, companyInfo, creatorInfo } = ctx;
    const pdfBuffer = await generateProposalPDF(proposal, products, companyInfo, creatorInfo);

    // Convert Buffer to Uint8Array for NextResponse
    const pdfData = new Uint8Array(pdfBuffer);

    // Return PDF as response
    return new NextResponse(pdfData, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="Quotation_${String(proposal.proposal_num ?? '').replace(/\//g, '_')}.pdf"`
      }
    });

  } catch (error) {
    console.error("Generate PDF API Error:", error);
    return NextResponse.json(
      { 
        error: "Failed to generate PDF",
        message: "An unexpected error occurred while generating the PDF.",
        details: error instanceof Error ? error.message  : "Unknown error"
      }, 
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

export async function generateProposalPDF(
  proposal: any,
  products: any[],
  companyInfo: ProposalPdfCompanyInfo,
  creatorInfo: ProposalPdfCreatorInfo
): Promise<Buffer> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  let currentY = 20;

  // Helper function to format currency properly for PDF
  const formatINR = (amount: number): string => {
    const num = Math.round(amount * 100) / 100;
    const parts = num.toFixed(2).split('.');
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return intPart + '.' + parts[1];
  };

  // Load images
  const fs = require('fs').promises;
  const path = require('path');
  
  let logoDataUrl: string | null = null;
  let blueStrapDataUrl: string | null = null;
  let qrCodeDataUrl: string | null = null;
  let nsicDataUrl: string | null = null;
  let isoDataUrl: string | null = null;
  let stampDataUrl: string | null = null;
  let creatorSignatureDataUrl: string | null = null;

  try {
    const logoPath = path.join(process.cwd(), 'public', 'techfluent-logo.png');
    const logoBuffer = await fs.readFile(logoPath);
    logoDataUrl = 'data:image/png;base64,' + logoBuffer.toString('base64');

    const strapPath = path.join(process.cwd(), 'public', 'blue-line.png');
    const strapBuffer = await fs.readFile(strapPath);
    blueStrapDataUrl = 'data:image/png;base64,' + strapBuffer.toString('base64');

    const qrPath = path.join(process.cwd(), 'public', 'qr.png');
    const qrBuffer = await fs.readFile(qrPath);
    qrCodeDataUrl = 'data:image/png;base64,' + qrBuffer.toString('base64');

    const nsicPath = path.join(process.cwd(), 'public', 'nsic.png');
    const nsicBuffer = await fs.readFile(nsicPath);
    nsicDataUrl = 'data:image/png;base64,' + nsicBuffer.toString('base64');

    const isoPath = path.join(process.cwd(), 'public', 'iso.png');
    const isoBuffer = await fs.readFile(isoPath);
    isoDataUrl = 'data:image/png;base64,' + isoBuffer.toString('base64');

    const stampPath = path.join(process.cwd(), 'public', 'Stamp.png');
    const stampBuffer = await fs.readFile(stampPath);
    stampDataUrl = 'data:image/png;base64,' + stampBuffer.toString('base64');
  } catch (error) {
    console.warn('Some images could not be loaded:', error);
  }

  // Load creator's digital signature (path is e.g. /uploads/employees/filename.png)
  if (creatorInfo.digital_signature_path) {
    try {
      const sigPath = creatorInfo.digital_signature_path.startsWith('/')
        ? path.join(process.cwd(), 'public', creatorInfo.digital_signature_path)
        : path.join(process.cwd(), 'public', 'uploads', 'employees', creatorInfo.digital_signature_path);
      const sigBuffer = await fs.readFile(sigPath);
      creatorSignatureDataUrl = 'data:image/png;base64,' + sigBuffer.toString('base64');
    } catch (err) {
      console.warn('Creator digital signature could not be loaded:', err);
    }
  }

  // Add header function
  const addHeader = () => {
    if (blueStrapDataUrl) {
      try {
       doc.addImage(blueStrapDataUrl, 'PNG', 0, 0, 140, 7);
      } catch (err) {
        doc.setFillColor(74, 111, 165);
        doc.rect(0, 0, 100, 3, 'F');
      }
    }
    
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'PNG', pageWidth - 55, 5, 50, 15);
      } catch (err) {
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(74, 111, 165);
        doc.text("TechFLUENT", pageWidth - 50, 10, { align: 'right' });
      }
    }
  };

  // Add footer function
  const addFooter = (pageNum: number) => {
    const footerY = pageHeight - 32;
    
    doc.setFillColor(139, 125, 107);
    doc.rect(0, footerY, 40, 25, 'F');
    
    doc.setFillColor(232, 232, 232);
    doc.rect(40, footerY, pageWidth - 75, 25, 'F');
    
    doc.setFillColor(232, 232, 232);
    doc.rect(pageWidth - 35, footerY, 35, 25, 'F');

    if (qrCodeDataUrl) {
      try {
        doc.addImage(qrCodeDataUrl, 'PNG', 8, footerY + 3, 20, 20);
      } catch (err) {
        console.warn('Could not add QR code');
      }
    }

    doc.setFontSize(10);
    doc.setTextColor(51, 51, 51);
    doc.setFont("helvetica", "bold");
    doc.text(companyInfo.organization_company_name, pageWidth / 2, footerY + 5, { align: 'center' });
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(102, 102, 102);
    const addressLine1 = companyInfo.branch_address_line1 + ', ' + companyInfo.branch_address_line2;
    const addressLine2 = companyInfo.branch_city + ' - ' + companyInfo.branch_postal_code + ', ' + companyInfo.branch_state + ', ' + companyInfo.branch_country;
    doc.text(addressLine1, pageWidth / 2, footerY + 10, { align: 'center' });
    doc.text(addressLine2, pageWidth / 2, footerY + 14, { align: 'center' });
    doc.text('Phone: ' + companyInfo.branch_phone + '  Web: ' + companyInfo.website + '  Email: ' + companyInfo.branch_email, pageWidth / 2, footerY + 18, { align: 'center' });

    if (isoDataUrl) {
      try {
        doc.addImage(isoDataUrl, 'PNG', pageWidth - 32, footerY + 3, 25, 10);
      } catch (err) {
        console.warn('Could not add ISO cert');
      }
    }

    if (nsicDataUrl) {
      try {
        doc.addImage(nsicDataUrl, 'PNG', pageWidth - 32, footerY + 14, 25, 10);
      } catch (err) {
        console.warn('Could not add NSIC cert');
      }
    }

    doc.setFillColor(74, 111, 165);
    doc.rect(0, footerY + 25, pageWidth, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text("Embedded  |  Dataloggers  |  RF Design  |  VLSI  |  Trainings", pageWidth / 2, footerY + 30, { align: 'center' });
  };

  // First page header
  addHeader();
  currentY = 30;

  // Customer Details and Quote Info Side by Side
  const leftBoxX = 14;
  const leftBoxWidth = (pageWidth - 28 - 4) / 2;
  const rightBoxX = leftBoxX + leftBoxWidth + 4;
  const rightBoxWidth = leftBoxWidth;
  const boxStartY = currentY;

  // LEFT SIDE - Customer Details Box
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.setFillColor(245, 245, 245);
  doc.rect(leftBoxX, currentY, leftBoxWidth, 8, 'FD');
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  doc.text("Customer Details", leftBoxX + 3, currentY + 5);
  
  currentY += 8;
  
  const customerBoxHeight = 36;
  const customerContentStartY = currentY;
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.rect(leftBoxX, currentY, leftBoxWidth, customerBoxHeight, 'D');
  
  currentY += 4;
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text("To,", leftBoxX + 3, currentY);
  
  currentY += 4;
  doc.setFont("helvetica", "normal");
  
  // Add proposal_authority
  if (proposal.proposal_authority) {
    const authorityLines = doc.splitTextToSize(proposal.proposal_authority, leftBoxWidth - 6);
    doc.text(authorityLines, leftBoxX + 3, currentY);
    currentY += authorityLines.length * 3.5;
  }
  
  currentY += 1;
  
  if (proposal.customer_name) {
    const nameLines = doc.splitTextToSize(proposal.customer_name, leftBoxWidth - 6);
    doc.text(nameLines, leftBoxX + 3, currentY);
    currentY += nameLines.length * 3.5;
  }
  
  if (proposal.customer_address) {
    const addressLines = doc.splitTextToSize(proposal.customer_address, leftBoxWidth - 6);
    doc.text(addressLines, leftBoxX + 3, currentY);
    currentY += addressLines.length * 3.5;
  }
  
  if (proposal.customer_country) {
    const locationParts = [proposal.customer_country, proposal.customer_pin_code ? `${proposal.customer_pin_code}` : null]
      .filter(Boolean)
      .join(' - ');
    doc.text(locationParts, leftBoxX + 3, currentY);
  }

  // RIGHT SIDE boxes
  let rightCurrentY = boxStartY;

  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.setFillColor(245, 245, 245);
  doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 8, 'FD');

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  doc.text("Quote Reference: " + proposal.proposal_num, rightBoxX + 3, rightCurrentY + 5);

  rightCurrentY += 8 + 2;

  doc.setFillColor(245, 245, 245);
  doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 8, 'FD');
  
  const issueDate = new Date(proposal.proposal_date);
  const issueDateStr = issueDate.getDate().toString().padStart(2, '0') + '/' + 
                       (issueDate.getMonth() + 1).toString().padStart(2, '0') + '/' + 
                       issueDate.getFullYear();
  
  doc.text("Issue Date: " + issueDateStr, rightBoxX + 3, rightCurrentY + 5);
  
  rightCurrentY += 8;

  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.setFillColor(245, 245, 245);
  doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 8, 'FD');

  const validDate = new Date(proposal.proposal_validity_date);
  const validDateStr = validDate.getDate().toString().padStart(2, '0') + '/' + 
                       (validDate.getMonth() + 1).toString().padStart(2, '0') + '/' + 
                       validDate.getFullYear();

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  doc.text("Valid Till: " + validDateStr, rightBoxX + 3, rightCurrentY + 5);

  rightCurrentY += 8 + 4;

  if (proposal.customer_contact_person) {
    doc.setFillColor(245, 245, 245);
    doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 8, 'FD');
    
    doc.text("Kind Attention:", rightBoxX + 3, rightCurrentY + 5);
    rightCurrentY += 8;
    
    doc.setDrawColor(204, 204, 204);
    doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 10, 'D');
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(proposal.customer_contact_person, rightBoxX + 3, rightCurrentY + 6);
    
    rightCurrentY += 10;
  }

  currentY = Math.max(customerContentStartY + customerBoxHeight, rightCurrentY) + 5;

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  const salutation = proposal.proposal_salutation ? `Dear ${proposal.proposal_salutation},`  : "Dear Sir/Madam,";
  doc.text(salutation, 14, currentY);
  currentY += 7;

  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.setFillColor(245, 245, 245);
  doc.rect(14, currentY, pageWidth - 28, 8, 'FD');
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  const subjectText = 'Sub: Submission of Quotation for ' + (proposal.enquiry_name || 'Products');
  const subjectLines = doc.splitTextToSize(subjectText, pageWidth - 34);
  doc.text(subjectLines, 17, currentY + 5);
  
  currentY += 8 + 5;

  const introBoxX = 14;
  const introBoxWidth = pageWidth - 28;
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  const introText = doc.splitTextToSize("We thank you very much for your valuable time and interest in our range of products and services. We herewith pleased to submit our best offer for your requirement as mentioned below. Should you require any more information/clarification please feel free to contact us.", introBoxWidth - 6);
  const introTextHeight = introText.length * 4 + 6;
  
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.rect(introBoxX, currentY, introBoxWidth, introTextHeight, 'D');
  
  currentY += 5;
  doc.setTextColor(85, 85, 85);
  doc.text(introText, introBoxX + 3, currentY);
  currentY += introText.length * 5 + 8;

  const tableData = products.map((product, index) => {
    const description = product.product_name +
      (product.product_description ? '\n' + product.product_description : '') +
      (product.proposal_extra_information ? '\n' + product.proposal_extra_information : '');

    const qty = product.proposal_product_qty || 1;
    const unitPrice = product.proposal_unit_price || 0;
    const basicPrice = qty * unitPrice;
    const uom = product.product_uom || '';
    const qtyWithUom = uom ? `${qty.toString()} ${uom}`  : qty.toString();
    
    return [
      (index + 1).toString(),
      description,
      qtyWithUom,
      formatINR(unitPrice),
      formatINR(basicPrice),
      (product.proposal_gst_rate || 18).toString() + '%',
      formatINR(product.proposal_total_price || 0)
    ];
  });

  // Calculate table width and center it
  const tableWidth = 15 + 50 + 18 + 25 + 25 + 18 + 28; // Sum of all column widths
  const leftMargin = (pageWidth - tableWidth) / 2;
  const rightMargin = leftMargin;

  autoTable(doc, {
    head: [['S.No', 'Description', 'Qty', 'Unit Price (Rs)','Basic Price (Rs)', 'GST (%)', 'Total (Rs)']],
    body: tableData,
    startY: currentY,
    styles: { 
      fontSize: 8, 
      cellPadding: 3,
      lineColor: [221, 221, 221],
      lineWidth: 0.1
    },
    headStyles: { 
      fillColor: [74, 111, 165],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 8
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 15 },
      1: { cellWidth: 50 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'right', cellWidth: 25 },
      4: { halign: 'right', cellWidth: 25 },
      5: { halign: 'center', cellWidth: 18 },
      6: { halign: 'right', cellWidth: 28, fontStyle: 'bold' }
    },
    foot: [
      [
        { content: 'Net Price without TAX', colSpan: 6, styles: { halign: 'right' } },
        { content: formatINR(proposal.proposal_subtotal || 0), styles: { halign: 'right' } }
      ],
      [
        { content: 'Total GST', colSpan: 6, styles: { halign: 'right' } },
        { content: formatINR(proposal.proposal_tax_amount || 0), styles: { halign: 'right' } }
      ],
      [
        { content: 'Grand Total', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatINR(proposal.proposal_grand_total || 0), styles: { halign: 'right', fontStyle: 'bold' } }
      ]
    ],
    footStyles: {
      fillColor: [248, 249, 250],
      textColor: [0, 0, 0],
      fontStyle: 'bold'
    },
    margin: { left: leftMargin, right: rightMargin, bottom: 45 },
    didDrawPage: function(data) {
      currentY = data.cursor?.y || currentY;
      addFooter(doc.internal.getCurrentPageInfo().pageNumber);
    }
  });

  currentY = (doc as any).lastAutoTable.finalY + 10;

  // Terms & Conditions - NEW PAGE
  doc.addPage();
  addHeader();
  currentY = 30;

  const termsBoxX = 14;
  const termsBoxWidth = pageWidth - 28;
  const termsHeaderHeight = 8;
  
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.setFillColor(245, 245, 245);
  doc.rect(termsBoxX, currentY, termsBoxWidth, termsHeaderHeight, 'FD');
  
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  doc.text("Terms & Conditions", termsBoxX + 3, currentY + 5.5);
  
  currentY += termsHeaderHeight;
  
  const termsContentStartY = currentY;
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  
  currentY += 5;
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);

  doc.setFont("helvetica", "bold");
  const poLabel = "Pre-requisite for placing PO: ";
  const poLabelWidth = doc.getTextWidth(poLabel);
  doc.text(poLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const poContent = 'Your purchase order has to be placed in the name of ' + 
    companyInfo.organization_company_name + ', ' + proposal.branch_short_name + ', ' +
    proposal.branch_address_line1 + ', ' + proposal.branch_address_line2 + ', ' +
    proposal.branch_city + ' - ' + proposal.branch_postal_code + ', ' + proposal.branch_state;

  const poText = doc.splitTextToSize(poContent, termsBoxWidth - 10 - poLabelWidth);
  doc.text(poText[0], termsBoxX + 3 + poLabelWidth, currentY);

  if (poText.length > 1) {
    for (let i = 1; i < poText.length; i++) {
      currentY += 4;
      doc.text(poText[i], termsBoxX + 3, currentY);
    }
  }
  currentY += 8;

  doc.setFont("helvetica", "bold");
  const validityLabel = "Validity of Quotation: ";
  const validityLabelWidth = doc.getTextWidth(validityLabel);
  doc.text(validityLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const validityText = proposal.proposal_validity_of_quotation
    ? proposal.proposal_validity_of_quotation
    : "Quote shall remain valid for 60 Days from the date of issue.";
  const validityLines = doc.splitTextToSize(validityText, termsBoxWidth - 10 - validityLabelWidth);
  doc.text(validityLines[0], termsBoxX + 3 + validityLabelWidth, currentY);
  
  if (validityLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < validityLines.length; i++) {
      doc.text(validityLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 8;

  doc.setFont("helvetica", "bold");
  const paymentLabel = "Payment Terms: ";
  const paymentLabelWidth = doc.getTextWidth(paymentLabel);
  doc.text(paymentLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const paymentTerms = proposal.proposal_payment_terms || 'As per standard terms';
  const paymentLines = doc.splitTextToSize(paymentTerms, termsBoxWidth - 10 - paymentLabelWidth);
  doc.text(paymentLines[0], termsBoxX + 3 + paymentLabelWidth, currentY);
  
  if (paymentLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < paymentLines.length; i++) {
      doc.text(paymentLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 8;

  // GST
  doc.setFont("helvetica", "bold");
  const gstLabel = "GST: ";
  const gstLabelWidth = doc.getTextWidth(gstLabel);
  doc.text(gstLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  doc.text("GST Included in the above Prices", termsBoxX + 3 + gstLabelWidth, currentY);
  currentY += 8;

  // GST Number
  if (companyInfo.branch_gst_number) {
    doc.setFont("helvetica", "bold");
    const gstNumLabel = "GST Number: ";
    const gstNumLabelWidth = doc.getTextWidth(gstNumLabel);
    doc.text(gstNumLabel, termsBoxX + 3, currentY);
    
    doc.setFont("helvetica", "normal");
    doc.text(companyInfo.branch_gst_number, termsBoxX + 3 + gstNumLabelWidth, currentY);
    currentY += 8;
  }

  // Delivery
  doc.setFont("helvetica", "bold");
  const deliveryLabel = "Delivery: ";
  const deliveryLabelWidth = doc.getTextWidth(deliveryLabel);
  doc.text(deliveryLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const deliveryTerms = proposal.proposal_delivery_terms || '03 - 04 Weeks from the date of Receipt of PO';
  const deliveryLines = doc.splitTextToSize(deliveryTerms, termsBoxWidth - 10 - deliveryLabelWidth);
  doc.text(deliveryLines[0], termsBoxX + 3 + deliveryLabelWidth, currentY);
  
  if (deliveryLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < deliveryLines.length; i++) {
      doc.text(deliveryLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 8;

  // Order Cancellation
  doc.setFont("helvetica", "bold");
  const cancellationLabel = "Order cancellation: ";
  const cancellationLabelWidth = doc.getTextWidth(cancellationLabel);
  doc.text(cancellationLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const cancellationText = proposal.proposal_order_cancellation
    ? proposal.proposal_order_cancellation
    : "Purchase order once placed cannot be cancelled";
  const cancellationLines = doc.splitTextToSize(cancellationText, termsBoxWidth - 10 - cancellationLabelWidth);
  doc.text(cancellationLines[0], termsBoxX + 3 + cancellationLabelWidth, currentY);
  
  if (cancellationLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < cancellationLines.length; i++) {
      doc.text(cancellationLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 8;

  // Warranty
  if (proposal.proposal_warranty) {
    doc.setFont("helvetica", "bold");
    const warrantyLabel = "Warranty: ";
    const warrantyLabelWidth = doc.getTextWidth(warrantyLabel);
    doc.text(warrantyLabel, termsBoxX + 3, currentY);
    
    doc.setFont("helvetica", "normal");
    const warrantyLines = doc.splitTextToSize(proposal.proposal_warranty, termsBoxWidth - 10 - warrantyLabelWidth);
    doc.text(warrantyLines[0], termsBoxX + 3 + warrantyLabelWidth, currentY);
    
    if (warrantyLines.length > 1) {
      currentY += 4.5;
      for (let i = 1; i < warrantyLines.length; i++) {
        doc.text(warrantyLines[i], termsBoxX + 3, currentY);
        currentY += 4.5;
      }
    }
    currentY += 8;
  }

  // Payment Mode
  doc.setFont("helvetica", "bold");
  const paymentModeLabel = "Payment Mode: ";
  const paymentModeLabelWidth = doc.getTextWidth(paymentModeLabel);
  doc.text(paymentModeLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const paymentModeText = 'Through DD/Cheques (OR) Wire transfer NEFT/RTGS payment can be sent in the name and account of ' + 
    companyInfo.organization_company_name;
  const paymentModeLines = doc.splitTextToSize(paymentModeText, termsBoxWidth - 10 - paymentModeLabelWidth);
  doc.text(paymentModeLines[0], termsBoxX + 3 + paymentModeLabelWidth, currentY);
  
  if (paymentModeLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < paymentModeLines.length; i++) {
      doc.text(paymentModeLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 5;
  
  // Draw the bottom border of the terms box
  const termsBoxHeight = currentY - termsContentStartY;
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.rect(termsBoxX, termsContentStartY, termsBoxWidth, termsBoxHeight, 'D');
  
  currentY += 20;

  // Bank Details
  // doc.setFillColor(255, 243, 205);
  // doc.roundedRect(14, currentY, pageWidth - 28, 40, 3, 3, 'F');
  // doc.setDrawColor(255, 193, 7);
  // doc.setLineWidth(1);
  // doc.line(14, currentY, 14, currentY + 40);

  // doc.setFontSize(11);
  // doc.setFont("helvetica", "bold");
  // doc.setTextColor(133, 100, 4);
  // doc.text("OUR BANK DETAILS:", 18, currentY + 8);

  // doc.setFontSize(9);
  // doc.setFont("helvetica", "normal");
  // currentY += 14;
  // doc.text("Account Name: TECHFLUENT SOLUTIONS PRIVATE LIMITED", 18, currentY);
  // doc.text("Bank: Bank of Baroda", 18, currentY + 5);
  // doc.text("Account Number: 33260200000708", 18, currentY + 10);
  // doc.text("Account Type: Current Account", 18, currentY + 15);
  // doc.text("IFSC Code: BARBOTARNAK", 18, currentY + 20);
  // doc.text("Branch: Tarnaka", 18, currentY + 25);

  // currentY += 32;

  // Signature block: creator's name, digital signature and stamp
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Best Regards,", 14, currentY);
  currentY += 5;
  doc.text('For ' + companyInfo.organization_company_name, 14, currentY);
  currentY += 10;

  const sigLeft = 14;
  const sigWidth = 40;
  const sigHeight = 18;
  const stampWidth = 18;
  const stampHeight = 18;
  const gap = 4;

  if (creatorSignatureDataUrl) {
    try {
      doc.addImage(creatorSignatureDataUrl, 'PNG', sigLeft, currentY, sigWidth, sigHeight);
    } catch (err) {
      console.warn('Could not add creator signature image');
    }
  }
  if (stampDataUrl) {
    try {
      doc.addImage(stampDataUrl, 'PNG', sigLeft + sigWidth + gap, currentY, stampWidth, stampHeight);
    } catch (err) {
      console.warn('Could not add stamp image');
    }
  }

  currentY += Math.max(sigHeight, stampHeight) + 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  const nameWithComma = creatorInfo.name.trim().replace(/,$/, '') + ',';
  doc.text(nameWithComma, 14, currentY);
  let textLineOffset = 5;
  if (creatorInfo.designation) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    const designationText = creatorInfo.designation.trim().replace(/\.$/, '') + '.';
    doc.text(designationText, 14, currentY + textLineOffset);
    textLineOffset += 5;
  }
  if (creatorInfo.mobile) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    const mobileDisplay = creatorInfo.mobile.trim().startsWith('+91') ? creatorInfo.mobile.trim() : '+91-' + creatorInfo.mobile.trim();
    doc.text("Mobile: " + mobileDisplay, 14, currentY + textLineOffset);
    textLineOffset += 5;
  }
  if (creatorInfo.email) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text("Email: " + creatorInfo.email, 14, currentY + textLineOffset);
    textLineOffset += 5;
  }
  doc.setFontSize(9);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(100);
  doc.text("*** This is a System Generated Quote ***", pageWidth / 2, currentY + textLineOffset + 12, { align: 'center' });

  // Add footer to all pages
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    if (i > 1) {
      addHeader();
    }
    addFooter(i);
  }

  return Buffer.from(doc.output('arraybuffer'));
}