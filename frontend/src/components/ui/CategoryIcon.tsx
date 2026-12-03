import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import type { CashCategory } from '@/api/home';

export type Category = 'coffee' | 'groceries' | 'pharmacy';

export function inferCategory(shopName: string): CashCategory {
  const lower = (shopName || '').toLowerCase();
  if (lower.includes('кофе') || lower.includes('кофейн') || lower.includes('север')) {
    return 'coffee';
  }
  if (lower.includes('аптек') || lower.includes('здоров')) {
    return 'pharmacy';
  }
  return 'groceries';
}

const CATEGORY_THEME: Record<Category, { bg: string; fg: string }> = {
  coffee: { bg: '#FEF3C7', fg: '#B45309' },
  groceries: { bg: '#E6F4EA', fg: '#148F2C' },
  pharmacy: { bg: '#E0F2FE', fg: '#0284C7' },
};

export function CategoryIcon({ category, size = 44 }: { category: Category; size?: number }) {
  const palette = CATEGORY_THEME[category] ?? CATEGORY_THEME.groceries;
  const iconSize = Math.round(size * 0.5);
  const radius = Math.round((size / 44) * 14);

  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: radius, backgroundColor: palette.bg }]}>
      {category === 'coffee' ? (
        <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 9H16V14C16 17.3137 13.3137 20 10 20C6.68629 20 4 17.3137 4 14V9Z"
            stroke={palette.fg}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Path
            d="M16 10.5H18C19.3807 10.5 20.5 11.6193 20.5 13C20.5 14.3807 19.3807 15.5 18 15.5H16"
            stroke={palette.fg}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Path d="M7.5 4.5V6.5M12.5 4.5V6.5" stroke={palette.fg} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      ) : category === 'pharmacy' ? (
        <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <Rect x={3.5} y={3.5} width={17} height={17} rx={4} stroke={palette.fg} strokeWidth={2} />
          <Path d="M12 8V16M8 12H16" stroke={palette.fg} strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      ) : (
        <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 9.5L5.5 5H18.5L20 9.5M4 9.5H20M4 9.5C4 11 5.1 12 6.5 12C7.9 12 9 11 9 9.5C9 11 10.3 12 12 12C13.7 12 15 11 15 9.5C15 11 16.1 12 17.5 12C18.9 12 20 11 20 9.5"
            stroke={palette.fg}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path d="M5.5 12V19H18.5V12" stroke={palette.fg} strokeWidth={1.9} strokeLinejoin="round" />
          <Path d="M10 19V15H14V19" stroke={palette.fg} strokeWidth={1.9} strokeLinejoin="round" />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
