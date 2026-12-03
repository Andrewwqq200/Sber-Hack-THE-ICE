import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  type TabTriggerSlotProps,
  type TabListProps,
} from 'expo-router/ui';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { ThemedText } from './themed-text';

type TabName = 'index' | 'league' | 'map' | 'bonuses' | 'trust';

function TabIcon({ name, active }: { name: TabName; active?: boolean }) {
  const color = active ? '#148F2C' : '#64748B';
  switch (name) {
    case 'index':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 10.5L12 4L20 10.5V19.5C20 20.05 19.55 20.5 19 20.5H14.5V14.5H9.5V20.5H5C4.45 20.5 4 20.05 4 19.5V10.5Z"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'league':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M8 4H16V10C16 12.2 14.2 14 12 14C9.8 14 8 12.2 8 10V4Z"
            stroke={color}
            strokeWidth="2"
          />
          <Path d="M8 6H5C5 9 6.5 10.5 8 10.5M16 6H19C19 9 17.5 10.5 16 10.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <Path d="M12 14V18M8 20H16" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );
    case 'map':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 6L9 4L15 6L21 4V18L15 20L9 18L3 20V6Z"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <Path d="M9 4V18M15 6V20" stroke={color} strokeWidth="1.8" />
        </Svg>
      );
    case 'bonuses':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Rect x="4" y="10" width="16" height="10" rx="2" stroke={color} strokeWidth="2" />
          <Path d="M3 7H21V10H3V7ZM12 7V20" stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <Path d="M12 7C12 5 9.5 3.5 8 5C6.8 6.2 8.5 7 12 7ZM12 7C12 5 14.5 3.5 16 5C17.2 6.2 15.5 7 12 7Z" stroke={color} strokeWidth="1.8" />
        </Svg>
      );
    case 'trust':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3L19 6V11.5C19 16 16 19.6 12 21C8 19.6 5 16 5 11.5V6L12 3Z"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <Path d="M9 12L11.2 14.2L15.2 10.2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
  }
}

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton iconName="index">Главная</TabButton>
          </TabTrigger>
          <TabTrigger name="league" href="/league" asChild>
            <TabButton iconName="league">Лига</TabButton>
          </TabTrigger>
          <TabTrigger name="map" href="/map" asChild>
            <TabButton iconName="map">Карта</TabButton>
          </TabTrigger>
          <TabTrigger name="bonuses" href="/bonuses" asChild>
            <TabButton iconName="bonuses">Бонусы</TabButton>
          </TabTrigger>
          <TabTrigger name="trust" href="/trust" asChild>
            <TabButton iconName="trust">Доверие</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export const TabButton = React.forwardRef<any, TabTriggerSlotProps & { iconName: TabName }>(
  ({ children, isFocused, iconName, ...props }, ref) => {
    const scale = useSharedValue(isFocused ? 1.04 : 1);

    useEffect(() => {
      scale.value = withSpring(isFocused ? 1.04 : 1, {
        damping: 16,
        stiffness: 220,
        reduceMotion: ReduceMotion.Never,
      });
    }, [isFocused, scale]);

    const animStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
    }));

    return (
      <Pressable ref={ref} {...props} style={({ pressed }) => [styles.tabPressable, pressed && styles.pressed]}>
        <Animated.View style={[animStyle, styles.tabButtonView, isFocused && styles.tabButtonFocused]}>
          <TabIcon name={iconName} active={isFocused} />
          <ThemedText
            type="small"
            style={[styles.tabText, isFocused && styles.tabTextFocused]}>
            {children}
          </ThemedText>
        </Animated.View>
      </Pressable>
    );
  }
);

TabButton.displayName = 'TabButton';

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.tabListContainer}>
      <View style={styles.innerContainer}>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    height: 64,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E8ECEB',
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    maxWidth: 540,
    paddingHorizontal: 8,
  },
  tabPressable: {
    flex: 1,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 56,
  },
  tabButtonFocused: {
    backgroundColor: 'transparent',
  },
  tabText: {
    color: '#64748B',
    fontSize: 11,
    fontFamily: 'OpenSans_600SemiBold',
  },
  tabTextFocused: {
    color: '#148F2C',
    fontFamily: 'OpenSans_700Bold',
  },
});
