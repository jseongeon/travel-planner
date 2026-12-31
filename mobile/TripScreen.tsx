import * as Clipboard from 'expo-clipboard';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, type ScrollViewInstance, Share, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CATEGORIES, TAGS, TAG_TO_CATEGORY, THEMES, type Idea, type Item, type Trip, byTime, clampDays, dday, endDateOf, inviteText, makeMember, memberOf, period,
  settle, summaryText, themeOptions, toggle, uid, won,
} from './lib';
import type { Store } from './store';
import { Btn, C, Card, Chip, Empty, FormSheet, type FormSpec, Icon, Row, T, Tag, confirm, notify, st } from './ui';

const TABS = ['토의', '일정', '정산', '준비물'] as const;
const TALKS = ['대화', '투표', '아이디어'] as const;
type TalkTab = (typeof TALKS)[number];
const categoryOptions = Object.keys(CATEGORIES).map((value) => ({ value, label: value }));
const people = (trip: Trip) => trip.members.map((m) => ({ value: m.id, label: `${m.emoji} ${m.name}` }));
const share = (message: string) => Share.share({ message }).catch(() => Clipboard.setStringAsync(message).then(() => notify('복사했어요', '채팅방에 붙여넣어 주세요.')));

type P = { trip: Trip; me: string; edit: (change: (draft: Trip) => void) => void; ask: (spec: FormSpec) => void };

