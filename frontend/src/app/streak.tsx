import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { claimStreak, dayCount, loadHome } from '@/api/home';
import { FadeInItem } from '@/components/Motion';
import { ProgressCard } from '@/components/progress-card';
import { SpasiboBadge } from '@/components/spasibo-badge';
import { ButtonLink } from '@/components/ui/button/Button';
import { useClaim } from '@/hooks/use-claim';
import { useDemoData } from '@/hooks/use-demo-data';

export default function StreakScreen() {
  const { data, error, reload } = useDemoData(loadHome);
  const { claim, claiming, claimError } = useClaim(claimStreak, reload);
  const back = () => router.canGoBack() ? router.back() : router.replace('/');

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <ButtonLink title="‹ Назад" variant="outline" onPress={back} />
        <Text style={styles.title}>Серия</Text>
        {data ? <>
          <Text style={styles.muted}>
            Сейчас: {dayCount(data.streak)}. Платите улыбкой каждый день, чтобы не прервать серию.
          </Text>
          {data.streakRewards.map((item, idx) => (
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
                <View style={styles.reward}><SpasiboBadge bonus={item.bonus} /></View>
                {item.claimed ? <Text style={styles.muted}>Награда получена</Text> : item.done && (
                  <ButtonLink title="Забрать награду" loading={claiming === item.days} disabled={claiming !== null} onPress={() => claim(item.days)} />
                )}
              </ProgressCard>
            </FadeInItem>
          ))}
        </> : <Text style={styles.muted} accessibilityRole={error ? 'alert' : 'text'}>{error || 'Загружаем серию…'}</Text>}
        {!!claimError && <Text style={styles.muted} accessibilityRole="alert">{claimError}</Text>}
        {!!error && <ButtonLink title="Повторить" onPress={reload} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F3F7F1' },
  content: { padding: 18, gap: 14 },
  title: { color: '#10372D', fontFamily: 'OpenSans_700Bold', fontSize: 26 },
  muted: { color: '#45665B', fontFamily: 'OpenSans_400Regular', fontSize: 14 },
  reward: { flexDirection: 'row' },
});
