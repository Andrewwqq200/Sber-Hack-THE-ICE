import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '@/services/session';
import { GlowingAvatar, SmileBrandIcon, SpasiboLogo, hapticTap } from './AnimatedPrimitives';

export function TopBar({
  balance,
  multiplier,
  hasPending,
}: {
  balance?: number;
  multiplier?: number;
  hasPending?: boolean;
}) {
  const { account, stats } = useSession();
  const displayBalance = balance ?? stats.balance;
  const displayMult = multiplier ?? stats.multiplier;
  const showDot = hasPending ?? (stats.pendingBonuses > 0 || stats.hasClaimableReward);

  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="На главную"
        onPress={() => {
          hapticTap('light');
          router.navigate('/');
        }}
        style={styles.logoCircle}
      >
        <SmileBrandIcon size={24} />
      </Pressable>

      <View style={styles.rightRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Баланс бонусов «Спасибо»: ${displayBalance}`}
          onPress={() => {
            hapticTap('light');
            router.navigate('/bonuses');
          }}
          style={({ pressed }) => [styles.balancePill, pressed && styles.pressed]}
        >
          <SpasiboLogo size={24} />
          <View style={styles.balanceTextWrap}>
            <Text style={styles.balanceValue}>{displayBalance.toLocaleString('ru-RU')}</Text>
            <Text style={styles.balanceSub}>Спасибо</Text>
          </View>
          {showDot && <View style={styles.notifyDot} />}
        </Pressable>

        {account && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Мой профиль"
            onPress={() => {
              hapticTap('light');
              router.push({ pathname: '/profile/[id]', params: { id: 'me' } });
            }}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <GlowingAvatar profile={account} size={40} multiplier={displayMult} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 12,
  },
  logoCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0D3B2E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 22,
    gap: 8,
    shadowColor: '#0D3B2E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  balanceTextWrap: {
    justifyContent: 'center',
  },
  balanceValue: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 15,
    lineHeight: 17,
    color: '#102B25',
  },
  balanceSub: {
    fontFamily: 'OpenSans_400Regular',
    fontSize: 10,
    lineHeight: 12,
    color: '#506761',
  },
  notifyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#148F2C',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
