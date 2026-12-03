import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import {
  adminAdjustBonus,
  adminCreateCashpoint,
  adminDeleteCashpoint,
  adminResetDemo,
  adminSimulatePayment,
  adminToggleUserAdmin,
  adminUpdateCashpoint,
  adminUpdateConfig,
  formatPending,
  loadAdminCashpoints,
  loadAdminOverview,
  loadAdminUsers,
  type AdminOverview,
  type AdminUserRow,
  type CashCategory,
  type CashPoint,
} from '@/api/home';
import { ThemedView } from '@/components/themed-view';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { AnimatedSegmentTabs, ShimmerCard, hapticTap } from '@/components/AnimatedPrimitives';
import { ButtonLink } from '@/components/ui/button/Button';
import { useSession } from '@/services/session';

type AdminTab = 'overview' | 'users' | 'cashpoints' | 'config';

export default function AdminScreen() {
  const { refreshStats } = useSession();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [cashpoints, setCashpoints] = useState<CashPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  // Create cashpoint form
  const [cpTitle, setCpTitle] = useState('');
  const [cpAddress, setCpAddress] = useState('');
  const [cpCategory, setCpCategory] = useState<CashCategory>('coffee');
  const [cpLon, setCpLon] = useState('129.7335');
  const [cpLat, setCpLat] = useState('62.0281');

  // Config inputs (whole Спасибо / rubles)
  const [cfg3, setCfg3] = useState('15');
  const [cfg10, setCfg10] = useState('40');
  const [cfg30, setCfg30] = useState('100');
  const [cfg100, setCfg100] = useState('1000');
  const [cfgShare, setCfgShare] = useState('50');
  const [cfgFive, setCfgFive] = useState('100');
  const [cfgMinRub, setCfgMinRub] = useState('150');

  const applyOverviewData = useCallback((ov: AdminOverview, us: AdminUserRow[], cps: CashPoint[]) => {
    setError('');
    setOverview(ov);
    setUsers(us);
    setCashpoints(cps);
    setCfg3(String(ov.config.streak_3 ?? 15));
    setCfg10(String(ov.config.streak_10 ?? 40));
    setCfg30(String(ov.config.streak_30 ?? 100));
    setCfg100(String(ov.config.streak_100 ?? 1000));
    setCfgShare(String(ov.config.trial_share ?? 50));
    setCfgFive(String(ov.config.trial_five ?? 100));
    setCfgMinRub(String(Math.round((ov.config.min_check_kopeks ?? 15000) / 100)));
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [ov, us, cps] = await Promise.all([
        loadAdminOverview(),
        loadAdminUsers(),
        loadAdminCashpoints(),
      ]);
      applyOverviewData(ov, us, cps);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Нет доступа к админ-панели');
    } finally {
      setLoading(false);
    }
  }, [applyOverviewData]);

  useEffect(() => {
    let active = true;
    void Promise.all([loadAdminOverview(), loadAdminUsers(), loadAdminCashpoints()]).then(
      ([ov, us, cps]) => {
        if (active) {
          applyOverviewData(ov, us, cps);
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
  }, [applyOverviewData]);

  async function runAdminAction(fn: () => Promise<void>, message: string) {
    if (busy) return;
    setBusy(true);
    setBanner('');
    setError('');
    try {
      await fn();
      setBanner(message);
      await loadAll();
      await refreshStats();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка операции');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.inner}>
            <View style={styles.headerRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  hapticTap('light');
                  if (router.canGoBack()) router.back();
                  else router.replace('/');
                }}
                style={styles.backBtn}
              >
                <Text style={styles.backArrow}>‹</Text>
              </Pressable>

              <View style={{ flex: 1, marginLeft: 10 }}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>Админ-панель</Text>
                  <View style={styles.adminBadge}>
                    <Text style={styles.adminBadgeText}>ADMIN</Text>
                  </View>
                </View>
                <Text style={styles.subtitle}>Управление демо, бонусами и картой</Text>
              </View>

              <Pressable onPress={() => void loadAll()} style={styles.refreshBtn}>
                <Text style={styles.refreshText}>↻</Text>
              </Pressable>
            </View>

            <AnimatedSegmentTabs
              value={tab}
              onChange={setTab}
              options={[
                { id: 'overview', label: 'Обзор' },
                { id: 'users', label: 'Люди' },
                { id: 'cashpoints', label: 'Кассы' },
                { id: 'config', label: 'Награды' },
              ]}
              style={{ marginBottom: 14 }}
            />

            {!!banner && (
              <View style={styles.successBanner}>
                <Text style={styles.successText}>{banner}</Text>
              </View>
            )}
            {!!error && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {loading ? (
              <>
                <ShimmerCard height={120} />
                <ShimmerCard height={140} />
              </>
            ) : tab === 'overview' && overview ? (
              <View>
                <View style={styles.kpiGrid}>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiVal}>{overview.totalUsers}</Text>
                    <Text style={styles.kpiLabel}>Аккаунтов</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiVal}>{overview.smileSharePercent}%</Text>
                    <Text style={styles.kpiLabel}>Доля улыбок</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiVal}>{overview.smilePayments}</Text>
                    <Text style={styles.kpiLabel}>Оплат улыбкой</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiVal}>{overview.activeStreaks}</Text>
                    <Text style={styles.kpiLabel}>Активных серий</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiVal}>{overview.totalBonusBalance.toLocaleString('ru-RU')}</Text>
                    <Text style={styles.kpiLabel}>Баланс Спасибо</Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiVal}>{formatPending(overview.totalPendingBonuses)}</Text>
                    <Text style={styles.kpiLabel}>В холде 14 дн.</Text>
                  </View>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Быстрый сброс демо</Text>
                  <Text style={styles.cardSub}>
                    Вернёт исходные чеки, серии, испытания и балансы Марины и Артёма.
                  </Text>
                  <ButtonLink
                    title="Сбросить демо-данные"
                    variant="outline"
                    loading={busy}
                    onPress={() =>
                      void runAdminAction(() => adminResetDemo().then(() => undefined), 'Демо-данные сброшены')
                    }
                  />
                </View>
              </View>
            ) : tab === 'users' ? (
              <View style={{ gap: 10 }}>
                {users.map((u) => (
                  <View key={u.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>
                          {u.name} {u.isAdmin ? '★' : ''}
                        </Text>
                        <Text style={styles.cardSub}>
                          @{u.login} · {u.smilesTotal}/{u.paymentsTotal} улыбок · Серия {u.streak} дн.
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.bonusVal}>{u.balance.toLocaleString('ru-RU')} Спасибо</Text>
                        {u.smilePaused && <Text style={styles.pausedTag}>Пауза</Text>}
                      </View>
                    </View>

                    <View style={styles.actionsWrap}>
                      <Pressable
                        disabled={busy}
                        onPress={() =>
                          void runAdminAction(
                            () => adminAdjustBonus(u.id, 50, 'Начисление от администратора').then(() => undefined),
                            `+50 Спасибо → ${u.name}`
                          )
                        }
                        style={styles.miniBtn}
                      >
                        <Text style={styles.miniBtnText}>+50 Спасибо</Text>
                      </Pressable>
                      <Pressable
                        disabled={busy}
                        onPress={() =>
                          void runAdminAction(
                            () => adminAdjustBonus(u.id, -50, 'Списание администратором').then(() => undefined),
                            `-50 Спасибо → ${u.name}`
                          )
                        }
                        style={styles.miniBtnOutline}
                      >
                        <Text style={styles.miniBtnOutlineText}>−50 Спасибо</Text>
                      </Pressable>
                      <Pressable
                        disabled={busy}
                        onPress={() =>
                          void runAdminAction(
                            () =>
                              adminSimulatePayment(u.id, {
                                method: 'smile',
                                amountRub: 350,
                                shop: 'Кофейня «Север»',
                                luckyWin: false,
                                daysAgo: 0,
                              }).then(() => undefined),
                            `Улыбка 350 ₽ → ${u.name}`
                          )
                        }
                        style={styles.miniBtn}
                      >
                        <Text style={styles.miniBtnText}>+ Улыбка</Text>
                      </Pressable>
                      <Pressable
                        disabled={busy}
                        onPress={() =>
                          void runAdminAction(
                            () =>
                              adminSimulatePayment(u.id, {
                                method: 'smile',
                                amountRub: 890,
                                shop: 'Зелёный маркет',
                                luckyWin: true,
                                daysAgo: 0,
                              }).then(() => undefined),
                            `Счастливый чек 890 ₽ → ${u.name}`
                          )
                        }
                        style={[styles.miniBtn, { backgroundColor: '#F59E0B' }]}
                      >
                        <Text style={styles.miniBtnText}>Счастливый чек</Text>
                      </Pressable>
                      <Pressable
                        disabled={busy}
                        onPress={() =>
                          void runAdminAction(
                            () =>
                              adminSimulatePayment(u.id, {
                                method: 'smile',
                                amountRub: 220,
                                shop: 'Кофе с собой',
                                luckyWin: false,
                                daysAgo: u.streak,
                              }).then(() => undefined),
                            `Серия продлена → ${u.name}`
                          )
                        }
                        style={styles.miniBtnOutline}
                      >
                        <Text style={styles.miniBtnOutlineText}>+1 день стрика</Text>
                      </Pressable>
                      <Pressable
                        disabled={busy}
                        onPress={() =>
                          void runAdminAction(
                            () => adminToggleUserAdmin(u.id).then(() => undefined),
                            `Роль обновлена: ${u.name}`
                          )
                        }
                        style={styles.miniBtnOutline}
                      >
                        <Text style={styles.miniBtnOutlineText}>
                          {u.isAdmin ? 'Снять админа' : 'Сделать админом'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            ) : tab === 'cashpoints' ? (
              <View style={{ gap: 12 }}>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Новая касса на карте</Text>
                  <TextInput
                    placeholder="Название (например, Кофейня «Улыбка»)"
                    placeholderTextColor="#7D8D87"
                    value={cpTitle}
                    onChangeText={setCpTitle}
                    style={styles.input}
                  />
                  <TextInput
                    placeholder="Адрес"
                    placeholderTextColor="#7D8D87"
                    value={cpAddress}
                    onChangeText={setCpAddress}
                    style={styles.input}
                  />
                  <View style={styles.catRow}>
                    {(['coffee', 'groceries', 'pharmacy'] as CashCategory[]).map((c) => (
                      <TouchableOpacity
                        key={c}
                        onPress={() => setCpCategory(c)}
                        style={[styles.catChip, cpCategory === c && styles.catChipActive]}
                      >
                        <Text style={[styles.catChipText, cpCategory === c && { color: '#FFFFFF' }]}>
                          {c === 'coffee' ? 'Кофейня' : c === 'groceries' ? 'Продукты' : 'Аптека'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      placeholder="Долгота"
                      value={cpLon}
                      onChangeText={setCpLon}
                      keyboardType="numeric"
                      style={[styles.input, { flex: 1 }]}
                    />
                    <TextInput
                      placeholder="Широта"
                      value={cpLat}
                      onChangeText={setCpLat}
                      keyboardType="numeric"
                      style={[styles.input, { flex: 1 }]}
                    />
                  </View>
                  <ButtonLink
                    title="Добавить точку"
                    loading={busy}
                    onPress={() => {
                      if (cpTitle.trim().length < 2 || cpAddress.trim().length < 2) {
                        setError('Укажите название и адрес точки');
                        return;
                      }
                      void runAdminAction(
                        () =>
                          adminCreateCashpoint({
                            title: cpTitle.trim(),
                            address: cpAddress.trim(),
                            category: cpCategory,
                            lon: Number.parseFloat(cpLon) || 129.7335,
                            lat: Number.parseFloat(cpLat) || 62.0281,
                            verifiedToday: true,
                          }).then(() => {
                            setCpTitle('');
                            setCpAddress('');
                          }),
                        'Новая касса добавлена на карту'
                      );
                    }}
                  />
                </View>

                {cashpoints.map((cp) => (
                  <View key={cp.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.cardTitle}>{cp.title}</Text>
                        <Text style={styles.cardSub}>{cp.address}</Text>
                      </View>
                      <Pressable
                        disabled={busy}
                        onPress={() =>
                          void runAdminAction(
                            () => adminDeleteCashpoint(cp.id),
                            `Удалена точка ${cp.title}`
                          )
                        }
                        style={styles.deleteBtn}
                      >
                        <Text style={styles.deleteText}>Удалить</Text>
                      </Pressable>
                    </View>
                    <View style={[styles.rowBetween, { marginTop: 10 }]}>
                      <Text style={styles.cardSub}>Проверено сегодня</Text>
                      <Switch
                        value={cp.verifiedToday}
                        disabled={busy}
                        trackColor={{ false: '#CBD5E1', true: '#148F2C' }}
                        onValueChange={(val) =>
                          void runAdminAction(
                            () => adminUpdateCashpoint(cp.id, { verifiedToday: val }).then(() => undefined),
                            `Статус «${cp.title}» обновлён`
                          )
                        }
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Награды за серию и испытания</Text>
                <Text style={styles.cardSub}>Значения в целых бонусах Спасибо и рублях</Text>

                <Text style={styles.fieldLabel}>Серия 3 дня (Спасибо)</Text>
                <TextInput value={cfg3} onChangeText={setCfg3} keyboardType="numeric" style={styles.input} />

                <Text style={styles.fieldLabel}>Серия 10 дней (Спасибо)</Text>
                <TextInput value={cfg10} onChangeText={setCfg10} keyboardType="numeric" style={styles.input} />

                <Text style={styles.fieldLabel}>Серия 30 дней (Спасибо)</Text>
                <TextInput value={cfg30} onChangeText={setCfg30} keyboardType="numeric" style={styles.input} />

                <Text style={styles.fieldLabel}>Серия 100 дней (Спасибо)</Text>
                <TextInput value={cfg100} onChangeText={setCfg100} keyboardType="numeric" style={styles.input} />

                <Text style={styles.fieldLabel}>Испытание «Доля улыбок» (Спасибо)</Text>
                <TextInput value={cfgShare} onChangeText={setCfgShare} keyboardType="numeric" style={styles.input} />

                <Text style={styles.fieldLabel}>Испытание «Пять улыбок» (Спасибо)</Text>
                <TextInput value={cfgFive} onChangeText={setCfgFive} keyboardType="numeric" style={styles.input} />

                <Text style={styles.fieldLabel}>Минимальный чек в зачёт (₽)</Text>
                <TextInput value={cfgMinRub} onChangeText={setCfgMinRub} keyboardType="numeric" style={styles.input} />

                <ButtonLink
                  title="Сохранить настройки"
                  loading={busy}
                  onPress={() =>
                    void runAdminAction(
                      () =>
                        adminUpdateConfig({
                          streak_3: Number.parseInt(cfg3, 10) || 15,
                          streak_10: Number.parseInt(cfg10, 10) || 40,
                          streak_30: Number.parseInt(cfg30, 10) || 100,
                          streak_100: Number.parseInt(cfg100, 10) || 1000,
                          trial_share: Number.parseInt(cfgShare, 10) || 50,
                          trial_five: Number.parseInt(cfgFive, 10) || 100,
                          min_check_kopeks: Math.max(10, Number.parseInt(cfgMinRub, 10) || 150) * 100,
                        }).then(() => undefined),
                      'Настройки экономики сохранены'
                    )
                  }
                />
              </View>
            )}
          </View>
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const dark = '#102B25';
const green = '#148F2C';

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 40 },
  inner: { maxWidth: 900, width: '100%', alignSelf: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 14 },
  backBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  backArrow: { fontFamily: 'OpenSans_700Bold', fontSize: 24, color: green, marginTop: -2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: 'OpenSans_700Bold', fontSize: 24, color: dark },
  adminBadge: { backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  adminBadgeText: { fontFamily: 'OpenSans_700Bold', fontSize: 10, color: '#B45309' },
  subtitle: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761' },
  refreshBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  refreshText: { fontFamily: 'OpenSans_700Bold', fontSize: 18, color: green },

  successBanner: { backgroundColor: '#DCFCE7', borderRadius: 14, padding: 12, marginBottom: 12 },
  successText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: '#14532D' },
  errorBanner: { backgroundColor: '#FEE2E2', borderRadius: 14, padding: 12, marginBottom: 12 },
  errorText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: '#991B1B' },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  kpiCard: { flexBasis: '48%', flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 14, borderWidth: 1, borderColor: '#E6ECE9' },
  kpiVal: { fontFamily: 'OpenSans_700Bold', fontSize: 24, color: green },
  kpiLabel: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761', marginTop: 2 },

  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, borderWidth: 1, borderColor: '#E6ECE9' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: dark },
  cardSub: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761', marginTop: 2 },
  bonusVal: { fontFamily: 'OpenSans_700Bold', fontSize: 14, color: green },
  pausedTag: { fontFamily: 'OpenSans_700Bold', fontSize: 11, color: '#D97706' },

  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  miniBtn: { backgroundColor: green, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  miniBtnText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: '#FFFFFF' },
  miniBtnOutline: { borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: '#F8FAFC' },
  miniBtnOutlineText: { fontFamily: 'OpenSans_600SemiBold', fontSize: 12, color: dark },

  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginTop: 8, fontFamily: 'OpenSans_400Regular', color: dark, backgroundColor: '#F8FAFC' },
  fieldLabel: { fontFamily: 'OpenSans_600SemiBold', fontSize: 13, color: dark, marginTop: 12 },
  catRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  catChip: { flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center' },
  catChipActive: { backgroundColor: green },
  catChipText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: dark },
  deleteBtn: { backgroundColor: '#FEE2E2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  deleteText: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: '#B91C1C' },
});
