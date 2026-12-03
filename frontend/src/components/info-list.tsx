import { Image } from 'expo-image';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export interface InfoItem {
  title: string;
  subtitle?: string;
  icon: number;
  body: string;
}

/** Список строк, подробности которых открываются по нажатию. */
export function InfoList({ items, onSelect }: { items: InfoItem[]; onSelect: (item: InfoItem) => void }) {
  return (
    <View style={styles.list}>
      {items.map((item, index) => (
        <TouchableOpacity key={item.title} accessibilityRole="button" style={[styles.row, index > 0 && styles.divider]} onPress={() => onSelect(item)}>
          <View style={styles.iconBox}><Image source={item.icon} style={styles.icon} contentFit="contain" /></View>
          <View style={styles.main}>
            <Text style={styles.title}>{item.title}</Text>
            {!!item.subtitle && <Text style={styles.subtitle}>{item.subtitle}</Text>}
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(15,42,34,0.06)',
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E6F4EA', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 20, height: 20 },
  main: { flex: 1 },
  title: { fontFamily: 'OpenSans_700Bold', fontSize: 15, color: '#000000' },
  subtitle: { fontFamily: 'OpenSans_400Regular', fontSize: 13, color: '#506761' },
  chevron: { fontFamily: 'OpenSans_700Bold', fontSize: 20, color: '#148F2C' },
});