export function TripScreen({ trip, store, back }: { trip: Trip; store: Store; back: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('토의');
  const [talk, setTalk] = useState<TalkTab>('대화');
  const [day, setDay] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const list = useRef<ScrollViewInstance>(null);
  const [form, setForm] = useState<FormSpec | null>(null);
  const [sharing, setSharing] = useState(false);
  const me = store.me[trip.id];
  const edit = (change: (draft: Trip) => void) => store.edit(trip, change);
  const p: P = { trip, me, edit, ask: setForm };
  const color = (THEMES[trip.theme] ?? THEMES.ocean).color;

  const addMember = (thenMe: boolean) => setForm({
    title: thenMe ? '내 이름 추가' : '친구 추가', action: '추가', fields: [{ key: 'name', label: '이름', required: true }],
    submit: (v) => {
      const member = makeMember(v.name, trip.members.length);
      edit((d) => { d.members.push(member); });
      if (thenMe) store.setMe(trip.id, member.id);
    },
  });
  const settings = () => setForm({
    title: '여행 정보 수정', action: '저장', initial: { title: trip.title, destination: trip.destination, startDate: trip.startDate, days: String(trip.days), theme: trip.theme },
    fields: [
      { key: 'title', label: '여행 제목', required: true }, { key: 'destination', label: '여행지' }, { key: 'startDate', label: '출발일', type: 'date' },
      { key: 'days', label: '여행 일수 (최대 14일)', type: 'number' }, { key: 'theme', label: '색상', type: 'choice', options: themeOptions },
    ],
    submit: (v) => {
      const days = clampDays(v.days);
      const last = Math.max(0, ...trip.itinerary.map((i) => i.day));
      if (last > days) {
        notify('일수를 줄일 수 없어요', `Day ${last}에 일정이 있어요. 먼저 옮기거나 지워 주세요.`);
        return Promise.resolve(false);
      }
      setDay((x) => Math.min(x, days));
      edit((d) => Object.assign(d, { title: v.title, destination: v.destination || d.destination, startDate: v.startDate, days, endDate: endDateOf(v.startDate, days), theme: v.theme }));
    },
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color }} edges={['top']}>
      <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 6 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Icon name="chevron-back" label="목록으로" onPress={back} color="#fff" size={26} />
          <Row style={{ gap: 14 }}>
            <Icon name="share-outline" label="공유" onPress={() => setSharing((x) => !x)} color="#fff" size={23} />
            <Icon name="settings-outline" label="여행 정보 수정" onPress={settings} color="#fff" size={22} />
          </Row>
        </Row>
        <T s={22} w="800" c="#fff" style={{ paddingHorizontal: 6 }}>{trip.title}</T>
        <T s={13} c="#FFFFFFD9" style={{ paddingHorizontal: 6 }}>{dday(trip.startDate)} · {trip.destination} · {period(trip)}</T>
      </View>

      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!trip.members.some((m) => m.id === me) ? (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
            <T s={19} w="800">이 여행에서 나는 누구인가요?</T>
            <T c={C.sub}>대화와 투표, 정산이 이 이름으로 기록돼요.</T>
            {trip.members.map((m) => <Btn key={m.id} kind="soft" label={`${m.emoji} ${m.name}`} onPress={() => store.setMe(trip.id, m.id)} />)}
            <Btn label="목록에 없어요. 내 이름 추가" onPress={() => addMember(true)} />
          </ScrollView>
        ) : (
          <>
            {sharing && (
              <Card style={{ margin: 12, marginBottom: 0 }}>
                <T w="800">친구에게 보내기</T>
                <Btn label="초대 코드 보내기" onPress={() => share(inviteText(trip))} />
                <Btn kind="soft" label="일정 내용 보내기" onPress={() => share(summaryText(trip))} />
                <T s={13} w="700" c="#475569" style={{ marginTop: 6 }}>참여 중인 친구 (누르면 내 이름이 바뀌어요)</T>
                <Row style={{ flexWrap: 'wrap', gap: 8 }}>
                  {trip.members.map((m) => <Chip key={m.id} label={`${m.emoji} ${m.name}${m.id === me ? ' (나)' : ''}`} on={m.id === me} onPress={() => store.setMe(trip.id, m.id)} />)}
                  <Chip label="+ 친구 추가" onPress={() => addMember(false)} />
                </Row>
                <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                  <Pressable accessibilityRole="button" hitSlop={8} onPress={() => confirm('내 목록에서 뺄까요?', '친구들의 여행은 그대로 남고, 초대 코드로 다시 들어올 수 있어요.', '빼기', () => store.leave(trip.id))}><T s={13} c={C.sub}>내 목록에서 빼기</T></Pressable>
                  <Pressable accessibilityRole="button" hitSlop={8} onPress={() => confirm('여행을 삭제할까요?', '모든 친구의 앱에서 사라지고 되돌릴 수 없어요.', '삭제', () => store.remove(trip.id))}><T s={13} c={C.red}>모두에게서 삭제</T></Pressable>
                </Row>
              </Card>
            )}
            <ScrollView
              key={tab === '토의' ? talk : tab} ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: 12, gap: 10 }} keyboardShouldPersistTaps="handled"
              maintainVisibleContentPosition={{ minIndexForVisible: 0 }} // 지난 글을 읽는 동안 새 글이 와도 화면이 밀리지 않게
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); store.refresh(trip.id).finally(() => setRefreshing(false)); }} />}
            >
              {tab === '토의' && <Talk {...p} talk={talk} setTalk={setTalk} goDay={(d) => { setDay(d); setTab('일정'); }} />}
              {tab === '일정' && <Plan {...p} day={day} setDay={setDay} />}
              {tab === '정산' && <Money {...p} day={day} />}
              {tab === '준비물' && <Bag {...p} />}
            </ScrollView>
            {tab === '토의' && talk === '대화' && <Composer send={(text, tag) => {
              const time = new Date().toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
              store.say(trip, { id: uid('d'), memberId: me, tag, text, time, reactions: {}, promotedIdeaId: null });
              list.current?.scrollTo({ y: 0 }); // 새 글은 맨 위
            }} />}
          </>
        )}
      </KeyboardAvoidingView>

      <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#fff', borderTopWidth: 1, borderColor: C.line }}>
        <Row>
          {TABS.map((t) => (
            <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: t === tab }} onPress={() => setTab(t)} style={{ flex: 1, alignItems: 'center', paddingVertical: 14 }}>
              <T s={15} w={t === tab ? '800' : '500'} c={t === tab ? C.blue : C.sub}>{t}</T>
            </Pressable>
          ))}
        </Row>
      </SafeAreaView>
      {form && <FormSheet spec={form} close={() => setForm(null)} />}
    </SafeAreaView>
  );
}

