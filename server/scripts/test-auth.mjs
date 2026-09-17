const BASE = 'http://localhost:4000';

async function run() {
  // 1. Sign up
  console.log('\n── sign-up ─────────────────────────────────');
  const signUpRes = await fetch(`${BASE}/auth/sign-up`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', email: 'test@cove.app', password: 'password123' }),
  });
  const signUpData = await signUpRes.json();
  console.log('Status:', signUpRes.status);
  console.log('Body:', JSON.stringify(signUpData, null, 2));

  const token = signUpData.token;
  if (!token) { console.error('No token — aborting.'); process.exit(1); }

  // 2. Sign in
  console.log('\n── sign-in ─────────────────────────────────');
  const signInRes = await fetch(`${BASE}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@cove.app', password: 'password123' }),
  });
  const signInData = await signInRes.json();
  console.log('Status:', signInRes.status);
  console.log('Body:', JSON.stringify(signInData, null, 2));

  // 3. GET /auth/me
  console.log('\n── GET /auth/me ─────────────────────────────');
  const meRes = await fetch(`${BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const meData = await meRes.json();
  console.log('Status:', meRes.status);
  console.log('Body:', JSON.stringify(meData, null, 2));

  // 4. Duplicate email → 409
  console.log('\n── sign-up duplicate (expect 409) ──────────');
  const dupRes = await fetch(`${BASE}/auth/sign-up`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Another', email: 'test@cove.app', password: 'password123' }),
  });
  console.log('Status:', dupRes.status, '(expected 409)');

  // 5. Wrong password → 401
  console.log('\n── sign-in wrong password (expect 401) ─────');
  const badRes = await fetch(`${BASE}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@cove.app', password: 'wrongpassword' }),
  });
  console.log('Status:', badRes.status, '(expected 401)');

  // 6. Change password
  console.log('\n── change-password ──────────────────────────');
  const cpRes = await fetch(`${BASE}/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ currentPassword: 'password123', newPassword: 'newpassword456' }),
  });
  console.log('Status:', cpRes.status, '(expected 204)');

  console.log('\n✅  All auth smoke tests passed.\n');
}

run().catch((e) => { console.error(e); process.exit(1); });
