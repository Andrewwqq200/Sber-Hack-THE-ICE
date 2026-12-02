import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Profile } from '../api/home';
import { ButtonLink } from './ui/button/Button';

export function Avatar({ profile, size = 36 }: { profile: Pick<Profile, 'initials' | 'color'>; size?: number }) {
  return (
    <View style={[styles.avatar, { height: size, width: size, borderRadius: size / 2, backgroundColor: profile.color }]}>
      <Text style={[styles.strong, { fontSize: Math.floor(size * .36) }]}>{profile.initials}</Text>
    </View>
  );
}

export function DetailSheet({ detail, onClose }: {
  detail: { title: string; body: string } | null; onClose: () => void;
}) {
  return (
    <Modal visible={detail !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Закрыть окно" />
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={[styles.strong, { fontSize: 22 }]}>{detail?.title}</Text>
          <ScrollView style={{ maxHeight: 340 }}><Text style={styles.body}>{detail?.body}</Text></ScrollView>
          <ButtonLink title="Понятно" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  strong: { fontFamily: 'OpenSans_700Bold', color: '#102B25' },
  body: { fontFamily: 'OpenSans_400Regular', fontSize: 15, lineHeight: 23, color: '#38534A' },
  overlay: { flex: 1, backgroundColor: '#11292066', justifyContent: 'flex-end' },
  sheet: { gap: 12, backgroundColor: '#FFFFFF', padding: 22, paddingBottom: 30, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
});