function Composer({ send }: { send: (text: string, tag: string) => void }) {
  const [text, setText] = useState('');
  const [tag, setTag] = useState('기타');
  const go = () => { if (text.trim()) { send(text.trim(), tag); setText(''); setTag('기타'); } };
  return (
    <View style={{ backgroundColor: '#fff', borderTopWidth: 1, borderColor: C.line, padding: 10, gap: 8 }}>
      <Row style={{ gap: 6, flexWrap: 'wrap' }}>{TAGS.map((t) => <Chip key={t} label={t} on={t === tag} onPress={() => setTag(t)} />)}</Row>
      <Row style={{ gap: 8 }}>
        <TextInput accessibilityLabel="메시지" value={text} onChangeText={setText} multiline placeholder="가고 싶은 곳, 먹고 싶은 메뉴" placeholderTextColor="#94A3B8" style={[st.input, { flex: 1, maxHeight: 120 }]} />
        <Btn label="보내기" onPress={go} disabled={!text.trim()} />
      </Row>
    </View>
  );
}

const Head = ({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) => (
  <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><T s={17} w="800">{title}</T>{action && onPress && <Chip label={action} onPress={onPress} />}</Row>
);
const Bar = ({ pct, color = C.blue }: { pct: number; color?: string }) => (
  <View style={{ height: 8, borderRadius: 4, backgroundColor: C.line, overflow: 'hidden' }}><View style={{ width: `${pct}%`, height: 8, backgroundColor: color }} /></View>
);

function scheduleIdea({ trip, edit, ask }: P, idea: Idea, day: number) {
  ask({
    title: '일정에 넣기', action: '넣기', initial: { day: String(day), time: '14:00' },
    fields: [
      { key: 'day', label: '날짜', type: 'choice', options: Array.from({ length: trip.days }, (_, i) => ({ value: String(i + 1), label: `Day ${i + 1}` })) },
      { key: 'time', label: '시간', type: 'time' }, { key: 'location', label: '장소' },
    ],
    submit: (v) => edit((d) => {
      const target = d.ideas.find((i) => i.id === idea.id);
      const item: Item = { id: uid('it'), day: Number(v.day), time: v.time, title: idea.title, category: idea.category, location: v.location ?? '', memo: idea.memo, estimatedCost: idea.estimatedCost, sourceIdeaId: idea.id };
      d.itinerary.push(item);
      if (target) { target.scheduledDay = item.day; target.scheduledItemId = item.id; }
    }),
  });
}

function Talk(p: P & { talk: TalkTab; setTalk: (t: TalkTab) => void; goDay: (day: number) => void }) {
  const { trip, me, edit, ask, talk } = p;
  const newIdea = (title = '', category = '관광', messageId?: string) => ask({
    title: '아이디어 추가', action: '추가', initial: { title, category },
    fields: [
      { key: 'title', label: '제목', required: true }, { key: 'category', label: '종류', type: 'choice', options: categoryOptions },
      { key: 'cost', label: '예상 비용 (원)', type: 'number' }, { key: 'memo', label: '메모' },
    ],
    submit: (v) => edit((d) => {
      const id = uid('idea');
      d.ideas.unshift({ id, title: v.title, category: v.category, memo: v.memo ?? '', estimatedCost: Number(v.cost) || 0, proposedBy: me, votes: [me], scheduledDay: null, scheduledItemId: null });
      const source = d.discussions.find((m) => m.id === messageId);
      if (source) source.promotedIdeaId = id;
    }),
  });
  const newPoll = () => ask({
    title: '새 투표', action: '올리기',
    fields: [{ key: 'q', label: '질문', required: true }, { key: 'a', label: '선택지 1', required: true }, { key: 'b', label: '선택지 2', required: true }, { key: 'c', label: '선택지 3' }, { key: 'd', label: '선택지 4' }],
    submit: (v) => edit((d) => {
      d.polls.unshift({ id: uid('p'), question: v.q, createdBy: me, options: [v.a, v.b, v.c, v.d].filter(Boolean).map((text) => ({ id: uid('po'), text, votes: [] })) });
    }),
  });
  const ideas = [...trip.ideas].sort((a, b) => Number(!!a.scheduledDay) - Number(!!b.scheduledDay) || (b.votes?.length ?? 0) - (a.votes?.length ?? 0));
  const count = { 대화: trip.discussions.length, 투표: trip.polls.length, 아이디어: trip.ideas.length };
  return (
    <>
      <Row style={{ gap: 8 }}>{TALKS.map((t) => <Chip key={t} label={`${t} ${count[t]}`} on={t === talk} onPress={() => p.setTalk(t)} />)}</Row>
      {talk === '투표' && <>
      <Head title="투표" action="+ 새 투표" onPress={newPoll} />
      {!trip.polls.length && <Empty>고민되는 건 투표로 정해 보세요.</Empty>}
      {trip.polls.map((poll) => {
        const total = poll.options.reduce((n, o) => n + (o.votes?.length ?? 0), 0);
        return (
          <Card key={poll.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T w="700" s={15} style={{ flex: 1 }}>{poll.question}</T>
              <Icon name="trash-outline" label="투표 삭제" size={18} onPress={() => confirm('투표를 삭제할까요?', poll.question, '삭제', () => edit((d) => { d.polls = d.polls.filter((x) => x.id !== poll.id); }))} />
            </Row>
            {poll.options.map((o) => {
              const votes = o.votes ?? [];
              const mine = votes.includes(me);
              return (
                <Pressable key={o.id} accessibilityRole="button" accessibilityState={{ selected: mine }} style={{ gap: 5, paddingVertical: 5 }}
                  onPress={() => edit((d) => d.polls.find((x) => x.id === poll.id)?.options.forEach((x) => {
                    x.votes = (x.votes ?? []).filter((id) => id !== me).concat(x.id === o.id && !mine ? me : []);
                  }))}>
                  <Row style={{ justifyContent: 'space-between', gap: 8 }}>
                    <T w={mine ? '700' : '400'} c={mine ? C.blue : C.text} style={{ flex: 1 }}>{mine ? '✓ ' : ''}{o.text}</T>
                    <T s={13} c={C.sub}>{votes.map((id) => memberOf(trip, id).emoji).join('')} {votes.length}표</T>
                  </Row>
                  <Bar pct={total ? (votes.length / total) * 100 : 0} />
                </Pressable>
              );
            })}
          </Card>
        );
      })}

      </>}
      {talk === '아이디어' && <>
      <Head title="아이디어" action="+ 추가" onPress={() => newIdea()} />
      {!ideas.length && <Empty>가고 싶은 곳을 후보로 올려 보세요.</Empty>}
      {ideas.map((i) => (
        <Card key={i.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Tag label={i.category} color={CATEGORIES[i.category] ?? CATEGORIES.기타} />
            <Icon name="trash-outline" label="아이디어 삭제" size={18} onPress={() => confirm('아이디어를 삭제할까요?', i.title, '삭제', () => edit((d) => { d.ideas = d.ideas.filter((x) => x.id !== i.id); }))} />
          </Row>
          <T w="700" s={15}>{i.title}</T>
          {!!i.memo && <T c={C.sub}>{i.memo}</T>}
          <T s={13} c={C.sub}>예상 {won(i.estimatedCost)} · {memberOf(trip, i.proposedBy).name} 제안</T>
          <Row style={{ gap: 8 }}>
            <Chip label={`❤️ ${i.votes?.length ?? 0}`} on={i.votes?.includes(me)} onPress={() => edit((d) => { const x = d.ideas.find((y) => y.id === i.id); if (x) x.votes = toggle(x.votes, me); })} />
            {i.scheduledDay ? <Chip label={`Day ${i.scheduledDay}에 있음`} onPress={() => p.goDay(i.scheduledDay ?? 1)} /> : <Chip label="일정에 넣기" onPress={() => scheduleIdea(p, i, 1)} />}
          </Row>
        </Card>
      ))}

      </>}
      {talk === '대화' && <>
      {!trip.discussions.length && <Empty>첫 의견을 남겨 보세요.</Empty>}
      {[...trip.discussions].reverse().map((m) => {
        const who = memberOf(trip, m.memberId);
        return (
          <Card key={m.id} style={m.memberId === me && { backgroundColor: C.soft }}>
            <Row style={{ gap: 6 }}>
              <T w="700">{who.emoji} {who.name}</T><T s={12} c={C.sub} style={{ flex: 1 }}>#{m.tag} · {m.time}</T>
              {m.memberId === me && <Icon name="trash-outline" label="내 의견 삭제" size={18} onPress={() => confirm('이 의견을 삭제할까요?', '친구들 화면에서도 사라지고 되돌릴 수 없어요.', '삭제', () => edit((d) => { d.discussions = d.discussions.filter((x) => x.id !== m.id); }))} />}
            </Row>
            <T s={15}>{m.text}</T>
            <Row style={{ gap: 6, flexWrap: 'wrap' }}>
              {['👍', '❤️', '🔥'].map((e) => (
                <Chip key={e} label={`${e} ${m.reactions?.[e]?.length ?? 0}`} on={m.reactions?.[e]?.includes(me)} onPress={() => edit((d) => {
                  const x = d.discussions.find((y) => y.id === m.id);
                  if (x) x.reactions = { ...x.reactions, [e]: toggle(x.reactions?.[e], me) };
                })} />
              ))}
              {!m.promotedIdeaId && <Chip label="아이디어로" onPress={() => newIdea(m.text.replace(/\s+/g, ' ').slice(0, 32), TAG_TO_CATEGORY[m.tag], m.id)} />}
            </Row>
          </Card>
        );
      })}
      </>}
    </>
  );
}

function Plan(p: P & { day: number; setDay: (d: number) => void }) {
  const { trip, edit, ask, day, setDay } = p;
  const items = trip.itinerary.filter((i) => i.day === day).sort(byTime);
  const waiting = trip.ideas.filter((i) => !i.scheduledDay);
  const form = (item?: Item) => ask({
    title: item ? '일정 수정' : '새 일정', action: '저장',
    initial: item ? { title: item.title, day: String(item.day), time: item.time, category: item.category, location: item.location ?? '', cost: String(item.estimatedCost || ''), memo: item.memo ?? '' } : { day: String(day), time: '12:00', category: '관광' },
    fields: [
      { key: 'title', label: '제목', required: true },
      { key: 'day', label: '날짜', type: 'choice', options: Array.from({ length: trip.days }, (_, i) => ({ value: String(i + 1), label: `Day ${i + 1}` })) },
      { key: 'time', label: '시간', type: 'time' }, { key: 'category', label: '종류', type: 'choice', options: categoryOptions },
      { key: 'location', label: '장소' }, { key: 'cost', label: '예상 비용 (원)', type: 'number' }, { key: 'memo', label: '메모' },
    ],
    submit: (v) => {
      const next = { title: v.title, day: Number(v.day), time: v.time, category: v.category, location: v.location ?? '', estimatedCost: Number(v.cost) || 0, memo: v.memo ?? '' };
      edit((d) => {
        const target = d.itinerary.find((i) => i.id === item?.id);
        if (target) Object.assign(target, next);
        else d.itinerary.push({ id: uid('it'), sourceIdeaId: null, ...next });
        const idea = d.ideas.find((i) => i.scheduledItemId === item?.id && item);
        if (idea) idea.scheduledDay = next.day;
      });
      setDay(next.day);
    },
  });
  const remove = (item: Item) => confirm('일정을 삭제할까요?', item.title, '삭제', () => edit((d) => {
    d.itinerary = d.itinerary.filter((i) => i.id !== item.id);
    const idea = d.ideas.find((i) => i.id === item.sourceIdeaId);
    if (idea) { idea.scheduledDay = null; idea.scheduledItemId = null; }
  }));
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {Array.from({ length: trip.days }, (_, i) => i + 1).map((d) => <Chip key={d} label={`Day ${d} (${trip.itinerary.filter((i) => i.day === d).length})`} on={d === day} onPress={() => setDay(d)} />)}
      </ScrollView>
      <Head title={trip.startDate ? `Day ${day} · ${endDateOf(trip.startDate, day)}` : `Day ${day}`} action="+ 새 일정" onPress={() => form()} />
      <T s={13} c={C.sub}>예상 경비 {won(items.reduce((n, i) => n + (Number(i.estimatedCost) || 0), 0))}</T>
      {!items.length && <Empty>아직 일정이 없어요.</Empty>}
      {items.map((i) => (
        <Pressable key={i.id} accessibilityRole="button" accessibilityHint="눌러서 수정" onPress={() => form(i)}>
          <Card>
            <Row style={{ gap: 8 }}>
              <T w="800" c={C.blue}>{i.time || '시간 미정'}</T>
              <Tag label={i.category} color={CATEGORIES[i.category] ?? CATEGORIES.기타} />
              <View style={{ flex: 1 }} />
              <Icon name="trash-outline" label="일정 삭제" size={18} onPress={() => remove(i)} />
            </Row>
            <T w="700" s={16}>{i.title}</T>
            {!!i.location && <T c={C.sub}>{i.location}</T>}
            {!!i.memo && <T c={C.sub}>{i.memo}</T>}
            {i.estimatedCost > 0 && <T s={13} c={C.sub}>{won(i.estimatedCost)}</T>}
          </Card>
        </Pressable>
      ))}
      {!!waiting.length && <Head title="아직 안 넣은 아이디어" />}
      {waiting.map((i) => (
        <Card key={i.id}><Row style={{ gap: 8 }}><T w="600" style={{ flex: 1 }}>{i.title}  ❤️ {i.votes?.length ?? 0}</T><Chip label={`Day ${day}에 넣기`} onPress={() => scheduleIdea(p, i, day)} /></Row></Card>
      ))}
    </>
  );
}

function Money({ trip, me, edit, ask, day }: P & { day: number }) {
  const spent = trip.expenses.reduce((n, e) => n + (Number(e.amount) || 0), 0);
  const planned = trip.itinerary.reduce((n, i) => n + (Number(i.estimatedCost) || 0), 0);
  const transfers = settle(trip);
  const byCategory: Record<string, number> = {};
  trip.expenses.forEach((e) => { byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount; });
  const add = () => ask({
    title: '지출 기록', action: '기록', initial: { category: '식사', paidBy: me, split: trip.members.map((m) => m.id).join(), day: String(day) },
    fields: [
      { key: 'title', label: '항목', hint: '예: 흑돼지 저녁', required: true }, { key: 'amount', label: '금액 (원)', type: 'number', required: true },
      { key: 'paidBy', label: '결제한 사람', type: 'choice', options: people(trip) }, { key: 'split', label: '나눠 낼 사람', type: 'multi', options: people(trip), required: true },
      { key: 'category', label: '종류', type: 'choice', options: categoryOptions },
      { key: 'day', label: '날짜', type: 'choice', options: Array.from({ length: trip.days }, (_, i) => ({ value: String(i + 1), label: `Day ${i + 1}` })) },
    ],
    submit: (v) => {
      if (!(Number(v.amount) > 0)) {
        notify('금액을 확인해 주세요');
        return Promise.resolve(false);
      }
      edit((d) => { d.expenses.unshift({ id: uid('e'), title: v.title, amount: Number(v.amount), category: v.category, paidBy: v.paidBy, splitBetween: v.split.split(','), date: `Day ${v.day}` }); });
    },
  });
  const name = (id: string) => `${memberOf(trip, id).emoji} ${memberOf(trip, id).name}`;
  const text = `[${trip.title} 정산]\n${transfers.map((t) => `- ${memberOf(trip, t.from).name} → ${memberOf(trip, t.to).name}: ${won(t.amount)}`).join('\n')}`;
  return (
    <>
      <Card>
        <T c={C.sub}>지금까지 쓴 돈</T>
        <T s={26} w="800">{won(spent)}</T>
        <T s={13} c={C.sub}>1인당 {won(Math.round(spent / Math.max(1, trip.members.length)))} · 일정 기준 예상 {won(planned)}</T>
      </Card>
      <Head title="보낼 돈" action={transfers.length ? '정산 보내기' : undefined} onPress={() => share(text)} />
      {!transfers.length ? <Empty>보낼 돈이 없어요.</Empty> : (
        <Card>{transfers.map((t) => <Row key={t.from + t.to} style={{ justifyContent: 'space-between' }}><T>{name(t.from)} → {name(t.to)}</T><T w="800">{won(t.amount)}</T></Row>)}</Card>
      )}
      <Head title="지출 내역" action="+ 지출 기록" onPress={add} />
      {!trip.expenses.length && <Empty>결제한 내역을 남기면 자동으로 나눠 드려요.</Empty>}
      {trip.expenses.map((e) => (
        <Card key={e.id}>
          <Row style={{ gap: 8 }}>
            <Tag label={e.category} color={CATEGORIES[e.category] ?? CATEGORIES.기타} /><T s={13} c={C.sub}>{e.date}</T><View style={{ flex: 1 }} />
            <Icon name="trash-outline" label="지출 삭제" size={18} onPress={() => confirm('지출을 삭제할까요?', e.title, '삭제', () => edit((d) => { d.expenses = d.expenses.filter((x) => x.id !== e.id); }))} />
          </Row>
          <Row style={{ justifyContent: 'space-between', gap: 8 }}><T w="700" s={15} style={{ flex: 1 }}>{e.title}</T><T w="800" s={15}>{won(e.amount)}</T></Row>
          <T s={13} c={C.sub}>{memberOf(trip, e.paidBy).name} 결제 · {e.splitBetween.map((id) => memberOf(trip, id).name).join(', ')} 분담</T>
        </Card>
      ))}
      {!!spent && <Card><T w="800">종류별 지출</T>{Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
        <View key={k} style={{ gap: 4 }}><Row style={{ justifyContent: 'space-between' }}><T>{k}</T><T c={C.sub}>{won(n)}</T></Row><Bar pct={(n / spent) * 100} color={CATEGORIES[k] ?? CATEGORIES.기타} /></View>
      ))}</Card>}
    </>
  );
}

