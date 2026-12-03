import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FadeInItem, SmileBrandIcon } from '@/components/Motion';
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
      setError('Логин — от 3 латинских букв или цифр, пароль — от 8 символов.');
      return;
    }
    setBusy(true);
    try {
      await enter(
        !demo && signup ? 'signup' : 'login',
        demo ?? login.trim(),
        demo ? 'demo12345' : password,
        signup && !demo ? name.trim() : undefined
      );
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось подключиться к серверу');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <GradientCard />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <FadeInItem delay={0}>
            <View style={styles.brandRow}>
              <View style={styles.logoBox}>
                <SmileBrandIcon size={28} />
              </View>
              <View>
                <Text style={styles.title}>СберУлыбка</Text>
                <Text style={styles.sub}>Серии оплат, купоны партнёров и лига</Text>
              </View>
            </View>
          </FadeInItem>

        <FadeInItem delay={60}>
          <View style={styles.card}>
            <Text style={styles.heading}>{signup ? 'Новый аккаунт' : 'Вход'}</Text>
            {signup && (
              <>
                <Text style={styles.label}>Имя</Text>
                <TextInput
                  accessibilityLabel="Имя"
                  placeholder="Например, Анна К."
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  maxLength={60}
                />
              </>
            )}
            <Text style={styles.label}>Логин</Text>
            <TextInput
              accessibilityLabel="Логин"
              placeholder="latinskie_bukvy"
              style={styles.input}
              value={login}
              onChangeText={setLogin}
              maxLength={32}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.label}>Пароль</Text>
            <TextInput
              accessibilityLabel="Пароль"
              placeholder="От 8 символов"
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              maxLength={96}
              secureTextEntry
            />
            {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
            <ButtonLink title={signup ? 'Создать и войти' : 'Войти'} loading={busy} onPress={() => submit()} />
            <ButtonLink
              title={signup ? 'У меня уже есть аккаунт' : 'Создать аккаунт'}
              variant="outline"
              disabled={busy}
              onPress={() => {
                setSignup((value) => !value);
                setError('');
              }}
            />
          </View>
        </FadeInItem>

        <FadeInItem delay={120}>
          <View style={styles.card}>
            <Text style={styles.heading}>Быстрый демо-вход</Text>
            <ButtonLink
              title="Войти как Марина (Админ)"
              variant="outline"
              disabled={busy}
              onPress={() => submit('marina')}
            />
            <ButtonLink
              title="Войти как Артём"
              variant="outline"
              disabled={busy}
              onPress={() => submit('artem')}
            />
          </View>
          </FadeInItem>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3F3F3' },
  safeArea: { flex: 1, zIndex: 1 },
  content: { padding: 16, gap: 14, maxWidth: 480, width: '100%', alignSelf: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  logoBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F2A22',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  title: { fontFamily: 'OpenSans_700Bold', fontSize: 30, color: '#000000' },
  heading: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: '#102B25', marginBottom: 4 },
  sub: { fontFamily: 'OpenSans_400Regular', fontSize: 14, color: '#25473E' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    shadowColor: '#0F2A22',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  label: { fontFamily: 'OpenSans_600SemiBold', marginTop: 10, marginBottom: 4, color: '#102B25', fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    minHeight: 46,
    color: '#102B25',
    backgroundColor: '#F8FAFC',
  },
  error: { marginTop: 8, color: '#B91C1C', fontFamily: 'OpenSans_600SemiBold', fontSize: 13 },
});
