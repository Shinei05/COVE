import { Redirect } from 'expo-router';
import { Screen, CoveButton, CoveText, LoadingView, Notice } from '@/components/cove-ui';
import { useSession } from '@/contexts/session';

export default function EntryScreen() {
  const { loading, restoreError, retryRestore, user } = useSession();
  if (loading) return <LoadingView />;
  if (restoreError) return <Screen contentStyle={{ justifyContent: 'center' }}>
    <CoveText kind="title">Connection needed</CoveText>
    <Notice message={restoreError} danger />
    <CoveButton title="Try again" onPress={() => { void retryRestore(); }} />
  </Screen>;
  if (!user) return <Redirect href="/sign-in" />;
  if (!user.onboarded) return <Redirect href="/intro" />;
  return <Redirect href="/(app)/(tabs)/home" />;
}
