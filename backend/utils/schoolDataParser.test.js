import test from 'node:test';
import assert from 'node:assert/strict';
import { detectColumns, parseFeeCell, parseMonthHeader } from './schoolDataParser.js';

test('parses month headers dynamically', () => {
  assert.deepEqual(parseMonthHeader('JULY 2023'), { label: 'JULY 2023', month: 7, year: 2023 });
  assert.deepEqual(parseMonthHeader('SEPT 2023'), { label: 'SEPT 2023', month: 9, year: 2023 });
  assert.deepEqual(parseMonthHeader('JAN 2025'), { label: 'JAN 2025', month: 1, year: 2025 });
  assert.equal(parseMonthHeader('NAME'), null);
});

test('detects fixed and monthly columns', () => {
  const columns = detectColumns(['ADM #', 'CLASS', 'NAME', 'BUS #', 'FEE', 'TRNS', 'JULY 2023']);
  assert.equal(columns.adm_no, 'ADM #');
  assert.equal(columns.class, 'CLASS');
  assert.equal(columns.name, 'NAME');
  assert.equal(columns.months.length, 1);
});

test('parses fee cell states', () => {
  assert.deepEqual(parseFeeCell('99562'), {
    status: 'paid',
    receipt_no: '99562',
    balance: null,
    remarks: null,
    studentStatus: null
  });

  assert.equal(parseFeeCell('BAL500').status, 'balance');
  assert.equal(parseFeeCell('BAL500').balance, 500);
  assert.equal(parseFeeCell('STRUCK OFF!').studentStatus, 'struck_off');
  assert.equal(parseFeeCell('').status, 'missing');
});
