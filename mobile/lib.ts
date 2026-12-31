// 화면·네트워크와 무관한 순수 로직. 데이터 형식은 웹(../index.html)과 같다.
export type Member = { id: string; name: string; color: string; emoji: string };
export type Message = {
  id: string; memberId: string; tag: string; text: string; time: string;
  reactions?: Record<string, string[]>; promotedIdeaId: string | null;
};
export type Poll = { id: string; question: string; createdBy: string; options: { id: string; text: string; votes?: string[] }[] };
export type Idea = {
  id: string; title: string; category: string; memo: string; estimatedCost: number; proposedBy: string;
  votes?: string[]; scheduledDay: number | null; scheduledItemId: string | null;
};
export type Item = {
  id: string; day: number; time: string; title: string; category: string; location: string; memo: string;
  estimatedCost: number; sourceIdeaId: string | null;
};
export type Expense = { id: string; title: string; amount: number; category: string; paidBy: string; splitBetween: string[]; date: string };
export type Check = { id: string; text: string; type: 'shared' | 'personal'; assigneeId: string | null; done: boolean };
export type Trip = {
  id: string; title: string; destination: string; startDate: string; endDate: string; days: number; theme: string;
  createdAt: string; updatedAt: number; members: Member[];
  discussions: Message[]; polls: Poll[]; ideas: Idea[]; itinerary: Item[]; expenses: Expense[]; checklist: Check[];
};

export const CATEGORIES: Record<string, string> = {
  식사: '#F97316', 카페: '#D97706', 관광: '#0EA5E9', 숙소: '#6366F1', 이동: '#64748B', 액티비티: '#10B981', 기타: '#A855F7',
};
export const TAGS = ['숙소', '맛집', '액티비티', '이동', '기타'];
export const TAG_TO_CATEGORY: Record<string, string> = { 숙소: '숙소', 맛집: '식사', 액티비티: '액티비티', 이동: '이동', 기타: '관광' };
export const THEMES: Record<string, { name: string; color: string }> = {
  ocean: { name: '오션', color: '#2563EB' }, sunset: { name: '선셋', color: '#E11D48' }, forest: { name: '포레스트', color: '#047857' },
  city: { name: '시티', color: '#6D28D9' }, night: { name: '미드나잇', color: '#1E293B' },
};
export const themeOptions = Object.entries(THEMES).map(([value, t]) => ({ value, label: t.name }));
export const clampDays = (v?: string) => Math.max(1, Math.min(14, Number(v) || 3));
const COLORS = ['#3B82F6', '#10B981', '#F43F5E', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4'];
const EMOJIS = ['🦊', '🐻', '🐰', '🐶', '🐱', '🐼', '🐯', '🦁'];

export const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
export const won = (n: number) => `${(Number(n) || 0).toLocaleString('ko-KR')}원`;
export const toggle = (list: string[] = [], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const makeMember = (name: string, index: number): Member => ({
  id: uid('m'), name, color: COLORS[index % COLORS.length], emoji: EMOJIS[index % EMOJIS.length],
});
export const memberOf = (trip: Trip, id: string): Member =>
  trip.members.find((m) => m.id === id) ?? { id: 'unknown', name: '알 수 없음', color: '#94A3B8', emoji: '🙂' };
export const byTime = (a: Item, b: Item) => (a.time || '').localeCompare(b.time || '');

const pad = (n: number) => String(n).padStart(2, '0');
export const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toTimeStr = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function endDateOf(startDate: string, days: number) {
  if (!startDate) return '';
  const d = new Date(`${startDate}T00:00:00`);
  d.setDate(d.getDate() + days - 1);
  return toDateStr(d);
}
export function dday(startDate: string, now = new Date()) {
  if (!startDate) return '계획 중';
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(`${startDate}T00:00:00`).getTime() - today.getTime()) / 86400000);
  if (Number.isNaN(diff)) return '계획 중';
  return diff === 0 ? 'D-Day' : diff > 0 ? `D-${diff}` : `D+${-diff}`;
}
export const period = (t: Trip) => `${t.startDate ? `${t.startDate} ~ ${t.endDate}` : '날짜 미정'} (${t.days - 1}박 ${t.days}일)`;

/** 문자 인증(유료) 없이 번호를 아이디로 쓴다. Firebase에는 이메일 모양으로 저장하되 .invalid는 실제로 없는 주소라 메일이 가지 않는다. 웹과 같은 규칙. */
export function phoneId(text: string) {
  const digits = text.replace(/\D/g, '').replace(/^82(?=0?1)0?/, '0');
  return /^01[016789]\d{7,8}$/.test(digits) ? `${digits}@phone.invalid` : null;
}
export const phoneLabel = (id: string) => id.split('@')[0].replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
export const isEasyPin = (pin: string) => /^(\d)\1{5}$/.test(pin) || '0123456789 9876543210'.includes(pin);

