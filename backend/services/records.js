import { distance } from './correction.js';
import { parseQuestion } from './recordQuery.js';
import { handbookAnswer } from './handbook.js';
import { query } from '../db/pool.js';

const money = (n) => 'PKR ' + n.toLocaleString('en-US');
const sum = (items, fn) => items.reduce((n, item) => n + fn(item), 0);
const unique = (values) => [...new Set(values)];
const sources = (rows, limit = 12) =>
  rows.slice(0, limit).map((r) => ({
    source_type: 'student',
    source_id: r.adm_num,
    label: r.name + ' · ' + r.adm_num,
  }));
const label = (r) => r.name + ' · ' + r.adm_num + ' · ' + r.class;
const account = (row) => row.ledger || [];
const total = (row, field) => sum(account(row), (item) => item[field]);
const due = (row) => row.balance ?? total(row, 'fee') - total(row, 'paid');

function profile(row, q, detailed = false, heading = label(row)) {
  const lines = [heading, row.status || 'Student'];
  if (!row.ledger) return row.text;
  if (
    !detailed &&
    /fee|payment|receipt|balance|paid|owe|finance|tuition|dues|scholarship|discount/.test(
      q,
    )
  ) {
    lines.push(
      'Billed ' +
        money(total(row, 'fee')) +
        ' · Paid ' +
        money(total(row, 'paid')) +
        ' · Due ' +
        money(due(row)),
    );
    if (row.discount)
      lines.push('Tuition discount ' + row.discount * 100 + '%');
    for (const f of row.ledger)
      lines.push(
        f.month +
          ' · ' +
          money(f.paid) +
          ' paid · ' +
          money(f.fee - f.paid) +
          ' due' +
          (f.receipt ? ' · ' + f.receipt : ''),
      );
  } else {
    lines.push(
      'Class teacher ' + row.teacher + ' · Room ' + row.room,
      'Guardian ' + row.guardian + ' · ' + row.area,
      'Attendance ' + row.present + '/100 days · Average ' + row.score + '%',
      Object.entries(row.marks)
        .map(([k, v]) => k + ' ' + v + '%')
        .join(' · '),
      ...(detailed
        ? [
            'Billed ' +
              money(total(row, 'fee')) +
              (row.discount
                ? ' · Tuition discount ' + row.discount * 100 + '%'
                : ''),
          ]
        : []),
      'Fees paid ' +
        money(total(row, 'paid')) +
        ' · Balance ' +
        money(due(row)),
    );
  }
  return lines.join('\n');
}

// Resolve short follow-ups only against the preceding roster in this conversation.
function rosterRequest(question, previous) {
  const text = question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const details =
    /^(?:(?:i|ask|asked|for|want|need|please|show|give|me|their|the|all|of|them|students?|with|full|complete|more|can|you) )*(?:details?|profiles?|information|info)(?: (?:please|for|of|all|them|these|students?))*$/.test(
      text,
    );
  const nav = text.match(
    /^(next|previous|more)(?: page| students)?$|^page (\d+)$/,
  );
  if (
    details &&
    /\bstudents?\b/.test(text) &&
    !/\b(these|those|their)\b/.test(text)
  )
    return { question, page: 1 };
  if (!details && !nav) return { question, page: 1 };
  if (!previous) return null;
  const page = details
    ? previous.page
    : nav[2]
      ? Number(nav[2])
      : previous.page + (nav[1] === 'previous' ? -1 : 1);
  return { ...previous, page, detailed: details || previous.detailed };
}

