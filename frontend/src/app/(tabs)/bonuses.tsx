import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';

import {
  claimStreak,
  dayCount,
  formatPending,
  loadHome,
  paymentDate,
} from '@/api/home';
import { useDemoData } from '@/hooks/use-demo-data';
import { useSession } from '@/services/session';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard';
import { TopBar } from '@/components/TopBar';
import {
  AnimatedSegmentTabs,
  RewardCelebrationModal,
  ShimmerCard,
  SpasiboLogo,
  hapticTap,
} from '@/components/AnimatedPrimitives';
import { DetailSheet } from '@/components/demo-ui';
import { ButtonLink } from '@/components/ui/button/Button';

type BonusFilter = 'all' | 'pending' | 'credited';

interface PromoCode {
  code: string;
  discount: string;
  shop: string;
  terms: string;
  hint: string;
  icon: number;
}

const PROMO_CODES: PromoCode[] = [
  {
    code: 'KUPER2026',
    discount: 'Скидка 20% на заказ',
    shop: 'Купер',
    terms: 'От 1 500 ₽ · для всех',
    hint: 'Введите промокод при оформлении доставки продуктов в приложении Купер.',
    icon: require('@/assets/icons/pngs/partners/kuper.png'),
  },
  {
    code: 'YEDA2026',
    discount: 'Скидка 20% на всё меню',
    shop: 'Яндекс Еда',
    terms: 'Без минимального чека',
    hint: 'Примените код в корзине Яндекс Еды и оплатите удобным способом.',
    icon: require('@/assets/icons/pngs/partners/yandexeda.jpg'),
  },
  {
    code: 'OKKOTHX26',
    discount: 'Подписка на 30 дней',
    shop: 'Окко',
    terms: 'Кино и сериалы бесплатно',
    hint: 'Активируйте промокод в профиле онлайн-кинотеатра Окко.',
    icon: require('@/assets/icons/pngs/partners/okko.png'),
  },
];

