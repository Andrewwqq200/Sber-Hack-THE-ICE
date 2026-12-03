import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { router } from 'expo-router';

import {
  adminAdjustBonus,
  adminCreateCashpoint,
  adminDeleteCashpoint,
  adminNotifyUser,
  adminRefundPayment,
  adminReleasePending,
  adminResetDemo,
  adminRollbackSimulation,
  adminRunLuckyDraw,
  adminSimulateCohort,
  adminSimulatePayment,
  adminToggleUserAdmin,
  adminUpdateCashpoint,
  adminUpdateConfig,
  formatPending,
  loadAdminAnalytics,
  loadAdminCashpoints,
  loadAdminDraws,
  loadAdminOverview,
  loadAdminPayments,
  loadAdminUsers,
  rubles,
  type AdminAnalytics,
  type AdminOverview,
  type AdminPaymentRow,
  type AdminUserRow,
  type CashCategory,
  type CashPoint,
  type LuckyDrawItem,
} from '@/api/home';
import { ThemedView } from '@/components/themed-view';
import { showInAppToast } from '@/components/Motion';
import { BackButton } from '@/components/ui/BackButton';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { useSession } from '@/services/session';

type AdminTab = 'analytics' | 'draw' | 'users' | 'cashpoints' | 'config';

const TABS: { id: AdminTab; label: string }[] = [
  { id: 'analytics', label: 'Аналитика' },
  { id: 'draw', label: 'Розыгрыш' },
  { id: 'users', label: 'Люди' },
  { id: 'cashpoints', label: 'Кассы' },
  { id: 'config', label: 'Настройки' },
];

