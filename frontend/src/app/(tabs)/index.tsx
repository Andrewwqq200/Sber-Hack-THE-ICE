import React, { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { DetailSheet } from '@/components/demo-ui';
import { TopBar } from '@/components/TopBar';
import {
  OnboardingModal,
  RewardCelebrationModal,
  ShimmerCard,
  SpasiboPill,
  SwipeCardCarousel,
  hapticTap,
} from '@/components/AnimatedPrimitives';
import { useSession } from '@/services/session';
import { showSystemNotice } from '@/services/notifications';
import {
  claimStreak,
  claimTrial,
  dayCount,
  demoId,
  loadHome,
  paymentDate,
  rubles,
  submitPayment,
  type Achievement,
  type Dashboard,
  type Method,
  type PaymentNotice,
} from '@/api/home';
import { ButtonLink } from '@/components/ui/button/Button';
import { ProgressCircle } from '@/components/ui/progressCircle/ProgressCircle';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';

function shopIconSource(shop: string) {
  const s = shop.toLowerCase();
  if (s.includes('кофе')) return require('@/assets/icons/svgs/coffee.svg');
  if (s.includes('аптек')) return require('@/assets/icons/svgs/pharmacy.svg');
  return require('@/assets/icons/svgs/market.svg');
}

function achievementVisual(ach: Achievement) {
  switch (ach.id) {
    case 'streak-3':
      return { src: require('@/assets/icons/svgs/fire.svg'), bg: '#FEF3C7' };
    case 'streak-7':
      return { src: require('@/assets/icons/svgs/calendar.svg'), bg: '#E0F2FE' };
    case 'five-shops':
      return { src: require('@/assets/icons/svgs/market.svg'), bg: '#EDE9FE' };
    case 'challenge':
      return { src: require('@/assets/icons/svgs/target.svg'), bg: '#FCE7F3' };
    default:
      return { src: require('@/assets/icons/svgs/cup.svg'), bg: '#DCFCE7' };
  }
}

export default function HomeScreen() {
  const { syncFromDashboard } = useSession();
  const [home, setHome] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<{ title: string; body: string } | null>(null);
  const [notice, setNotice] = useState<PaymentNotice | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [celebration, setCelebration] = useState<{
    title: string;
    headline: string;
    subtitle: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const pending = useRef<Partial<Record<Method, string>>>({});
  const shown = useRef(new Set<string>());
  const locked = useRef(false);

  async function runAction(
    action?: Method | { trialId: string; title: string; bonus: number } | { streakDays: number; bonus: number }
  ) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      let result: Dashboard;
      if (typeof action === 'object' && action !== null && 'trialId' in action) {
        result = await claimTrial(action.trialId);
        const allDone = result.challengeClaimed;
        setCelebration({
          title: allDone ? 'Испытания завершены!' : 'Награда получена!',
          headline: allDone ? `+${action.bonus} Спасибо и ×3` : `+${action.bonus} Спасибо`,
          subtitle: allDone
            ? 'Все испытания недели выполнены — включён шанс ×3 и +50 очков в лиге'
            : `Испытание «${action.title}» зачислено на баланс`,
          actionLabel: allDone ? 'Смотреть место в лиге' : 'Все испытания',
          onAction: () => {
            setCelebration(null);
            router.push(allDone ? '/league' : '/trials');
          },
        });
      } else if (typeof action === 'object' && action !== null && 'streakDays' in action) {
        result = await claimStreak(action.streakDays);
        setCelebration({
          title: 'Награда за серию!',
          headline: `+${action.bonus} Спасибо`,
          subtitle: `Серия ${dayCount(action.streakDays)} подряд — бонусы уже на балансе`,
          actionLabel: 'Открыть бонусы',
          onAction: () => {
            setCelebration(null);
            router.navigate('/bonuses');
          },
        });
      } else if (action) {
        const id = (pending.current[action] ??= demoId());
        result = await submitPayment(id, action);
        delete pending.current[action];
        hapticTap(action === 'smile' ? 'success' : 'light');
        if (result.notification && !shown.current.has(result.notification.id)) {
          shown.current.add(result.notification.id);
          setNotice(result.notification);
          void showSystemNotice(result.notification).catch(() => undefined);
        }
      } else {
        result = await loadHome();
      }
      setHome(result);
      syncFromDashboard(result);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось связаться с API');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadHome().then(
        (data) => {
          if (active) {
            setHome(data);
            setError('');
            syncFromDashboard(data);
          }
        },
        () => {
          if (active) setError('Не удалось подключиться к серверу');
        }
      );
      return () => {
        active = false;
      };
    }, [syncFromDashboard])
  );

  if (!home) {
    return (
      <ThemedView style={styles.container}>
        <GradientCard />
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.scrollContent}>
            <TopBar />
            {error ? (
              <View style={styles.mainContainer}>
                <Text style={styles.cardTitle}>{error}</Text>
                <ButtonLink title="Повторить" onPress={() => runAction()} />
              </View>
            ) : (
              <>
                <ShimmerCard height={180} />
                <ShimmerCard height={150} />
                <ShimmerCard height={160} />
              </>
            )}
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const payments = home.history.map((row) => ({
    id: row.id,
    title: row.shop,
    icon: <Image source={shopIconSource(row.shop)} style={{ width: 20, height: 20 }} contentFit="contain" />,
    meta: paymentDate(row.paidAt) + ' · ' + (row.method === 'smile' ? 'Улыбкой' : 'Картой'),
    amount: rubles(row.amount),
    status: row.pending
      ? 'Чек выиграл · 14 дн.'
      : row.method === 'card'
        ? 'Без очков'
        : row.amount < 15000
          ? 'Серия сохранена'
          : 'Учтено',
  }));

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 6);
  const endDate = new Date();

  const claimableStreak = home.streakRewards.find((s) => s.done && !s.claimed);
  const nextStreak = home.streakRewards.find((s) => !s.done);
  const claimableTrials = home.trials.filter((t) => t.done && !t.claimed).length;

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea}>
          <TopBar
            balance={home.balance}
            multiplier={home.multiplier}
            hasPending={home.pendingBonuses > 0 || claimableTrials > 0 || !!claimableStreak}
          />

          <View style={[styles.rowBetween, { marginBottom: 12 }]}>
            <Text style={styles.pageTitle}>Моя неделя</Text>
            <Text style={styles.dateRange}>
              {startDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} —{' '}
              {endDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
            </Text>
          </View>

          {/* Онбординг для первого визита (если 0 оплат) */}
          {home.total === 0 && (
            <Animated.View entering={FadeInDown.duration(220)} style={styles.welcomeCard}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.cardTitle}>Первый визит в СберУлыбку</Text>
                  <Text style={styles.mutedSmall}>Подключите улыбку за 1 минуту — первые 3 оплаты с шансом ×2</Text>
                </View>
                <Pressable
                  onPress={() => {
                    hapticTap('light');
                    setShowOnboarding(true);
                  }}
                  style={styles.welcomeBtn}
                >
                  <Text style={styles.welcomeBtnText}>Как начать</Text>
                </Pressable>
              </View>
            </Animated.View>
          )}

          {/* Доля улыбок за неделю */}
          <Animated.View entering={FadeInDown.duration(240)} style={styles.mainCard}>
            <Text style={styles.containerTitle}>Доля улыбок за неделю</Text>
            <View style={styles.weekRow}>
              <ProgressCircle valueText={home.percent + '%'} progress={home.percent / 100} />
              <View style={{ flex: 1 }}>
                <Text style={styles.bigCounter}>{home.smiles} из {home.total} оплат</Text>
                <Text style={styles.mutedText}>улыбкой за 7 дней</Text>
                <View style={styles.badgeRow}>
                  <View style={styles.badge}>
                    <Image source={require('@/assets/icons/svgs/fire.svg')} style={styles.badgeIcon} contentFit="contain" />
                    <Text style={styles.badgeText}>{dayCount(home.streak)}</Text>
                  </View>
                  <View style={[styles.badge, home.multiplier >= 3 && styles.badgeGold]}>
                    <Image source={require('@/assets/icons/svgs/bolt.svg')} style={styles.badgeIcon} contentFit="contain" />
                    <Text style={styles.badgeText}>
                      ×{home.multiplier} · {(0.5 * home.multiplier).toFixed(1).replace('.', ',')}%
                    </Text>
                  </View>
                </View>
              </View>
            </View>
            <ButtonLink
              title="Найти кассу рядом"
              variant="primary"
              onPress={() => {
                hapticTap('light');
                router.navigate('/map');
              }}
              style={{ width: '100%' }}
            />
          </Animated.View>

          {/* Панель серии оплат (3 / 10 / 30 / 100 дней) */}
          <Animated.View entering={FadeInDown.delay(50).duration(240)} style={styles.streakCard}>
            <View style={styles.rowBetween}>
              <View style={styles.streakHeaderLeft}>
                <View style={styles.fireCircle}>
                  <Image source={require('@/assets/icons/svgs/fire.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                </View>
                <View>
                  <Text style={styles.cardTitle}>Серия · {dayCount(home.streak)}</Text>
                  <Text style={styles.mutedSmall}>
                    {claimableStreak
                      ? `Доступно +${claimableStreak.bonus} Спасибо за ${dayCount(claimableStreak.days)}`
                      : nextStreak
                        ? `До +${nextStreak.bonus} Спасибо: ${nextStreak.progress}/${nextStreak.days} дн.`
                        : 'Все награды серии собраны!'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => {
                  hapticTap('light');
                  router.push('/streak');
                }}
              >
                <Text style={styles.allLink}>Все →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.milestonesRow}>
              {home.streakRewards.map((item) => {
                const canClaim = item.done && !item.claimed;
                return (
                  <Pressable
                    key={item.days}
                    disabled={busy}
                    onPress={() => {
                      if (canClaim) {
                        hapticTap('medium');
                        void runAction({ streakDays: item.days, bonus: item.bonus });
                      } else {
                        hapticTap('light');
                        router.push('/streak');
                      }
                    }}
                    style={[
                      styles.milestoneBox,
                      canClaim && styles.milestoneClaimable,
                      item.claimed && styles.milestoneClaimed,
                    ]}
                  >
                    <Text style={styles.milestoneDays}>{item.days} дн</Text>
                    <Text style={styles.milestoneReward}>+{item.bonus}</Text>
                    <View
                      style={[
                        styles.milestoneStatusPill,
                        canClaim && styles.milestoneBtnActive,
                        item.claimed && styles.milestoneBtnDone,
                      ]}
                    >
                      <Text
                        style={[
                          styles.milestoneStatusText,
                          canClaim && { color: '#FFFFFF' },
                          item.claimed && { color: '#148F2C' },
                        ]}
                        numberOfLines={1}
                      >
                        {item.claimed ? '✓' : canClaim ? 'Забрать' : `${item.progress}/${item.days}`}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>

          {/* Испытания недели (переработанные из main) */}
          <View style={[styles.rowBetween, { marginBottom: 8 }]}>
            <Text style={[styles.sectionHeading, { marginBottom: 0 }]}>Испытания недели</Text>
            <TouchableOpacity
              onPress={() => {
                hapticTap('light');
                router.push('/trials');
              }}
            >
              <Text style={styles.allLink}>Все →</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.trialsCard}>
            {home.trials.map((t, idx) => {
              const pct = Math.max(0, Math.min(1, t.progress / Math.max(1, t.target)));
              const canTake = t.done && !t.claimed;
              return (
                <View key={t.id} style={idx > 0 ? styles.trialDivider : undefined}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.cardTitle}>{t.title}</Text>
                      <Text style={styles.mutedSmall}>{t.description}</Text>
                    </View>
                    <SpasiboPill bonus={t.bonus} />
                  </View>

                  <View style={styles.trialBarRow}>
                    <View style={[styles.progressTrack, { flex: 1 }]}>
                      <View style={[styles.progressFill, { width: `${pct * 100}%` }]} />
                    </View>
                    <Text style={styles.progressValue}>{t.progress}/{t.target}</Text>
                    {canTake ? (
                      <Pressable
                        disabled={busy}
                        onPress={() => {
                          hapticTap('medium');
                          void runAction({ trialId: t.id, title: t.title, bonus: t.bonus });
                        }}
                        style={styles.claimSmallBtn}
                      >
                        <Text style={styles.claimSmallText}>Забрать</Text>
                      </Pressable>
                    ) : (
                      <Text style={[styles.statusChip, t.claimed && { color: '#148F2C' }]}>
                        {t.claimed ? 'Получено ✓' : 'В процессе'}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}

            <View style={styles.trialBonusFoot}>
              <Image source={require('@/assets/icons/svgs/bolt.svg')} style={{ width: 15, height: 15 }} contentFit="contain" />
              <Text style={styles.trialBonusText}>
                {home.challengeClaimed
                  ? 'Все испытания выполнены: активен шанс ×3 и +50 очков в лиге'
                  : 'За оба испытания ещё шанс ×3 и +50 очков в лиге'}
              </Text>
            </View>
          </View>

          {/* Достижения (свайп-карусель, 6 достижений из main) */}
          <View style={[styles.rowBetween, { marginTop: 4, marginBottom: 8 }]}>
            <Text style={[styles.sectionHeading, { marginBottom: 0 }]}>Достижения</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                hapticTap('light');
                router.push('/achievements');
              }}
            >
              <Text style={styles.allLink}>Все →</Text>
            </TouchableOpacity>
          </View>

          <SwipeCardCarousel
            data={home.achievements}
            cardWidth={154}
            gap={10}
            keyExtractor={(a) => a.id}
            renderItem={(ach) => {
              const vis = achievementVisual(ach);
              return (
                <Pressable
                  onPress={() => {
                    hapticTap('light');
                    router.push('/achievements');
                  }}
                  style={[styles.achCard, !ach.earned && styles.achLocked]}
                >
                  <View style={[styles.achIconBox, { backgroundColor: ach.earned ? vis.bg : '#F1F5F9' }]}>
                    <Image
                      source={ach.earned ? vis.src : require('@/assets/icons/svgs/lock.svg')}
                      style={{ width: 22, height: 22 }}
                      contentFit="contain"
                    />
                  </View>
                  <Text style={styles.achTitle} numberOfLines={1}>{ach.title}</Text>
                  <Text style={styles.achDesc} numberOfLines={2}>{ach.description}</Text>
                  <View style={[styles.achPill, ach.earned && styles.achPillDone]}>
                    <Text style={[styles.achPillText, ach.earned && { color: '#148F2C' }]}>
                      {ach.earned ? 'Получено ✓' : `${ach.progress}/${ach.target}`}
                    </Text>
                  </View>
                </Pressable>
              );
            }}
          />

          {/* Счастливый чек */}
          <View style={[styles.happyCheckCard, { marginTop: 10 }]}>
            <View style={styles.happyCheckTextCol}>
              <Text style={[styles.cardTitle, { fontSize: 20, marginBottom: 4 }]}>Счастливый чек</Text>
              <Text style={styles.happyCheckDesc}>До 2 000 Спасибо обратно за покупку от 150 ₽</Text>
              <TouchableOpacity
                onPress={() =>
                  setDetail({
                    title: 'Счастливый чек',
                    body: 'Каждая оплата улыбкой от 150 ₽ участвует в возврате до 2 000 бонусов Спасибо. Серия повышает шанс до ×3.',
                  })
                }
              >
                <Text style={styles.allLink}>Как это работает →</Text>
              </TouchableOpacity>
            </View>
            <Image source={require('@/assets/icons/svgs/verity.svg')} style={{ width: 84, height: 70 }} contentFit="contain" />
          </View>

          {/* Последние оплаты */}
          <View style={[styles.rowBetween, { marginBottom: 10, marginTop: 4 }]}>
            <Text style={[styles.sectionHeading, { marginBottom: 0 }]}>Последние оплаты</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() =>
                setDetail({
                  title: 'История оплат',
                  body: payments.map((item) => `${item.title} · ${item.amount}\n${item.meta} · ${item.status}`).join('\n\n') || 'Покупок пока нет',
                })
              }
            >
              <Text style={styles.allLink}>Все ›</Text>
            </TouchableOpacity>
          </View>

          {payments.length === 0 ? (
            <View style={styles.mainCard}>
              <Text style={styles.mutedText}>Покупок пока нет — попробуйте демо терминала ниже</Text>
            </View>
          ) : (
            <View style={styles.paymentsCard}>
              {payments.slice(0, 3).map((item, idx) => (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setDetail({ title: item.title, body: [item.meta, item.amount, item.status].join('\n') })}
                  key={item.id}
                  style={[styles.paymentRow, idx < Math.min(payments.length, 3) - 1 && styles.paymentDivider]}
                >
                  <View style={styles.paymentIconBox}>{item.icon}</View>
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
          )}

          {/* Демо терминала */}
          <View style={styles.demoCard}>
            <Text style={styles.cardTitle}>Демо терминала · 250 ₽</Text>
            <Text style={styles.mutedSmall}>Симуляция оплаты на кассе «Кофейня Север»</Text>
            <View style={styles.demoBtnRow}>
              <ButtonLink
                title="Улыбкой · 250 ₽"
                disabled={busy}
                onPress={() => runAction('smile')}
                style={{ flex: 1 }}
              />
              <ButtonLink
                title="Картой · 250 ₽"
                variant="outline"
                disabled={busy}
                onPress={() => runAction('card')}
                style={{ flex: 1 }}
              />
            </View>
            {notice && (
              <View style={styles.noticeBox} accessibilityLiveRegion="polite">
                <Text style={styles.boldDarkText}>{notice.title}</Text>
                <Text style={styles.mutedSmall}>{notice.body}</Text>
                <TouchableOpacity onPress={() => setNotice(null)} style={{ marginTop: 6 }}>
                  <Text style={styles.allLink}>Понятно</Text>
                </TouchableOpacity>
              </View>
            )}
            {!!error && (
              <Text style={styles.errorText} accessibilityRole="alert">
                {error}
              </Text>
            )}
          </View>

          <DetailSheet detail={detail} onClose={() => setDetail(null)} />
          <OnboardingModal
            visible={showOnboarding}
            onClose={() => setShowOnboarding(false)}
            onFinish={() => router.navigate('/map')}
          />
          <RewardCelebrationModal
            visible={celebration !== null}
            title={celebration?.title ?? ''}
            headline={celebration?.headline ?? ''}
            subtitle={celebration?.subtitle ?? ''}
            actionLabel={celebration?.actionLabel}
            onAction={celebration?.onAction}
            onClose={() => setCelebration(null)}
          />
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const fontBold = 'OpenSans_700Bold';
const fontSemi = 'OpenSans_600SemiBold';
const fontRegular = 'OpenSans_400Regular';
const darkInk = '#102B25';
const greenAccent = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 96 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pageTitle: { fontFamily: fontBold, fontSize: 28, color: darkInk },
  dateRange: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },
  sectionHeading: { fontFamily: fontBold, fontSize: 21, color: darkInk, marginBottom: 10 },
  containerTitle: { fontFamily: fontBold, fontSize: 18, color: darkInk, marginBottom: 12 },
  cardTitle: { fontFamily: fontBold, fontSize: 16, color: darkInk },
  boldDarkText: { fontFamily: fontBold, fontSize: 14, color: darkInk },
  mutedText: { fontFamily: fontRegular, fontSize: 13, color: '#506761' },
  mutedSmall: { fontFamily: fontRegular, fontSize: 12, color: '#506761', marginTop: 2 },
  allLink: { fontFamily: fontBold, fontSize: 14, color: greenAccent },

  welcomeCard: {
    backgroundColor: '#ECFDF3',
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  welcomeBtn: {
    backgroundColor: greenAccent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  welcomeBtnText: { fontFamily: fontBold, fontSize: 12, color: '#FFFFFF' },

  mainCard: {
    padding: 18,
    marginBottom: 14,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  mainContainer: {
    padding: 18,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
  },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bigCounter: { fontFamily: fontBold, fontSize: 20, color: darkInk },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#E6F3DC',
    borderRadius: 10,
  },
  badgeGold: { backgroundColor: '#FEF3C7' },
  badgeIcon: { width: 13, height: 13, marginRight: 4 },
  badgeText: { fontFamily: fontBold, fontSize: 12, color: darkInk },

  streakCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  streakHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: 8 },
  fireCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestonesRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
  milestoneBox: {
    flex: 1,
    backgroundColor: '#F7FAF8',
    borderRadius: 14,
    padding: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  milestoneClaimable: { backgroundColor: '#ECFDF3', borderColor: greenAccent },
  milestoneClaimed: { backgroundColor: '#F4F9F5' },
  milestoneDays: { fontFamily: fontBold, fontSize: 12, color: darkInk },
  milestoneReward: { fontFamily: fontBold, fontSize: 12, color: greenAccent, marginTop: 1 },
  milestoneStatusPill: {
    marginTop: 6,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    width: '100%',
    alignItems: 'center',
  },
  milestoneBtnActive: { backgroundColor: greenAccent },
  milestoneBtnDone: { backgroundColor: '#DCFCE7' },
  milestoneStatusText: { fontFamily: fontBold, fontSize: 10, color: '#475569' },

  trialsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
    gap: 12,
  },
  trialDivider: { paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  trialBarRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: '#E5E7EB', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: greenAccent },
  progressValue: { fontFamily: fontBold, fontSize: 12, color: darkInk },
  claimSmallBtn: {
    backgroundColor: greenAccent,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  claimSmallText: { fontFamily: fontBold, fontSize: 11, color: '#FFFFFF' },
  statusChip: { fontFamily: fontBold, fontSize: 11, color: '#64748B' },
  trialBonusFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F3F7F4',
    padding: 10,
    borderRadius: 12,
  },
  trialBonusText: { fontFamily: fontSemi, fontSize: 12, color: darkInk, flex: 1 },

  achCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE9',
    minHeight: 152,
    justifyContent: 'space-between',
  },
  achLocked: { opacity: 0.85 },
  achIconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achTitle: { fontFamily: fontBold, fontSize: 13, color: darkInk, textAlign: 'center', marginTop: 6 },
  achDesc: { fontFamily: fontRegular, fontSize: 11, color: '#506761', textAlign: 'center' },
  achPill: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  achPillDone: { backgroundColor: '#DCFCE7' },
  achPillText: { fontFamily: fontBold, fontSize: 11, color: '#475569' },

  happyCheckCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  happyCheckTextCol: { flex: 1, paddingRight: 12 },
  happyCheckDesc: { fontFamily: fontRegular, fontSize: 13, lineHeight: 18, color: '#506761', marginBottom: 8 },

  paymentsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  paymentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13 },
  paymentDivider: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  paymentIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#E6F4EA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  paymentMain: { flex: 1, paddingRight: 8 },
  paymentTitle: { fontFamily: fontBold, fontSize: 15, color: darkInk },
  paymentMeta: { fontFamily: fontRegular, fontSize: 12, color: '#64748B', marginTop: 2 },
  paymentRight: { alignItems: 'flex-end' },
  paymentAmount: { fontFamily: fontBold, fontSize: 15, color: darkInk },
  paymentStatus: { fontFamily: fontRegular, fontSize: 11, color: greenAccent, marginTop: 2 },

  demoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE9',
  },
  demoBtnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  noticeBox: {
    marginTop: 12,
    backgroundColor: '#ECFDF3',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  errorText: { marginTop: 10, color: '#B91C1C', fontFamily: fontSemi, fontSize: 13 },
});
