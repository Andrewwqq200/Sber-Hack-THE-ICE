import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import { ThemedView } from '@/components/themed-view';
import { Container } from '@/components/ui/container/Container';

import { loadHome, type Payment, paymentDate } from '@/api/home';
import { useDemoData } from '@/hooks/use-demo-data';
import { DetailSheet } from '@/components/demo-ui';
import { ButtonLink } from '@/components/ui/button/Button';
import { GradientCard } from '@/components/ui/gradientCard';

export default function BonusesScreen() {
  const { data, error, reload } = useDemoData(loadHome);
  const [selected, setSelected] = useState<Payment | null>(null);
  const rows = data?.history.filter(payment => payment.pending > 0) ?? [];
  const count = (value: number) => (value / 100) + ' бонусов «Спасибо»';
  return (
    <ThemedView style={styles.container}>
        <GradientCard />
        <SafeAreaView style={styles.safeArea}>
            <ScrollView>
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
                {error ? <><Text>{error}</Text><ButtonLink title="Повторить" onPress={reload} /></> :
                !data ? <Text>Загружаем бонусы…</Text> : !rows.length ? <Text>Начислений пока нет</Text> :
                rows.map(row => <TouchableOpacity key={row.id} accessibilityRole="button" onPress={() => setSelected(row)}>
                    <Container icon={require('@/assets/icons/svgs/clock.svg')} title={row.shop}
                    description={count(row.pending) + ' · В обработке'} />
                </TouchableOpacity>)}
            </View>
        
            </ScrollView>
            <DetailSheet detail={selected && { title: selected.shop, body: count(selected.pending) + '\n' + paymentDate(selected.paidAt) + '\nСтатус: в обработке' }} onClose={() => setSelected(null)} />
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
