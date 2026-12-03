import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export function GradientCard() {
  return (
    <View pointerEvents="none" style={styles.container}>
      <LinearGradient
        colors={['#1FF0B3', '#75F0D2', '#C5F1F3', '#B0E7F4']}
        locations={[0, 0.34, 0.68, 1]}
        start={{ x: 0, y: 0.1 }}
        end={{ x: 1, y: 0.35 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(24,239,178,0.42)', 'rgba(24,239,178,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.55, y: 0.72 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(243,243,243,0)', 'rgba(243,243,243,0.18)', 'rgba(243,243,243,0.78)', '#F3F3F3']}
        locations={[0, 0.54, 0.84, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 360,
    zIndex: 0,
  },
});
