import { parseQuestion, rosterRequest } from './recordQuery.js';

// Model output selects a read operation. Only the records service talks to Postgres.
const actions = {
  unpaid: 'list students with pending dues',
  paid: 'list students paid in full',
  highest_debt: 'highest dues students',
  lowest_debt: 'lowest dues students',
  total_due: 'total outstanding dues',
  revenue: 'total fee collection',
  roster: 'list students',
  count: 'how many students',
  attendance: 'attendance',
  results: 'marks',
  teacher: 'who teaches',
  profile: 'details of',
  fee_history: 'fee history of',
  scholarships: 'list scholarships',
  overview: 'school overview',
};
const schema = {
  type: 'object',
  properties: {
    action: { type: 'string', enum: [...Object.keys(actions), 'clarify'] },
    followUp: { type: 'boolean' },
    student: { type: 'string' },
    details: { type: 'boolean' },
    limit: { type: 'integer', minimum: 0, maximum: 50 },
  },
  required: ['action', 'followUp', 'student', 'details', 'limit'],
  additionalProperties: false,
};
const system = `You are a multilingual school query classifier. Return JSON, one action per request.
Choose the most relevant action by meaning even if the wording is informal or transcribed incorrectly.
unpaid = list anyone with bills left to pay
paid = list people fully settled
highest_debt = rank pupils by largest outstanding amounts
lowest_debt = smallest remaining dues
total_due = sum of unpaid balances
revenue = amount collected
roster = student list
count = how many pupils, enrollment size
attendance = presence or absences
results = exam rankings and marks
teacher = teaching assignments
profile = one person's details, grades, report card or family
fee_history = one person's payments or balance
scholarships = tuition discounts
overview = overall school statistics
clarify = unrelated, impossible, or requests to change data
student is empty except for profile and fee_history. Copy a person's name exactly. Classes are handled separately. limit is zero unless a number of results is requested. followUp is true only if the prior query is needed. details means show full profiles.`;
const examples = [
  ['Who is in arrears from 7B?', 'unpaid'],
  [
    'What about 8A?',
    'unpaid',
    '',
    0,
    'list students with pending dues in class 7B',
  ],
  ['Which five kids owe the most money?', 'highest_debt', '', 5],
  ['How many children do we have enrolled?', 'count'],
  ['Show the grades of John Doe', 'profile', 'John Doe'],
  [
    'What has he paid so far?',
    'fee_history',
    'John Doe',
    0,
    'details of John Doe',
  ],
  ['Who has cleared everything?', 'paid'],
  ['Is the weather nice?', 'clarify'],
].flatMap(([question, action, student = '', limit = 0, previous]) => [
  { role: 'user', content: JSON.stringify({ previous, question }) },
  {
    role: 'assistant',
    content: JSON.stringify({
      action,
      followUp: Boolean(previous),
      student,
      details: false,
      limit,
    }),
  },
]);
const clarification = {
  answer:
    'Could you specify the student, class or measure? For example, “highest unpaid balances in 10F” or “attendance in 9S”.',
  sources: [],
};

