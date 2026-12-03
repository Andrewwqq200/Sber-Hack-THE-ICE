import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

interface ProgressCircleProps {
  valueText: string;
  progress: number; // от 0 до 1
  size?: number;
  strokeWidth?: number;
}

export function ProgressCircle({
  valueText,
  progress,
  size = 100,
  strokeWidth = 10,
}: ProgressCircleProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const [displayProgress, setDisplayProgress] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    const startVal = currentRef.current;
    const endVal = clamped;
    const durationMs = 600;
    const startTs = Date.now();
    let raf = 0;

    const tick = () => {
      const elapsed = Math.min(1, (Date.now() - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const next = startVal + (endVal - startVal) * eased;
      currentRef.current = next;
      setDisplayProgress(next);
      if (elapsed < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clamped]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - displayProgress);

  return (
    <View style={[styles.circleWrapper, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#E5E7EB"
          strokeWidth={strokeWidth}
          fill="none"
        />

        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#148F2C"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </Svg>

      <View style={styles.valueOverlay}>
        <Text style={styles.progressValue}>{valueText}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  circleWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressValue: {
    fontSize: 31,
    fontWeight: '700',
    color: '#000',
  },
});
