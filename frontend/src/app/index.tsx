import React, { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { Dashboard, demoId, loadHome } from '../api/home';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';

import { ThemedView } from '@/components/themed-view';

import { ButtonLink } from '@/components/ui/button/Button';

interface ProgressBarProps {
  label: string;
  valueText: string;
  progress: number; // 0..1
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
  const [home, setHome] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<string | undefined>(undefined);
  const locked = useRef(false);
  async function refresh(pay = false) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      if (pay) pending.current ??= demoId();
      setHome(await loadHome(pay ? pending.current : undefined));
      if (pay) pending.current = undefined;
    } catch {
      setError('Не удалось связаться с API. Проверьте адрес сервера и повторите.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  useEffect(() => { void refresh(); }, []);
  if (!home) return <SafeAreaView style={styles.safeArea}><Text>{error || 'Загружаем историю оплат…'}</Text>{!!error && <ButtonLink title="Повторить" onPress={() => refresh()} />}</SafeAreaView>;
  const payments = home.history.map(row => ({
    id:row.id, title:row.shop, icon:row.method==='smile'?'☺':'▣',
    meta:new Date(row.paidAt).toLocaleDateString('ru-RU')+' · '+(row.method==='smile'?'Улыбкой':'Картой'),
    amount:(row.amount/100).toLocaleString('ru-RU')+' ₽',
    status:row.pending?'Бонусы в обработке':row.method==='card'?'Оплата картой':row.amount<15000?'Серия сохранена':'Учтено',
  }));
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>СберУлыбка</Text>
          </View>

          <View style={styles.mainContainer}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Доля улыбок за неделю</Text>
              <View style={{ flexDirection: 'row', gap: 22 }}>
                <Text style={styles.percent}>{home.percent}%</Text>
                <View>
                  <Text style={styles.title}>{home.smiles} из {home.total} оплат</Text>
                  <Text style={styles.textP}>улыбкой за 7 дней</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>Серия дней: {home.streak}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>×{home.multiplier} · {(0.5 * home.multiplier).toFixed(2).replace('.', ',')}%</Text>
                  </View>
                </View>
              </View>

              <ButtonLink
                title="Найти кассу рядом"
                variant="secondary"
                onPress={() => router.push('/map')}
                style={{ width: '100%' }}
              />
            </View>
          </View>

          <ButtonLink title="Демооплата улыбкой · 250 ₽" loading={busy} onPress={() => refresh(true)} />
          {!!error && <Text accessibilityRole="alert">{error}</Text>}
          {/* Задание недели */}
          <Text style={styles.sectionTitle}>Задание недели</Text>

          <View style={styles.challengeCard}>
            <View style={styles.challengeTop}>
              <View style={styles.challengeLeft}>
                <View style={styles.targetIconBox}>
                  <Image
                    source={require('@/assets/icons/svgs/bolt.svg')}
                    style={styles.smallIcon}
                    contentFit="contain"
                  />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.cardTitle}>Челлендж «7 дней»</Text>
                  <Text style={styles.challengeSubtitle}>{home.qualified >= 5 ? 'Покупки собраны' : 'Осталось покупок от 150 ₽: '+(5-home.qualified)}</Text>
                </View>
              </View>

              <View style={styles.pillGreen}>
                <Text style={styles.pillGreenText}>{Number(home.shareMet)+Number(home.qualified>=5)} из 2</Text>
              </View>
            </View>

            <ProgressRow label="Доля улыбок от 70%" valueText={home.percent+'%'} progress={home.percent/70} />
            <ProgressRow label="Покупки улыбкой от 150 ₽" valueText={Math.min(home.qualified,5)+' из 5'} progress={home.qualified/5} />

            <View style={styles.challengeFooter}>
              <View style={styles.rewardRow}>
                <Text style={styles.rewardIcon}>🎁</Text>
                <Text style={styles.boldDarkText}>Шанс ×3 и 50 очков</Text>
              </View>

              <TouchableOpacity style={styles.rulesButton} onPress={() => {}}>
                <Text style={styles.rulesButtonText}>Условия</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Счастливый чек */}
          <View style={styles.happyCheckCard}>
            <View style={styles.happyCheckTextCol}>
              <Text style={[styles.cardTitle, { fontSize: 18, marginBottom: 6 }]}>Счастливый чек</Text>
              <Text style={styles.happyCheckDesc}>
                Верните до 2 000 бонусов{'\n'}Спасибо за одну покупку
              </Text>
              <TouchableOpacity style={styles.howItWorksBtn} onPress={() => {}}>
                <Text style={styles.boldDarkText}>Как это работает →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.happyCheckArt}>
              <Text style={styles.coinEmoji}>☺️</Text>
            </View>
          </View>

          {/* Последние оплаты */}
          <View style={[styles.rowBetween, { marginBottom: 12, marginTop: 4 }]}>
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Последние оплаты</Text>
            <TouchableOpacity onPress={() => {}}>
              <Text style={styles.allLink}>Все ›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.paymentsCard}>
            {payments.map((item, idx) => (
              <View
                key={item.id}
                style={[styles.paymentRow, idx < payments.length - 1 && styles.paymentDivider]}
              >
                <View style={styles.paymentIconBox}>
                  <Text style={styles.paymentIconText}>{item.icon}</Text>
                </View>

                <View style={styles.paymentMain}>
                  <Text style={styles.paymentTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.paymentMeta} numberOfLines={1}>{item.meta}</Text>
                </View>

                <View style={styles.paymentRight}>
                  <Text style={styles.paymentAmount}>{item.amount}</Text>
                  <Text style={styles.paymentStatus} numberOfLines={1}>{item.status}</Text>
                </View>
              </View>
            ))}
          </View>

        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';
