import ExcelJS from "exceljs";

export type BBCReportExcelData = {
  bookingForecast: any[];
  expectedOrders: any[];
  confirmedBilling: any[];
  expectedBilling: any[];
  confirmedCollection: any[];
  expectedCollection: any[];
};

// Number of data columns (excluding the 1 leading offset column)
const COLS = 16;
// Column offset: table starts at column 2 (B), leaving column 1 (A) empty
const C = 1;

type CellVal = string | number;

function buildConfirmedRow(
  b: any | undefined,
  bill: any | undefined,
  coll: any | undefined,
  bookingSno: number | "",
  dateToExcelSerial: (s: string) => number,
  amountToLacs: (n: number | null) => number
): { values: CellVal[]; alert: boolean } {
  // +C leading empty cells for the column offset
  const values: CellVal[] = Array(COLS + C).fill("");
  let alert = false;
  if (b) {
    values[C + 0] = bookingSno;
    values[C + 1] = b.customer_name || "";
    const expB = b.customerorder_expected_delivery_date;
    if (expB) values[C + 2] = dateToExcelSerial(expB);
    values[C + 3] = b.products || "";
    const tentative = amountToLacs(b.customerorder_grand_total || 0);
    const actual = bill ? amountToLacs(bill.customerorder_grand_total || 0) : 0;
    values[C + 4] = tentative;
    values[C + 5] = actual;
    if (actual + 0.001 < tentative) alert = true;
  }
  if (bill) {
    values[C + 6] = bill.customer_name || "";
    const bd = bill.customerorder_expected_delivery_date;
    if (bd) values[C + 7] = dateToExcelSerial(bd);
    const ov = amountToLacs(bill.customerorder_grand_total || 0);
    values[C + 8] = ov;
    values[C + 9] = ov;
  }
  if (coll) {
    values[C + 10] = coll.customer_name || "";
    const cd = coll.invoice_due_date || coll.invoice_date;
    if (cd) values[C + 11] = dateToExcelSerial(cd);
    const tot = amountToLacs(coll.invoice_grand_total || 0);
    const rec = amountToLacs(coll.paid_amount || 0);
    const bal = tot - rec;
    values[C + 12] = tot;
    values[C + 13] = rec;
    values[C + 14] = 0;
    values[C + 15] = bal;
  }
  return { values, alert };
}

function buildExpectedRow(
  b: any | undefined,
  bill: any | undefined,
  coll: any | undefined,
  bookingSno: number | "",
  dateToExcelSerial: (s: string) => number,
  amountToLacs: (n: number | null) => number
): { values: CellVal[]; alert: boolean } {
  const values: CellVal[] = Array(COLS + C).fill("");
  let alert = false;
  if (b) {
    values[C + 0] = bookingSno;
    values[C + 1] = b.customer_name || "";
    const expD = b.enquiry_expected_close_date;
    if (expD) values[C + 2] = dateToExcelSerial(expD);
    values[C + 3] = b.products || "";
    const tentative = amountToLacs(b.enquiry_amount || 0);
    const actual = bill ? amountToLacs(bill.customerorder_grand_total || 0) : 0;
    values[C + 4] = tentative;
    values[C + 5] = actual;
    if (actual + 0.001 < tentative) alert = true;
  }
  if (bill) {
    values[C + 6] = bill.customer_name || "";
    const dd = bill.delivery_date;
    if (dd) values[C + 7] = dateToExcelSerial(dd);
    const ov = amountToLacs(bill.customerorder_grand_total || 0);
    values[C + 8] = ov;
    values[C + 9] = ov;
  }
  if (coll) {
    values[C + 10] = coll.customer_name || "";
    const due = coll.due_date;
    if (due) values[C + 11] = dateToExcelSerial(due);
    const tot = amountToLacs(coll.schedule_amount || 0);
    const rec = amountToLacs(coll.paid_amount || 0);
    const cexp = amountToLacs(coll.schedule_amount || 0);
    const bal = amountToLacs(coll.pending_amount || 0);
    values[C + 12] = tot;
    values[C + 13] = rec;
    values[C + 14] = cexp;
    values[C + 15] = bal;
  }
  return { values, alert };
}

// ─── Border helpers ────────────────────────────────────────────────────────────

const THIN: ExcelJS.Border = { style: "thin", color: { argb: "FF000000" } };
const MEDIUM: ExcelJS.Border = { style: "medium", color: { argb: "FF000000" } };

