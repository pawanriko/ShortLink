import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../src/store';
import { Btn, T } from '../src/components/ui';

export default function NotFound() {
  const { colors } = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.pageBg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <View style={{ maxWidth: 560, width: '100%', alignSelf: 'center', padding: 24, alignItems: 'center' }}>
        <T size={36} weight="semibold" center style={{ lineHeight: 40 }}>
          This page does not exist.
        </T>
        <T size={16} color={colors.secondary} center style={{ marginTop: 12 }}>
          The link may be mistyped, or the page moved.
        </T>
        <View style={{ marginTop: 24, gap: 12, alignItems: 'center' }}>
          <Btn label="Back to the dashboard" onPress={() => router.replace('/(tabs)/dashboard')} />
          <Btn label="Go to the home page" variant="ghost" onPress={() => router.replace('/')} />
        </View>
      </View>
    </ScrollView>
  );
}
