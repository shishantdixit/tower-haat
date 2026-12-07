import { Image } from 'expo-image';
import { View } from 'react-native';
import { Text } from './text';
import { colors } from './theme';
import mark from '../../assets/images/splash-icon.png';

/** The KBK mark (a bowl with steam) and wordmark. */
export function Brand({ size = 40, light }: { size?: number; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: light ? 'rgba(255,255,255,0.18)' : colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Image
          source={mark}
          style={{ width: size * 0.8, height: size * 0.8 }}
          contentFit="contain"
        />
      </View>
      <View>
        <Text weight="extrabold" color={light ? '#fff' : colors.text} style={{ fontSize: size * 0.55, lineHeight: size * 0.62 }}>
          KBK
        </Text>
        <Text variant="tiny" color={light ? '#FFD9C7' : colors.primary}>
          Khana Banao Kamao
        </Text>
      </View>
    </View>
  );
}