/**
 * Table occupies ExcelJS columns (C+1) to (C+COLS), i.e. cols 2–17.
 * Thick vertical dividers:
 *   left:  first table col (C+1), col C+7, col C+11
 *   right: last table col (C+COLS), col C+6, col C+10
 */
function colBorder(colNumber: number): { left: ExcelJS.Border; right: ExcelJS.Border } {
  const left =
    colNumber === C + 1 || colNumber === C + 7 || colNumber === C + 11
      ? MEDIUM
      : THIN;
  const right =
    colNumber === C + COLS || colNumber === C + 6 || colNumber === C + 10
      ? MEDIUM
      : THIN;
  return { left, right };
}

/** Apply thick borders to every cell in the table portion of a row. */
function applyBorder(row: ExcelJS.Row) {
  for (let col = C + 1; col <= C + COLS; col++) {
    const cell = row.getCell(col);
    const { left, right } = colBorder(col);
    cell.border = { top: MEDIUM, bottom: MEDIUM, left, right };
  }
}

// ──────────────────────────────────────────────────────────────────────────────

/** 1-based data column index (matches c1 in loop): 5=Tentative, 6=Actual for Booking Forecast / Expected Orders */
const ALERT_TENTATIVE_ACTUAL_COLS: readonly number[] = [5, 6];

function fmtDataRow(
  row: ExcelJS.Row,
  alertRow: boolean,
  redArgb: string,
  /** When set, only these 1-based data columns get red when alertRow (e.g. tentative vs actual only) */
  alertOnlyCols?: readonly number[]
) {
  for (let i = 0; i < COLS; i++) {
    const col = C + 1 + i; // 1-based ExcelJS column
    const cell = row.getCell(col);
    const v = cell.value;
    const c1 = i + 1; // 1-based data column index
    const shouldAlert =
      alertRow &&
      v !== "" &&
      v != null &&
      (!alertOnlyCols || alertOnlyCols.includes(c1));
    if (shouldAlert) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: redArgb } };
    }
    if (v === "" || v == null) continue;
    if (c1 === 1 && typeof v === "number") {
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    } else if ([3, 8, 12].includes(c1) && typeof v === "number") {
      cell.numFmt = "dd-mmm-yy";
      cell.alignment = { horizontal: "right", vertical: "middle", wrapText: true };
    } else if ([2, 4, 7, 11].includes(c1) && typeof v === "string") {
      cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
    } else if (typeof v === "number") {
      cell.numFmt = "0.00";
      cell.alignment = { horizontal: "right", vertical: "middle", wrapText: true };
    } else {
      cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
    }
  }
}

const COLUMN_HEADERS: string[] = [
  "S. No",
  "Customer Name",
  "Expected Date",
  "Product",
  "Tentative",
  "Actual",
  "Customer Name",
  "Expected Date",
  "(Order value)",
  "(Billing Value)",
  "Customer Name",
  "Expected Date",
  "(Total)",
  "(Received)",
  "Collection Expected",
  "(Balance)",
];

