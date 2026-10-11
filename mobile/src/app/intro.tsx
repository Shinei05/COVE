import { useState } from 'react';
import { Redirect, router } from 'expo-router';
import { Brand, CoveButton, CoveText, Notice, Screen, Section } from '@/components/cove-ui';
import { useSession } from '@/contexts/session';
import { colors } from '@/design/tokens';

export default function IntroScreen() {
  const { user, completeOnboarding } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!user) return <Redirect href="/sign-in" />;
  if (user.onboarded) return <Redirect href="/(app)/(tabs)/home" />;
  async function finish() {
    setBusy(true);
    setError('');
    try { await completeOnboarding(); router.replace('/(app)/(tabs)/home'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not finish setup. Try again.'); }
    finally { setBusy(false); }
  }
  return <Screen contentStyle={{ flexGrow: 1, justifyContent: 'center', maxWidth: 480 }}>
    <Brand />
    <CoveText kind="title">A place for what matters today.</CoveText>
    <CoveText color={colors.muted}>Your boards keep projects organized. Home brings due and overdue tasks into view, so you can choose what to do next.</CoveText>
    <Section><CoveText kind="heading">Start with your board</CoveText><CoveText color={colors.muted}>We’ve made a Main Board for you. Add your first card, give it a due date, and move it as work progresses.</CoveText></Section>
    {error ? <Notice message={error} danger /> : null}
    <CoveButton title="Go to Cove" loading={busy} onPress={() => { void finish(); }} />
  </Screen>;
}
