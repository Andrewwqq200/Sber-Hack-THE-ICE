import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';

import { formatPending } from '@/api/home';
import { Avatar } from '@/components/demo-ui';
import { SmileBrandIcon } from '@/components/Motion';
import { useSession } from '@/services/session';

interface TopBarProps {
  balance?: number;
  pendingBonuses?: number;
}

function GreenClockIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke="#148F2C" strokeWidth={2.1} />
      <Path d="M12 7.5V12L15 13.8" stroke="#148F2C" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function TopBar({ balance, pendingBonuses }: TopBarProps) {
  const { account, stats } = useSession();
  const resolvedBalance = balance ?? stats.balance ?? 0;
  const resolvedPending = pendingBonuses ?? stats.pendingBonuses ?? 0;
  const formattedBalance = resolvedBalance.toLocaleString('ru-RU');

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="На главную СберУлыбка"
        style={({ pressed }) => [styles.brandBtn, pressed && styles.pressed]}
        onPress={() => router.push('/')}
      >
        <View style={styles.logoCircle}>
          <SmileBrandIcon size={22} />
        </View>
        <Text style={styles.brandTitle} numberOfLines={1}>СберУлыбка</Text>
      </Pressable>

      <View style={styles.right}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            resolvedPending > 0
              ? `Баланс ${formattedBalance} Спасибо, в обработке ${formatPending(resolvedPending)}`
              : `Баланс ${formattedBalance} Спасибо`
          }
          style={({ pressed }) => [
            styles.pill,
            resolvedPending > 0 ? styles.pillWhite : styles.pillGreen,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/bonuses')}
        >
          {resolvedPending > 0 ? (
            <>
              <GreenClockIcon size={16} />
              <View style={styles.pillTextCol}>
                <Text style={styles.pillValueDark} numberOfLines={1}>
                  {formattedBalance} Спасибо
                </Text>
                <Text style={styles.pillSub} numberOfLines={1}>
                  В обработке · {formatPending(resolvedPending)}
                </Text>
              </View>
            </>
          ) : (
            <>
              <Image
                source={require('@/assets/icons/svgs/spasibo.svg')}
                style={styles.spasiboIcon}
                contentFit="contain"
              />
              <Text style={styles.pillValueLight} numberOfLines={1}>
                {formattedBalance} Спасибо
              </Text>
            </>
          )}
        </Pressable>

        {account && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Мой профиль"
            style={({ pressed }) => [pressed && styles.pressed]}
            onPress={() => router.push({ pathname: '/profile/[id]', params: { id: 'me' } })}
          >
            <Avatar profile={account} size={36} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    paddingBottom: 10,
  },
  brandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  logoCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F2A22',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  brandTitle: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 16,
    color: '#102B25',
    flexShrink: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 20,
    paddingHorizontal: 10,
    minHeight: 36,
  },
  pillWhite: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 5,
    shadowColor: '#0F2A22',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  pillGreen: {
    backgroundColor: '#148F2C',
    paddingVertical: 6,
  },
  pillTextCol: {
    justifyContent: 'center',
  },
  pillValueDark: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 12,
    lineHeight: 14,
    color: '#102B25',
  },
  pillSub: {
    fontFamily: 'OpenSans_400Regular',
    fontSize: 10.5,
    lineHeight: 13,
    color: '#38534A',
  },
  pillValueLight: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  spasiboIcon: {
    width: 16,
    height: 16,
  },
  pressed: {
    opacity: 0.85,
  },
});
