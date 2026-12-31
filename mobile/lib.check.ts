// 실행: npm run check
import assert from 'node:assert';
import { dday, endDateOf, inviteText, isEasyPin, newTrip, parseInvite, phoneId, phoneLabel, settle, summaryText } from './lib.ts';

const t = newTrip('trip_934ojkw', { title: '제주', destination: '', startDate: '2027-02-27', days: 3, theme: 'ocean', me: '나', friends: '민지, 현우' });
assert.equal(t.members.length, 3);
assert.equal(t.endDate, '2027-03-01');
assert.equal(endDateOf('', 3), '');
assert.equal(parseInvite(inviteText(t)), 'trip_934ojkw');
assert.equal(parseInvite('https://x.io/?trip=trip_1cded04f-8d87-4dbd-a9ce-6ad630aafcd5&a=1'), 'trip_1cded04f-8d87-4dbd-a9ce-6ad630aafcd5');
assert.equal(parseInvite('안녕'), null);
assert.equal(dday('2027-02-27', new Date(2027, 1, 26, 23)), 'D-1');
assert.equal(dday('2027-02-27', new Date(2027, 1, 27, 9)), 'D-Day');

for (const x of ['010-1234-5678', '01012345678', '+82 10 1234 5678', '+82 010-1234-5678']) assert.equal(phoneId(x), '01012345678@phone.invalid');
for (const x of ['', '1234', '02-123-4567', '010-1234-56789']) assert.equal(phoneId(x), null);
assert.equal(phoneLabel('01012345678@phone.invalid'), '010-1234-5678');
assert.deepEqual(['000000', '123456', '987654', '135790'].map(isEasyPin), [true, true, true, false]);

const [a, b, c] = t.members.map((m) => m.id);
const e = { id: 'e', title: '', category: '식사', date: '' };
t.expenses = [
  { ...e, amount: 90000, paidBy: a, splitBetween: [a, b, c] },
  { ...e, amount: 30000, paidBy: b, splitBetween: [b, c] },
  { ...e, amount: 5000, paidBy: a, splitBetween: ['나간사람'] },
];
assert.deepEqual(settle(t), [{ from: c, to: a, amount: 45000 }, { from: b, to: a, amount: 15000 }]);
t.itinerary = [{ id: 'i', day: 2, time: '09:00', title: '성산', category: '관광', location: '', memo: '', estimatedCost: 0, sourceIdeaId: null }];
assert.match(summaryText(t), /\[Day 2\]\n- 09:00 성산/);
console.log('ok');
