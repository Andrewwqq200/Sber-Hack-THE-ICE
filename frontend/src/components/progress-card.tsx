import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface ProgressCardProps {
  icon: number;
  title: string;
  description: string;
  progress: number;
  target: number;
  status: string;
  dimmed?: boolean;
  children?: ReactNode;
}

export function ProgressCard({ icon, title, description, progress, target, status, dimmed, children }: ProgressCardProps) {
  return (
    <View style={styles.card}>
      <View style={[styles.iconBox, dimmed && styles.dimmed]}>
        <Image source={icon} style={styles.icon} contentFit="contain" />
      </View>
      <View style={styles.main}>
        <Text style={styles.name}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${(progress / target) * 100}%` }]} />
        </View>
        <Text style={styles.status}>{status}</Text>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, backgroundColor: '#fff', borderRadius: 18, padding: 14 },
  iconBox: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#E6F3DC', alignItems: 'center', justifyContent: 'center' },
  dimmed: { backgroundColor: '#E5E7EB', opacity: 0.5 },
  icon: { width: 24, height: 24 },
  main: { flex: 1, gap: 4 },
  name: { color: '#102B25', fontFamily: 'OpenSans_700Bold', fontSize: 17 },
  description: { color: '#45665B', fontFamily: 'OpenSans_400Regular', fontSize: 14 },
  track: { height: 6, borderRadius: 3, backgroundColor: '#E5E7EB', overflow: 'hidden', marginTop: 4 },
  fill: { height: '100%', borderRadius: 3, backgroundColor: '#148F2C' },
  status: { color: '#148F2C', fontFamily: 'OpenSans_700Bold', fontSize: 13 },
});
