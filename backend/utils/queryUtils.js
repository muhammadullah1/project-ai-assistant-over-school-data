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
  'student',
  'students',
  'record',
  'records'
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
