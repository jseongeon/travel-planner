import { expect, test } from 'vitest'
import html from '../../index.html?raw'

// 여행 문서는 링크를 아는 누구나 고칠 수 있다. 어떤 값이 들어와도 화면에서 코드로 실행되면 안 된다.
// 여행의 값을 하나씩 공격 문자로 바꿔 모든 화면과 팝업을 그려 보고, 그대로 새어 나온 곳을 찾는다.
const ATTACK = `"'><img src=x onerror=alert(1)>`
const code = html.replace(/\r/g, '').match(/<script>\n([\s\S]*?)\/\/ =+ EVENT DELEGATION/)![1]

function app() {
  const shown: string[] = []
  const el: any = new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'value' ? '' : k === 'length' ? 0 : el),
    set: (_, k, v) => { if (k === 'innerHTML') shown.push(String(v)); return true },
    apply: () => el,
  })
  const storage = { getItem: () => null, setItem() {}, removeItem() {} }
  const api = new Function('document', 'window', 'localStorage', 'navigator', 'location', 'setTimeout',
    `${code}\nreturn { state, getTripUi, isTripShape, renderHomeView, renderTripDetailView, openInviteModal, openShareModal, openSettingsModal,
      openConfirmDeleteTripModal, openNewIdeaModal, openScheduleIdeaModal, openItineraryModal, openNewExpenseModal, renderHeader }`,
  )(el, el, storage, { userAgent: '' }, { href: 'https://x.test/', search: '', hash: '', origin: '', pathname: '' }, () => 0)
  return { ...api, shown }
}

const sample = () => ({
  id: 'trip_1', title: '제목', destination: '장소', startDate: '2027-01-01', endDate: '2027-01-02', days: 2, theme: 'ocean', inviteCode: 'TRIP-1', createdAt: '2026-12-31', updatedAt: 5,
  members: [{ id: 'm1', name: '가', color: '#111111', emoji: '🦊' }, { id: 'm2', name: '나', color: '#222222', emoji: '🐻' }],
  discussions: [{ id: 'd1', memberId: 'm1', tag: '숙소', text: '글', time: '오후 1:00', reactions: { '👍': ['m2'] }, promotedIdeaId: null }],
  polls: [{ id: 'p1', question: '질문', createdBy: 'm1', options: [{ id: 'o1', text: '답', votes: ['m1'] }] }],
  ideas: [
    { id: 'i1', title: '생각', category: '식사', memo: '메모', estimatedCost: 1000, proposedBy: 'm1', votes: ['m1'], scheduledDay: null, scheduledItemId: null },
    { id: 'i2', title: '확정', category: '관광', memo: '메모2', estimatedCost: 3000, proposedBy: 'm2', votes: ['m2'], scheduledDay: 1, scheduledItemId: 't1' },
  ],
  itinerary: [{ id: 't1', day: 1, time: '10:00', title: '일정', category: '이동', estimatedCost: 2000, location: '위치', memo: '메모3' }],
  expenses: [{ id: 'e1', title: '지출', category: '숙소', amount: 5000, paidBy: 'm1', splitBetween: ['m1', 'm2'], date: '2027-01-01' }],
  checklist: [{ id: 'c1', text: '여권', type: 'shared', assigneeId: 'm1', done: false }],
})

/** 값이 같은 곳은 함께 바꾼다. 그래야 ID를 바꿔도 서로 이어진 채로 그려진다. */
const swap = (x: any, from: unknown, to: unknown): any =>
  x === from ? to : Array.isArray(x) ? x.map((v) => swap(v, from, to))
    : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k === from ? to : k, swap(v, from, to)])) : x

const leaves = (x: any): unknown[] => (x && typeof x === 'object' ? [...(Array.isArray(x) ? [] : Object.keys(x)), ...Object.values(x).flatMap(leaves)] : [x])

function draw(trip: any) {
  const a = app()
  const put = (f: () => unknown) => { try { const r = f(); if (typeof r === 'string') a.shown.push(r) } catch { /* 그리다 멈춘 화면에서는 코드도 실행되지 않는다 */ } }
  a.state.trips = [trip]
  put(a.renderHomeView)
  a.state.activeTripId = trip.id
  a.state.view = 'trip'
  put(a.renderHeader)
  for (const tab of ['discuss', 'itinerary', 'budget', 'checklist']) put(() => { a.getTripUi(trip).activeTab = tab; return a.renderTripDetailView(trip) })
  put(a.openInviteModal); put(a.openShareModal); put(a.openSettingsModal); put(a.openNewExpenseModal)
  put(() => a.openConfirmDeleteTripModal(trip.id))
  put(() => a.openNewIdeaModal(trip.discussions[0].text, '식사', trip.discussions[0].id))
  for (const i of trip.ideas ?? []) put(() => a.openScheduleIdeaModal(i.id))
  for (const i of trip.itinerary ?? []) put(() => a.openItineraryModal(i.id))
  return a.shown
}

const leaks = (shown: string[]) => shown.flatMap((h) => [...h.matchAll(/.{0,60}"'><img src=x.{0,5}/g)].map((m) => m[0]))

test('시험이 실제로 모든 화면을 그린다', () => {
  const all = draw(sample()).join('\n')
  for (const text of ['제목', '글', '질문', '답', '생각', '일정', '지출', '여권', '메모3']) expect(all).toContain(text)
  expect(draw(sample()).length).toBeGreaterThanOrEqual(14)
})

test('여행의 어떤 값도 코드로 실행되지 않는다', () => {
  const found: Record<string, string[]> = {}
  const values = new Set(leaves(sample()))
  for (const v of values) {
    const bad = leaks(draw(swap(sample(), v, ATTACK)))
    if (bad.length) found[String(v)] = bad.slice(0, 2)
  }
  expect(values.size).toBeGreaterThan(50)
  expect(found).toEqual({})
})

test('목록 자리에 다른 모양이 와도 코드로 실행되지 않는다', () => {
  const { isTripShape } = app()
  expect(isTripShape(sample())).toBe(true)
  for (const k of ['members', 'discussions', 'polls', 'ideas', 'itinerary', 'expenses', 'checklist']) {
    expect(isTripShape({ ...sample(), [k]: { length: ATTACK } })).toBe(false)
    expect(isTripShape({ ...sample(), [k]: [null] })).toBe(false)
  }
  const trip: any = sample()
  trip.ideas[0].votes = trip.polls[0].options[0].votes = trip.discussions[0].reactions['👍'] = { length: ATTACK }
  expect(leaks(draw(trip))).toEqual([])
})
