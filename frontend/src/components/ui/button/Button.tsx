import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Image, ImageSource } from 'expo-image';
import { triggerHaptic } from '@/components/Motion';

type ButtonVariant = 'primary' | 'secondary' | 'outline';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: ImageSource;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const ButtonLink: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  style,
  textStyle,
}) => {
  const isDisabled = disabled || loading;
  const [isPressed, setIsPressed] = useState(false);
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.set(
      withSpring(isPressed && !isDisabled ? 0.97 : 1, {
        damping: 18,
        stiffness: 260,
        reduceMotion: ReduceMotion.Never,
      })
    );
  }, [isPressed, isDisabled, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[animStyle, style]}>
      <Pressable
        onPress={() => {
          triggerHaptic('light');
          onPress();
        }}
        onPressIn={() => setIsPressed(true)}
        onPressOut={() => setIsPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        style={({ pressed }) => [
          styles.base,
          styles[variant],
          pressed && !isDisabled && styles.pressed,
          isDisabled && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'primary' ? '#ffffff' : '#14684D'}
          />
        ) : (
          <>
            {icon && (
              <Image
                source={icon}
                style={styles.icon}
                contentFit="contain"
              />
            )}
            <Text
              style={[
                styles.textBase,
                styles[`${variant}Text`],
                textStyle,
              ]}
            >
              {title}
            </Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    marginTop: 12,
    borderRadius: 10,
    minHeight: 46,
  },
  primary: {
    backgroundColor: '#148F2C',
  },
  secondary: {
    backgroundColor: '#D7FC79',
    borderRadius: 14,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: '#14684D',
  },

  pressed: {
    opacity: 0.9,
  },
  disabled: {
    opacity: 0.5,
  },

  icon: {
    width: 18,
    height: 18,
    marginRight: 8,
  },
  textBase: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 14,
  },
  primaryText: {
    color: '#FFFFFF',
  },
  secondaryText: {
    color: '#103D32',
  },
  outlineText: {
    color: '#14684D',
  },
});
