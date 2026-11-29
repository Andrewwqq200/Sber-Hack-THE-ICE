import { Button, StyleSheet, Text, View, ViewStyle  } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Container } from '@/components/ui/container/Container';

export default function MapScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
            <Text style={styles.headerTitle}>Карта касс</Text>
            <Text style={styles.headerText}>
                Где можно оплатить улыбкой
            </Text> 
        </View>
        
        <View>
            <Text style={styles.sectionTitle}>Кассы рядом</Text>
            <Container icon={require('@/assets/icons/svgs/map.svg')} title='Кофейня «Север»' description='ул. Кирова, 18 · 180 м' />
            <Container icon={require('@/assets/icons/svgs/map.svg')} title='Магазин «Город»' description='пр. Ленина, 25 · 420 м' />

        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header:{
    display: 'flex',
    marginTop: 12,
    marginBottom: 12,
  },
  safeArea: {
    display: 'flex',
    flexDirection: 'column',
    paddingLeft: '16',
    paddingRight: '16',
  },
  mainContainer: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 12,
    borderRadius: 24,
    flexDirection: 'row',
    backgroundColor: '#103D32'
  },
  headerTitle:{
    fontFamily: 'OpenSans_700Bold',
    fontSize: 24,
    color: '#102B25',
  },
  headerText:{
    fontFamily: 'OpenSans_400Regular',
    fontSize: 14,
    lineHeight: 24,
    color: '#506761',
  },
  sectionTitle: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 21,
    color: '#102B25',
    marginBottom: 12,
  },
  title: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 24,
    color: '#ffffff',
  },
  textP: {
    fontFamily: 'OpenSans_400Regular',
    fontSize: 14,
    lineHeight: 24,
    color: '#B8D9C7',
  },
  subtitle: {
    marginTop: 8,
    color: '#506761',
  },
});