const BAD_LOGIN = '번호나 숫자 6자리가 맞지 않아요. 처음이면 [처음 가입]을 골라 주세요.';
const AUTH_ERRORS: Record<string, string> = {
  'auth/email-already-in-use': '이미 가입된 번호예요. [로그인]을 골라 주세요.',
  'auth/invalid-credential': BAD_LOGIN,
  'auth/wrong-password': BAD_LOGIN,
  'auth/user-not-found': BAD_LOGIN,
  'auth/too-many-requests': '시도가 너무 많았어요. 잠시 뒤 다시 해 주세요.',
  'auth/network-request-failed': '인터넷 연결을 확인하고 다시 시도해 주세요.',
};
export const authMessage = (code?: string) => AUTH_ERRORS[code ?? ''] ?? '처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.';

/** 받은 메시지를 통째로 붙여넣어도 초대 코드만 뽑는다. */
export const parseInvite = (text: string) => text.match(/trip_[A-Za-z0-9-]+/)?.[0] ?? null;
const WEB_URL = 'https://jseongeon.github.io/travel-planner/';
export const inviteText = (t: Trip) =>
  `[같이갈래?] '${t.title}' 여행에 초대할게!\n앱에서 [초대 코드로 참여]를 누르고 이 메시지를 붙여넣어 줘.\n\n초대 코드: ${t.id}\n앱이 없으면: ${WEB_URL}?trip=${t.id}`;

export function summaryText(t: Trip) {
  const lines = [`${t.title} (${t.destination})`, period(t), `참여: ${t.members.map((m) => m.name).join(', ')}`];
  for (let d = 1; d <= t.days; d++) {
    lines.push('', `[Day ${d}]`);
    const items = t.itinerary.filter((i) => i.day === d).sort(byTime);
    if (!items.length) lines.push('- 아직 일정 없음');
    items.forEach((i) => lines.push(`- ${i.time || '미정'} ${i.title}${i.location ? ` (${i.location})` : ''}`));
  }
  return lines.join('\n');
}

/** 큰 금액부터 맞춰 송금 횟수를 줄인다. 웹의 calculateSettlements와 같은 규칙(10원 이하 오차 무시). */
export function settle(trip: Trip) {
  const balance: Record<string, number> = Object.fromEntries(trip.members.map((m) => [m.id, 0]));
  for (const e of trip.expenses) {
    const people = e.splitBetween.filter((id) => id in balance);
    if (!(e.amount > 0) || !people.length) continue;
    if (e.paidBy in balance) balance[e.paidBy] += e.amount;
    people.forEach((id) => { balance[id] -= e.amount / people.length; });
  }
  const side = (sign: number) =>
    Object.entries(balance).map(([id, b]) => ({ id, amount: Math.round(b) * sign })).filter((x) => x.amount > 10).sort((a, b) => b.amount - a.amount);
  const debtors = side(-1);
  const creditors = side(1);
  const transfers: { from: string; to: string; amount: number }[] = [];
  for (let i = 0, j = 0; i < debtors.length && j < creditors.length;) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount);
    transfers.push({ from: debtors[i].id, to: creditors[j].id, amount });
    debtors[i].amount -= amount;
    creditors[j].amount -= amount;
    if (debtors[i].amount <= 10) i++;
    if (creditors[j].amount <= 10) j++;
  }
  return transfers;
}

export function newTrip(id: string, v: { title: string; destination: string; startDate: string; days: number; theme: string; me: string; friends: string }): Trip {
  const names = [v.me, ...v.friends.split(/[,\n]/)].map((n) => n.trim()).filter(Boolean);
  const now = new Date();
  return {
    id, title: v.title, destination: v.destination || '여행지 정하는 중', startDate: v.startDate, endDate: endDateOf(v.startDate, v.days),
    days: v.days, theme: v.theme, createdAt: toDateStr(now), updatedAt: now.getTime(), members: names.map(makeMember),
    discussions: [], polls: [], ideas: [], itinerary: [], expenses: [],
    checklist: ['신분증 / 여권 & 예약 확인서', '보조배터리 & 충전 케이블'].map((text) => ({ id: uid('c'), text, type: 'personal', assigneeId: null, done: false })),
  };
}
