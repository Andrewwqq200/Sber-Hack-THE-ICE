import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';

import { formatPending, loadHome, loadProfile } from '../../api/home';
import { Avatar } from '../../components/demo-ui';
import { FadeInItem } from '../../components/Motion';
import { BackButton } from '../../components/ui/BackButton';
import { ButtonLink } from '../../components/ui/button/Button';
import { GradientCard } from '../../components/ui/gradientCard/GradientCard';
import { ProgressCircle } from '../../components/ui/progressCircle/ProgressCircle';
import { ProfileSkeleton } from '../../components/ui/Skeleton';
import { useDemoData } from '../../hooks/use-demo-data';
import { useSession } from '../../services/session';

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { leave, stats } = useSession();
  const [leaving, setLeaving] = useState(false);

  const { data: person, error, reload } = useDemoData(useCallback(() => loadProfile(id), [id]));
  const { data: home } = useDemoData(loadHome);

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/league');
  };

  const earnedAch = home?.achievements?.filter((a) => a.earned).length ?? 0;
  const totalAch = home?.achievements?.length ?? 6;
  const isMe = !!person?.isMe;
  const isAdmin = isMe && (person?.isAdmin || stats.isAdmin || home?.isAdmin);
  const mult = home?.multiplier ?? person?.multiplier ?? 1;

  return (
    <View style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <BackButton onPress={back} />

          <Text style={styles.pageTitle}>{isMe ? 'Аккаунт' : 'Участник'}</Text>

          {!person && !error ? (
            <ProfileSkeleton />
          ) : person ? (
            <>
              <FadeInItem delay={0}>
                <View style={styles.heroCard}>
                  <Avatar profile={person} size={64} />
                  <View style={{ flex: 1, marginLeft: 14 }}>
                    <Text style={styles.heroName}>{person.name}</Text>
                    <Text style={styles.muted}>{person.city} · Лига улыбок</Text>
                    <View style={styles.statusRow}>
                      <Text
                        style={[
                          styles.statusText,
                          isMe && home?.trust?.smilePaused && { color: '#D97706' },
                        ]}
                      >
                        {isMe && home?.trust?.smilePaused
                          ? 'Оплата улыбкой на паузе'
                          : 'Оплата улыбкой подключена'}
                      </Text>
                    </View>
                  </View>
                </View>
              </FadeInItem>

              {isMe && home && (
                <FadeInItem delay={55}>
                  <View style={styles.shareCard}>
                    <Text style={styles.cardHeading}>Доля улыбок за неделю</Text>
                    <View style={styles.shareRow}>
                      <ProgressCircle
                        valueText={`${home.percent ?? 0}%`}
                        progress={(home.percent ?? 0) / 100}
                        size={92}
                        strokeWidth={9}
                      />
                      <View style={styles.shareMeta}>
                        <Text style={styles.shareCount}>
                          {home.smiles ?? 0} из {home.total ?? 0} оплат
                        </Text>
                        <Text style={styles.muted}>улыбкой за последние 7 дней</Text>
                      </View>
                    </View>
                  </View>
                </FadeInItem>
              )}

              <FadeInItem delay={isMe && home ? 105 : 55}>
                <View style={styles.metricsStack}>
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
                        {(home?.pendingBonuses ?? 0) > 0 && (
                          <Text style={styles.pendingNote}>
                            +{formatPending(home!.pendingBonuses)} в обработке
                          </Text>
                        )}
                      </View>
                    </View>
                  )}
                </View>
              </FadeInItem>

              {isMe && (
                <>
                  <FadeInItem delay={155}>
                    <Text style={styles.sectionTitle}>Ваши разделы</Text>
                    <View style={styles.sectionsCard}>
                      <TouchableOpacity style={styles.sectionRow} onPress={() => router.push('/trials')}>
                        <View style={styles.sectionIcon}>
                          <Image source={require('@/assets/icons/svgs/target.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.sectionName}>Испытания</Text>
                          <Text style={styles.sectionSub}>Купоны партнёров</Text>
                        </View>
                        <Text style={styles.chevron}>›</Text>
                      </TouchableOpacity>

                      <View style={styles.divider} />

                      <TouchableOpacity style={styles.sectionRow} onPress={() => router.push('/streak')}>
                        <View style={[styles.sectionIcon, { backgroundColor: '#FEF3C7' }]}>
                          <Image source={require('@/assets/icons/svgs/fire.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.sectionName}>Серия</Text>
                          <Text style={styles.sectionSub}>Шанс ×{mult} в Счастливом чеке</Text>
                        </View>
                        <Text style={styles.chevron}>›</Text>
                      </TouchableOpacity>

                      <View style={styles.divider} />

                      <TouchableOpacity style={styles.sectionRow} onPress={() => router.push('/achievements')}>
                        <View style={styles.sectionIcon}>
                          <Image source={require('@/assets/icons/svgs/cup.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.sectionName}>Достижения</Text>
                          <Text style={styles.sectionSub}>{earnedAch} из {totalAch} открыто</Text>
                        </View>
                        <Text style={styles.chevron}>›</Text>
                      </TouchableOpacity>

                      <View style={styles.divider} />

                      <TouchableOpacity style={styles.sectionRow} onPress={() => router.navigate('/bonuses')}>
                        <View style={styles.sectionIcon}>
                          <Image source={require('@/assets/icons/svgs/gift.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.sectionName}>Бонусы Спасибо</Text>
                          <Text style={styles.sectionSub}>Баланс и история</Text>
                        </View>
                        <Text style={styles.chevron}>›</Text>
                      </TouchableOpacity>

                      <View style={styles.divider} />

                      <TouchableOpacity style={styles.sectionRow} onPress={() => router.navigate('/trust')}>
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
                          <TouchableOpacity style={styles.sectionRow} onPress={() => router.push('/admin')}>
                            <View style={[styles.sectionIcon, { backgroundColor: '#FEF3C7' }]}>
                              <Image source={require('@/assets/icons/svgs/bolt.svg')} style={{ width: 20, height: 20 }} contentFit="contain" />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.sectionName}>Админ-панель</Text>
                              <Text style={styles.sectionSub}>Аналитика, розыгрыш, терминал и кассы</Text>
                            </View>
                            <Text style={styles.chevron}>›</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </FadeInItem>

                  <FadeInItem delay={205}>
                    <ButtonLink
                      title="Выйти из аккаунта"
                      variant="outline"
                      loading={leaving}
                      onPress={() => {
                        setLeaving(true);
                        void leave();
                      }}
                    />
                  </FadeInItem>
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
    </View>
  );
}

const dark = '#102B25';
const green = '#148F2C';

const cardBase = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(15,42,34,0.06)',
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2F4F3' },
  safeArea: { flex: 1, zIndex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  pageTitle: { color: '#000000', fontFamily: 'OpenSans_700Bold', fontSize: 30, marginTop: 4 },

  heroCard: { ...cardBase, flexDirection: 'row', alignItems: 'center', padding: 18 },
  heroName: { fontFamily: 'OpenSans_700Bold', fontSize: 21, color: dark },
  statusRow: { marginTop: 6 },
  statusText: { fontFamily: 'OpenSans_700Bold', fontSize: 13, color: green },

  shareCard: { ...cardBase, padding: 18, gap: 12 },
  cardHeading: { fontFamily: 'OpenSans_700Bold', fontSize: 18, color: dark },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  shareMeta: { flex: 1, gap: 2 },
  shareCount: { fontFamily: 'OpenSans_700Bold', fontSize: 19, color: dark },

  metricsStack: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  metricCard: { ...cardBase, padding: 16, gap: 2, flex: 1 },
  metricValue: { fontFamily: 'OpenSans_700Bold', color: green, fontSize: 24, fontVariant: ['tabular-nums'] },
  pendingNote: { color: '#A16207', fontFamily: 'OpenSans_600SemiBold', fontSize: 11.5, marginTop: 2 },
  muted: { color: '#506761', fontFamily: 'OpenSans_400Regular', fontSize: 13 },

  sectionTitle: { fontFamily: 'OpenSans_700Bold', fontSize: 21, color: '#000000', marginTop: 4, marginBottom: 8 },
  sectionsCard: { ...cardBase, paddingHorizontal: 16 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  sectionIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  sectionName: { fontFamily: 'OpenSans_700Bold', fontSize: 16, color: dark },
  sectionSub: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761', marginTop: 1 },
  chevron: { fontFamily: 'OpenSans_700Bold', fontSize: 22, color: green },
  divider: { height: 1, backgroundColor: '#F1F5F9' },
});
