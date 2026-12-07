import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { LEGAL, PRIVACY, TERMS } from '@/lib/legal';
import { Row, Screen, Text, colors } from '@/ui';

/** The privacy notice and terms; open before sign-in too. */
export default function LegalScreen() {
  const { page: name } = useLocalSearchParams<{ page: string }>();
  const page = name === 'terms' ? TERMS : PRIVACY;
  return (
    <Screen title={page.title} subtitle={`Last updated ${LEGAL.lastUpdated}`} back>
      {page.sections.map((section, i) => (
        <View key={i} style={{ gap: 8 }}>
          {section.heading ? <Text variant="heading">{section.heading}</Text> : null}
          {section.blocks.map((block, j) =>
            'p' in block ? (
              <Text key={j}>{block.p}</Text>
            ) : (
              <View key={j} style={{ gap: 6 }}>
                {block.list.map((item, k) => (
                  <Row key={k} gap={10} style={{ alignItems: 'flex-start' }}>
                    <Text color={colors.primary}>•</Text>
                    <Text style={{ flex: 1 }}>
                      {item.lead ? <Text weight="bold">{item.lead} </Text> : null}
                      {item.text}
                    </Text>
                  </Row>
                ))}
              </View>
            ),
          )}
        </View>
      ))}
    </Screen>
  );
}