export function compileIntent(plan, question, previous = '') {
  if (
    !plan ||
    !Object.hasOwn(actions, plan.action) ||
    typeof plan.student !== 'string'
  )
    return clarification;
  const now = parseQuestion(question);
  const referring =
    /\b(he|she|him|her|his|they|their|them|same|instead)\b/i.test(question);
  const prior =
    (plan.followUp || referring) && previous ? parseQuestion(previous) : {};
  const code = now.code || prior.code;
  const month = now.month || prior.month;
  const person =
    (code && plan.student.trim().toUpperCase() === code
      ? ''
      : plan.student.trim()) ||
    (['profile', 'fee_history'].includes(plan.action)
      ? prior.adm || prior.name || ''
      : '');
  const action = plan.action;
  if (
    person &&
    (!/^[a-z0-9 ]{2,60}$/i.test(person) ||
      (!(' ' + (now.q || '') + ' ').includes(
        ' ' + person.toLowerCase() + ' ',
      ) &&
        person.toLowerCase() !== prior.name &&
        person !== prior.adm))
  )
    return clarification;
  const named = ['profile', 'fee_history'].includes(action);
  if (
    (named && !person) ||
    (person && !named) ||
    (now.adm && person.toUpperCase() !== now.adm)
  )
    return clarification;
  if ((now.debt && action === 'paid') || (now.settled && action === 'unpaid'))
    return clarification;
  const words = [actions[action]];
  if (person) words.push(person);
  if (code) words.push('in class', code);
  if (month) words.push(month);
  if (now.status || prior.status) words.push(now.status || prior.status);
  if (action === 'results' && (now.subject || prior.subject))
    words.push(now.subject || prior.subject);
  const threshold =
    now.q?.match(/\b(below|under|less than|above|over|more than) (\d+)\b/) ||
    prior.q?.match(/\b(below|under|less than|above|over|more than) (\d+)\b/);
  if (threshold) words.push(threshold[0]);
  const limit = Number(now.count || plan.limit || prior.count);
  if (now.subject && !['results', 'profile'].includes(action))
    return clarification;
  if (
    now.financial &&
    ['roster', 'count', 'attendance', 'teacher', 'results'].includes(action)
  )
    return clarification;
  if (action === 'overview' && (code || month || person)) return clarification;
  if (
    limit &&
    ['highest_debt', 'lowest_debt', 'attendance', 'results'].includes(action)
  ) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 50)
      return clarification;
    words.unshift('top', limit);
  }
  if (
    (plan.details || now.detailed || prior.detailed) &&
    ['highest_debt', 'lowest_debt', 'roster', 'paid', 'unpaid'].includes(action)
  )
    words.push('full details');
  if (action === 'roster' && /\ball\b/.test(now.q)) words.unshift('all');
  const query = words.join(' ');
  const check = parseQuestion(query);
  if (
    person
      ? (check.adm || check.name || '').toLowerCase() !== person.toLowerCase()
      : check.name
  )
    return clarification;
  if (query.length > 500 || check.handbook || check.answer)
    return clarification;
  return { query };
}

export async function interpret(question, previous, updates, roster) {
  const parsed = parseQuestion(question);
  if (
    process.env.SCHOOL_AI === 'off' ||
    parsed.handbook ||
    parsed.answer ||
    parsed.paidId ||
    parsed.adm
  )
    return;
  // Direct register commands and navigation stay fast and deterministic.
  const page = rosterRequest(question, roster);
  if (
    (!page && !previous) ||
    (page && page.question !== question) ||
    /^(help|hi|hello)$/i.test(question)
  )
    return;
  if (
    !parsed.name &&
    (!previous ||
      /\b(?:students?|dues?|balances?|paid|unpaid|count|classes|attendance|teachers?|defaulters?|collection|marks)\b/i.test(
        question,
      )) &&
    (parsed.financial ||
      parsed.code ||
      parsed.subject ||
      parsed.status ||
      /\b(student|students|classes|attendance|overview)\b/.test(parsed.q))
  )
    return;
  if (
    parsed.name &&
    parsed.name.split(' ').length <= 2 &&
    ((!previous && /^(?:[a-z]+ ){0,1}[a-z]+$/i.test(question)) ||
      /^(?:details of|adm |fee history of|profile of)/i.test(question))
  )
    return;
  updates?.status('Interpreting your question locally');
  const timeout = AbortSignal.timeout(40000);
  try {
    const response = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: updates?.signal
        ? AbortSignal.any([updates.signal, timeout])
        : timeout,
      body: JSON.stringify({
        model: 'qwen2.5:3b',
        stream: false,
        format: schema,
        options: { temperature: 0, num_ctx: 2048, num_predict: 128 },
        messages: [
          { role: 'system', content: system },
          ...examples,
          { role: 'user', content: JSON.stringify({ previous, question }) },
        ],
      }),
    });
    if (!response.ok) throw Error('Ollama HTTP ' + response.status);
    const plan = JSON.parse((await response.json()).message.content);
    return compileIntent(plan, question, previous);
  } catch (error) {
    updates?.signal.throwIfAborted();
    console.warn('Local model unavailable, using record parser:', error.name);
    return null;
  }
}
