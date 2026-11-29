import { Button, StyleSheet, Text, View, ViewStyle  } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Container } from '@/components/ui/container/Container';

export default function BonusesScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Бонусы</Text>
          <Text style={styles.headerText}>
            Счастливые чеки и статус начислений
          </Text>
        </View>
        <View style={styles.mainContainer}>
            <View style={{display: 'flex', flexDirection: 'row', justifyContent: 'space-between'}}>
                <View style={styles.badge}>
                    <Text style={styles.badgeText}>СЧАСТЛИВЫЙ ЧЕК</Text>
                </View>
                <Image 
                source={require('@/assets/icons/svgs/gift.svg')}
                style={styles.giftIcon}
                /> 
            </View>

            <View>
                <Text style={styles.title}>До 100%</Text>
                <Text style={styles.textP}>стоимости покупки бонусами
                «Спасибо» · максимум 2 000</Text>
            </View>
        </View>

        <View>
            <Text style={styles.sectionTitle}>История бонусов</Text>
            <Container icon={require('@/assets/icons/svgs/clock.svg')} title='Кофейня «Север»' description='Вчера' />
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
        flexDirection: 'column',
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
        fontSize: 42,
        color: '#ffffff',
    },
    textP: {
        fontFamily: 'OpenSans_400Regular',
        fontSize: 14,
        lineHeight: 24,
        color: '#B8D9C7',
    },
    badge: {
        backgroundColor: '#1B4D41',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        alignSelf: 'flex-start',
    },
    badgeText: {
        color: '#ffffff',
        fontFamily: 'OpenSans_700Bold',
        fontSize: 12,
    },
    giftIcon: {
        width: 36,
        height: 36,
        tintColor: '#ffffff',
    },

});
