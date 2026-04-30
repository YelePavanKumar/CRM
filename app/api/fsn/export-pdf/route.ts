import { NextRequest, NextResponse } from 'next/server';
import jsPDF from 'jspdf';

// Try to load autoTable
let autoTableLoaded = false;
try {
  require('jspdf-autotable');
  autoTableLoaded = true;
} catch (e) {
  console.warn('jspdf-autotable not available, using manual table generation');
}

export async function POST(request: NextRequest) {
  try {
    const { records, searchTerm } = await request.json();

    // Validate records
    if (!records || !Array.isArray(records) || records.length === 0) {
      return NextResponse.json(
        { error: 'No records provided to export' },
        { status: 400 }
      );
    }

    // Create new PDF document in landscape for better space
    const doc = new jsPDF('landscape', 'mm', 'a4');
    
    // Define colors - matching the enquiry table style
    const headerBlue = [59, 130, 246]; // Blue header like in the image
    const white = [255, 255, 255];
    const black = [0, 0, 0];
    const borderGray = [229, 231, 235];
    
    let startY = 15;
    
    // Simple title - smaller
    doc.setFontSize(14);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(black[0], black[1], black[2]);
    doc.text('FSN Records', 10, startY);
    
    // Report details - smaller
    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    doc.text(`Generated on: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`, 10, startY + 4);
    doc.text(`Total Records: ${records.length}`, 10, startY + 7);
    
    if (searchTerm) {
      doc.text(`Search Term: ${searchTerm}`, 120, startY + 4);
    }
    
    startY += 12;

    // Prepare table data - format FSN numbers to wrap better
    const tableData = records.map((record: any) => {
      // Format FSN number: if it's long like "FSN2025120002", add spaces for better wrapping
      let fsnNum = record.fsn_num || 'N/A';
      if (fsnNum !== 'N/A' && fsnNum.length > 10) {
        // Add space after "FSN" if it starts with FSN
        if (fsnNum.startsWith('FSN') && fsnNum.length > 3) {
          fsnNum = fsnNum.substring(0, 3) + ' ' + fsnNum.substring(3);
        }
      }
      
      return [
        fsnNum,
      record.crm_enquiry_number || 'N/A',
      record.fsn_organization_name || 'N/A',
      record.fsn_contact_name || 'N/A',
      record.fsn_date ? new Date(record.fsn_date).toLocaleDateString()  : 'N/A',
      record.fsn_target_date ? new Date(record.fsn_target_date).toLocaleDateString()  : 'N/A',
      record.status || 'N/A',
      record.product_names || 'No Products'
      ];
    });

    // Try to use autoTable if available, otherwise use manual table
    if (autoTableLoaded && typeof (doc as any).autoTable === 'function') {
      try {
    (doc as any).autoTable({
      head: [['FSN Number', 'Enquiry Number', 'Organization', 'Contact Name', 'FSN Date', 'Target Date', 'Status', 'Products']],
      body: tableData,
          startY: startY,
          theme: 'plain', // Plain theme like enquiry table
      styles: {
        fontSize: 7,
            cellPadding: 2,
            overflow: 'linebreak',
            cellWidth: 'wrap',
            textColor: [0, 0, 0], // Black text
            minCellHeight: 6,
            halign: 'left',
            valign: 'top',
          },
          columnStyles: {
            0: { cellWidth: 32, overflow: 'linebreak', minCellHeight: 6 }, // FSN Number
            1: { cellWidth: 24, overflow: 'linebreak', minCellHeight: 6 },
            2: { cellWidth: 40, overflow: 'linebreak', minCellHeight: 6 },
            3: { cellWidth: 28, overflow: 'linebreak', minCellHeight: 6 },
            4: { cellWidth: 24, overflow: 'linebreak', minCellHeight: 6 },
            5: { cellWidth: 24, overflow: 'linebreak', minCellHeight: 6 },
            6: { cellWidth: 32, overflow: 'linebreak', minCellHeight: 6 },
            7: { cellWidth: 45, overflow: 'linebreak', minCellHeight: 6 }, // Products column
          },
      headStyles: {
            fillColor: [59, 130, 246], // Blue header matching the enquiry table
        textColor: 255,
        fontStyle: 'bold',
            overflow: 'linebreak',
      },
      alternateRowStyles: {
            fillColor: [255, 255, 255], // White background for all rows
          },
          margin: { top: startY, left: 10, right: 10 },
        });
      } catch (autoTableError) {
        console.error('AutoTable error, using manual table:', autoTableError);
        generateManualTable(doc, tableData, startY);
      }
    } else {
      // Use manual table generation
      generateManualTable(doc, tableData, startY);
    }

    // Generate PDF as Uint8Array
    const pdfOutput = doc.output('arraybuffer');
    const pdfUint8Array = new Uint8Array(pdfOutput);

    return new NextResponse(pdfUint8Array, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="fsn-records-${new Date().toISOString().split('T')[0]}.pdf"`,
        'Content-Length': pdfUint8Array.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error generating PDF:', error);
    const errorMessage = error instanceof Error ? error.message  : 'Unknown error';
    return NextResponse.json(
      { 
        error: 'Failed to generate PDF',
        details: errorMessage
      },
      { status: 500 }
    );
  }
}

// Professional manual table generation with text wrapping - matching enquiry table style
function generateManualTable(doc: jsPDF, tableData: string[][], startY: number) {
  const headers = ['FSN Number', 'Enquiry', 'Organization', 'Contact', 'FSN Date', 'Target Date', 'Status', 'Products'];
  // Adjusted column widths to fit within page (297mm - 28mm margins = 269mm available)
  // Total: 32 + 24 + 40 + 28 + 24 + 24 + 32 + 45 = 249mm (fits with buffer)
  const colWidths = [32, 24, 40, 28, 24, 24, 32, 45];
  const baseRowHeight = 6;
  const fontSize = 7;
  const pageWidth = 297;
  const pageHeight = 210;
  const margin = 10;
  const cellPadding = 2;
  
  const headerBlue = [59, 130, 246]; // Blue header matching enquiry table
  const white = [255, 255, 255];
  const black = [0, 0, 0];
  const borderGray = [229, 231, 235];
  
  let y = startY + 1;
  let pageNumber = 1;
  
  // Calculate table width to ensure it fits (calculate once, reuse)
  const totalTableWidth = colWidths.reduce((sum, width) => sum + width, 0);
  const maxTableWidth = pageWidth - (margin * 2);
  const actualTableWidth = Math.min(totalTableWidth, maxTableWidth);
  
  // Draw header with blue background and white text (like enquiry table) - smaller
  doc.setFillColor(headerBlue[0], headerBlue[1], headerBlue[2]);
  doc.rect(margin, y - 5, actualTableWidth, baseRowHeight + 2, 'F');
  
  doc.setFontSize(fontSize + 0.5);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(white[0], white[1], white[2]);
  let x = margin + cellPadding;
  headers.forEach((header, i) => {
    doc.text(header, x, y);
    x += colWidths[i];
  });
  
  y += baseRowHeight + 2;
  doc.setTextColor(black[0], black[1], black[2]);
  
  // Helper to split text into lines using jsPDF's built-in method for accurate wrapping
  const splitTextIntoLines = (text: string, maxWidth: number): string[] => {
    if (!text || text === 'N/A') return ['N/A'];
    try {
      // Use jsPDF's splitTextToSize for accurate text wrapping
      const lines = doc.splitTextToSize(String(text), maxWidth);
      return lines.length > 0 ? lines  : [String(text)];
    } catch (e) {
      // Fallback to manual splitting if splitTextToSize fails
      const words = String(text).split(' ');
      const lines: string[] = [];
      let currentLine = '';
      
      words.forEach(word => {
        const testLine = currentLine ? `${currentLine} ${word}`  : word;
        const textWidth = doc.getTextWidth(testLine);
        
        if (textWidth <= maxWidth) {
          currentLine = testLine;
        } else {
          if (currentLine) {
            lines.push(currentLine);
            currentLine = word;
          } else {
            // Word too long, use splitTextToSize for the word itself
            try {
              const wordLines = doc.splitTextToSize(word, maxWidth);
              lines.push(...wordLines);
            } catch {
              // Last resort: split character by character
              let remaining = word;
              while (remaining.length > 0 && doc.getTextWidth(remaining) > maxWidth) {
                let charIndex = 1;
                while (charIndex <= remaining.length) {
                  const testChar = remaining.substring(0, charIndex);
                  if (doc.getTextWidth(testChar) > maxWidth) {
                    if (charIndex > 1) {
                      lines.push(remaining.substring(0, charIndex - 1));
                      remaining = remaining.substring(charIndex - 1);
                    } else {
                      lines.push(remaining.substring(0, 1));
                      remaining = remaining.substring(1);
                    }
                    break;
                  }
                  charIndex++;
                }
                if (charIndex > remaining.length) break;
              }
              if (remaining.length > 0) currentLine = remaining;
            }
          }
        }
      });
      
      if (currentLine) lines.push(currentLine);
      return lines.length > 0 ? lines  : [String(text)];
    }
  };
  
  // Draw rows
  doc.setFont(undefined, 'normal');
  doc.setFontSize(fontSize);
  tableData.forEach((row, rowIndex) => {
    if (y > pageHeight - 25) {
      drawFooter(doc, pageNumber, pageWidth, pageHeight);
      doc.addPage();
      pageNumber++;
      y = 20;
      
      // Redraw header (reuse calculated width) - smaller
      doc.setFillColor(headerBlue[0], headerBlue[1], headerBlue[2]);
      doc.rect(margin, y - 5, actualTableWidth, baseRowHeight + 2, 'F');
      doc.setFontSize(fontSize + 0.5);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(white[0], white[1], white[2]);
      x = margin + cellPadding;
      headers.forEach((header, i) => {
        doc.text(header, x, y);
        x += colWidths[i];
      });
      y += baseRowHeight + 2;
      doc.setTextColor(black[0], black[1], black[2]);
    }
    
    let maxLines = 1;
    const cellLines: string[][] = [];
    
    row.forEach((cell, colIndex) => {
      const cellText = String(cell || 'N/A');
      // Calculate available width more accurately, accounting for padding
      const availableWidth = Math.max(5, colWidths[colIndex] - (cellPadding * 2));
      const lines = splitTextIntoLines(cellText, availableWidth);
      cellLines.push(lines);
      maxLines = Math.max(maxLines, lines.length);
    });
    
    // Calculate row height with proper spacing for multi-line content - more compact
    const actualRowHeight = Math.max(baseRowHeight + 1, (baseRowHeight * maxLines) + (cellPadding * 2));
    const rowStartY = y - baseRowHeight;
    
    // Row background - white for all rows (like enquiry table) - use pre-calculated width
    doc.setFillColor(white[0], white[1], white[2]);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.setLineWidth(0.3);
    doc.rect(margin, rowStartY, actualTableWidth, actualRowHeight, 'FD');
    
    // Vertical borders - use actual column positions
    x = margin;
    for (let i = 0; i < colWidths.length; i++) {
      x += colWidths[i];
      if (i < colWidths.length - 1 && x < margin + actualTableWidth) {
        doc.line(x, rowStartY, x, rowStartY + actualRowHeight);
      }
    }
    
    // Draw cell content
    x = margin + cellPadding;
    row.forEach((cell, colIndex) => {
      const lines = cellLines[colIndex];
      let cellY = y;
      
      // Draw all cell content with proper wrapping (including status)
      // Start from top of cell with padding - more compact
      let currentCellY = rowStartY + cellPadding + baseRowHeight * 0.6;
      lines.forEach((line, lineIndex) => {
        if (lineIndex > 0) {
          currentCellY += baseRowHeight * 0.8;
        }
        if (line && line.trim().length > 0) {
          // Ensure text doesn't exceed column width - use strict width constraint
          const maxLineWidth = Math.max(5, colWidths[colIndex] - (cellPadding * 2));
          const lineWidth = doc.getTextWidth(line);
          
          if (lineWidth > maxLineWidth) {
            // Further split if needed using jsPDF's method - this ensures no overflow
            try {
              const subLines = doc.splitTextToSize(line, maxLineWidth);
              subLines.forEach((subLine: string, subIndex: number) => {
                if (subIndex > 0) {
                  currentCellY += baseRowHeight * 0.8;
                }
                // Double-check the subLine fits
                const subLineWidth = doc.getTextWidth(subLine);
                if (subLineWidth <= maxLineWidth) {
                  doc.text(subLine, x, currentCellY);
                } else {
                  // If still too wide, split again
                  const finalLines = doc.splitTextToSize(subLine, maxLineWidth);
                  finalLines.forEach((finalLine: string, finalIndex: number) => {
                    if (finalIndex > 0) {
                      currentCellY += baseRowHeight * 0.8;
                    }
                    doc.text(finalLine, x, currentCellY);
                  });
                }
              });
            } catch {
              // Fallback: truncate if all else fails (shouldn't happen with splitTextToSize)
              const truncated = line.substring(0, Math.floor(maxLineWidth / (fontSize * 0.4)));
              doc.text(truncated, x, currentCellY);
            }
          } else {
            doc.text(line, x, currentCellY);
          }
        }
      });
      
      x += colWidths[colIndex];
    });
    
    y += actualRowHeight;
  });
  
  drawFooter(doc, pageNumber, pageWidth, pageHeight);
}

// Footer function - smaller
function drawFooter(doc: jsPDF, pageNumber: number, pageWidth: number, pageHeight: number) {
  const footerY = pageHeight - 8;
  doc.setDrawColor(229, 231, 235);
  doc.setLineWidth(0.2);
  doc.line(10, footerY, pageWidth - 10, footerY);
  
  doc.setFontSize(7);
  doc.setTextColor(107, 114, 128);
  doc.setFont(undefined, 'normal');
  doc.text(`Page ${pageNumber}`, pageWidth - 20, footerY + 4);
  doc.text('FSN Records Report', 10, footerY + 4);
}
