import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { loadHome, updateTrust } from '@/api/home';
import { DetailSheet } from '@/components/demo-ui';
import { InfoList, type InfoItem } from '@/components/info-list';
import { FadeInItem } from '@/components/Motion';
import { ThemedView } from '@/components/themed-view';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard';
import { TopBar } from '@/components/ui/TopBar';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSession } from '@/services/session';

const LIMITS = [500, 1000, 2500, 5000] as const;
const formatLimit = (val: number) => val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const questions: InfoItem[] = [
  {
    title: 'Как оплатить на кассе?',
    icon: require('@/assets/icons/svgs/market.svg'),
    body: 'Выберите оплату улыбкой на терминале или попросите кассира. Посмотрите в камеру и дождитесь подтверждения.',
  },
  {
    title: 'Кто видит моё лицо?',
    icon: require('@/assets/icons/svgs/search.svg'),
    body: 'Кассир и магазин не получают ваше фото — терминал сверяет 3D-биометрию и передаёт только результат оплаты.',
  },
  {
    title: 'Что будет при возврате товара?',
    icon: require('@/assets/icons/svgs/shield.svg'),
    body: 'По правилам СберСпасибо кэшбэк за возвращённую покупку не должен уводить счёт в минус, поэтому в «СберУлыбке» мы не списываем уже зачисленные бонусы, не сбрасываем серию и не отбираем достижения. Заморозка 14 дней действует только на призы «Счастливого чека».',
  },
  {
    title: 'Когда придут бонусы?',
    icon: require('@/assets/icons/svgs/gift.svg'),
    body: 'Купоны партнёров за испытания открываются сразу после выполнения задания, серия оплат повышает шанс в «Счастливом чеке» до ×5, а призы «Счастливого чека» зачисляются после 14-дневного холда.',
  },
];

export default function TrustScreen() {
  const { syncFromDashboard } = useSession();
  const { data, reload } = useDemoData(loadHome);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) syncFromDashboard(data);
  }, [data, syncFromDashboard]);

  const limit = data?.trust?.noPinLimit ?? 1000;
  const paused = data?.trust?.smilePaused ?? false;

  async function cycleLimit() {
    if (saving) return;
    const nextIdx = (LIMITS.indexOf(limit as (typeof LIMITS)[number]) + 1) % LIMITS.length;
    setSaving(true);
    try {
      await updateTrust({ noPinLimit: LIMITS[nextIdx] });
      reload();
    } finally {
      setSaving(false);
    }
  }

  async function togglePause(val: boolean) {
    if (saving) return;
    setSaving(true);
    try {
      await updateTrust({ smilePaused: val });
      reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <TopBar balance={data?.balance} pendingBonuses={data?.pendingBonuses} />
          <Text style={styles.title}>Доверие</Text>

          {/* Первая оплата улыбкой */}
          <FadeInItem delay={0}>
            <View style={styles.card}>
              <View style={styles.badge}>
                <Image source={require('@/assets/icons/svgs/clock.svg')} style={styles.badgeIcon} contentFit="contain" />
                <Text style={styles.badgeText}>Около минуты</Text>
              </View>
              <Text style={styles.cardTitle}>Первая оплата улыбкой</Text>
              <Text style={styles.cardDesc}>Три простых шага и уверенность на кассе с первой покупки.</Text>
              <ButtonLink
                title="Открыть памятку"
                onPress={() =>
                  setDetail({
                    title: 'Как оплатить улыбкой',
                    body: '1. Найдите кассу на карте.\n2. Выберите оплату улыбкой на терминале.\n3. После оплаты проверьте баланс и историю на «Главной».',
                  })
                }
              />
            </View>
          </FadeInItem>

          <FadeInItem delay={70}>
            <Text style={styles.section}>Контроль оплаты</Text>
            <View style={styles.listCard}>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.controlRow}
                disabled={saving}
                onPress={() => void cycleLimit()}
              >
                <View style={styles.iconBox}>
                  <Image source={require('@/assets/icons/svgs/lock.svg')} style={styles.icon} contentFit="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Лимит без кода улыбки</Text>
                  <Text style={styles.muted}>Сейчас до {formatLimit(limit)} ₽ · нажмите для смены</Text>
                </View>
                <Text style={styles.limitChip}>{formatLimit(limit)} ₽</Text>
              </TouchableOpacity>

              <View style={[styles.controlRow, styles.divider]}>
                <View style={styles.iconBox}>
                  <Image source={require('@/assets/icons/svgs/shield.svg')} style={styles.icon} contentFit="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Пауза оплаты улыбкой</Text>
                  <Text style={styles.muted}>{paused ? 'Оплата приостановлена' : 'Оплата доступна'}</Text>
                </View>
                <Switch
                  value={paused}
                  disabled={saving}
                  trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                  thumbColor={paused ? '#148F2C' : '#F8FAFC'}
                  onValueChange={(v) => void togglePause(v)}
                />
              </View>
            </View>
          </FadeInItem>

          <FadeInItem delay={140}>
            <Text style={styles.section}>Частые вопросы</Text>
            <InfoList items={questions} onSelect={setDetail} />
          </FadeInItem>
        </ScrollView>
      </SafeAreaView>
      <DetailSheet detail={detail} onClose={() => setDetail(null)} />
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontRegular = 'OpenSans_400Regular';

const cardShadow = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  shadowColor: '#0F2A22',
  shadowOpacity: 0.05,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F3F3F3' },
  safeArea: { flex: 1, zIndex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 100 },
  title: { fontFamily: fontBold, fontSize: 30, color: '#000000', marginBottom: 12 },
  section: { fontFamily: fontBold, fontSize: 21, color: '#000000', marginTop: 18, marginBottom: 12 },
  muted: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },
  card: { ...cardShadow, padding: 18 },
  cardTitle: { fontFamily: fontBold, fontSize: 20, color: '#000000', marginTop: 8 },
  cardDesc: { fontFamily: fontRegular, fontSize: 14, color: '#506761', marginTop: 4, lineHeight: 20 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#E6F4EA',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeIcon: { width: 14, height: 14 },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: '#102B25' },

  listCard: { ...cardShadow, overflow: 'hidden' },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 20, height: 20 },
  rowTitle: { fontFamily: fontBold, fontSize: 15, color: '#000000' },
  limitChip: { fontFamily: fontBold, fontSize: 13, color: '#148F2C', backgroundColor: '#E6F4EA', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
});
