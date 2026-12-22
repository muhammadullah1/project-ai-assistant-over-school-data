export const ignore = new Set(
  'a an the these those that whose ones kind having sum what which who when where how many does do did is was are have has had in of and with for on at to from by me tell give get show find look up about please can you i want need my our this their his her all any there school campus student students record records details detail info information profile profiles admission number id name names adm data search list fees fee payment payments history finance financial summary overview statistics tuition bills billed collected collection collections paid paying unpaid receipt receipts defaulter defaulters still pkr rs rupees money how much has been made roster enrolled include including contact paid missing account accounts total outstanding remaining balance balances owes owe owing dues due pending amount revenue total class classes sections section grade current active alumni former struck off inactive status room classroom teacher teachers teaches teaching assigned homeroom instructor guardian parents parent father mother scholarship scholarships discount attendance present absent days results report card marks exam exams average score scores subjects subject performance maximum minimum largest smallest biggest most least full complete detailed highest best top lowest performers low high count less than more above below under over percent percentage enrolled enrollment having currently fully no provide everyone whose belong belongs first last result reports defaulters arrears breakdown paid pays tuition pending see still marksheet gradebook progress percentage much till date owe owes'.split(
    ' ',
  ),
);

export function parseQuestion(question) {
  const q = question
    .toLowerCase()
    .replace(/^(may|can|could|would) (i|you) /, '')
    .replace(
      /\bwhat time (does )?(the )?school (start|end|close)\b/g,
      'school hours',
    )
    .replace(
      /\b(?:(?:have|has|did|do|does) not|(?:haven|hasn|didn|don|doesn)['’]?t|not) (?:yet )?(?:paid|pay|cleared)\b/g,
      'unpaid',
    )
    .replace(
      /\b(?:cleared|settled) (?=(?:(?:all|their|the) )*(?:fees?|dues?|balances?)\b)/g,
      'paid ',
    )
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(
      /\b(?:class|grade)\s+(nine|ten)\b/g,
      (_, n) => 'class ' + (n === 'nine' ? '9' : '10'),
    )
    .replace(
      /\b(?:fee defaulters|students who haven.t paid|students who have not paid|students who still owe|students with pending fees)\b/g,
      'defaulters',
    )
    .replace(/[’']s\b/g, '')
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();
  if (
    /\b(policy|policies|deadline|handbook|borrow|library|school hours|school start|school end|open|closing|bus|pickup|transport|admission documents|apply for|medical note|eligibility|grading|when (are|is) (the )?(tuition|fees)|attendance required|minimum attendance)\b/.test(
      q,
    )
  )
    return { handbook: true };
  const id = q.match(/\b(az|demo)\s*(\d+)\b/);
  const receipt = q.match(/\brc\s*(\d+)\b/);
  if (/\b(?:class|grade)\s+(?:0|1[1-9]|[2-9]\d)\w*\b/.test(q))
    return {
      answer: 'That class is outside the demo grades (Play through 10).',
      sources: [],
    };
  if (
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|202[0-57-9])\b/.test(
      q,
    )
  )
    return {
      answer: 'The demo ledger covers July through December 2026 only.',
      sources: [],
    };
  const section =
    q.match(
      /\b(?:class|grade|section)\s*(play|nursery|kg|10|[1-9])\s*(?:section\s*)?([a-z])?\b/,
    ) || q.match(/\b(10|[1-9])([a-z])\b/);
  const code = section ? (section[1] + (section[2] || '')).toUpperCase() : '';
  const adm = id ? id[1].toUpperCase() + id[2] : null;
  const paidId = receipt ? 'RC' + receipt[1] : null;
  const subject = q.match(
    /\b(english|mathematics|math|physics|chemistry|biology|urdu|science)\b/,
  )?.[1];
  const month = q.match(
    /\b(jul|aug|sep|oct|nov|dec)(?:y|ust|tember|tober|ember)?\b/,
  )?.[1];
  const detailed =
    /\b(details?|profiles?|information|info|detailed|full records?|complete records?)\b/.test(
      q,
    );
  const lowest = /\b(lowest|low|minimum|smallest|least)\b/.test(q);
  const ranked =
    lowest || /\b(high|highest|maximum|largest|top|biggest|most)\b/.test(q);
  const count =
    q.match(
      /\b(?:top|first|highest|lowest|maximum|minimum|largest|smallest) (\d+)\b/,
    )?.[1] ?? (ranked ? q.match(/\b(\d+) students?\b/)?.[1] : undefined);
  const remaining = q
    .replace(section?.[0] || '', ' ')
    .replace(id?.[0] || '', ' ')
    .replace(receipt?.[0] || '', ' ');
  const tokens = remaining
    .split(' ')
    .filter(
      (w) =>
        w &&
        !ignore.has(w) &&
        w !== subject &&
        !(month && w.startsWith(month)) &&
        !/^\d+%?$/.test(w),
    );
  const name = tokens.join(' ');
  const exact = !!(adm || paidId || name);
  const financial =
    /\b(fees?|payments?|owed?|owes|tuition|finance|financial|balances?|dues?|defaulters?|arrears|pending|paid|unpaid|receipts?|collection|collections|revenue|outstanding|billed)\b/.test(
      q,
    );
  const settled =
    !/\b(unpaid|pending|defaulters?|arrears)\b/.test(q) &&
    /\b(?:fully paid|paid in full|no balance|paid (?:(?:all|their|the|his|her|school|tuition) )*(?:dues?|fees?|balances?)|students? (?:who )?(?:(?:have|has) )?paid)\b/.test(
      q,
    ) &&
    !/\b(?:how much|total (?:amount )?paid|amount paid)\b/.test(q);
  const debt =
    !settled &&
    !/no balance|collected|collection|billed|revenue/.test(q) &&
    /defaulter|pending|arrears|outstanding|balance|dues?|unpaid|owes?/.test(q);
  const status = /struck off|inactive/.test(q)
    ? 'Struck off'
    : /\b(alumni|former)\b/.test(q)
      ? 'Alumni'
      : /\b(active|current|enrolled)\b/.test(q)
        ? 'Active'
        : null;
  const lookup = adm || paidId || name || code;
  return {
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
  };
}

// Resolve short follow-ups only against the preceding roster in this conversation.
export function rosterRequest(question, previous) {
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
