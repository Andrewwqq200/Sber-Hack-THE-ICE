import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import { ThemedView } from '@/components/themed-view';
import { Container } from '@/components/ui/container/Container';
import { commonStyles } from '@/styles/commonStyles';
import { GradientCard } from '@/components/ui/gradientCard/GradientCard';
import { ButtonLink } from '@/components/ui/button/Button';
import { DetailSheet } from '@/components/demo-ui';

export default function TrustScreen() {
    const [detail, setDetail] = useState<{title: string; body: string} | null>(null);
  return (
    <ThemedView style={commonStyles.container}>
        <GradientCard/>   
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={commonStyles.scrollContent}>
            <SafeAreaView style={commonStyles.safeArea}>
                <View style={commonStyles.header}>
                    <Text style={commonStyles.headerTitle}>Доверие</Text>
                </View>
                <View>
                    
                </View>
                <Container title="Первая оплата улыбкой" description="Три простых шага и шанс ×2 на первые три оплаты.">
                    <ButtonLink title="Открыть памятку" variant="primary" onPress={() => setDetail({
                      title: 'Как оплатить улыбкой', body: '1. Найдите кассу на карте.\n2. Выберите оплату улыбкой на терминале.\n3. После оплаты откройте «Главную», чтобы увидеть чек и прогресс.',
                    })} />
                </Container>

                <Text style={commonStyles.title}>Контроль оплаты</Text>
                
                <View style={{display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 12, backgroundColor: '#fff', padding: 12, borderRadius: 12, width: '100%'}}>
                    <Pressable accessibilityRole="button" onPress={() => setDetail({ title: 'Лимит одной оплаты', body: 'Лимит меняется в настройках Сбер ID. В демонстрации отображается пример 1 000 ₽.' })} style={{display: 'flex', flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', gap: 12, width: '100%'}}>
                        <View style={styles.badgeIcon}>
                            <Image
                                source={require('@/assets/icons/svgs/lock.svg')}
                                style={{width: 20, height: 20}}
                            />
                        </View>
                        <View>
                            <Text style={commonStyles.title}>Лимит без кода улыбки</Text>
                            <Text style={commonStyles.textP}>Сейчас до 1 000 ₽</Text>
                        </View>
                    </Pressable>

                    <Pressable accessibilityRole="button" onPress={() => setDetail({ title: 'Пауза оплаты улыбкой', body: 'Приостановить или возобновить оплату можно в настройках Сбер ID.' })} style={{display: 'flex', flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', gap: 12, width: '100%'}}>
                        <View style={styles.badgeIcon}>
                            <Image
                                source={require('@/assets/icons/svgs/shield.svg')}
                                style={{width: 20, height: 20}}
                            />
                        </View>
                        <View>
                            <Text style={commonStyles.title}>Пауза оплаты улыбкой</Text>
                            <Text style={commonStyles.textP}>Оплата доступна</Text>
                        </View>
                    </Pressable>
                </View>


            </SafeAreaView>
        </ScrollView>
        <DetailSheet detail={detail} onClose={() => setDetail(null)} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
    badgeIcon:{
        width: 40,
        height: 40,
        borderRadius: 13,
        backgroundColor: '#E6F3DC',
        justifyContent: 'center',
        alignItems: 'center',

    }
});