export async function recordsAnswer(question, updates, previous) {
  const request = rosterRequest(question, previous);
  if (!request)
    return {
      answer:
        'Which students do you mean? Ask for a student list or give a name or admission ID.',
      sources: [],
    };
  const parsed = parseQuestion(request.question);
  if (request.detailed) parsed.detailed = true;
  if (parsed.handbook) {
    updates?.status('Searching the school handbook');
    return handbookAnswer(question);
  }
  updates?.status(
    parsed.financial
      ? 'Checking the fee ledger'
      : parsed.exact
        ? 'Matching student records'
        : 'Searching the student register',
  );
  if (parsed.answer) return parsed;
  const {
    q,
    code,
    adm,
    paidId,
    subject,
    month,
    name,
    exact,
    financial,
    settled,
    debt,
    status,
    lookup,
    detailed,
    lowest,
    ranked,
    count,
  } = parsed;
  if (!lookup && /^(?:help|hi|hello|hey|what can you do)$/.test(q))
    return {
      answer:
        'Search by name, class or admission ID. Try “Fees for Mahnoor”, “Class 9S attendance” or “When are fees due?”',
      sources: [],
    };
  if (!lookup && /^(?:school )?(?:overview|summary|statistics)$/.test(q)) {
    const {
      rows: [r],
    } =
      await query(`SELECT count(*) AS students, count(*) filter(where metadata->>'status'='Active') AS active,
 count(distinct metadata->>'class') AS sections, count(distinct metadata->>'teacher') AS teachers,
 sum((metadata->>'balance')::int) AS due FROM school_documents WHERE metadata->>'dataset'='az26' AND metadata ? 'adm_num'`);
    return {
      answer:
        r.students +
        ' students · ' +
        r.active +
        ' active\n' +
        r.sections +
        ' sections · ' +
        r.teachers +
        ' teachers\nOutstanding fees ' +
        money(Number(r.due)),
      sources: [{ label: 'School register', source_id: 'overview' }],
    };
  }
  const empty = () => ({
    answer: lookup
      ? 'No matching school record for “' +
        lookup +
        '”. Check the spelling, class or admission ID.'
      : 'No matching school records.',
    sources: [],
  });
  if (
    !q ||
    (!lookup &&
      !financial &&
      !status &&
      !/student|class|section|teacher|attendance|mark|score|exam|discount|scholarship|summary|overview|enrollment/.test(
        q,
      ))
  )
    return empty();
  // One canonical student per admission. Never use vector neighbours to resolve identity.
  const { rows } = await query(
    `
 SELECT DISTINCT ON (metadata->>'adm_num') metadata AS m, content
 FROM school_documents
 WHERE metadata->>'adm_num' IS NOT NULL
 AND (metadata->>'dataset'='az26' OR ($1::text IS NOT NULL AND metadata->>'adm_num'=$1)
   OR ($3::text IS NOT NULL AND lower(metadata->>'name')=$3))
 AND ($1::text IS NULL OR upper(metadata->>'adm_num')=$1)
 AND ($2::text IS NULL OR upper(metadata->>'class')=$2 OR upper(metadata->>'grade')=$2)
 AND ($3::text IS NULL OR (' '||lower(metadata->>'name')||' ') LIKE ('% '||$3||' %'))
 AND ($4::text IS NULL OR metadata->'ledger' @> jsonb_build_array(jsonb_build_object('receipt',$4::text)))
 ORDER BY metadata->>'adm_num',metadata->>'dataset' NULLS LAST,
 CASE WHEN metadata->>'doc_type'='student_current' THEN 0 ELSE 1 END
 `,
    [adm, code || null, adm || paidId ? null : name || null, paidId],
  );
  updates?.signal.throwIfAborted();
  if (rows.length && !exact) {
    updates?.status(
      financial ? 'Calculating balances' : 'Checking matching records',
    );
  }
  let students = rows.map(({ m, content }) => ({ ...m, text: content }));
  if (!students.length) {
    if (!adm && !paidId && name.length >= 5 && name.length <= 45) {
      const { rows: candidates } = await query(
        `
        SELECT DISTINCT metadata->>'name' AS name FROM school_documents
        WHERE metadata->>'dataset'='az26' AND metadata ? 'adm_num'
        AND ($1::text IS NULL OR upper(metadata->>'class')=$1 OR upper(metadata->>'grade')=$1)
      `,
        [code || null],
      );
      const words = new Set(
        candidates.map((row) =>
          name.includes(' ') ? row.name : row.name.split(' ')[0],
        ),
      );
      const close = [...words].filter(
        (candidate) =>
          Math.abs(candidate.length - name.length) <= 1 &&
          distance(name, candidate.toLowerCase()) === 1,
      );
      if (close.length === 1) {
        const suggestion = q.replace(name, close[0]);
        if (suggestion !== q)
          return {
            answer:
              'Did you mean ' + close[0] + '? Confirm to search this name.',
            suggestion,
            sources: [],
          };
      }
    }
    return empty();
  }
  if (exact) {
    if (
      students.length > 1 &&
      students.some((r) => r.name.toLowerCase() === name)
    )
      students = students.filter((r) => r.name.toLowerCase() === name);
    if (students.length > 1)
      return {
        answer:
          students.length +
          ' students match. ' +
          (students.length > 12 ? 'Showing the first 12. ' : '') +
          'Choose an admission ID for the full record.\n' +
          students.slice(0, 12).map(label).join('\n'),
        sources: sources(students),
      };
    const r = students[0];
    if (paidId) {
      const payment = account(r).find((f) => f.receipt === paidId);
      return {
        answer:
          label(r) +
          '\n' +
          paidId +
          ' · ' +
          payment.month +
          ' 2026 · ' +
          money(payment.paid) +
          ' paid',
        sources: sources(students),
      };
    }
    if (month && financial) {
      r.ledger = account(r).filter((f) => f.month.toLowerCase() === month);
      r.balance = undefined;
    }
    return { answer: profile(r, q, detailed), sources: sources(students) };
  }
  const roster =
    !financial &&
    !ranked &&
    !subject &&
    !/\b(attendance|marks?|scores?|exam|average|performance|present|absent|scholarships?|discounts?|teachers?|room)\b/.test(
      q,
    ) &&
    /\b(students?|roster)\b/.test(q) &&
    !/\b(how many|count|total|number of)\b/.test(q) &&
    (detailed ||
      /\b(list|roster|show|give|which|who|all|classes|sections)\b/.test(q));
  const allStatuses = roster && !status && /\ball\b/.test(q);
  if (status) students = students.filter((s) => s.status === status);
  else if (!financial && !allStatuses)
    students = students.filter((s) => s.status === 'Active');
  if (month)
    for (const r of students) {
      r.ledger = account(r).filter((f) => f.month.toLowerCase() === month);
      r.balance = undefined;
    }
  if (settled) students = students.filter((s) => due(s) === 0);
  else if (debt && !/\b(collected|collection|billed|revenue)\b/.test(q))
    students = students.filter((s) => due(s) > 0);
  if (/scholarship|discount/.test(q))
    students = students.filter((s) => s.discount);
  const metric = /attendance|absent|present/.test(q) ? 'present' : 'score';
  const value = (r) =>
    subject
      ? r.marks[
          Object.keys(r.marks).find(
            (k) =>
              k.toLowerCase() ===
              (subject === 'math' ? 'mathematics' : subject),
          )
        ]
      : r[metric];
  const academics =
    !!subject ||
    /attendance|marks|score|exam|average|performance|top|highest|lowest|present|absent/.test(
      q,
    );
  if (academics && !financial)
    students = students.filter((r) => Number.isFinite(value(r)));
  const threshold = q.match(
    /(below|under|less than|above|over|more than)\s+(\d+)/,
  );
  if (threshold)
    students = students.filter((r) => {
      const n = financial ? due(r) : value(r);
      return /below|under|less/.test(threshold[1])
        ? n < +threshold[2]
        : n > +threshold[2];
    });
  const scope = code ? ' in ' + code : '';
  const n = students.length;
  if (!n) return { answer: 'No matching students' + scope + '.', sources: [] };
  const result = (answer, source) => ({
    answer,
    sources: [
      { source_id: source, source_type: 'summary', label: source + scope },
    ],
  });
  function pagedList(title, source, describe, summary = '') {
    const size = 20;
    const pages = Math.ceil(n / size);
    const page = Math.max(1, Math.min(request.page, pages));
    const start = (page - 1) * size;
    const rows = students.slice(start, start + size);
    const heading =
      title +
      ' · ' +
      (start + 1).toLocaleString('en-US') +
      '–' +
      (start + rows.length).toLocaleString('en-US') +
      ' of ' +
      n.toLocaleString('en-US') +
      ' · Page ' +
      page +
      ' of ' +
      pages;
    const lines = rows.map((r) =>
      detailed ? profile(r, q, true) : label(r) + ' · ' + describe(r),
    );
    return {
      ...result([heading + summary, ...lines].join('\n'), source),
      roster: { question: request.question, page, pages, detailed },
    };
  }
  const limit = Math.max(1, Math.min(50, Number(count ?? (code ? 50 : 12))));
  const list = (fn) =>
    students
      .slice(0, limit)
      .map((r) => label(r) + ' · ' + fn(r))
      .join('\n') +
    (n > limit
      ? '\nShowing ' + limit + ' of ' + n + '. Narrow by class or admission ID.'
      : '');
  if (
    !financial &&
    /teachers?|teaches|teaching|instructor|classroom|room/.test(q)
  ) {
    const names = unique(students.map((r) => r.teacher));
    return result(
      names.length +
        (names.length === 1 ? ' class teacher' : ' class teachers') +
        scope +
        '\n' +
        names
          .map(
            (t) =>
              t +
              ' · ' +
              unique(
                students
                  .filter((r) => r.teacher === t)
                  .map((r) => r.class + ' (room ' + r.room + ')'),
              ).join(', '),
          )
          .join('\n'),
      'Teaching assignments',
    );
  }
  if (financial) {
    const period = month
      ? ' · ' + month.toUpperCase() + ' 2026'
      : ' · Jul–Dec 2026';
    if (
      debt &&
      !ranked &&
      !/\b(list|which|who|names)\b/.test(q) &&
      /\b(total|amount|how much|sum|how many|count)\b/.test(q)
    ) {
      return result(
        'Outstanding fees: ' +
          money(sum(students, due)) +
          '\n' +
          n.toLocaleString('en-US') +
          ' students with unpaid fees' +
          scope +
          period,
        'Fee ledger',
      );
    }
    students.sort(
      (a, b) =>
        (lowest ? 1 : -1) * (due(a) - due(b)) ||
        a.adm_num.localeCompare(b.adm_num),
    );
    if (debt && ranked) {
      const title = lowest
        ? 'Lowest unpaid balances'
        : 'Highest unpaid balances';
      if (detailed) {
        const selected = students.slice(0, limit);
        const profiles = selected.map((r, i) =>
          profile(r, q, true, i + 1 + '. ' + label(r) + ' · ' + money(due(r))),
        );
        return {
          answer: [title + scope + period, ...profiles].join('\n'),
          sources: sources(selected, selected.length),
        };
      }
      return result(
        title + scope + period + '\n' + list((r) => money(due(r))),
        'Fee ledger',
      );
    }
    const title =
      (settled
        ? n + ' students paid in full'
        : debt
          ? n + ' students with unpaid fees'
          : 'Fee summary for ' + n + ' students') +
      scope +
      period;
    const summary =
      '\nBilled ' +
      money(sum(students, (r) => total(r, 'fee'))) +
      ' · Collected ' +
      money(sum(students, (r) => total(r, 'paid'))) +
      ' · Outstanding ' +
      money(sum(students, due));
    if ((debt || settled) && !count && !/\b(how many|count)\b/.test(q))
      return pagedList(
        title,
        'Fee ledger',
        (r) =>
          settled
            ? 'Paid ' + money(total(r, 'paid')) + ' · Balance PKR 0'
            : money(due(r)),
        summary,
      );
    return result(
      title +
        summary +
        (debt || /list|who|which/.test(q)
          ? '\n' +
            list((r) =>
              settled ? 'Paid ' + money(total(r, 'paid')) : money(due(r)),
            )
          : ''),
      'Fee ledger',
    );
  }
  if (academics) {
    students.sort(
      (a, b) =>
        (/lowest|low attendance/.test(q) ? 1 : -1) * (value(a) - value(b)),
    );
    return result(
      'Average ' +
        (subject || (metric === 'present' ? 'attendance' : 'score')) +
        scope +
        ' · ' +
        (sum(students, value) / n).toFixed(1) +
        '% across ' +
        n +
        ' students.\n' +
        list((r) => value(r) + '%'),
      'Academic records',
    );
  }
  if (roster)
    return pagedList(
      (allStatuses
        ? 'All students'
        : n + ' ' + (status || 'Active').toLowerCase() + ' students') + scope,
      'Student register',
      (r) => r.status,
    );
  if (/\b(classes|sections)\b/.test(q) && !code)
    return result(
      unique(students.map((s) => s.class)).length +
        ' active sections across ' +
        unique(students.map((s) => s.grade)).length +
        ' grades.',
      'Class register',
    );
  return result(
    n +
      ' ' +
      (status || 'active').toLowerCase() +
      ' students' +
      scope +
      '.' +
      (/list|roster|who|which|struck|alumni|discount|scholarship/.test(q)
        ? '\n' +
          list((r) =>
            r.discount ? 'Discount ' + r.discount * 100 + '%' : r.status,
          )
        : ''),
    'Student register',
  );
}
