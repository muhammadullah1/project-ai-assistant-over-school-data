const MONTH_ALIASES = new Map([
  ['JAN', 1],
  ['JANUARY', 1],
  ['FEB', 2],
  ['FEBRUARY', 2],
  ['MAR', 3],
  ['MARCH', 3],
  ['APR', 4],
  ['APRIL', 4],
  ['MAY', 5],
  ['JUN', 6],
  ['JUNE', 6],
  ['JUL', 7],
  ['JULY', 7],
  ['AUG', 8],
  ['AUGUST', 8],
  ['SEP', 9],
  ['SEPT', 9],
  ['SEPTEMBER', 9],
  ['OCT', 10],
  ['OCTOBER', 10],
  ['NOV', 11],
  ['NOVEMBER', 11],
  ['DEC', 12],
  ['DECEMBER', 12]
]);

const HEADER_ALIASES = {
  adm_no: ['ADM #', 'ADM NO', 'ADM', 'ADMISSION NO', 'ADMISSION NUMBER', 'ADMN', 'ADMN #'],
  name: ['NAME', 'STUDENT NAME', 'FULL NAME'],
  class: ['CLASS', 'GRADE'],
  bus_no: ['BUS #', 'BUS NO', 'BUS', 'ROUTE'],
  monthly_fee: ['FEE', 'MONTHLY FEE', 'TUITION FEE'],
  transport_fee: ['TRNS', 'TRANSPORT', 'TRANSPORT FEE'],
  remarks: ['REMARKS', 'REMARK', 'NOTES', 'NOTE']
};

function normalizeHeader(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

export function parseMonthHeader(header) {
  const normalized = normalizeHeader(header);
  const match = normalized.match(/^([A-Z]+)\.?\s+(\d{4})$/);
  if (!match) return null;

  const month = MONTH_ALIASES.get(match[1]);
  if (!month) return null;

  return {
    label: normalized,
    month,
    year: Number(match[2])
  };
}

export function detectColumns(headers) {
  const normalizedHeaders = headers.map(normalizeHeader);
  const columns = {
    months: []
  };

  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const index = normalizedHeaders.findIndex((header) => aliases.includes(header));
    if (index >= 0) columns[field] = headers[index];
  }

  headers.forEach((header) => {
    const monthInfo = parseMonthHeader(header);
    if (monthInfo) {
      columns.months.push({
        key: header,
        ...monthInfo
      });
    }
  });

  return columns;
}

export function parseMoney(value) {
  if (value === null || value === undefined || value === '') return null;
  const match = String(value).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

export function parseFeeCell(rawValue) {
  if (rawValue === null || rawValue === undefined || String(rawValue).trim() === '') {
    return {
      status: 'missing',
      receipt_no: null,
      balance: null,
      remarks: null,
      studentStatus: null
    };
  }

  const value = String(rawValue).trim();
  const upper = value.toUpperCase();

  if (upper.includes('STRUCK OFF')) {
    return {
      status: 'missing',
      receipt_no: null,
      balance: null,
      remarks: value,
      studentStatus: 'struck_off'
    };
  }

  const balanceMatch = upper.match(/BAL(?:ANCE)?\s*[-:]?\s*(\d+(?:\.\d+)?)/);
  if (balanceMatch) {
    return {
      status: 'balance',
      receipt_no: null,
      balance: Number(balanceMatch[1]),
      remarks: value,
      studentStatus: null
    };
  }

  if (/^\d+(\.0)?$/.test(value)) {
    return {
      status: 'paid',
      receipt_no: value.replace(/\.0$/, ''),
      balance: null,
      remarks: null,
      studentStatus: null
    };
  }

  const numeric = parseMoney(value);
  if (numeric !== null && upper.includes('BAL')) {
    return {
      status: 'balance',
      receipt_no: null,
      balance: numeric,
      remarks: value,
      studentStatus: null
    };
  }

  return {
    status: 'missing',
    receipt_no: null,
    balance: null,
    remarks: value,
    studentStatus: null
  };
}

export function inferSheetType(sheetName) {
  const normalized = normalizeHeader(sheetName);
  if (normalized.includes('ALUMNI')) return 'alumni';
  return 'current';
}

export function isDefaulterSheet(sheetName) {
  return normalizeHeader(sheetName).includes('DEFAULTER');
}

export function buildStudentPayload(row, columns, sheetType) {
  const admNo = row[columns.adm_no];
  const name = row[columns.name];
  if (!admNo || !name) return null;

  const remarks = columns.remarks ? row[columns.remarks] : null;
  const status = String(remarks || '').toUpperCase().includes('STRUCK OFF') ? 'struck_off' : 'active';

  return {
    adm_no: String(admNo).trim().replace(/\.0$/, ''),
    name: String(name).trim(),
    class: columns.class ? String(row[columns.class] || '').trim() || null : null,
    bus_no: columns.bus_no ? String(row[columns.bus_no] || '').trim() || null : null,
    monthly_fee: parseMoney(columns.monthly_fee ? row[columns.monthly_fee] : null),
    transport_fee: parseMoney(columns.transport_fee ? row[columns.transport_fee] : null),
    status,
    remarks: remarks ? String(remarks).trim() : null,
    student_type: sheetType
  };
}

export function formatMonth(month, year) {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

export function buildStudentContent(student) {
  return [
    `Admission Number: ${student.adm_no}`,
    `Name: ${student.name}`,
    `Class: ${student.class || 'Unknown'}`,
    `Bus Number: ${student.bus_no || 'None'}`,
    `Monthly Fee: ${student.monthly_fee ?? 'Unknown'}`,
    `Transport Fee: ${student.transport_fee ?? 'Unknown'}`,
    `Status: ${student.status}`,
    `Student Type: ${student.student_type}`,
    `Remarks: ${student.remarks || ''}`
  ].join('\n');
}

export function buildFeeContent(record) {
  const amountDue = record.balance ?? 0;
  return [
    `Student: ${record.name}`,
    `Admission Number: ${record.adm_no}`,
    `Class: ${record.class || 'Unknown'}`,
    `Month: ${formatMonth(record.month, record.year)}`,
    `Status: ${record.status}`,
    `Receipt Number: ${record.receipt_no || ''}`,
    `Amount Due: ${amountDue}`,
    `Remarks: ${record.remarks || ''}`
  ].join('\n');
}

export function buildDefaulterContent(record) {
  return [
    `Student: ${record.name}`,
    `Admission Number: ${record.adm_no}`,
    `Class: ${record.class || 'Unknown'}`,
    `Outstanding Balance: ${record.balance}`,
    `Month: ${record.month && record.year ? formatMonth(record.month, record.year) : 'Unknown'}`
  ].join('\n');
}
