import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';

import { ThemedText } from './themed-text';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton>Главная</TabButton>
          </TabTrigger>
          <TabTrigger name="league" href="/league" asChild>
            <TabButton>Лига</TabButton>
          </TabTrigger>
          <TabTrigger name="map" href="/map" asChild>
            <TabButton>Карта</TabButton>
          </TabTrigger>
          <TabTrigger name="bonuses" href="/bonuses" asChild>
            <TabButton>Бонусы</TabButton>
          </TabTrigger>
          <TabTrigger name="trust" href="/trust" asChild>
            <TabButton>Доверие</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export const TabButton = React.forwardRef<any, TabTriggerSlotProps>(
  ({ children, isFocused, ...props }, ref) => {
    return (
      <Pressable ref={ref} {...props} style={({ pressed }) => pressed && styles.pressed}>
        <View
          style={[
            styles.tabButtonView,
            isFocused && styles.tabButtonFocused,
          ]}>
          <ThemedText
            type="small"
            style={[styles.tabText, isFocused && styles.tabTextFocused]}>
            {children}
          </ThemedText>
        </View>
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
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E8ECEB',
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    maxWidth: 500,
    paddingHorizontal: 16,
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: 'center',
  },
  tabButtonFocused: {
    backgroundColor: '#E2F4EC',
  },
  tabText: {
    color: '#718A82',
    fontSize: 12,
    fontFamily: 'OpenSans_400Regular',
  },
  tabTextFocused: {
    color: '#14684D',
    fontFamily: 'OpenSans_700Bold',
  },
});