export default function BonusesScreen() {
  const { syncFromDashboard } = useSession();
  const { data, error, reload } = useDemoData(loadHome);
  const [filter, setFilter] = useState<BonusFilter>('all');
  const [selectedPromo, setSelectedPromo] = useState<PromoCode | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [celebration, setCelebration] = useState<{ headline: string; subtitle: string } | null>(null);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);

  const nextMilestone =
    data?.streakRewards.find((s) => s.done && !s.claimed) ??
    data?.streakRewards.find((s) => !s.done);

  const history = data
    ? [
        ...data.rewards.map((row) => ({
          id: row.id,
          title: row.title,
          bonusText: `${row.bonus >= 0 ? '+' : ''}${row.bonus.toLocaleString('ru-RU')}`,
          date: row.claimedAt,
          status: 'Начислено',
          kind: 'credited' as const,
          icon: require('@/assets/icons/svgs/gift.svg'),
        })),
        ...data.history
          .filter((row) => row.pending > 0)
          .map((row) => ({
            id: row.id,
            title: `Счастливый чек · ${row.shop}`,
            bonusText: `+${formatPending(row.pending)}`,
            date: row.paidAt,
            status: 'В обработке',
            kind: 'pending' as const,
            icon: require('@/assets/icons/svgs/clock.svg'),
          })),
      ]
        .filter((row) => filter === 'all' || row.kind === filter)
        .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    : [];

  async function handleClaimMilestone(days: number, bonus: number) {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await claimStreak(days);
      syncFromDashboard(updated);
      setCelebration({
        headline: `+${bonus} Спасибо`,
        subtitle: `Награда за серию ${dayCount(days)} зачислена`,
      });
      reload();
    } finally {
      setBusy(false);
    }
  }

  function copyPromo(code: string) {
    hapticTap('light');
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code).catch(() => undefined);
    }
    setCopiedCode(true);
  }

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea}>
          <TopBar
            balance={data?.balance}
            multiplier={data?.multiplier}
            hasPending={(data?.pendingBonuses ?? 0) > 0}
          />

          <Text style={styles.headerTitle}>Бонусы</Text>

          {!data && !error ? (
            <>
              <ShimmerCard height={160} />
              <ShimmerCard height={120} />
              <ShimmerCard height={140} />
            </>
          ) : error ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{error}</Text>
              <ButtonLink title="Повторить" onPress={reload} />
            </View>
          ) : data ? (
            <>
              {/* Hero-карта баланса */}
              <Animated.View entering={FadeInDown.duration(240)} style={styles.heroCard}>
                <View style={styles.rowBetween}>
                  <View style={styles.spasiboRow}>
                    <SpasiboLogo size={26} />
                    <Text style={styles.heroLabel}>Доступно сейчас</Text>
                  </View>
                  <View style={styles.multChip}>
                    <Text style={styles.multChipText}>Шанс ×{data.multiplier}</Text>
                  </View>
                </View>

                <Text style={styles.heroAmount}>{data.balance.toLocaleString('ru-RU')}</Text>
                <Text style={styles.heroUnit}>бонусов Спасибо</Text>

                <View style={styles.pendingStrip}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pendingLabel}>В обработке (холд 14 дней)</Text>
                    <Text style={styles.pendingValue}>
                      +{formatPending(data.pendingBonuses)} Спасибо
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      setDetail({
                        title: 'Бонусы в обработке',
                        body: 'Выигрыши по Счастливому чеку размораживаются через 14 дней после покупки — защита от возвратов.',
                      })
                    }
                  >
                    <Text style={styles.moreLink}>Подробнее</Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>

              {/* Ближайшая награда за серию */}
              <Text style={styles.sectionTitle}>Ближайшая награда</Text>
              <View style={styles.card}>
                {nextMilestone ? (
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.cardTitle}>
                        +{nextMilestone.bonus} Спасибо за {dayCount(nextMilestone.days)}
                      </Text>
                      <Text style={styles.cardSub}>
                        {nextMilestone.done && !nextMilestone.claimed
                          ? 'Серия достигнута — заберите бонусы'
                          : `Прогресс: ${nextMilestone.progress} из ${nextMilestone.days} дн.`}
                      </Text>
                    </View>
                    {nextMilestone.done && !nextMilestone.claimed ? (
                      <Pressable
                        disabled={busy}
                        onPress={() => {
                          hapticTap('medium');
                          void handleClaimMilestone(nextMilestone.days, nextMilestone.bonus);
                        }}
                        style={styles.claimBtn}
                      >
                        <Text style={styles.claimBtnText}>Забрать</Text>
                      </Pressable>
                    ) : (
                      <View style={styles.daysBadge}>
                        <Text style={styles.daysBadgeText}>
                          {nextMilestone.progress}/{nextMilestone.days}
                        </Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <Text style={styles.cardSub}>Все награды серии уже получены!</Text>
                )}
              </View>

              {/* Промокоды партнёров (из main и нового Figma) */}
              <Text style={styles.sectionTitle}>Промокоды партнёров</Text>
              <View style={styles.promoList}>
                {PROMO_CODES.map((promo) => (
                  <TouchableOpacity
                    key={promo.code}
                    accessibilityRole="button"
                    onPress={() => {
                      hapticTap('light');
                      setCopiedCode(false);
                      setSelectedPromo(promo);
                    }}
                    style={styles.promoCard}
                  >
                    <Image source={promo.icon} style={styles.partnerLogo} contentFit="cover" />
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.cardSub}>{promo.shop}</Text>
                      <Text style={styles.cardTitle}>{promo.discount}</Text>
                      <Text style={styles.promoTerms}>{promo.terms}</Text>
                    </View>
                    <View style={styles.codePill}>
                      <Text style={styles.codeText}>{promo.code}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>

              {/* История начислений */}
              <Text style={[styles.sectionTitle, { marginTop: 16 }]}>История начислений</Text>
              <AnimatedSegmentTabs
                value={filter}
                onChange={setFilter}
                options={[
                  { id: 'all', label: 'Все' },
                  { id: 'pending', label: 'В обработке' },
                  { id: 'credited', label: 'Начислено' },
                ]}
                style={{ marginBottom: 12 }}
              />

              {history.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardSub}>Начислений в этой категории пока нет</Text>
                </View>
              ) : (
                <View style={styles.ledgerCard}>
                  {history.map((row, idx) => (
                    <React.Fragment key={row.id}>
                      {idx > 0 && <View style={styles.divider} />}
                      <View style={styles.ledgerRow}>
                        <View
                          style={[
                            styles.ledgerIcon,
                            row.kind === 'pending' ? { backgroundColor: '#FEF3C7' } : { backgroundColor: '#E6F4EA' },
                          ]}
                        >
                          <Image source={row.icon} style={{ width: 20, height: 20 }} contentFit="contain" />
                        </View>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.ledgerTitle} numberOfLines={1}>{row.title}</Text>
                          <Text style={styles.ledgerSub}>{paymentDate(row.date)} · {row.status}</Text>
                        </View>
                        <Text style={styles.ledgerAmt}>{row.bonusText}</Text>
                      </View>
                    </React.Fragment>
                  ))}
                </View>
              )}
            </>
          ) : null}

          {/* Модал промокода (как в новом Figma 291:798 / 291:806) */}
          <Modal
            visible={selectedPromo !== null}
            transparent
            animationType="fade"
            onRequestClose={() => setSelectedPromo(null)}
          >
            <View style={styles.modalOverlay}>
              <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedPromo(null)} />
              {selectedPromo && (
                <View style={styles.promoModal}>
                  <Image source={selectedPromo.icon} style={styles.promoModalLogo} contentFit="cover" />
                  <Text style={styles.cardSub}>{selectedPromo.shop}</Text>
                  <Text style={styles.promoModalTitle}>{selectedPromo.discount}</Text>
                  <Text style={styles.promoModalHint}>{selectedPromo.hint}</Text>

                  <Pressable onPress={() => copyPromo(selectedPromo.code)} style={styles.promoBigCodeBox}>
                    <Text selectable style={styles.promoBigCode}>{selectedPromo.code}</Text>
                    <Text style={styles.promoCopyNote}>
                      {copiedCode ? 'Скопировано ✓' : 'Нажмите, чтобы скопировать'}
                    </Text>
                  </Pressable>

                  <ButtonLink
                    title={copiedCode ? 'Код скопирован' : 'Скопировать код'}
                    onPress={() => copyPromo(selectedPromo.code)}
                    style={{ width: '100%' }}
                  />
                  <ButtonLink
                    title="Закрыть"
                    variant="outline"
                    onPress={() => setSelectedPromo(null)}
                    style={{ width: '100%' }}
                  />
                </View>
              )}
            </View>
          </Modal>

          <DetailSheet detail={detail} onClose={() => setDetail(null)} />
          <RewardCelebrationModal
            visible={celebration !== null}
            title="Награда получена!"
            headline={celebration?.headline ?? ''}
            subtitle={celebration?.subtitle ?? ''}
            onClose={() => setCelebration(null)}
          />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const darkInk = '#102B25';
