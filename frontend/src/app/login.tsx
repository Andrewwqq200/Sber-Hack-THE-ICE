import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { useSession } from '@/services/session';

export default function LoginScreen() {
  const { enter } = useSession();
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(demo?: 'marina' | 'artem') {
    if (busy) return;
    setError('');
    if (!demo && (!/^[a-zA-Z0-9_]{3,32}$/.test(login.trim()) || password.length < 8 || (signup && name.trim().length < 2))) {
      setError('Логин — от 3 латинских букв, цифр или знаков _, пароль — от 8 символов. Для регистрации укажите имя.');
      return;
    }
    setBusy(true);
    try {
      await enter(!demo && signup ? 'signup' : 'login', demo ?? login.trim(), demo ? 'demo12345' : password, signup && !demo ? name.trim() : undefined);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось подключиться к серверу');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <GradientCard />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text style={styles.title}>СберУлыбка</Text>
        <Text style={styles.sub}>Оплачивайте улыбкой и следите за прогрессом в лиге.</Text>
        <View style={styles.card}>
          <Text style={styles.heading}>{signup ? 'Создать аккаунт' : 'Войти в аккаунт'}</Text>
          {signup && <><Text style={styles.label}>Имя</Text>
            <TextInput accessibilityLabel="Имя" style={styles.input} value={name} onChangeText={setName} maxLength={60} /></>}
          <Text style={styles.label}>Логин</Text>
          <TextInput accessibilityLabel="Логин" style={styles.input} value={login} onChangeText={setLogin} maxLength={32}
            autoCapitalize="none" autoCorrect={false} />
          <Text style={styles.label}>Пароль</Text>
          <TextInput accessibilityLabel="Пароль" style={styles.input} value={password} onChangeText={setPassword}
            maxLength={96} secureTextEntry />
          {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
          <ButtonLink title={signup ? 'Создать и войти' : 'Войти'} loading={busy} onPress={() => submit()} />
          <ButtonLink title={signup ? 'У меня есть аккаунт' : 'Зарегистрироваться'} variant="outline" disabled={busy}
            onPress={() => { setSignup(value => !value); setError(''); }} />
        </View>
        <View style={styles.card}>
          <Text style={styles.heading}>Аккаунты для показа</Text>
          <ButtonLink title="Войти как Марина" variant="outline" disabled={busy} onPress={() => submit('marina')} />
          <ButtonLink title="Войти как Артём" variant="outline" disabled={busy} onPress={() => submit('artem')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f1f7f4' },
  content: { padding: 18, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' },
  title: { fontFamily: 'OpenSans_700Bold', fontSize: 32, color: '#102B25', marginTop: 16 },
  heading: { fontFamily: 'OpenSans_700Bold', fontSize: 19, color: '#102B25', marginBottom: 8 },
  sub: { fontFamily: 'OpenSans_400Regular', fontSize: 15, color: '#25473E' },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 16 },
  label: { fontFamily: 'OpenSans_600SemiBold', marginTop: 10, marginBottom: 5, color: '#102B25' },
  input: { borderWidth: 1, borderColor: '#B9C9C0', borderRadius: 12, padding: 12, minHeight: 46, color: '#102B25' },
  error: { marginTop: 8, color: '#9B2B32' },
});
