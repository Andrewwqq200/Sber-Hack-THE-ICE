import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { claimTrial, loadHome } from '@/api/home';
import { FadeInItem } from '@/components/Motion';
import { ProgressCard } from '@/components/progress-card';
import { SpasiboBadge } from '@/components/spasibo-badge';
import { ButtonLink } from '@/components/ui/button/Button';
import { useClaim } from '@/hooks/use-claim';
import { useDemoData } from '@/hooks/use-demo-data';

export default function TrialsScreen() {
  const { data, error, reload } = useDemoData(loadHome);
  const { claim, claiming, claimError } = useClaim(claimTrial, reload);
  const back = () => router.canGoBack() ? router.back() : router.replace('/');

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <ButtonLink title="‹ Назад" variant="outline" onPress={back} />
        <Text style={styles.title}>Испытания</Text>
        {data ? <>
          <Text style={styles.muted}>
            Выполнено {data.trials.filter(item => item.done).length} из {data.trials.length}. Награду за каждое можно получить раз в неделю.
          </Text>
          {data.trials.map((item, idx) => (
            <FadeInItem key={item.id} delay={idx * 55}>
              <ProgressCard
                icon={require('@/assets/icons/svgs/target.svg')}
                title={item.title}
                description={item.description}
                progress={item.progress}
                target={item.target}
                status={`${item.progress} из ${item.target}`}
              >
                <View style={styles.reward}><SpasiboBadge bonus={item.bonus} /></View>
                {item.claimed ? <Text style={styles.muted}>Награда получена</Text> : item.done && (
                  <ButtonLink title="Забрать награду" loading={claiming === item.id} disabled={claiming !== null} onPress={() => claim(item.id)} />
                )}
              </ProgressCard>
            </FadeInItem>
          ))}
          <Text style={styles.muted}>
            {data.challengeClaimed
              ? 'Все награды получены: до конца недели действует шанс ×3, в лигу добавлено 50 очков.'
              : 'Заберите все награды недели и получите ещё шанс ×3 и 50 очков в лиге.'}
          </Text>
        </> : <Text style={styles.muted} accessibilityRole={error ? 'alert' : 'text'}>{error || 'Загружаем испытания…'}</Text>}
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
