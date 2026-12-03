import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { loadHome } from '@/api/home';
import { FadeInItem } from '@/components/Motion';
import { ProgressCard } from '@/components/progress-card';
import { ButtonLink } from '@/components/ui/button/Button';
import { useDemoData } from '@/hooks/use-demo-data';

const icons: Record<string, number> = {
  'streak-3': require('@/assets/icons/svgs/fire.svg'),
  'streak-7': require('@/assets/icons/svgs/calendar.svg'),
  'five-shops': require('@/assets/icons/svgs/market.svg'),
  challenge: require('@/assets/icons/svgs/target.svg'),
};
const defaultIcon = require('@/assets/icons/svgs/cup.svg');

export default function AchievementsScreen() {
  const { data, error, reload } = useDemoData(loadHome);
  const back = () => router.canGoBack() ? router.back() : router.replace('/');

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <ButtonLink title="‹ Назад" variant="outline" onPress={back} />
        <Text style={styles.title}>Достижения</Text>
        {data ? <>
          <Text style={styles.muted}>
            Получено {data.achievements.filter(item => item.earned).length} из {data.achievements.length}
          </Text>
          {data.achievements.map((item, idx) => (
            <FadeInItem key={item.id} delay={idx * 45}>
              <ProgressCard
                icon={icons[item.id] ?? defaultIcon}
                title={item.title}
                description={item.description}
                progress={item.progress}
                target={item.target}
                status={item.earned ? 'Получено' : `${item.progress} из ${item.target}`}
                dimmed={!item.earned}
              />
            </FadeInItem>
          ))}
        </> : <Text style={styles.muted} accessibilityRole={error ? 'alert' : 'text'}>{error || 'Загружаем достижения…'}</Text>}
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
});
