import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';

import { loadHome, loadProfile } from '../../api/home';
import { ButtonLink } from '../../components/ui/button/Button';
import { GradientCard } from '../../components/ui/gradientCard/GradientCard';
import { GlowingAvatar, ShimmerCard, hapticTap } from '../../components/AnimatedPrimitives';
import { useDemoData } from '../../hooks/use-demo-data';
import { useSession } from '../../services/session';

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { leave, stats } = useSession();
  const [leaving, setLeaving] = useState(false);

  const { data: person, error, reload } = useDemoData(useCallback(() => loadProfile(id), [id]));
  const { data: home } = useDemoData(loadHome);

  const back = () => {
    hapticTap('light');
    if (router.canGoBack()) router.back();
    else router.replace('/league');
  };

  const earnedAch = home?.achievements.filter((a) => a.earned).length ?? 0;
  const totalAch = home?.achievements.length ?? 6;
  const isMe = !!person?.isMe;
  const isAdmin = isMe && (person?.isAdmin || stats.isAdmin || home?.isAdmin);

  return (
    <SafeAreaView style={styles.page}>
      <GradientCard />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={back} style={styles.backBtn}>
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>

        <Text style={styles.pageTitle}>{isMe ? 'Аккаунт' : 'Участник'}</Text>

        {!person && !error ? (
          <>
            <ShimmerCard height={140} />
            <ShimmerCard height={90} />
          </>
        ) : person ? (
          <>
            {/* Профиль */}
            <View style={styles.heroCard}>
              <GlowingAvatar
                profile={person}
                size={68}
                multiplier={isMe ? (person.multiplier ?? stats.multiplier) : 1}
              />
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={styles.heroName}>{person.name}</Text>
                <Text style={styles.muted}>{person.city} · Лига улыбок</Text>
                <View style={styles.statusRow}>
                  <Text
                    style={[
                      styles.statusText,
                      isMe && home?.trust.smilePaused && { color: '#D97706' },
                    ]}
                  >
                    {isMe && home?.trust.smilePaused
                      ? 'Оплата улыбкой на паузе'
                      : 'Оплата улыбкой подключена'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Метрики */}
            <View style={styles.row}>
              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>{person.rank}</Text>
                <Text style={styles.muted}>Место в лиге</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>{person.points}</Text>
                <Text style={styles.muted}>Очки сезона</Text>
              </View>
            </View>

            {isMe && (
              <View style={styles.row}>
                <View style={styles.metricCard}>
                  <Text style={styles.metricValue}>{person.streak ?? home?.streak ?? 0} дн.</Text>
                  <Text style={styles.muted}>Текущая серия</Text>
                </View>
                <View style={styles.metricCard}>
                  <Text style={styles.metricValue}>
                    {(person.balance ?? home?.balance ?? 0).toLocaleString('ru-RU')}
                  </Text>
                  <Text style={styles.muted}>Бонусов Спасибо</Text>
                </View>
              </View>
            )}

            {/* Разделы */}
            {isMe && (
              <>
                <Text style={styles.sectionTitle}>Ваши разделы</Text>
                <View style={styles.sectionsCard}>
                  <TouchableOpacity
                    style={styles.sectionRow}
                    onPress={() => {
                      hapticTap('light');
                      router.push('/trials');
                    }}
                  >
                    <View style={styles.sectionIcon}>
                      <Image source={require('@/assets/icons/svgs/target.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionName}>Испытания</Text>
                      <Text style={styles.sectionSub}>Еженедельные задания и шанс ×3</Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </TouchableOpacity>

                  <View style={styles.divider} />

                  <TouchableOpacity
                    style={styles.sectionRow}
                    onPress={() => {
                      hapticTap('light');
                      router.push('/streak');
                    }}
                  >
                    <View style={[styles.sectionIcon, { backgroundColor: '#FEF3C7' }]}>
                      <Image source={require('@/assets/icons/svgs/fire.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionName}>Серия оплат</Text>
                      <Text style={styles.sectionSub}>Награды за 3, 10, 30 и 100 дней</Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </TouchableOpacity>

                  <View style={styles.divider} />

                  <TouchableOpacity
                    style={styles.sectionRow}
                    onPress={() => {
                      hapticTap('light');
                      router.push('/achievements');
                    }}
                  >
                    <View style={styles.sectionIcon}>
                      <Image source={require('@/assets/icons/svgs/cup.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionName}>Достижения</Text>
                      <Text style={styles.sectionSub}>{earnedAch} из {totalAch} получено</Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </TouchableOpacity>

                  <View style={styles.divider} />

                  <TouchableOpacity
                    style={styles.sectionRow}
                    onPress={() => {
                      hapticTap('light');
                      router.navigate('/bonuses');
                    }}
                  >
                    <View style={styles.sectionIcon}>
                      <Image source={require('@/assets/icons/svgs/gift.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionName}>Бонусы Спасибо</Text>
                      <Text style={styles.sectionSub}>Баланс, промокоды и история</Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </TouchableOpacity>

                  <View style={styles.divider} />

                  <TouchableOpacity
                    style={styles.sectionRow}
                    onPress={() => {
                      hapticTap('light');
                      router.navigate('/trust');
                    }}
                  >
                    <View style={styles.sectionIcon}>
                      <Image source={require('@/assets/icons/svgs/lock.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionName}>Настройки оплаты</Text>
                      <Text style={styles.sectionSub}>Лимит и пауза</Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </TouchableOpacity>

                  {isAdmin && (
                    <>
                      <View style={styles.divider} />
                      <TouchableOpacity
                        style={styles.sectionRow}
                        onPress={() => {
                          hapticTap('medium');
                          router.push('/admin');
                        }}
                      >
                        <View style={[styles.sectionIcon, { backgroundColor: '#FEF3C7' }]}>
                          <Image source={require('@/assets/icons/svgs/bolt.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.sectionName}>Админ-панель</Text>
                          <Text style={styles.sectionSub}>Бонусы, точки карты и настройки</Text>
                        </View>
                        <Text style={styles.chevron}>›</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>

                <ButtonLink
                  title="Выйти из аккаунта"
                  variant="outline"
                  loading={leaving}
                  onPress={() => {
                    setLeaving(true);
                    void leave();
                  }}
                />
              </>
            )}
          </>
        ) : (
          <View style={styles.heroCard}>
            <Text style={styles.muted} accessibilityRole="alert">{error}</Text>
            <ButtonLink title="Повторить" onPress={reload} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const dark = '#102B25';
const green = '#148F2C';

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  backBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  backArrow: { fontFamily: 'OpenSans_700Bold', fontSize: 24, color: green, marginTop: -2 },
  pageTitle: { color: dark, fontFamily: 'OpenSans_700Bold', fontSize: 28 },

  heroCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 24, padding: 18, borderWidth: 1, borderColor: '#E6ECE9' },
  heroName: { fontFamily: 'OpenSans_700Bold', fontSize: 22, color: dark },
  statusRow: { marginTop: 6 },
  statusText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },

  row: { flexDirection: 'row', gap: 10 },
  metricCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 14, gap: 2, flex: 1, borderWidth: 1, borderColor: '#E6ECE9' },
  metricValue: { fontFamily: 'OpenSans_700Bold', color: '#14684D', fontSize: 24 },
  muted: { color: '#506761', fontFamily: 'OpenSans_400Regular', fontSize: 13 },

  sectionTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: dark, marginTop: 4 },
  sectionsCard: { backgroundColor: '#FFFFFF', borderRadius: 24, paddingHorizontal: 14, borderWidth: 1, borderColor: '#E6ECE9' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  sectionIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  sectionName: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: dark },
  sectionSub: { fontFamily: 'OpenSans_400Regular', fontSize: 12, color: '#506761', marginTop: 1 },
  chevron: { fontFamily: 'OpenSans_700Bold', fontSize: 22, color: green },
  divider: { height: 1, backgroundColor: '#F1F5F9' },
});