export async function buildBBCReportExcelBuffer(
  data: BBCReportExcelData,
  reportTitle: string,
  dateToExcelSerial: (dateString: string) => number,
  amountToLacs: (amount: number | null) => number
): Promise<ArrayBuffer> {
  const {
    bookingForecast,
    expectedOrders,
    confirmedBilling,
    expectedBilling,
    confirmedCollection,
    expectedCollection,
  } = data;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("BBC Report", {
    views: [{ showGridLines: true }],
    properties: { defaultRowHeight: 30 },
  });

  const darkGreen = "FF00B050";
  const lightGreen = "FFC6E0B4";
  const yellow = "FFFFFF00";
  const red = "FFFF6B6B";

  const fillBandGreen = (cell: ExcelJS.Cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: darkGreen } };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  };

  const fillBandYellow = (cell: ExcelJS.Cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: yellow } };
    cell.font = { bold: true, color: { argb: "FF000000" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  };

  const fillHeaderRow = (row: ExcelJS.Row, isYellow: boolean) => {
    row.height = 20;
    for (let col = C + 1; col <= C + COLS; col++) {
      const cell = row.getCell(col);
      if (isYellow) fillBandYellow(cell);
      else fillBandGreen(cell);
    }
    applyBorder(row);
  };

  // ── 1 empty row at the top (row 1) ───────────────────────────────────────
  worksheet.addRow([]);

  // ── Title row ─────────────────────────────────────────────────────────────
  const titleRow = worksheet.addRow([]);
  titleRow.getCell(C + 1).value = reportTitle;
  titleRow.getCell(C + 1).font = { bold: true, size: 14 };
  titleRow.getCell(C + 1).alignment = { horizontal: "center", vertical: "middle" };
  worksheet.mergeCells(titleRow.number, C + 1, titleRow.number, C + COLS);
  applyBorder(titleRow);

  // ── Unit note — spans data columns 13–15 ─────────────────────────────────
  const noteRow = worksheet.addRow([]);
  noteRow.getCell(C + 13).value = "(Value in Rs. Lacs)";
  noteRow.getCell(C + 13).font = { italic: true, size: 10 };
  noteRow.getCell(C + 13).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  worksheet.mergeCells(noteRow.number, C + 13, noteRow.number, C + 15);
  applyBorder(noteRow);

  // ── Confirmed column headers ───────────────────────────────────────────────
  const hdrConfirmed = worksheet.addRow([...Array(C).fill(""), ...COLUMN_HEADERS]);
  fillHeaderRow(hdrConfirmed, false);

  // ── Confirmed band row — labels in Customer Name columns ─────────────────
  let r = worksheet.addRow([]);
  r.getCell(C + 2).value = "Booking Forecast";
  r.getCell(C + 7).value = "Confirmed Billing";
  r.getCell(C + 11).value = "Confirmed Collection";
  r.height = 22;
  fillBandGreen(r.getCell(C + 2));
  fillBandGreen(r.getCell(C + 7));
  fillBandGreen(r.getCell(C + 11));
  applyBorder(r);

  // ── Confirmed data rows ────────────────────────────────────────────────────
  let totalTentative = 0;
  let totalActual = 0;
  let totalOrderValue = 0;
  let totalBillingValue = 0;
  let totalCollection = 0;
  let totalReceived = 0;
  let totalCollectionExpected = 0;
  let totalBalance = 0;

  const nConf = Math.max(
    bookingForecast.length,
    confirmedBilling.length,
    confirmedCollection.length
  );
  let bookingSno = 0;
  for (let i = 0; i < nConf; i++) {
    const b = bookingForecast[i];
    const bill = confirmedBilling[i];
    const coll = confirmedCollection[i];
    if (b) bookingSno++;
    const { values, alert } = buildConfirmedRow(
      b, bill, coll, b ? bookingSno : "",
      dateToExcelSerial, amountToLacs
    );
    const row = worksheet.addRow(values);
    fmtDataRow(row, alert, red, ALERT_TENTATIVE_ACTUAL_COLS);
    applyBorder(row);

    if (b) {
      const t = amountToLacs(b.customerorder_grand_total || 0);
      totalTentative += t;
      totalActual += t;
    }
    if (bill) {
      const ov = amountToLacs(bill.customerorder_grand_total || 0);
      totalOrderValue += ov;
      totalBillingValue += ov;
    }
    if (coll) {
      const tot = amountToLacs(coll.invoice_grand_total || 0);
      const rec = amountToLacs(coll.paid_amount || 0);
      totalCollection += tot;
      totalReceived += rec;
      totalBalance += tot - rec;
    }
  }

  // Spacer rows
  for (let s = 0; s < 2; s++) {
    const spacer = worksheet.addRow([]);
    applyBorder(spacer);
  }

  // ── Confirmed totals (light green) ────────────────────────────────────────
  const sumConf = worksheet.addRow([
    ...Array(C).fill(""),
    "", "Total Billing", "", "",
    totalTentative, totalActual,
    "Total Booking", "",
    totalOrderValue, totalBillingValue,
    "Total Collection", "",
    totalCollection, totalReceived, totalCollectionExpected, totalBalance,
  ]);
  sumConf.height = 20;
  for (let col = C + 1; col <= C + COLS; col++) {
    const cell = sumConf.getCell(col);
    const v = cell.value;
    const { left, right } = colBorder(col);
    cell.border = { top: MEDIUM, bottom: MEDIUM, left, right };
    if (v === "" || v == null) continue;
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: lightGreen } };
    cell.font = { bold: true };
    if (typeof v === "number") {
      cell.numFmt = "0.00";
      cell.alignment = { horizontal: "right", vertical: "middle", wrapText: true };
    } else {
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
  }

  // ── Expected column headers ───────────────────────────────────────────────
  const hdrExpected = worksheet.addRow([...Array(C).fill(""), ...COLUMN_HEADERS]);
  fillHeaderRow(hdrExpected, true);

  // ── Expected band row — labels in Customer Name columns ──────────────────
  r = worksheet.addRow([]);
  r.getCell(C + 2).value = "Expected Orders";
  r.getCell(C + 5).value = "Upside";
  r.getCell(C + 7).value = "Expected Billing";
  r.getCell(C + 11).value = "Expected Collection";
  r.height = 22;
  fillBandYellow(r.getCell(C + 2));
  fillBandYellow(r.getCell(C + 5));
  fillBandYellow(r.getCell(C + 7));
  fillBandYellow(r.getCell(C + 11));
  applyBorder(r);

  // ── Expected data rows ────────────────────────────────────────────────────
  let expectedOrdersTentative = 0;
  let expectedOrdersActual = 0;
  let expectedBillingOrderValue = 0;
  let expectedBillingBillingValue = 0;
  let expectedCollectionTotal = 0;
  let expectedCollectionReceived = 0;
  let expectedCollectionExpected = 0;
  let expectedCollectionBalance = 0;

  const nExp = Math.max(
    expectedOrders.length,
    expectedBilling.length,
    expectedCollection.length
  );
  bookingSno = 0;
  for (let i = 0; i < nExp; i++) {
    const b = expectedOrders[i];
    const bill = expectedBilling[i];
    const coll = expectedCollection[i];
    if (b) bookingSno++;
    const { values, alert } = buildExpectedRow(
      b, bill, coll, b ? bookingSno : "",
      dateToExcelSerial, amountToLacs
    );
    const row = worksheet.addRow(values);
    fmtDataRow(row, alert, red, ALERT_TENTATIVE_ACTUAL_COLS);
    applyBorder(row);

    if (b) {
      const t = amountToLacs(b.enquiry_amount || 0);
      expectedOrdersTentative += t;
      expectedOrdersActual += t;
    }
    if (bill) {
      const ov = amountToLacs(bill.customerorder_grand_total || 0);
      expectedBillingOrderValue += ov;
      expectedBillingBillingValue += ov;
    }
    if (coll) {
      expectedCollectionTotal += amountToLacs(coll.schedule_amount || 0);
      expectedCollectionReceived += amountToLacs(coll.paid_amount || 0);
      expectedCollectionExpected += amountToLacs(coll.schedule_amount || 0);
      expectedCollectionBalance += amountToLacs(coll.pending_amount || 0);
    }
  }

  // Spacer rows
  for (let s = 0; s < 2; s++) {
    const spacer = worksheet.addRow([]);
    applyBorder(spacer);
  }

  // ── Final totals (light green) ────────────────────────────────────────────
  const sumFinal = worksheet.addRow([
    ...Array(C).fill(""),
    "", "Total Billing", "", "",
    totalTentative + expectedOrdersTentative,
    totalActual + expectedOrdersActual,
    "Total Booking", "",
    totalOrderValue + expectedBillingOrderValue,
    totalBillingValue + expectedBillingBillingValue,
    "Total Collection", "",
    totalCollection + expectedCollectionTotal,
    totalReceived + expectedCollectionReceived,
    totalCollectionExpected + expectedCollectionExpected,
    totalBalance + expectedCollectionBalance,
  ]);
  sumFinal.height = 20;
  for (let col = C + 1; col <= C + COLS; col++) {
    const cell = sumFinal.getCell(col);
    const v = cell.value;
    const { left, right } = colBorder(col);
    cell.border = { top: MEDIUM, bottom: MEDIUM, left, right };
    if (v === "" || v == null) continue;
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: lightGreen } };
    cell.font = { bold: true };
    if (typeof v === "number") {
      cell.numFmt = "0.00";
      cell.alignment = { horizontal: "right", vertical: "middle", wrapText: true };
    } else {
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
  }

  // ── Column widths ─────────────────────────────────────────────────────────
  worksheet.columns = [
    { width: 3 },   // col A — empty offset column
    { width: 7 },   // S.No
    { width: 32 },  // Customer Name (Booking)
    { width: 14 },  // Expected Date
    { width: 24 },  // Product
    { width: 13 },  // Tentative
    { width: 13 },  // Actual
    { width: 30 },  // Customer Name (Billing)
    { width: 14 },  // Expected Date
    { width: 14 },  // Order value
    { width: 15 },  // Billing Value
    { width: 30 },  // Customer Name (Collection)
    { width: 14 },  // Expected Date
    { width: 13 },  // Total
    { width: 13 },  // Received
    { width: 20 },  // Collection Expected
    { width: 13 },  // Balance
  ];

  const buf = await workbook.xlsx.writeBuffer();
  return buf as ArrayBuffer;
}