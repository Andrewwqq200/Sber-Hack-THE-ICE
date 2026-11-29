import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image, ImageSource } from 'expo-image';

type ContainerVariant = 'primary' | 'secondary';

interface ContainerProps {
  title: string;
  description?: string; 
  icon?: ImageSource;
  children?: React.ReactNode; 
  style?: ViewStyle;
}

export const Container: React.FC<ContainerProps> = ({
  title,
  description,
  icon,
  children,
  style,
}) => {

  return (
    <View style={[styles.card, style]}>
      {icon && (
        <View style={styles.iconWrapper}>
          <Image
            source={icon}
            style={styles.icon}
            contentFit="contain"
          />
        </View>
      )}

      <View style={styles.textWrapper}>
        <Text style={styles.title}>{title}</Text>
        
        {description && (
          <Text style={styles.description}>{description}</Text>
        )}

        {/* Сюда встанет всё, что вы передадите между <Container>...</Container> */}
        {children && (
          <View style={styles.childrenWrapper}>
            {children}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  icon: {
    width: 24,
    height: 24,
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#DDF4E6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textWrapper: {
    flex: 1,
  },
  title: {
    fontFamily: 'OpenSans_700Bold',
    fontSize: 21,
    color: '#102B25',
    marginBottom: 6,
  },
  description: {
    fontSize: 12,
    lineHeight: 20,
    color: '#14684D',
  },
  childrenWrapper: {
    marginTop: 12, // Отступ сверху перед дополнительным контентом
  },
});