function BarChart7Days({ data }: { data: AdminAnalytics['dailySeries'] }) {
  const maxVal = Math.max(1, ...data.map((d) => d.smileCount + d.cardCount));
  const width = 320;
  const height = 150;
  const barW = 22;

  return (
    <Svg viewBox={`0 0 ${width} ${height}`} width="100%" height={155}>
      <Line x1="16" y1="120" x2={width - 12} y2="120" stroke="#E5E7EB" strokeWidth="1" />
      <Line x1="16" y1="65" x2={width - 12} y2="65" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3 3" />
      {data.map((d, idx) => {
        const x = 22 + idx * 42;
        const total = d.smileCount + d.cardCount;
        const smileH = Math.round((d.smileCount / maxVal) * 95);
        const cardH = Math.round((d.cardCount / maxVal) * 95);
        const cardY = 120 - cardH;
        const smileY = cardY - smileH;
        return (
          <React.Fragment key={d.day}>
            {cardH > 0 && <Rect x={x} y={cardY} width={barW} height={cardH} rx="4" fill="#CBD5E1" />}
            {smileH > 0 && <Rect x={x} y={smileY} width={barW} height={smileH} rx="4" fill="#148F2C" />}
            {total > 0 && (
              <SvgText x={x + barW / 2} y={Math.max(12, smileY - 4)} fontSize="10" fontWeight="700" fill="#102B25" textAnchor="middle">
                {total}
              </SvgText>
            )}
            <SvgText x={x + barW / 2} y="138" fontSize="10" fill="#506761" textAnchor="middle">
              {d.label}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

function ShareTrendLineChart({ data }: { data: AdminAnalytics['dailySeries'] }) {
  const width = 320;
  const height = 140;
  const pts = data.map((d, idx) => {
    const x = 30 + idx * 44;
    const y = 112 - Math.round((d.sharePercent / 100) * 86);
    return { ...d, x, y };
  });
  const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <Svg viewBox={`0 0 ${width} ${height}`} width="100%" height={145}>
      <Line x1="20" y1="26" x2={width - 14} y2="26" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3 3" />
      <Line x1="20" y1="69" x2={width - 14} y2="69" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="3 3" />
      <Line x1="20" y1="112" x2={width - 14} y2="112" stroke="#E5E7EB" strokeWidth="1" />
      <Polyline points={poly} fill="none" stroke="#148F2C" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p) => (
        <React.Fragment key={p.day}>
          <Circle cx={p.x} cy={p.y} r="4.5" fill="#148F2C" stroke="#FFFFFF" strokeWidth="2" />
          <SvgText x={p.x} y={Math.max(13, p.y - 8)} fontSize="9.5" fontWeight="700" fill="#148F2C" textAnchor="middle">
            {p.sharePercent}%
          </SvgText>
          <SvgText x={p.x} y="130" fontSize="9.5" fill="#506761" textAnchor="middle">
            {p.label}
          </SvgText>
        </React.Fragment>
      ))}
    </Svg>
  );
}

export default function AdminScreen() {
  const { refreshStats } = useSession();
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [draws, setDraws] = useState<LuckyDrawItem[]>([]);
  const [cashpoints, setCashpoints] = useState<CashPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('');
  const [simResult, setSimResult] = useState('');
  const [error, setError] = useState('');

  // Custom payment form (arbitrary amount)
  const [payUserId, setPayUserId] = useState('');
  const [payAmount, setPayAmount] = useState('350');
  const [payMethod, setPayMethod] = useState<'smile' | 'card'>('smile');
  const [payShop, setPayShop] = useState('Кофейня «Север»');
  const [payDaysAgo, setPayDaysAgo] = useState('0');
  const [payLucky, setPayLucky] = useState(false);

  // Lucky draw optional target user
  const [drawTargetId, setDrawTargetId] = useState<string>('');

  // Notify form
  const [notifyUserId, setNotifyUserId] = useState<string>('');
  const [notifyTitle, setNotifyTitle] = useState('Персональное предложение СберУлыбки');
  const [notifyBody, setNotifyBody] = useState('Оплатите сегодня улыбкой от 150 ₽, чтобы удержать серию и повысить шанс в Счастливом чеке!');

  // Create cashpoint form
  const [cpTitle, setCpTitle] = useState('');
  const [cpAddress, setCpAddress] = useState('');
  const [cpCategory, setCpCategory] = useState<CashCategory>('coffee');
  const [cpLon, setCpLon] = useState('129.7335');
  const [cpLat, setCpLat] = useState('62.0281');

  // Config inputs
  const [cfg3, setCfg3] = useState('15');
  const [cfg10, setCfg10] = useState('40');
  const [cfg30, setCfg30] = useState('100');
  const [cfg100, setCfg100] = useState('1000');
  const [cfgShare, setCfgShare] = useState('50');
  const [cfgFive, setCfgFive] = useState('100');
  const [cfgMinRub, setCfgMinRub] = useState('150');

  const applyAll = useCallback(
    (
      ov: AdminOverview,
      an: AdminAnalytics,
      us: AdminUserRow[],
      pays: AdminPaymentRow[],
      dr: LuckyDrawItem[],
      cps: CashPoint[]
    ) => {
      setError('');
      setOverview(ov);
      setAnalytics(an);
      setUsers(us);
      setPayments(pays);
      setDraws(dr);
      setCashpoints(cps);
      setPayUserId((prev) => prev || us[0]?.id || '');
      setNotifyUserId((prev) => prev || us[0]?.id || '');
      setCfg3(String(ov.config.streak_3 ?? 15));
      setCfg10(String(ov.config.streak_10 ?? 40));
      setCfg30(String(ov.config.streak_30 ?? 100));
      setCfg100(String(ov.config.streak_100 ?? 1000));
      setCfgShare(String(ov.config.trial_share ?? 50));
      setCfgFive(String(ov.config.trial_five ?? 100));
      setCfgMinRub(String(Math.round((ov.config.min_check_kopeks ?? 15000) / 100)));
    },
    []
  );

  const loadAll = useCallback(async () => {
    try {
      const [ov, an, us, pays, dr, cps] = await Promise.all([
        loadAdminOverview(),
        loadAdminAnalytics(),
        loadAdminUsers(),
        loadAdminPayments(),
        loadAdminDraws(),
        loadAdminCashpoints(),
      ]);
      applyAll(ov, an, us, pays, dr, cps);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Нет доступа к админ-панели');
    } finally {
      setLoading(false);
    }
  }, [applyAll]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadAdminOverview(),
      loadAdminAnalytics(),
      loadAdminUsers(),
      loadAdminPayments(),
      loadAdminDraws(),
      loadAdminCashpoints(),
    ]).then(
      ([ov, an, us, pays, dr, cps]) => {
        if (active) {
          applyAll(ov, an, us, pays, dr, cps);
          setLoading(false);
        }
      },
      (e) => {
        if (active) {
          setError(e instanceof Error ? e.message : 'Нет доступа к админ-панели');
          setLoading(false);
        }
      }
    );
    return () => {
      active = false;
    };
  }, [applyAll]);

  async function runAdminAction(fn: () => Promise<string | void>, fallbackMsg: string) {
    if (busy) return;
    setBusy(true);
    setBanner('');
    try {
      const msg = await fn();
      await Promise.all([loadAll(), refreshStats()]);
      const resolved = typeof msg === 'string' && msg ? msg : fallbackMsg;
      setBanner(resolved);
      showInAppToast({
        id: 'adm-' + Date.now(),
        title: 'СберУлыбка · Админ-панель',
        body: resolved,
      });
    } catch (e) {
      setBanner(e instanceof Error ? e.message : 'Ошибка выполнения операции');
    } finally {
      setBusy(false);
    }
  }

  const parsedAmountRub = Math.max(10, Number(payAmount) || 250);
  const frozenPayments = payments.filter((p) => p.pending > 0 && !p.refunded);

  return (
    <ThemedView style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.safe}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <BackButton onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <Text style={styles.title}>Админ-панель</Text>
          <Text style={styles.subtitle}>Аналитика кейса, розыгрыш Счастливого чека, возвраты и терминал</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.tabChip, active && styles.tabChipActive]}
                  onPress={() => setTab(t.id)}
                >
                  <Text style={[styles.tabChipText, active && styles.tabChipTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {!!banner && (
            <View style={styles.banner}>
              <Text style={styles.bannerText}>{banner}</Text>
            </View>
          )}

          {loading ? (
            <ListSkeleton count={4} />
          ) : error ? (
            <View style={styles.card}>
              <Text style={styles.errorText}>{error}</Text>
              <Text style={[styles.muted, { marginTop: 6 }]}>
                Войдите под администратором («Марина» или admin / admin12345).
              </Text>
              <ButtonLink title="Обновить" onPress={() => void loadAll()} />
            </View>
          ) : (
            <>
              {/* TAB 1: АНАЛИТИКА */}
              {tab === 'analytics' && analytics && overview && (
                <>
                  <View style={styles.gridRow}>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiValue}>{analytics.mau}</Text>
                      <Text style={styles.kpiLabel}>MAU (активны 30 дн.)</Text>
                      <Text style={styles.kpiHint}>из {analytics.totalUsers} участников</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiValue}>
                        {analytics.retentionD7}% / {analytics.retentionD30}%
                      </Text>
                      <Text style={styles.kpiLabel}>Retention D7 / D30</Text>
                      <Text style={styles.kpiHint}>возвращаемость</Text>
                    </View>
                  </View>

                  <View style={styles.gridRow}>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiValue}>{analytics.smileSharePercent}%</Text>
                      <Text style={styles.kpiLabel}>Доля оплат улыбкой</Text>
                      <Text style={styles.kpiHint}>{overview.smilePayments} из {overview.totalPayments} чеков</Text>
                    </View>
                    <View style={styles.kpiCard}>
                      <Text style={styles.kpiValue}>{analytics.engagementPercent}%</Text>
                      <Text style={styles.kpiLabel}>Вовлечённость</Text>
                      <Text style={styles.kpiHint}>доля с достижениями</Text>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <View style={styles.simHeadRow}>
                      <Text style={styles.sectionTitle}>Симуляция для жюри</Text>
                      <View
                        style={[
                          styles.simBadge,
                          analytics.simulatedUsersCount > 0 ? styles.simBadgeActive : styles.simBadgeIdle,
                        ]}
                      >
                        <Text
                          style={[
                            styles.simBadgeText,
                            analytics.simulatedUsersCount > 0 ? styles.simBadgeTextActive : styles.simBadgeTextIdle,
                          ]}
                        >
                          {analytics.simulatedUsersCount > 0 ? 'Когорта активна' : 'Базовый стенд'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.muted}>
                      {analytics.simulatedUsersCount > 0
                        ? `Активна когорта: ${analytics.simulatedUsersCount} чел. за 30 дн.`
                        : 'Базовый стенд: только реальные демо-аккаунты'}
                    </Text>

                    {!!simResult && (
                      <View style={styles.simResultBox}>
                        <Text style={styles.simResultText} numberOfLines={2}>
                          {simResult}
                        </Text>
                      </View>
                    )}

                    <View style={styles.simButtonsRow}>
                      <TouchableOpacity
                        accessibilityRole="button"
                        disabled={busy}
                        style={[styles.simPrimaryBtn, busy && styles.simBtnDisabled]}
                        onPress={() =>
                          void runAdminAction(async () => {
                            const res = await adminSimulateCohort();
                            setSimResult(res.message);
                            return res.message;
                          }, 'Симуляция когорты выполнена')
                        }
                      >
                        <Text style={styles.simPrimaryText} numberOfLines={1}>
                          Запустить 100 чел. · 30 дн.
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        accessibilityRole="button"
                        disabled={busy || analytics.simulatedUsersCount === 0}
                        style={[
                          styles.simDangerBtn,
                          (busy || analytics.simulatedUsersCount === 0) && styles.simBtnDisabled,
                        ]}
                        onPress={() =>
                          void runAdminAction(async () => {
                            const res = await adminRollbackSimulation();
                            setSimResult(res.message);
                            return res.message;
                          }, 'Симуляция откатана')
                        }
                      >
                        <Text style={styles.simDangerText} numberOfLines={1}>
                          Откатить симуляцию
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Динамика оплат за 7 дней</Text>
                    <Text style={styles.muted}>Зелёный: оплата улыбкой · серый: картой</Text>
                    <View style={{ marginTop: 8 }}>
                      <BarChart7Days data={analytics.dailySeries} />
                    </View>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Тренд доли оплат улыбкой (%)</Text>
                    <Text style={styles.muted}>Влияние серий и испытаний на ежедневную привычку</Text>
                    <View style={{ marginTop: 8 }}>
                      <ShareTrendLineChart data={analytics.dailySeries} />
                    </View>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Воронка вовлечённости и эффект</Text>
                    {analytics.funnel.map((step) => (
                      <View key={step.label} style={{ marginTop: 10 }}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.rowName}>{step.label}</Text>
                          <Text style={styles.rowMeta}>{step.count} ({step.percent}%)</Text>
                        </View>
                        <View style={styles.track}>
                          <View style={[styles.fill, { width: `${step.percent}%` }]} />
                        </View>
                      </View>
                    ))}
                    <View style={styles.impactBox}>
                      <Text style={styles.impactTitle}>Влияние геймификации на активную базу</Text>
                      <Text style={styles.muted}>
                        До внедрения (кейс Сбера): {analytics.baselineActivePercent}% → с «СберУлыбкой»: {analytics.gamifiedActivePercent}%
                      </Text>
                      <Text style={[styles.muted, { marginTop: 4 }]}>
                        Начислено: {analytics.creditedBonusesTotal} Спасибо · В холде (14 дн.): {analytics.frozenBonusesTotal} · Возвратов: {analytics.refundedCount}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Демо-стенд</Text>
                    <ButtonLink
                      title="Сбросить демо-данные (Марина и Артём)"
                      variant="outline"
                      loading={busy}
                      onPress={() => void runAdminAction(async () => { await adminResetDemo(); }, 'Демо-данные сброшены')}
                    />
                  </View>
                </>
              )}

              {/* TAB 2: РОЗЫГРЫШ, ЗАМОРОЗКА И ВОЗВРАТЫ */}
              {tab === 'draw' && (
                <>
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Розыгрыш «Счастливый чек»</Text>
                    <Text style={styles.muted}>
                      Выбирает оплату улыбкой от 150 ₽, замораживает 100% чека (до 2 000 Спасибо) на 14 дней и сразу отправляет уведомление победителю.
                    </Text>
                    <Text style={styles.inputLabel}>Участник розыгрыша (или все подряд)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 8 }}>
                      <TouchableOpacity
                        style={[styles.pillChip, drawTargetId === '' && styles.pillChipActive]}
                        onPress={() => setDrawTargetId('')}
                      >
                        <Text style={[styles.pillChipText, drawTargetId === '' && styles.pillChipTextActive]}>Все участники</Text>
                      </TouchableOpacity>
                      {users.map((u) => (
                        <TouchableOpacity
                          key={u.id}
                          style={[styles.pillChip, drawTargetId === u.id && styles.pillChipActive]}
                          onPress={() => setDrawTargetId(u.id)}
                        >
                          <Text style={[styles.pillChipText, drawTargetId === u.id && styles.pillChipTextActive]}>{u.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                    <ButtonLink
                      title="Провести розыгрыш Счастливого чека"
                      loading={busy}
                      onPress={() =>
                        void runAdminAction(async () => {
                          const res = await adminRunLuckyDraw(drawTargetId || undefined);
                          return `Победитель: ${res.winnerName} (${res.shop}), +${res.prizeBonuses} Спасибо заморожено на 14 дн.`;
                        }, 'Розыгрыш проведён')
                      }
                    />
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Замороженные бонусы ({frozenPayments.length})</Text>
                    <Text style={styles.muted}>Холд 14 дней до окончания периода возврата</Text>
                    {!frozenPayments.length ? (
                      <Text style={[styles.muted, { marginTop: 8 }]}>Сейчас нет бонусов в заморозке</Text>
                    ) : (
                      frozenPayments.map((p) => (
                        <View key={`${p.accountId}-${p.id}`} style={styles.subCard}>
                          <View style={styles.rowBetween}>
                            <Text style={styles.rowName}>{p.userName} · {p.shop}</Text>
                            <Text style={styles.amberText}>+{formatPending(p.pending)} Спасибо</Text>
                          </View>
                          <Text style={styles.rowMeta}>Чек: {rubles(p.amount)} · ожидает подтверждения</Text>
                          <View style={styles.actionsWrap}>
                            <TouchableOpacity
                              style={styles.smallGreenBtn}
                              disabled={busy}
                              onPress={() =>
                                void runAdminAction(async () => {
                                  const res = await adminReleasePending(p.accountId, p.id);
                                  return `Разморожено +${res.releasedBonuses} Спасибо для ${p.userName}`;
                                }, 'Бонусы разморожены')
                              }
                            >
                              <Text style={styles.smallGreenText}>Разморозить</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.smallAmberBtn}
                              disabled={busy}
                              onPress={() =>
                                void runAdminAction(async () => {
                                  const halfRub = Math.max(1, Math.round(p.amount / 200));
                                  const res = await adminRefundPayment(p.accountId, p.id, halfRub);
                                  return `Частичный возврат ${halfRub} ₽: сторно ${res.clawbackBonuses} Спасибо`;
                                }, 'Частичный возврат оформлен')
                              }
                            >
                              <Text style={styles.smallAmberText}>Возврат 50%</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.smallRedBtn}
                              disabled={busy}
                              onPress={() =>
                                void runAdminAction(async () => {
                                  const res = await adminRefundPayment(p.accountId, p.id);
                                  return `Полный возврат: замороженные ${res.clawbackBonuses} Спасибо аннулированы`;
                                }, 'Возврат проведён')
                              }
                            >
                              <Text style={styles.smallRedText}>Возврат 100%</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))
                    )}
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>История розыгрышей ({draws.length})</Text>
                    {!draws.length ? (
                      <Text style={styles.muted}>Розыгрышей пока не было</Text>
                    ) : (
                      draws.map((d) => (
                        <View key={d.id} style={styles.listRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowName}>{d.winnerName} · {d.shop}</Text>
                            <Text style={styles.rowMeta}>Чек {rubles(d.checkAmount)} · статус: {d.status === 'credited' ? 'зачислено' : d.status === 'refunded' ? 'возврат' : 'холд 14 дн.'}</Text>
                          </View>
                          <Text style={styles.greenVal}>+{d.prizeBonuses}</Text>
                        </View>
                      ))
                    )}
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Последние чеки (управление возвратами)</Text>
                    {payments.slice(0, 10).map((p) => (
                      <View key={`all-${p.accountId}-${p.id}`} style={styles.listRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowName}>{p.userName} · {p.shop}</Text>
                          <Text style={styles.rowMeta}>
                            {rubles(p.amount)} · {p.method === 'smile' ? 'Улыбкой' : 'Картой'}
                            {p.refunded ? ' · ВОЗВРАТ' : p.refundedAmount > 0 ? ` · частич. возврат ${rubles(p.refundedAmount)}` : ''}
                          </Text>
                        </View>
                        {!p.refunded && (
                          <TouchableOpacity
                            style={styles.smallRedBtn}
                            disabled={busy}
                            onPress={() =>
                              void runAdminAction(async () => {
                                await adminRefundPayment(p.accountId, p.id);
                                return `Возврат чека ${rubles(p.amount)} (${p.shop}) оформлен`;
                              }, 'Возврат оформлен')
                            }
                          >
                            <Text style={styles.smallRedText}>Возврат</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ))}
                  </View>
                </>
              )}

              {/* TAB 3: ПОЛЬЗОВАТЕЛИ И ТЕРМИНАЛ */}
              {tab === 'users' && (
                <>
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Терминал: произвольная оплата</Text>
                    <Text style={styles.muted}>Проведите покупку на любую сумму в ₽ от имени выбранного клиента</Text>

                    <Text style={styles.inputLabel}>Пользователь</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {users.map((u) => (
                        <TouchableOpacity
                          key={u.id}
                          style={[styles.pillChip, payUserId === u.id && styles.pillChipActive]}
                          onPress={() => setPayUserId(u.id)}
                        >
                          <Text style={[styles.pillChipText, payUserId === u.id && styles.pillChipTextActive]}>{u.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>

                    <Text style={styles.inputLabel}>Способ оплаты</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {(['smile', 'card'] as const).map((m) => (
                        <TouchableOpacity
                          key={m}
                          style={[styles.pillChip, payMethod === m && styles.pillChipActive]}
                          onPress={() => setPayMethod(m)}
                        >
                          <Text style={[styles.pillChipText, payMethod === m && styles.pillChipTextActive]}>
                            {m === 'smile' ? 'Улыбкой' : 'Картой'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={styles.gridRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputLabel}>Сумма (₽)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          value={payAmount}
                          onChangeText={setPayAmount}
                          placeholder="350"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputLabel}>Дней назад</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          value={payDaysAgo}
                          onChangeText={setPayDaysAgo}
                          placeholder="0"
                        />
                      </View>
                    </View>

                    <Text style={styles.inputLabel}>Торговая точка</Text>
                    <TextInput style={styles.input} value={payShop} onChangeText={setPayShop} placeholder="Кофейня «Север»" />

                    <Text style={styles.previewHint}>
                      Расчёт: {payMethod === 'smile' && parsedAmountRub >= 150 ? '+50 очков в лиге' : '0 очков в лиге (улыбка от 150 ₽)'}
                      {payLucky && payMethod === 'smile' ? ` · в холд +${Math.min(parsedAmountRub, 2000)} Спасибо` : ''}
                    </Text>

                    <View style={[styles.rowBetween, { marginTop: 8 }]}>
                      <Text style={styles.rowName}>Счастливый чек (100% в холд 14 дн.)</Text>
                      <Switch value={payLucky} onValueChange={setPayLucky} />
                    </View>

                    <ButtonLink
                      title={`Провести оплату · ${parsedAmountRub} ₽`}
                      loading={busy}
                      onPress={() =>
                        void runAdminAction(async () => {
                          if (!payUserId) return 'Выберите пользователя';
                          const res = await adminSimulatePayment(payUserId, {
                            method: payMethod,
                            amountRub: parsedAmountRub,
                            shop: payShop.trim() || 'Кофейня «Север»',
                            luckyWin: payLucky,
                            daysAgo: Math.max(0, Math.min(30, Number(payDaysAgo) || 0)),
                          });
                          return `Проведено ${parsedAmountRub} ₽ · +${res.earnedPoints ?? 0} очков${res.pending ? ` · в холде +${formatPending(res.pending)} Спасибо` : ''}`;
                        }, 'Оплата проведена')
                      }
                    />
                  </View>

                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Персональное уведомление клиенту</Text>
                    <Text style={styles.inputLabel}>Быстрый шаблон мягкого пуша</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {[
                        {
                          label: 'Мягкое: можно улыбкой',
                          title: 'На этой кассе можно улыбкой',
                          body: 'Оплатите следующую покупку улыбкой: без карты и телефона, с бонусами Спасибо!',
                        },
                        {
                          label: 'Напоминание о серии',
                          title: 'Сохраните серию улыбок!',
                          body: 'Сделайте 1 оплату улыбкой сегодня от 150 ₽, чтобы не прервать серию и получить бонусы.',
                        },
                        {
                          label: 'Купон за испытание',
                          title: 'До награды остался шаг',
                          body: 'Загляните в испытания недели: за выполнение ждут купоны партнёров и +50 очков лиги.',
                        },
                      ].map((preset) => (
                        <TouchableOpacity
                          key={preset.label}
                          style={styles.smallOutlineBtn}
                          onPress={() => {
                            setNotifyTitle(preset.title);
                            setNotifyBody(preset.body);
                          }}
                        >
                          <Text style={styles.smallOutlineText}>{preset.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                    <Text style={styles.inputLabel}>Получатель</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {users.map((u) => (
                        <TouchableOpacity
                          key={`n-${u.id}`}
                          style={[styles.pillChip, notifyUserId === u.id && styles.pillChipActive]}
                          onPress={() => setNotifyUserId(u.id)}
                        >
                          <Text style={[styles.pillChipText, notifyUserId === u.id && styles.pillChipTextActive]}>{u.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                    <Text style={styles.inputLabel}>Заголовок</Text>
                    <TextInput style={styles.input} value={notifyTitle} onChangeText={setNotifyTitle} />
                    <Text style={styles.inputLabel}>Текст сообщения</Text>
                    <TextInput style={styles.input} value={notifyBody} onChangeText={setNotifyBody} multiline />
                    <ButtonLink
                      title="Отправить уведомление"
                      loading={busy}
                      onPress={() =>
                        void runAdminAction(async () => {
                          if (!notifyUserId) return 'Выберите получателя';
                          await adminNotifyUser(notifyUserId, notifyTitle.trim() || 'СберУлыбка', notifyBody.trim() || 'Новое событие');
                          return 'Персональное уведомление отправлено (появится на Главной у клиента)';
                        }, 'Уведомление отправлено')
                      }
                    />
                  </View>

                  {users.map((u) => (
                    <View key={u.id} style={styles.card}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowName}>{u.name} {u.isAdmin ? '· Админ' : ''}</Text>
                          <Text style={styles.rowMeta}>
                            @{u.login} · серия {u.streak} дн. · улыбок {u.smilesTotal}/{u.paymentsTotal}
                          </Text>
                        </View>
                        <Text style={styles.greenVal}>{u.balance} Спасибо</Text>
                      </View>
                      <View style={styles.actionsWrap}>
                        {[50, 200, -50].map((delta) => (
                          <TouchableOpacity
                            key={delta}
                            style={delta > 0 ? styles.smallGreenBtn : styles.smallRedBtn}
                            disabled={busy}
                            onPress={() =>
                              void runAdminAction(async () => {
                                await adminAdjustBonus(u.id, delta, delta > 0 ? 'Начисление админом' : 'Корректировка админом');
                                return `${delta > 0 ? '+' : ''}${delta} Спасибо для ${u.name}`;
                              }, 'Баланс обновлён')
                            }
                          >
                            <Text style={delta > 0 ? styles.smallGreenText : styles.smallRedText}>
                              {delta > 0 ? `+${delta}` : delta} Спасибо
                            </Text>
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                          style={styles.smallOutlineBtn}
                          disabled={busy}
                          onPress={() =>
                            void runAdminAction(async () => {
                              await adminToggleUserAdmin(u.id);
                              return `Права ${u.name} обновлены`;
                            }, 'Права обновлены')
                          }
                        >
                          <Text style={styles.smallOutlineText}>{u.isAdmin ? 'Снять админа' : 'Сделать админом'}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </>
              )}

              {/* TAB 4: КАССЫ */}
              {tab === 'cashpoints' && (
                <>
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Добавить точку на карту</Text>
                    <Text style={styles.inputLabel}>Название</Text>
                    <TextInput style={styles.input} value={cpTitle} onChangeText={setCpTitle} placeholder="Кофейня «Тёплая»" />
                    <Text style={styles.inputLabel}>Адрес</Text>
                    <TextInput style={styles.input} value={cpAddress} onChangeText={setCpAddress} placeholder="пр. Ленина, 10" />
                    <Text style={styles.inputLabel}>Категория</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {([
                        { id: 'coffee', label: 'Кофейни' },
                        { id: 'groceries', label: 'Продукты' },
                        { id: 'pharmacy', label: 'Аптеки' },
                      ] as const).map((c) => (
                        <TouchableOpacity
                          key={c.id}
                          style={[styles.pillChip, cpCategory === c.id && styles.pillChipActive]}
                          onPress={() => setCpCategory(c.id)}
                        >
                          <Text style={[styles.pillChipText, cpCategory === c.id && styles.pillChipTextActive]}>{c.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <View style={styles.gridRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputLabel}>Долгота (lon)</Text>
                        <TextInput style={styles.input} value={cpLon} onChangeText={setCpLon} keyboardType="numeric" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputLabel}>Широта (lat)</Text>
                        <TextInput style={styles.input} value={cpLat} onChangeText={setCpLat} keyboardType="numeric" />
                      </View>
                    </View>
                    <ButtonLink
                      title="Добавить кассу"
                      loading={busy}
                      onPress={() =>
                        void runAdminAction(async () => {
                          if (!cpTitle.trim() || !cpAddress.trim()) return 'Укажите название и адрес';
                          await adminCreateCashpoint({
                            title: cpTitle.trim(),
                            address: cpAddress.trim(),
                            category: cpCategory,
                            lon: Number(cpLon) || 129.7335,
                            lat: Number(cpLat) || 62.0281,
                            verifiedToday: true,
                          });
                          setCpTitle('');
                          setCpAddress('');
                          return 'Касса добавлена на карту';
                        }, 'Касса добавлена')
                      }
                    />
                  </View>

                  {cashpoints.map((cp) => (
                    <View key={cp.id} style={styles.card}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowName}>{cp.title}</Text>
                          <Text style={styles.rowMeta}>{cp.address} · {cp.verifiedToday ? 'Проверено сегодня' : 'Не проверено'}</Text>
                        </View>
                      </View>
                      <View style={styles.actionsWrap}>
                        <TouchableOpacity
                          style={styles.smallGreenBtn}
                          disabled={busy}
                          onPress={() =>
                            void runAdminAction(async () => {
                              await adminUpdateCashpoint(cp.id, { verifiedToday: !cp.verifiedToday });
                              return 'Статус проверки обновлён';
                            }, 'Обновлено')
                          }
                        >
                          <Text style={styles.smallGreenText}>{cp.verifiedToday ? 'Снять отметку' : 'Проверено сегодня'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.smallRedBtn}
                          disabled={busy}
                          onPress={() =>
                            void runAdminAction(async () => {
                              await adminDeleteCashpoint(cp.id);
                              return 'Касса удалена';
                            }, 'Удалено')
                          }
                        >
                          <Text style={styles.smallRedText}>Удалить</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </>
              )}

              {/* TAB 5: НАСТРОЙКИ */}
              {tab === 'config' && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Параметры серии, испытаний и чека</Text>
                  <View style={styles.gridRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>3 дня (бонус)</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={cfg3} onChangeText={setCfg3} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>10 дней (бонус)</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={cfg10} onChangeText={setCfg10} />
                    </View>
                  </View>
                  <View style={styles.gridRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>30 дней (бонус)</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={cfg30} onChangeText={setCfg30} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>100 дней (бонус)</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={cfg100} onChangeText={setCfg100} />
                    </View>
                  </View>
                  <View style={styles.gridRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Испытание: доля</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={cfgShare} onChangeText={setCfgShare} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Испытание: 5 улыбок</Text>
                      <TextInput style={styles.input} keyboardType="numeric" value={cfgFive} onChangeText={setCfgFive} />
                    </View>
                  </View>
                  <Text style={styles.inputLabel}>Мин. чек для зачёта (₽)</Text>
                  <TextInput style={styles.input} keyboardType="numeric" value={cfgMinRub} onChangeText={setCfgMinRub} />
                  <ButtonLink
                    title="Сохранить конфигурацию"
                    loading={busy}
                    onPress={() =>
                      void runAdminAction(async () => {
                        await adminUpdateConfig({
                          streak_3: Number(cfg3) || 15,
                          streak_10: Number(cfg10) || 40,
                          streak_30: Number(cfg30) || 100,
                          streak_100: Number(cfg100) || 1000,
                          trial_share: Number(cfgShare) || 50,
                          trial_five: Number(cfgFive) || 100,
                          min_check_kopeks: Math.max(10, Number(cfgMinRub) || 150) * 100,
                        });
                        return 'Конфигурация сохранена';
                      }, 'Сохранено')
                    }
                  />
                </View>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const dark = '#102B25';
const green = '#148F2C';

const cardFlat = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(15,42,34,0.06)',
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2F4F3' },
  safe: { flex: 1, zIndex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 12 },
  title: { fontFamily: 'OpenSans_700Bold', fontSize: 30, color: '#000000' },
  subtitle: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: -6 },
  muted: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761' },

  tabsRow: { flexDirection: 'row', gap: 8, paddingVertical: 4, paddingRight: 16 },
  tabChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(15,42,34,0.06)',
    paddingHorizontal: 13,
    paddingVertical: 8,
    alignItems: 'center',
  },
  tabChipActive: { backgroundColor: '#DCFCE7', borderColor: 'rgba(20,143,44,0.22)' },
  tabChipText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: dark },
  tabChipTextActive: { color: green },

  banner: { backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: green, borderRadius: 16, padding: 12 },
  bannerText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: dark },

  gridRow: { flexDirection: 'row', gap: 10 },
  kpiCard: { ...cardFlat, flex: 1, padding: 16 },
  kpiValue: { fontFamily: 'OpenSans_700Bold', fontSize: 22, color: green },
  kpiLabel: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: dark, marginTop: 2 },
  kpiHint: { fontFamily: 'OpenSans_400Regular', fontSize: 11, color: '#64748B', marginTop: 2 },

  card: { ...cardFlat, padding: 18 },
  subCard: { backgroundColor: '#F8FAFC', borderRadius: 16, padding: 12, marginTop: 10 },
  sectionTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 18, color: dark, marginBottom: 4 },

  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowName: { fontFamily: 'OpenSans_700Bold', fontSize: 14, color: dark },
  rowMeta: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761', marginTop: 2 },
  greenVal: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: green },
  amberText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: '#B45309' },

  track: { height: 7, borderRadius: 4, backgroundColor: '#E5E7EB', overflow: 'hidden', marginTop: 4 },
  fill: { height: '100%', backgroundColor: green, borderRadius: 4 },
  impactBox: { backgroundColor: '#F0FDF4', borderRadius: 14, padding: 12, marginTop: 14, borderWidth: 1, borderColor: '#BBF7D0' },
  impactTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: dark, marginBottom: 4 },

  listRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 8 },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },

  pillChip: { backgroundColor: '#F1F5F9', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  pillChipActive: { backgroundColor: green },
  pillChipText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: dark },
  pillChipTextActive: { color: '#FFFFFF' },

  inputLabel: { fontFamily: 'OpenSans_600SemiBold', fontSize: 12, color: '#45665B', marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: dark },
  previewHint: { fontFamily: 'OpenSans_600SemiBold', fontSize: 12, color: green, marginTop: 8 },

  smallGreenBtn: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  smallGreenText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: green },
  smallAmberBtn: { backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  smallAmberText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: '#92400E' },
  smallRedBtn: { backgroundColor: '#FEE2E2', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  smallRedText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: '#B91C1C' },
  smallOutlineBtn: { borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  smallOutlineText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: dark },

  simHeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  simBadge: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
  simBadgeActive: { backgroundColor: '#DCFCE7' },
  simBadgeIdle: { backgroundColor: '#F1F5F9' },
  simBadgeText: { fontFamily: 'OpenSans_700Bold', fontSize: 11 },
  simBadgeTextActive: { color: green },
  simBadgeTextIdle: { color: '#475569' },
  simResultBox: {
    marginTop: 10,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  simResultText: { fontFamily: 'OpenSans_600SemiBold', fontSize: 12.5, color: dark },
  simButtonsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  simPrimaryBtn: {
    flex: 1,
    minWidth: 170,
    backgroundColor: green,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simPrimaryText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: '#FFFFFF' },
  simDangerBtn: {
    flex: 1,
    minWidth: 150,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#DC2626',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simDangerText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: '#DC2626' },
  simBtnDisabled: { opacity: 0.45 },

  errorText: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: '#B91C1C' },
});
