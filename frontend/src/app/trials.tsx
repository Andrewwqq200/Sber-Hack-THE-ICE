import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { claimTrial, loadHome } from '@/api/home';
import { FadeInItem } from '@/components/Motion';
import { ProgressCard } from '@/components/progress-card';
import { BackButton } from '@/components/ui/BackButton';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { useClaim } from '@/hooks/use-claim';
import { useDemoData } from '@/hooks/use-demo-data';

export default function TrialsScreen() {
  const { data, error, reload } = useDemoData(loadHome);
  const { claim, claiming, claimError } = useClaim(claimTrial, reload);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const trials = data?.trials ?? [];

  return (
    <View style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <BackButton onPress={back} />
          <Text style={styles.title}>Испытания</Text>
          {data ? (
            <>
              <Text style={styles.muted}>
                Выполнено {trials.filter((item) => item.done).length} из {trials.length}. Награда за каждое: купон партнёра.
              </Text>
              {trials.map((item, idx) => (
                <FadeInItem key={item.id} delay={idx * 55}>
                  <ProgressCard
                    icon={require('@/assets/icons/svgs/target.svg')}
                    title={item.title}
                    description={item.description}
                    progress={item.progress}
                    target={item.target}
                    status={`${item.progress} из ${item.target}`}
                  >
                    <View style={styles.rewardRow}>
                      <View style={styles.couponBadge}>
                        <Text style={styles.couponBadgeText}>
                          Купон · {item.couponShop} {item.couponDiscount}
                        </Text>
                      </View>
                    </View>
                    {!!item.couponTerms && <Text style={styles.terms}>{item.couponTerms}</Text>}
                    {item.claimed ? (
                      <View style={styles.codeRow}>
                        <View style={styles.codeBox}>
                          <Text selectable style={styles.codeText}>{item.couponCode}</Text>
                        </View>
                        <Text style={styles.claimedLabel}>Купон получен</Text>
                      </View>
                    ) : (
                      item.done && (
                        <ButtonLink
                          title="Забрать купон"
                          loading={claiming === item.id}
                          disabled={claiming !== null}
                          onPress={() => claim(item.id)}
                        />
                      )
                    )}
                  </ProgressCard>
                </FadeInItem>
              ))}
              <Text style={styles.footerNote}>
                Все испытания недели: купон Okko на 30 дней и +50 очков лиги
              </Text>
            </>
          ) : error ? (
            <Text style={styles.muted} accessibilityRole="alert">
              {error}
            </Text>
          ) : (
            <ListSkeleton count={3} />
          )}
          {!!claimError && <Text style={styles.errorText} accessibilityRole="alert">{claimError}</Text>}
          {!!error && <ButtonLink title="Повторить" onPress={reload} />}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2F4F3' },
  safeArea: { flex: 1, zIndex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  title: { color: '#000000', fontFamily: 'OpenSans_700Bold', fontSize: 30, marginTop: 4 },
  muted: { color: '#45665B', fontFamily: 'OpenSans_400Regular', fontSize: 14, lineHeight: 20 },
  rewardRow: { flexDirection: 'row', marginTop: 6 },
  couponBadge: {
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  couponBadgeText: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 12,
    color: '#059669',
  },
  terms: {
    fontFamily: 'OpenSans_400Regular',
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  codeBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#148F2C',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F0FDF4',
  },
  codeText: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 13,
    color: '#148F2C',
  },
  claimedLabel: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 13,
    color: '#148F2C',
  },
  footerNote: {
    fontFamily: 'OpenSans_400Regular',
    fontSize: 13,
    color: '#506761',
    marginTop: 4,
  },
  errorText: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 13,
    color: '#DC2626',
  },
});
