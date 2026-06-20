import path from 'node:path';
import xlsx from 'xlsx';
import { pool, withTransaction } from '../db/pool.js';
import {
  buildStudentPayload,
  detectColumns,
  inferSheetType,
  isDefaulterSheet,
  parseFeeCell,
  parseMoney
} from '../utils/schoolDataParser.js';

const workbookPath = process.argv[2];

if (!workbookPath) {
  console.error('Usage: npm run import -- ./path/to/school-data.xlsx');
  process.exit(1);
}

function readRows(sheet) {
  return xlsx.utils.sheet_to_json(sheet, {
    defval: '',
    raw: false
  });
}

async function upsertStudent(client, student) {
  const result = await client.query(
    `
      INSERT INTO students (adm_no, name, class, bus_no, monthly_fee, transport_fee, status, remarks, student_type)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (adm_no) DO UPDATE SET
        name = EXCLUDED.name,
        class = COALESCE(EXCLUDED.class, students.class),
        bus_no = COALESCE(EXCLUDED.bus_no, students.bus_no),
        monthly_fee = COALESCE(EXCLUDED.monthly_fee, students.monthly_fee),
        transport_fee = COALESCE(EXCLUDED.transport_fee, students.transport_fee),
        status = CASE WHEN EXCLUDED.status = 'struck_off' THEN 'struck_off' ELSE students.status END,
        remarks = COALESCE(EXCLUDED.remarks, students.remarks),
        student_type = EXCLUDED.student_type
      RETURNING id
    `,
    [
      student.adm_no,
      student.name,
      student.class,
      student.bus_no,
      student.monthly_fee,
      student.transport_fee,
      student.status,
      student.remarks,
      student.student_type
    ]
  );

  return result.rows[0].id;
}

async function upsertFeeRecord(client, studentId, monthInfo, parsed) {
  await client.query(
    `
      INSERT INTO fee_records (student_id, month, year, receipt_no, balance, status, remarks)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (student_id, month, year) DO UPDATE SET
        receipt_no = EXCLUDED.receipt_no,
        balance = EXCLUDED.balance,
        status = EXCLUDED.status,
        remarks = EXCLUDED.remarks
    `,
    [studentId, monthInfo.month, monthInfo.year, parsed.receipt_no, parsed.balance, parsed.status, parsed.remarks]
  );

  if (parsed.studentStatus === 'struck_off') {
    await client.query('UPDATE students SET status = $1, remarks = COALESCE($2, remarks) WHERE id = $3', [
      'struck_off',
      parsed.remarks,
      studentId
    ]);
  }
}

async function upsertDefaulter(client, studentId, balance, monthInfo) {
  await client.query(
    `
      INSERT INTO defaulters (student_id, balance, month, year)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (student_id, month, year) DO UPDATE SET
        balance = EXCLUDED.balance
    `,
    [studentId, balance, monthInfo?.month || null, monthInfo?.year || null]
  );
}

async function importWorkbook(filePath) {
  const workbook = xlsx.readFile(filePath);
  const stats = {
    sheets: 0,
    students: 0,
    feeRecords: 0,
    defaulters: 0
  };

  await withTransaction(async (client) => {
    for (const sheetName of workbook.SheetNames) {
      const rows = readRows(workbook.Sheets[sheetName]);
      if (rows.length === 0) continue;

      const headers = Object.keys(rows[0]);
      const columns = detectColumns(headers);
      if (!columns.adm_no || !columns.name) continue;

      const sheetType = inferSheetType(sheetName);
      const defaulterSheet = isDefaulterSheet(sheetName);
      stats.sheets += 1;

      for (const row of rows) {
        const student = buildStudentPayload(row, columns, sheetType);
        if (!student) continue;

        const studentId = await upsertStudent(client, student);
        stats.students += 1;

        for (const monthInfo of columns.months) {
          const parsed = parseFeeCell(row[monthInfo.key]);
          await upsertFeeRecord(client, studentId, monthInfo, parsed);
          stats.feeRecords += 1;

          if (parsed.status === 'balance' && parsed.balance !== null) {
            await upsertDefaulter(client, studentId, parsed.balance, monthInfo);
            stats.defaulters += 1;
          }
        }

        if (defaulterSheet) {
          const balanceColumn = headers.find((header) => /BAL|BALANCE|DUE/i.test(header));
          const balance = parseMoney(balanceColumn ? row[balanceColumn] : row.Balance);
          if (balance !== null) {
            await upsertDefaulter(client, studentId, balance, columns.months[0]);
            stats.defaulters += 1;
          }
        }
      }
    }
  });

  return stats;
}

try {
  const absolutePath = path.resolve(workbookPath);
  const stats = await importWorkbook(absolutePath);
  console.log(`Imported ${absolutePath}`);
  console.table(stats);
} finally {
  await pool.end();
}