const darkGreenText = '#102B25';
const greenAccent = '#15803D';
const softGreenBg = '#DCFCE7';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
  header: { marginVertical: 12 },
  headerTitle: { fontFamily: fontBold, fontSize: 24, color: darkGreenText },
  headerText: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#506761' },
  sectionTitle: { fontFamily: fontBold, fontSize: 18, color: darkGreenText, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: fontBold, fontSize: 16, color: darkGreenText },
  boldDarkText: { fontFamily: fontBold, fontSize: 14, color: darkGreenText },
  pillGreen: { backgroundColor: softGreenBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  pillGreenText: { fontFamily: fontBold, fontSize: 12, color: greenAccent },

  mainContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 16,
    borderRadius: 24,
    backgroundColor: '#0e573e',
  },
  title: { fontFamily: fontBold, fontSize: 18, color: '#fff' },
  textP: { fontFamily: fontRegular, fontSize: 14, lineHeight: 24, color: '#B8D9C7' },
  percent: { fontFamily: fontBold, fontSize: 58, color: '#fff' },
  badge: {
    alignItems: 'flex-start',
    padding: 4,
    marginBottom: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
  },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#fff' },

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
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  smallIcon: { width: 20, height: 20 },
  challengeSubtitle: { fontFamily: fontRegular, fontSize: 13, color: '#5C6F68', marginTop: 2 },

  progressBlock: { marginBottom: 12 },
  progressLabel: { fontFamily: fontRegular, fontSize: 14, color: '#2B3A35', marginBottom: 6 },
  progressValue: { fontFamily: fontBold, fontSize: 14, color: darkGreenText, marginBottom: 6 },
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
    backgroundColor: '#FDF0B8',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
  },
  happyCheckTextCol: { flex: 1, paddingRight: 12 },
  happyCheckDesc: { fontFamily: fontRegular, fontSize: 13, lineHeight: 18, color: '#4B4428', marginBottom: 10 },
  howItWorksBtn: { alignSelf: 'flex-start' },
  happyCheckArt: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FACC15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coinEmoji: { fontSize: 32 },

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
  paymentIconText: { fontSize: 18, color: greenAccent, fontWeight: '700' },
  paymentMain: { flex: 1, paddingRight: 8 },
  paymentTitle: { fontFamily: fontBold, fontSize: 15, color: darkGreenText },
  paymentMeta: { fontFamily: fontRegular, fontSize: 13, color: '#64748B', marginTop: 2 },
  paymentRight: { alignItems: 'flex-end' },
  paymentAmount: { fontFamily: fontBold, fontSize: 15, color: darkGreenText },
  paymentStatus: { fontFamily: fontRegular, fontSize: 12, color: greenAccent, marginTop: 2 },
});


