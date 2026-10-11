import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { router, Redirect } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { Brand, CoveButton, CoveField, CoveText, Notice, Screen, Section } from '@/components/cove-ui';
import { colors } from '@/design/tokens';
import { useSession } from '@/contexts/session';

export default function SignInScreen() {
  const { user, signIn, signUp } = useSession();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const focusedField = useRef<'password' | 'confirm' | null>(null);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
      if (focusedField.current) requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  function focusPassword(field: 'password' | 'confirm') {
    focusedField.current = field;
    if (keyboardVisible) requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }

  if (user) return <Redirect href={user.onboarded ? '/(app)/(tabs)/home' : '/intro'} />;

  async function submit() {
    setError('');
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    if (mode === 'sign-up') {
      if (!name.trim()) { setError('Enter your name.'); return; }
      if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        setError('Use at least 8 characters with uppercase, lowercase, and a number.'); return;
      }
      if (password !== confirm) { setError('Passwords do not match.'); return; }
    }
    setBusy(true);
    try {
      if (mode === 'sign-in') await signIn(email, password);
      else await signUp(name, email, password);
      router.replace('/');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to continue. Try again.');
    } finally { setBusy(false); }
  }

  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <Screen scrollRef={scrollRef} contentStyle={{ flexGrow: 1, justifyContent: keyboardVisible ? 'flex-start' : 'center', maxWidth: 440 }}>
      <View style={{ alignItems: 'center', gap: 6, marginBottom: 7 }}>
        <Brand />
        <CoveText kind="small" color={colors.muted} style={{ textAlign: 'center' }}>Your workspace, close at hand.</CoveText>
      </View>
      <Section style={{ padding: 22, gap: 17 }}>
        <View style={{ gap: 3 }}>
          <CoveText kind="heading">{mode === 'sign-in' ? 'Sign in' : 'Create your account'}</CoveText>
          <CoveText kind="small" color={colors.muted}>{mode === 'sign-in' ? 'Pick up where you left off.' : 'Start with a calm place for your tasks.'}</CoveText>
        </View>
        {mode === 'sign-up' && <CoveField label="Name" value={name} onChangeText={setName} onFocus={() => { focusedField.current = null; }} autoComplete="name" placeholder="Your name" />}
        <CoveField label="Email" value={email} onChangeText={setEmail} onFocus={() => { focusedField.current = null; }} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" />
        <CoveField label="Password" value={password} onChangeText={setPassword} onFocus={() => focusPassword('password')} secureTextEntry={!visible} autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} placeholder="Password" rightAction={{ label: visible ? 'Hide password' : 'Show password', onPress: () => setVisible(!visible), icon: visible ? <EyeOff size={19} color={colors.muted} /> : <Eye size={19} color={colors.muted} /> }} />
        {mode === 'sign-up' && <CoveField label="Confirm password" value={confirm} onChangeText={setConfirm} onFocus={() => focusPassword('confirm')} secureTextEntry={!confirmVisible} autoComplete="new-password" placeholder="Repeat password" rightAction={{ label: confirmVisible ? 'Hide confirm password' : 'Show confirm password', onPress: () => setConfirmVisible(!confirmVisible), icon: confirmVisible ? <EyeOff size={19} color={colors.muted} /> : <Eye size={19} color={colors.muted} /> }} />}
        {error ? <Notice message={error} danger /> : null}
        <CoveButton title={mode === 'sign-in' ? 'Sign in' : 'Create account'} onPress={() => { void submit(); }} loading={busy} />
      </Section>
      <Pressable accessibilityRole="button" onPress={() => { setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in'); setError(''); setPassword(''); setConfirm(''); setVisible(false); setConfirmVisible(false); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <CoveText kind="small" color={colors.accent}>{mode === 'sign-in' ? 'New to Cove? Create an account' : 'Already have an account? Sign in'}</CoveText>
      </Pressable>
    </Screen>
  </KeyboardAvoidingView>;
}
