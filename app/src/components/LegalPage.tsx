import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { PublicNav } from './AppShell';
import { useTheme } from '../store';
import { Btn, Card, T } from './ui';

export function LegalPage({ title, body }: { title: string; body: string }) {
  const { colors } = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.pageBg }}>
      <PublicNav />
      <View style={{ maxWidth: 720, width: '100%', alignSelf: 'center', padding: 24 }}>
        <Card>
          <T size={24} weight="semibold">
            {title}
          </T>
          <T size={16} color={colors.secondary} style={{ marginTop: 12, lineHeight: 24 }}>
            {body}
          </T>
          <View style={{ marginTop: 24, flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn label="Back to the dashboard" onPress={() => router.push('/(tabs)/dashboard')} />
            <Btn label="Go to the home page" variant="secondary" onPress={() => router.replace('/')} />
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}
