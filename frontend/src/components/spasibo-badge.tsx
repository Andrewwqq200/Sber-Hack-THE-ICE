import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

/** Ожидаемая награда: логотип «Спасибо» и количество бонусов. */
export function SpasiboBadge({ bonus }: { bonus: number }) {
  return (
    <View accessible accessibilityLabel={`Награда: ${bonus} бонусов «Спасибо»`} style={styles.badge}>
      <Image source={require('@/assets/icons/svgs/spasibo.svg')} style={styles.logo} contentFit="contain" />
      <Text style={styles.text}>+{bonus.toLocaleString('ru-RU')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#148F2C', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3,
  },
  logo: { width: 14, height: 14 },
  text: { fontFamily: 'OpenSans_700Bold', fontSize: 12, color: '#FFFFFF' },
});
