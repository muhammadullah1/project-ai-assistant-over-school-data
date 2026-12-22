import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const names = JSON.parse(
  fs.readFileSync(new URL('./names.json', import.meta.url)),
);
const grades = [
  'Play',
  'Nursery',
  'KG',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
];
const tuition = [
  1500, 1800, 2000, 2200, 2400, 2600, 2800, 3000, 3500, 3800, 4000, 4500, 5000,
];
const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const documents = [];
let seed = 20261205;
function random(max) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * max);
}
const pick = (list) => list[random(list.length)];
const firstNames = [...names.maleFirst, ...names.femaleFirst].filter(
  (x) => !/(ahmad|mahnoor)/i.test(x),
);
const special = {
  0: 'Ahmad Khan',
  1: 'Ahmad Ali',
  2: 'Mahnoor Shah',
  3: 'Sara Khan',
};
for (let i = 0; i < 5200; i++) {
  const group = Math.floor(i / 50),
    level = Math.floor(group / 8);
  const section = (level === 11 ? 'ABCDEFGS' : 'ABCDEFGH')[group % 8];
  const code = grades[level] + section;
  const adm = 'AZ' + String(i + 1).padStart(5, '0');
  const name = special[i] || pick(firstNames) + ' ' + pick(names.surnames);
  const status =
    i % 50 === 49 ? 'Alumni' : i % 50 === 48 ? 'Struck off' : 'Active';
  const teacher = names.teachers[group % names.teachers.length];
  const subjects =
    level > 10
      ? ['English', 'Mathematics', 'Physics', 'Chemistry', 'Biology']
      : ['English', 'Mathematics', 'Urdu', 'Science'];
  const discount = i % 13 === 0 ? 0.25 : 0;
  const fee = tuition[level] * (1 - discount);
  const ledger = months.map((month, k) => {
    const unpaid =
      status === 'Active' &&
      (i === 2 || i % 5 === 0 || random(9) === 0) &&
      k >= 4;
    const paid = unpaid ? (k === 4 ? Math.floor(fee / 2) : 0) : fee;
    return {
      month,
      fee,
      paid,
      receipt: paid
        ? 'RC' + adm.slice(2) + String(k + 7).padStart(2, '0')
        : null,
    };
  });
  const balance = ledger.reduce((s, f) => s + f.fee - f.paid, 0);
  const present = 65 + random(36);
  const marks = Object.fromEntries(subjects.map((s) => [s, 35 + random(66)]));
  const score = Math.round(
    Object.values(marks).reduce((a, b) => a + b, 0) / subjects.length,
  );
  const metadata = {
    dataset: 'az26',
    doc_type:
      status === 'Active'
        ? 'student_current'
        : status === 'Alumni'
          ? 'student_alumni'
          : 'student_struck_off',
    name,
    adm_num: adm,
    class: code,
    grade: grades[level],
    status,
    teacher,
    room: group + 101,
    guardian: pick(names.maleFirst) + ' ' + pick(names.surnames),
    area: pick([
      'Hayatabad',
      'Gulbahar',
      'Saddar',
      'Tehkal',
      'University Town',
    ]),
    ledger,
    balance,
    discount,
    marks,
    score,
    present,
  };
  const text = `${name} ${adm}, class ${code}, ${status}. Attendance ${present}%, marks ${score}%. Fees due PKR ${balance}.`;
  documents.push({ id: 'az26_' + adm, text, metadata });
}
const handbook = JSON.parse(
  fs.readFileSync(new URL('./handbook.json', import.meta.url)),
);
for (const [key, title, body] of handbook)
  documents.push({
    id: 'az26_handbook_' + key,
    text: title + '. ' + body,
    metadata: { dataset: 'az26', doc_type: 'handbook', title },
  });
const dir = new URL('../../data/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
const path = fileURLToPath(new URL('az26.json', dir));
fs.writeFileSync(path, JSON.stringify({ documents }) + '\n');
console.log(documents.length, path);
