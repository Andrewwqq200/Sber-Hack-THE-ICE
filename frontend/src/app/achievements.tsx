import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { loadHome } from '@/api/home';
import { FadeInItem } from '@/components/Motion';
import { ProgressCard } from '@/components/progress-card';
import { BackButton } from '@/components/ui/BackButton';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { ListSkeleton } from '@/components/ui/Skeleton';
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
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const achievements = data?.achievements ?? [];

  return (
    <View style={styles.page}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <BackButton onPress={back} />
          <Text style={styles.title}>Достижения</Text>
          {data ? (
            <>
              <Text style={styles.muted}>
                Открыто {achievements.filter((item) => item.earned).length} из {achievements.length}
              </Text>
              {achievements.map((item, idx) => (
                <FadeInItem key={item.id} delay={idx * 45}>
                  <ProgressCard
                    icon={icons[item.id] ?? defaultIcon}
                    title={item.title}
                    description={item.description}
                    progress={item.progress}
                    target={item.target}
                    status={item.earned ? 'Открыто' : `${item.progress} из ${item.target}`}
                    dimmed={!item.earned}
                  />
                </FadeInItem>
              ))}
              <ButtonLink
                title="В аккаунт"
                variant="primary"
                onPress={() => router.push({ pathname: '/profile/[id]', params: { id: 'me' } })}
              />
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
  content: { padding: 16, gap: 12, paddingBottom: 100 },
  title: { color: '#000000', fontFamily: 'OpenSans_700Bold', fontSize: 30, marginTop: 4 },
  muted: { color: '#45665B', fontFamily: 'OpenSans_400Regular', fontSize: 14 },
});
