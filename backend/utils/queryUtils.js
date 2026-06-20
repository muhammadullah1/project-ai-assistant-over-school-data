const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'i',
  'me',
  'my',
  'we',
  'you',
  'need',
  'want',
  'give',
  'get',
  'show',
  'tell',
  'about',
  'info',
  'information',
  'details',
  'please',
  'who',
  'what',
  'which',
  'where',
  'when',
  'how',
  'is',
  'are',
  'was',
  'were',
  'of',
  'for',
  'in',
  'on',
  'at',
  'to',
  'from',
  'with',
  'and',
  'or',
  'record',
  'records',
  'list',
  'fee',
  'history',
  'payment',
  'remaining',
  'have',
  'students',
  'student'
]);

export function cleanSearchQuery(question) {
  return question
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
    .join(' ')
    .trim();
}

export function nameSearchPattern(question) {
  const cleaned = cleanSearchQuery(question);
  if (!cleaned) {
    return null;
  }

  return `%${cleaned.replace(/\s+/g, '%')}%`;
}

export function isStatsQuery(question) {
  return /\b(how many|number of|count|total|statistics|overview|summary|percentage|percent|average|revenue)\b/i.test(
    question
  );
}

export function extractPersonName(question) {
  const fromPhrase = extractStudentName(question);
  if (fromPhrase) {
    return fromPhrase.toLowerCase();
  }

  const cleaned = cleanSearchQuery(question);
  if (!cleaned || cleaned.split(/\s+/).length < 2) {
    return null;
  }

  if (isStatsQuery(question)) {
    return null;
  }

  return cleaned;
}

export function extractStudentName(question) {
  const patterns = [
    /(?:fee history|payment history|history of|info about|information about|details for|details about|show|about|for)\s+([a-z][a-z\s'-]+)$/i,
    /(?:records for|student)\s+([a-z][a-z\s'-]+)$/i
  ];

  for (const pattern of patterns) {
    const match = question.trim().match(pattern);
    if (match?.[1]) {
      return match[1].trim().replace(/[?.!]+$/, '');
    }
  }

  const cleaned = cleanSearchQuery(question);
  const words = cleaned.split(/\s+/).filter(Boolean);

  if (words.length === 1 && words[0].length > 2) {
    return words[0];
  }

  if (words.length >= 2 && words.length <= 4 && !isStatsQuery(question)) {
    return words.join(' ');
  }

  return null;
}

export function extractClassCode(question) {
  const match = question.match(/\bclass\s*([0-9]{1,2}[a-zA-Z]{0,2}(?:\/[a-zA-Z])?)\b/i);
  return match?.[1]?.toUpperCase() || null;
}

export function detectIntent(question) {
  const lower = question.toLowerCase();

  if (isStatsQuery(question)) {
    return 'stats';
  }

  if (/struck\s*off|struck-off/i.test(lower)) {
    return 'struck_off';
  }

  if (/defaulter|defaulting/i.test(lower)) {
    return 'defaulters';
  }

  if (/balance|outstanding|remaining|due|unpaid/i.test(lower)) {
    return 'balance';
  }

  if (/fee history|payment history|payment record|months paid/i.test(lower)) {
    return 'fee_history';
  }

  if (extractStudentName(question)) {
    return 'student_lookup';
  }

  return 'general';
}
