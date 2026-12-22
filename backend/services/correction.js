import { ignore } from './recordQuery.js';
// Bounded school vocabulary. Do not turn arbitrary names or identifiers into commands.
const vocabulary =
  'student students teacher teachers attendance receipt receipts amount balance balances remaining payment payments history defaulter defaulters outstanding collected collection dues fees finance financial tuition scholarship scholarships classroom classes class section admission grade guardian marks exam exams maximum minimum complete detailed highest high lowest total average above below active alumni inactive profile results summary records details list show count unpaid pending'.split(
    ' ',
  );
const known = new Set(vocabulary);
const finance =
  /\b(?:dues?|fees?|balances?|unpaid|outstanding|payments?|defaulters?|arrears|amount|owed|owe)\b/i;
const context =
  /\b(?:total|amount|high|highest|low|lowest|average|students?|teachers?|list|class|grade|how many|how much|which|who|what|show|give|attendance|school|marks|count|in|below|above|top)\b/i;

// Optimal string alignment counts an adjacent swap as one edit.
export function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  let before;
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        previous[j] + 1,
        row[j - 1] + 1,
        previous[j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = previous;
    previous = row;
  }
  return previous[b.length];
}

function nearest(word) {
  const limit = word.length >= 8 ? 2 : 1;
  let best = limit + 1,
    match;
  for (const term of vocabulary) {
    if (Math.abs(term.length - word.length) > limit) continue;
    const edits = distance(word, term);
    if (edits < best) {
      best = edits;
      match = term;
    } else if (edits === best) match = undefined;
  }
  return match;
}

export function correctQuestion(input) {
  let question = input.trim();
  if (!finance.test(question) && !context.test(question)) return question;
  if (/\b(?:students?|pupils?|class|fees?)\b/i.test(question)) {
    question = question
      .replace(
        /\b(high(?:est)?|low(?:est)?|maximum|minimum|pending|unpaid|outstanding|remaining|fee)[\s,.:;-]+(?:deals?|dews?|doos|duse|dudes?)\b/gi,
        '$1 dues',
      )
      .replace(
        /\btop[\s,]+(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi,
        (_, word) =>
          'top ' +
          'zero one two three four five six seven eight nine ten'
            .split(' ')
            .indexOf(word.toLowerCase()),
      );
    if (finance.test(question)) {
      question = question
        .replace(
          /^(?:(?:can|could|would) you )?(?:(?:give|show|tell) me )?(?:(?:this|that|the|some) )?stuff[\s,.:;-]+(?=top\b|list\b|students?\b)/i,
          '',
        )
        .replace(
          /\b(top \d+) students? (?:which|who|that) (?:is|are|have|has) (?:the )?(high|highest|low|lowest|maximum|minimum) dues\b/i,
          '$1 students with $2 dues',
        );
    }
  }
  question = question
    .replace(
      /\b(?:p[a-z]{2,4}|apid)\b(?=\s+(?:(?:all|their|the|his|her|school|in|full)\s+)*(?:fees?|dues?|balances?|full)\b)/gi,
      (word) => {
        const token = word.toLowerCase();
        return token === 'payed' || distance(token, 'paid') === 1
          ? 'paid'
          : word;
      },
    )
    .replace(
      /\b(?:whos|who['’]s|whose)(?=\s+(?:has\s+|have\s+|not\s+)?(?:paid|pay|cleared)\b)/gi,
      'who',
    );
  question = question
    .replace(/\b(?:stood\s+(?:and|end|ends|ent)|stud\s+ents?)\b/gi, 'students')
    .replace(
      /\b(?:the )?list of (?:those |these )?students (?:which|who|that) (?:is|are|have|has|having) (?:the )?(high|highest|low|lowest) (?:dues?|dews?)\b/gi,
      'students with $1 dues',
    )
    .replace(
      /\b(high(?:est)?|outstanding|unpaid|total|pending|remaining|fee)\s+(?:dew[s]?|doos|duse|dudes|dues?)\b/gi,
      '$1 dues',
    )
    .replace(
      /\b(?:class|grade)\s+(nine|ten|9|10)\s+(ess|eff|bee|ay|see|dee)\b/gi,
      (_, grade, letter) =>
        'class ' +
        ({ nine: 9, ten: 10 }[grade.toLowerCase()] || grade) +
        { ess: 'S', eff: 'F', bee: 'B', ay: 'A', see: 'C', dee: 'D' }[
          letter.toLowerCase()
        ],
    );
  const financial = finance.test(question);
  return question.replace(/\b[a-z]{4,16}\b/gi, (word, index) => {
    const token = word.toLowerCase();
    if (
      known.has(token) ||
      ignore.has(token) ||
      [
        'than',
        'time',
        'rate',
        'pass',
        'month',
        'annual',
        'math',
        'maths',
        'english',
        'science',
        'lower',
        'debt',
      ].includes(token)
    )
      return word;
    const left = question.slice(0, index);
    const right = question.slice(index + word.length);
    if (
      /\b(?:name|named|student|guardian|teacher|about|profile of|history of|details of)\s*$/i.test(
        left,
      ) &&
      !/^\s+(?:list|fees?|dues?|balance|attendance|marks)\b/i.test(right)
    )
      return word;
    if (financial && /^(hight|hihg|higest|heigh|higher)$/.test(token))
      return token === 'higest' ? 'highest' : 'high';
    if (
      /\b(?:of|for|about)\s*$/i.test(left) &&
      !right.trim() &&
      !/list of|total of/i.test(left)
    )
      return word;
    const guess = nearest(token);
    if (
      !guess ||
      (!financial &&
        ['high', 'highest', 'lowest', 'amount'].includes(guess) &&
        !/marks|scores?|attendance/i.test(question))
    )
      return word;
    return guess;
  });
}
