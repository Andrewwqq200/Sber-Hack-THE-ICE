import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { dayCount, loadHome } from '@/api/home';
import { FadeInItem } from '@/components/Motion';
import { ProgressCard } from '@/components/progress-card';
import { BackButton } from '@/components/ui/BackButton';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { useDemoData } from '@/hooks/use-demo-data';

export default function StreakScreen() {
  const { data, error, reload } = useDemoData(loadHome);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <BackButton onPress={back} />
          <Text style={styles.title}>Серия</Text>
          {data ? (
            <>
              <Text style={styles.muted}>
                Сейчас: {dayCount(data.streak ?? 0)}. Платите улыбкой каждый день, чтобы повысить шанс выигрыша.
              </Text>
              {(data.streakRewards ?? []).map((item, idx) => (
                <FadeInItem key={item.days} delay={idx * 55}>
                  <ProgressCard
                    icon={require('@/assets/icons/svgs/fire.svg')}
                    title={dayCount(item.days)}
                    description="Оплаты улыбкой каждый день подряд"
                    progress={item.progress}
                    target={item.days}
                    status={`${item.progress} из ${item.days}`}
                    dimmed={!item.done}
                  >
                    <View style={styles.chanceRow}>
                      <View style={[styles.chanceChip, item.done && styles.chanceChipDone]}>
                        <Text style={[styles.chanceChipText, item.done && styles.chanceChipTextDone]}>
                          Шанс ×{item.multiplier} · {item.chancePercent}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.rewardDesc}>Награда: рост шанса в Счастливом чеке</Text>
                  </ProgressCard>
                </FadeInItem>
              ))}
            </>
          ) : error ? (
            <Text style={styles.muted} accessibilityRole="alert">
              {error}
            </Text>
          ) : (
            <ListSkeleton count={4} />
          )}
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
  chanceRow: { flexDirection: 'row', marginTop: 6 },
  chanceChip: {
    backgroundColor: '#E6F4EA',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chanceChipDone: {
    backgroundColor: '#148F2C',
  },
  chanceChipText: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 12,
    color: '#148F2C',
  },
  chanceChipTextDone: {
    color: '#FFFFFF',
  },
  rewardDesc: {
    color: '#506761',
    fontFamily: 'OpenSans_400Regular',
    fontSize: 13,
    marginTop: 2,
  },
});