function Bag({ trip, edit, ask }: P) {
  const [filter, setFilter] = useState<'전체' | '공동' | '개인'>('전체');
  const done = trip.checklist.filter((c) => c.done).length;
  const list = trip.checklist.filter((c) => filter === '전체' || c.type === (filter === '공동' ? 'shared' : 'personal'));
  const add = () => ask({
    title: '준비물 추가', action: '추가', initial: { type: 'shared', who: '' },
    fields: [
      { key: 'text', label: '준비물', hint: '예: 멀티탭', required: true },
      { key: 'type', label: '종류', type: 'choice', options: [{ value: 'shared', label: '공동' }, { value: 'personal', label: '개인' }] },
      { key: 'who', label: '담당 (고르지 않아도 돼요)', type: 'choice', options: people(trip) },
    ],
    submit: (v) => edit((d) => { d.checklist.unshift({ id: uid('c'), text: v.text, type: v.type as 'shared' | 'personal', assigneeId: v.who || null, done: false }); }),
  });
  return (
    <>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><T w="800">챙긴 준비물</T><T c={C.sub}>{done} / {trip.checklist.length}</T></Row>
        <Bar pct={trip.checklist.length ? (done / trip.checklist.length) * 100 : 0} />
      </Card>
      <Row style={{ gap: 8 }}>{(['전체', '공동', '개인'] as const).map((f) => <Chip key={f} label={f} on={f === filter} onPress={() => setFilter(f)} />)}<View style={{ flex: 1 }} /><Chip label="+ 추가" onPress={add} /></Row>
      {!list.length && <Empty>해당하는 준비물이 없어요.</Empty>}
      {list.map((c) => (
        <Card key={c.id}>
          <Row style={{ gap: 10 }}>
            <Icon name={c.done ? 'checkbox' : 'square-outline'} label={`${c.text} ${c.done ? '챙김 취소' : '챙김'}`} size={26} color={c.done ? C.blue : C.sub}
              onPress={() => edit((d) => { const x = d.checklist.find((y) => y.id === c.id); if (x) x.done = !x.done; })} />
            <View style={{ flex: 1 }}>
              <T s={15} c={c.done ? C.sub : C.text} style={c.done && { textDecorationLine: 'line-through' }}>{c.text}</T>
              <T s={12} c={C.sub}>{c.type === 'shared' ? '공동' : '개인'}{c.assigneeId ? ` · ${memberOf(trip, c.assigneeId).name} 담당` : ''}</T>
            </View>
            <Icon name="trash-outline" label="준비물 삭제" size={18} onPress={() => edit((d) => { d.checklist = d.checklist.filter((x) => x.id !== c.id); })} />
          </Row>
        </Card>
      ))}
    </>
  );
}