const green = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 96 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 28, color: darkInk, marginBottom: 12 },

  heroCard: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: '#E6ECE9' },
  spasiboRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroLabel: { fontFamily: 'OpenSans_600SemiBold', fontSize: 14, color: '#506761' },
  multChip: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  multChipText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: green },
  heroAmount: { fontFamily: 'OpenSans_700Bold', fontSize: 40, color: darkInk, marginTop: 8 },
  heroUnit: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#506761' },
  pendingStrip: { flexDirection: 'row', alignItems: 'center', marginTop: 14, padding: 12, borderRadius: 16, backgroundColor: '#F3F7F4' },
  pendingLabel: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761' },
  pendingValue: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: darkInk, marginTop: 1 },
  moreLink: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },

  sectionTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: darkInk, marginBottom: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#E6ECE9' },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: darkInk },
  cardSub: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761', marginTop: 2 },
  claimBtn: { backgroundColor: green, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  claimBtnText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: '#FFFFFF' },
  daysBadge: { backgroundColor: '#E6F4EA', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 },
  daysBadgeText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },

  promoList: { gap: 10 },
  promoCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E6ECE9' },
  partnerLogo: { width: 48, height: 48, borderRadius: 14 },
  promoTerms: { fontFamily: 'OpenSans_400Regular', fontSize: 11, color: '#64748B', marginTop: 1 },
  codePill: { borderWidth: 1, borderStyle: 'dashed', borderColor: green, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6 },
  codeText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: green },

  ledgerCard: { backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 14, borderWidth: 1, borderColor: '#E6ECE9' },
  ledgerRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13 },
  divider: { height: 1, backgroundColor: '#F1F5F9' },
  ledgerIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  ledgerTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: darkInk },
  ledgerSub: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#64748B', marginTop: 1 },
  ledgerAmt: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: green },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(16, 43, 37, 0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  promoModal: { width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF', borderRadius: 28, padding: 22, alignItems: 'center' },
  promoModalLogo: { width: 64, height: 64, borderRadius: 18, marginBottom: 8 },
  promoModalTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: darkInk, textAlign: 'center', marginTop: 2 },
  promoModalHint: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', textAlign: 'center', marginTop: 6, marginBottom: 14 },
  promoBigCodeBox: { width: '100%', backgroundColor: '#ECFDF3', borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: green, padding: 14, alignItems: 'center', marginBottom: 6 },
  promoBigCode: { fontFamily: 'OpenSans_700Bold', fontSize: 22, color: green, letterSpacing: 1 },
  promoCopyNote: { fontFamily: 'OpenSans_600SemiBold', fontSize: 11, color: '#506761', marginTop: 4 },
});
