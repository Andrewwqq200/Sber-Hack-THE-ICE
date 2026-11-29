import React from 'react'

import { Button, StyleSheet, Text, View, ViewStyle  } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Container } from '@/components/ui/container/Container';
import { ButtonLink } from '@/components/ui/button/Button';
import { Image, ImageSource } from 'expo-image';

export default function HomeScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>

        <View style={styles.header}>
          <Text style={styles.headerTitle}>СберУлыбка</Text>
          <Text style={styles.headerText}>
            Оплата улыбкой
          </Text>
        </View>
        
        <View style={styles.mainContainer}>
          <View>
            <Text style={styles.title}>Доля улыбок</Text>
            <Text style={styles.textP}>За 7 дней</Text>
            <Text style={styles.percent}>71%</Text>
            <Text style={styles.textP}>5 из 7 оплат</Text>
            <ButtonLink 
              title='Активен буст' 
              variant='secondary' 
              onPress={()=>{}}
            />
          </View>
          <View>
            <Image 
              source={require('@/assets/images/smile.svg')}
              style={styles.image}
            />
          </View>
        </View>
        <Container
          icon={require('@/assets/icons/svgs/bolt.svg')}
          title='Челлендж 7 дней'
          description='Цель выполнена'
        />
        <Container
          icon={require('@/assets/icons/svgs/gift.svg')}
          title='Счастливый чек'
          description='До 2 000 бонусов «Спасибо»'
        />
        <Container
          icon={require('@/assets/icons/svgs/cup.svg')}
          title='Мини-лига'
          description='7-е место · сезон ещё 6 дней'
        />
        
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
  percent: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 58,
    color: '#ffffff',
  },
  image: {
    width: 150,
    height: 150,
    resizeMode: 'contain',
  },
});
