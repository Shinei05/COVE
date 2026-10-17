const base = require('./app.json').expo;

module.exports = () => {
  const remotePushEnabled = process.env.EXPO_PUBLIC_REMOTE_PUSH_ENABLED === 'true';
  const googleServicesFile = process.env.COVE_GOOGLE_SERVICES_FILE || base.android?.googleServicesFile;
  // Secret file variables are unavailable while EAS CLI resolves the config
  // locally; require the Firebase file once the cloud build actually starts.
  if (process.env.EAS_BUILD === 'true' && remotePushEnabled && !googleServicesFile) throw new Error('Set COVE_GOOGLE_SERVICES_FILE to your Firebase Android configuration file before building with remote push.');
  return {
    ...base,
    android: {
      ...base.android,
      permissions: [...new Set([...(base.android?.permissions || []), 'android.permission.SCHEDULE_EXACT_ALARM'])],
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    plugins: base.plugins.map(plugin => plugin === 'expo-notifications' ? ['expo-notifications', { defaultChannel: 'cove-events-v2', color: '#2563c9' }] : plugin),
    extra: { ...base.extra, remotePushEnabled },
  };
};
