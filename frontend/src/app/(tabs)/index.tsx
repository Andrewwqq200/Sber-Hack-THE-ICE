import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Avatar, DetailSheet } from '@/components/demo-ui';
import { useSession } from '@/services/session';
import { showSystemNotice } from '@/services/notifications';
import { claimChallenge, demoId, loadHome, paymentDate, rubles, submitPayment, type Dashboard, type Method, type PaymentNotice } from '@/api/home';
import { ButtonLink } from '@/components/ui/button/Button';
import { ProgressCircle } from '@/components/ui/progressCircle/ProgressCircle';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';

interface ProgressBarProps { 
  label: string;
  valueText: string;
  progress: number;
}

function ProgressRow({ label, valueText, progress }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(1, progress));

  return (
    <View style={styles.progressBlock}>
      <View style={styles.rowBetween}>
        <Text style={styles.progressLabel}>{label}</Text>
        <Text style={styles.progressValue}>{valueText}</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${clamped * 100}%` }]} />
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { account } = useSession();
  const [home, setHome] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<{title: string; body: string} | null>(null);
  const [notice, setNotice] = useState<PaymentNotice | null>(null);
  const pending = useRef<Partial<Record<Method, string>>>({});
  const shown = useRef(new Set<string>());
  const locked = useRef(false);

  async function refresh(action?: Method | 'claim') {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      let result: Dashboard;
      if (action === 'claim') {
        result = await claimChallenge();
        setDetail({ title: 'Задание выполнено', body: 'Включён шанс ×3 до конца недели. В лигу добавлено 50 очков.' });
      } 
      else if (action) {
        const id = pending.current[action] ??= demoId();
        result = await submitPayment(id, action);
        delete pending.current[action];
        if (result.notification && !shown.current.has(result.notification.id)) {
          shown.current.add(result.notification.id);
          setNotice(result.notification);
          void showSystemNotice(result.notification).catch(() => undefined);
        }
      } 
      else {
        result = await loadHome();
      }
      setHome(result);
    } 

    catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось связаться с API');
    } 
    
    finally {
      locked.current = false;
      setBusy(false);
    }
  }

  // проверка
  useEffect(() => {
    let active = true;
    void loadHome().then(
      data => { if (active) setHome(data); },
      () => { if (active) setError('Не удалось загрузить оплаты. Проверьте подключение к API.'); },
    );
    return () => { active = false; };
  }, []);

  if (!home) return(
    <SafeAreaView style={{ flex: 1, padding: 18 }}>
      <Text>{error || 'Загружаем историю оплат…'}</Text>
      {!!error && <ButtonLink title="Повторить" onPress={() => refresh()} />}
    </SafeAreaView>
  );

  //история оплат
  const payments = home.history.map(row => ({
    id: row.id, title: row.shop, icon: <Image source={require('@/assets/icons/svgs/market.svg')} style={{ width: 18, height: 18 }} /> ,
    meta: paymentDate(row.paidAt) + ' · ' + (row.method==='smile'?'Улыбкой':'Картой'),
    amount: rubles(row.amount),
    status: row.pending ? 'Бонусы в обработке' : row.method==='card' ? 'Оплата картой' : row.amount<15000 ? 'Серия сохранена' : 'Учтено',
  }));

  //для даты
  const startDate = new Date();
  const endDate = new Date();
  endDate.setDate(startDate.getDate() + 7);

  return (
    <ThemedView style={styles.container}>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <GradientCard />
        <SafeAreaView style={styles.safeArea}>
          {/* Хэдер */}
          <View style={[styles.header, styles.rowBetween]}>
            <Text style={styles.headerTitle}>СберУлыбка</Text>
            {account && <Pressable accessibilityRole="button" accessibilityLabel="Мой профиль" onPress={() => router.push({ pathname: '/profile/[id]', params: { id: 'me' } })}><Avatar profile={account} size={44} /></Pressable>}
          </View>
          <View style={{display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
            <Text style={styles.headerTitle}>Моя неделя</Text>
            <Text style={styles.data}>{startDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })} - {endDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</Text>
          </View>

          {/* Доля улыбок за неделю */}
          <View style={styles.mainContainer}>
            <View style={{ flex: 1 }}>
              <Text style={styles.containerTitle}>Доля улыбок за неделю</Text>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <ProgressCircle valueText={home.percent + "%"} progress={home.percent / 100} />
                <View>
                  <Text style={styles.title}>{home.smiles} из {home.total} оплат</Text>
                  <Text style={styles.textP}>улыбкой за 7 дней</Text>
                  <View style={{display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    <View style={styles.badge}>
                      <Image
                        source={require('@/assets/icons/svgs/fire.svg')}
                        style={styles.badgeIcon}
                        contentFit="contain"
                      />
                      <Text style={styles.badgeText}>Серия · {home.streak} дн.</Text>
                    </View>
                    <View style={styles.badge}>
                      <Image
                        source={require('@/assets/icons/svgs/bolt.svg')}
                        style={styles.badgeIcon}
                        contentFit="contain"
                      />
                      <Text style={styles.badgeText}>×{home.multiplier} · {(0.5 * home.multiplier).toFixed(2).replace(".", ",")}%</Text>
                    </View>
                  </View>
                </View>
              </View>

              <ButtonLink
                title="Найти кассу рядом"
                variant="primary"
                onPress={() => router.push('/map')}
                style={{ width: '100%' }}
              />
            </View>
          </View>

          <Text style={styles.cardTitle}>Демо терминала</Text>
          <ButtonLink title="Демооплата улыбкой · 250 ₽" disabled={busy} onPress={() => refresh('smile')} />
          <ButtonLink title="Демооплата картой · 250 ₽" variant="outline" disabled={busy} onPress={() => refresh('card')} />
          {notice && <View style={[styles.challengeCard, { marginTop: 12 }]} accessibilityLiveRegion="polite">
            <Text style={styles.cardTitle}>{notice.title}</Text>
            <Text style={styles.challengeSubtitle}>{notice.body}</Text>
            <ButtonLink title="Понятно" variant="outline" onPress={() => setNotice(null)} />
          </View>}
          <View style={{ height: 14 }} />
          {!!error && <Text accessibilityRole="alert">{error}</Text>}
          {!!error && <Text accessibilityRole="alert">{error}</Text>}

          {/* Задание недели */}
          <Text style={styles.headerTitle}>Задание недели</Text>

          <View style={styles.challengeCard}>
            <View style={styles.challengeTop}>
              <View style={styles.challengeLeft}>
                <View style={styles.targetIconBox}>
                  <Image
                    source={require('@/assets/icons/svgs/target.svg')}
                    style={styles.smallIcon}
                    contentFit="contain"
                  />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.cardTitle}>Челлендж «7 дней»</Text>
                  <Text style={styles.challengeSubtitle}>{Number(home.shareMet) + Number(home.qualified >= 5)} из 2 испытаний</Text>
                </View>
              </View>

            </View>

            <ProgressRow label="Наберите 70% доли улыбок" valueText={home.percent + "%"} progress={home.percent / 70} />
            <ProgressRow label="Совершите 5 покупок улыбкой от 150 ₽" valueText={Math.min(home.qualified, 5) + " из 5"} progress={home.qualified / 5} />

            <View style={styles.challengeFooter}>
              <View style={styles.rewardRow}>

                <Text style={styles.boldDarkText}>Награда: шанс ×3 и 50 очков в лиге</Text>
              </View>

              <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.rulesButton} onPress={() => {
                if (home.canClaim) void refresh('claim');
                else setDetail({
                  title: home.challengeClaimed ? 'Испытания завершены. Награда получена.' : 'Испытания недели',
                  body: home.challengeClaimed ? 'Поздравляем! Вы получили награду!' 
                  : 'Нужно набрать 70% доли улыбок за последние 7 дней и сделать 5 оплат улыбкой от 150 ₽. Награду можно получить один раз за календарную неделю.',
                });
              }}>
                <Text style={styles.rulesButtonText}>{home.challengeClaimed ? 'Получено' : home.canClaim ? 'Забрать награду' : 'Задания'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Счастливый чек */}
          <View style={styles.happyCheckCard}>
            <View style={styles.happyCheckTextCol}>
              <Text style={[styles.cardTitle, { fontSize: 21, marginBottom: 6 }]}>Счастливый чек</Text>
              <Text style={styles.happyCheckDesc}>
                Верните до 2 000 бонусов{'\n'}Спасибо за одну покупку
              </Text>
              <TouchableOpacity style={styles.howItWorksBtn} onPress={() => setDetail({ title: 'Счастливый чек', body: 'За оплату улыбкой от 150 ₽ в акции можно получить до 2 000 бонусов Спасибо. В этом демо пример начисления доступен во вкладке «Бонусы».' })}>
                <Text style={styles.boldDarkText}>Как это работает →</Text>
              </TouchableOpacity>
            </View>

            <View>
              <Image
                source={require('@/assets/icons/svgs/verity.svg')}
                style={{ width: 90, height: 74 }}
              />
            </View>
          </View>

          {/* Достижения */}
          <View>

          </View>

          {/* История */}
          <View style={[styles.rowBetween, { marginBottom: 12, marginTop: 4 }]}>
            <Text style={[styles.headerTitle, { marginBottom: 0 }]}>История</Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => setDetail({ title: 'История оплат', body: payments.map(item => item.title + ' · ' + item.amount + '\n' + item.meta).join('\n\n') || 'Покупок пока нет' })}>
              <Text style={styles.allLink}>Все ›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.paymentsCard}>
            {payments.slice(0, 3).map((item, idx) => (
              <TouchableOpacity accessibilityRole="button" onPress={() => setDetail({ title: item.title, body: [item.meta, item.amount, item.status].join('\n') })} key={item.id}
                style={[styles.paymentRow, idx < Math.min(payments.length, 3) - 1 && styles.paymentDivider]}
              >
                <View style={styles.paymentIconBox}>
                  {item.icon}
                </View>

                <View style={styles.paymentMain}>
                  <Text style={styles.paymentTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.paymentMeta} numberOfLines={1}>{item.meta}</Text>
                </View>

                <View style={styles.paymentRight}>
                  <Text style={styles.paymentAmount}>{item.amount}</Text>
                  <Text style={styles.paymentStatus} numberOfLines={1}>{item.status}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>


        <DetailSheet detail={detail} onClose={() => setDetail(null)} />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';
const greenAccent = '#148F2C';
const softGreenBg = '#DCFCE7';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
  header: { marginVertical: 12 },
  containerTitle: { fontFamily: fontBold, fontSize: 18, color: '#000000', marginBottom: 12 },
  headerTitle: { fontFamily: fontBold, fontSize: 24, color: '#000000', marginBottom: 8 },
  headerText: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#506761' },
  sectionTitle: { fontFamily: fontBold, fontSize: 18, color: '#000000', marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: fontBold, fontSize: 17, color: '#000000' },
  boldDarkText: { fontFamily: fontBold, fontSize: 14, color: '#000000' },
  pillGreen: { backgroundColor: softGreenBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  pillGreenText: { fontFamily: fontBold, fontSize: 12, color: greenAccent },

  mainContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 16,
    borderRadius: 24,
    backgroundColor: '#ffffff',
  },
  title: { fontFamily: fontBold, fontSize: 18, color: '#000000' },
  textP: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#000000' },
  data: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#000000' },
  percent: { fontFamily: fontBold, fontSize: 58, color: '#000000' },
  badge: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    marginTop: 6,
    marginBottom: 6,
    marginRight: 6,
    backgroundColor: '#E6F3DC',
    borderRadius: 12,
  },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#000000' },

  challengeCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  challengeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  challengeLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 },
  targetIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E6F3DC',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  badgeIcon: {width: 14, height: 14, marginRight: 4},
  smallIcon: { width: 20, height: 20 },
  challengeSubtitle: { fontFamily: fontRegular, fontSize: 13, color: '#000000' },

  progressBlock: { marginBottom: 12 },
  progressLabel: { fontFamily: fontRegular, fontSize: 14, color: '#2B3A35', marginBottom: 6 },
  progressValue: { fontFamily: fontBold, fontSize: 14, color: '#000000', marginBottom: 6 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: '#E5E7EB', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: greenAccent },

  challengeFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  rewardRow: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  rewardIcon: { fontSize: 15, marginRight: 6 },
  rulesButton: { backgroundColor: softGreenBg, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  rulesButtonText: { fontFamily: fontBold, fontSize: 14, color: '#14532D' },

  happyCheckCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
  },
  happyCheckTextCol: { flex: 1, paddingRight: 12 },
  happyCheckDesc: { fontFamily: fontRegular, fontSize: 13, lineHeight: 18, color: '#4B4428', marginBottom: 10 },
  howItWorksBtn: { alignSelf: 'flex-start' },



  allLink: { fontFamily: fontBold, fontSize: 15, color: greenAccent },
  paymentsCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  paymentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  paymentDivider: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  paymentIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E6F4EA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  paymentMain: { flex: 1, paddingRight: 8 },
  paymentTitle: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  paymentMeta: { fontFamily: fontRegular, fontSize: 13, color: '#64748B', marginTop: 2 },
  paymentRight: { alignItems: 'flex-end' },
  paymentAmount: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  paymentStatus: { fontFamily: fontRegular, fontSize: 12, color: greenAccent, marginTop: 2 },
});
