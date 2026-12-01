import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadProfile } from '../../api/home';
import { Avatar } from '../../components/demo-ui';
import { ButtonLink } from '../../components/ui/button/Button';
import { useDemoData } from '../../hooks/use-demo-data';
import { useSession } from '../../services/session';

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { leave } = useSession();
  const [leaving, setLeaving] = useState(false);
  const { data: person, error, reload } = useDemoData(useCallback(() => loadProfile(id), [id]));
  const back = () => router.canGoBack() ? router.back() : router.replace('/league');

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <ButtonLink title="‹ Назад" variant="outline" onPress={back} />
        <Text style={styles.title}>{person?.isMe ? 'Мой профиль' : 'Профиль участника'}</Text>
        {person ? <>
          <View style={styles.hero}>
            <Avatar profile={person} size={80} />
            <Text style={styles.title}>{person.name}</Text>
            <Text style={styles.muted}>{person.city} · Лига улыбок</Text>
          </View>
          <View style={styles.row}>
            <View style={styles.card}><Text style={styles.value}>{person.rank}</Text><Text style={styles.muted}>Место в лиге</Text></View>
            <View style={styles.card}><Text style={styles.value}>{person.points}</Text><Text style={styles.muted}>Очки сезона</Text></View>
          </View>
          {person.isMe && <View style={styles.row}>
            <View style={styles.card}><Text style={styles.value}>{person.streak}</Text><Text style={styles.muted}>Дней в серии</Text></View>
            <View style={styles.card}><Text style={styles.value}>{person.smiles}</Text><Text style={styles.muted}>Улыбок за неделю</Text></View>
          </View>}
          {person.isMe && <ButtonLink title="Выйти из аккаунта" variant="outline" loading={leaving} onPress={() => {
            setLeaving(true);
            void leave();
          }} />}
        </> : <Text style={styles.muted} accessibilityRole={error ? 'alert' : 'text'}>{error || 'Загружаем профиль…'}</Text>}
        {!!error && <ButtonLink title="Повторить" onPress={reload} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F3F7F1' },
  content: { padding: 18, gap: 14 },
  title: { color: '#10372D', fontFamily: 'OpenSans_700Bold', fontSize: 26 },
  hero: { backgroundColor: '#E1F3E2', borderRadius: 24, padding: 22, alignItems: 'center', gap: 9 },
  row: { flexDirection: 'row', gap: 10 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 14, gap: 4, flex: 1 },
  value: { fontFamily: 'OpenSans_700Bold', color: '#14684D', fontSize: 24 },
  muted: { color: '#45665B', fontFamily: 'OpenSans_400Regular', fontSize: 14 },
});
