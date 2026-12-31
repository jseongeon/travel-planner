import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { THEMES, clampDays, dday, period, themeOptions } from './lib';
import { useTrips } from './store';
import { TripScreen } from './TripScreen';
import { Btn, C, Card, Empty, FormSheet, type FormSpec, Row, T, confirm, st } from './ui';

export default function App() {
  const store = useTrips();
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<FormSpec | null>(null);
  const trip = store.trips.find((t) => t.id === openId);

  useEffect(() => {
    if (!trip) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setOpenId(null); return true; });
    return () => sub.remove();
  }, [!trip]);

  const create = () => setForm({
    title: '새 여행 만들기', action: '만들기', initial: { days: '3', theme: 'ocean' },
    fields: [
      { key: 'title', label: '여행 제목', hint: '예: 봄 제주 여행', required: true },
      { key: 'destination', label: '여행지', hint: '아직 못 정했으면 비워 두세요' },
      { key: 'startDate', label: '출발일', type: 'date' },
      { key: 'days', label: '여행 일수 (최대 14일)', type: 'number' },
      { key: 'me', label: '내 이름', required: true },
      { key: 'friends', label: '함께 갈 친구', hint: '쉼표로 구분 (예: 민지, 현우)' },
      { key: 'theme', label: '색상', type: 'choice', options: themeOptions },
    ],
    submit: (v) => setOpenId(store.create({
      title: v.title, destination: v.destination ?? '', startDate: v.startDate ?? '', days: clampDays(v.days), theme: v.theme, me: v.me, friends: v.friends ?? '',
    })),
  });
  const join = () => setForm({
    title: '초대 코드로 참여', action: '참여하기',
    fields: [{ key: 'code', label: '친구가 보낸 초대 메시지', type: 'multiline', hint: '메시지를 그대로 붙여넣으면 돼요', required: true, paste: true }],
    submit: async (v) => {
      const id = await store.join(v.code);
      if (!id) return false;
      setOpenId(id);
    },
  });
  const login = () => setForm({
    title: '내 계정', action: '계속하기', initial: { mode: 'login' },
    fields: [
      { key: 'mode', label: '지금 이 폰에 있는 여행도 계정에 함께 저장돼요', type: 'choice', options: [{ value: 'login', label: '로그인' }, { value: 'signup', label: '처음 가입' }] },
      { key: 'phone', label: '휴대폰 번호', type: 'phone', hint: '010-0000-0000', required: true },
      { key: 'pin', label: '숫자 6자리 (잊으면 되찾을 수 없어요)', type: 'pin', required: true },
    ],
    submit: (v) => store.signIn(v.mode, v.phone, v.pin),
  });
  const logout = () => confirm('로그아웃할까요?', '계정에 저장된 여행은 이 폰에서 사라지고, 다시 로그인하면 그대로 나와요.', '로그아웃', store.logout);

  return (
    <SafeAreaProvider>
      <StatusBar style={trip ? 'light' : 'dark'} />
      {!store.ready ? <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>
        : trip ? <TripScreen key={trip.id} trip={trip} store={store} back={() => setOpenId(null)} />
          : (
            <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
              <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
                <T s={28} w="800" style={{ marginTop: 8 }}>같이갈래?</T>
                <Row style={{ gap: 10 }}>
                  <View style={{ flex: 1 }}><Btn label="새 여행 만들기" onPress={create} /></View>
                  <View style={{ flex: 1 }}><Btn kind="soft" label="초대 코드로 참여" onPress={join} /></View>
                </Row>
                <Card>
                  <Row style={{ gap: 12, justifyContent: 'space-between' }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T w="700" lines={1}>{store.phone ?? '여행 목록을 내 계정에 저장하세요'}</T>
                      <T s={13} c={C.sub}>{store.phone ? '여행 목록이 이 계정에 저장되고 있어요.' : '로그인하면 폰을 바꾸거나 앱을 다시 설치해도 그대로 남아요.'}</T>
                    </View>
                    <Btn kind="soft" label={store.phone ? '로그아웃' : '로그인'} onPress={store.phone ? logout : login} />
                  </Row>
                </Card>
                {!store.trips.length && <Empty>아직 여행이 없어요.{'\n'}새로 만들거나 친구에게 초대 코드를 받아 보세요.</Empty>}
                {store.trips.map((t) => (
                  <Pressable key={t.id} accessibilityRole="button" onPress={() => setOpenId(t.id)} style={({ pressed }) => [st.card, { padding: 0, overflow: 'hidden', gap: 0, opacity: pressed ? 0.8 : 1 }]}>
                    <View style={{ backgroundColor: (THEMES[t.theme] ?? THEMES.ocean).color, padding: 16, gap: 4 }}>
                      <T s={13} w="700" c="#FFFFFFD9">{dday(t.startDate)} · {t.destination}</T>
                      <T s={20} w="800" c="#fff">{t.title}</T>
                    </View>
                    <View style={{ padding: 14, gap: 4 }}>
                      <T c={C.sub}>{period(t)}</T>
                      <T c={C.sub} lines={1}>{t.members.map((m) => `${m.emoji} ${m.name}`).join('  ')}</T>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </SafeAreaView>
          )}
      {form && <FormSheet spec={form} close={() => setForm(null)} />}
    </SafeAreaProvider>
  );
}
