import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  sendVerificationEmail,
  sendPasswordSecurityEmail,
  sendPasswordChangeAlertEmail,
  sendMail,
  resetTransporterForTesting,
} = require('../dist/lib/mailer.js');

test('mailer falls back to dev logging when no SMTP transport is configured', async () => {
  resetTransporterForTesting(null);
  const result = await sendVerificationEmail('dev@example.com', 'Alex', '123456');
  assert.equal(result, true);
});

test('sendVerificationEmail sends formatted HTML and text with 6-digit code', async () => {
  let capturedMail = null;
  const mockTransporter = {
    sendMail: async (mailOptions) => {
      capturedMail = mailOptions;
      return { messageId: '<test-msg-id-123@cove.app>' };
    },
  };

  resetTransporterForTesting(mockTransporter);

  const ok = await sendVerificationEmail('user@example.com', 'Jane Doe', '987654');
  assert.equal(ok, true);
  assert.ok(capturedMail);
  assert.equal(capturedMail.to, 'user@example.com');
  assert.match(capturedMail.subject, /987654/);
  assert.match(capturedMail.text, /987654/);
  assert.match(capturedMail.text, /15 minutes/);
  assert.match(capturedMail.html, /987654/);
  assert.match(capturedMail.html, /Jane Doe/);
});

test('sendPasswordSecurityEmail sends 6-digit code with security warnings', async () => {
  let capturedMail = null;
  const mockTransporter = {
    sendMail: async (mailOptions) => {
      capturedMail = mailOptions;
      return { messageId: '<test-msg-id-456@cove.app>' };
    },
  };

  resetTransporterForTesting(mockTransporter);

  const ok = await sendPasswordSecurityEmail('security@example.com', 'Sam', '654321');
  assert.equal(ok, true);
  assert.ok(capturedMail);
  assert.equal(capturedMail.to, 'security@example.com');
  assert.match(capturedMail.subject, /654321/);
  assert.match(capturedMail.html, /654321/);
  assert.match(capturedMail.text, /Never share this code/);
});

test('sendPasswordChangeAlertEmail notifies user after password update', async () => {
  let capturedMail = null;
  const mockTransporter = {
    sendMail: async (mailOptions) => {
      capturedMail = mailOptions;
      return { messageId: '<test-msg-id-789@cove.app>' };
    },
  };

  resetTransporterForTesting(mockTransporter);

  const ok = await sendPasswordChangeAlertEmail('user@example.com', 'Taylor');
  assert.equal(ok, true);
  assert.ok(capturedMail);
  assert.equal(capturedMail.to, 'user@example.com');
  assert.match(capturedMail.subject, /password was changed/i);
  assert.match(capturedMail.html, /Taylor/);
});

test('sendMail bubbles up transport failures', async () => {
  const mockTransporter = {
    sendMail: async () => {
      throw new Error('SMTP connection refused');
    },
  };

  resetTransporterForTesting(mockTransporter);

  await assert.rejects(
    () => sendMail({ to: 'fail@example.com', subject: 'Test', text: 'fail', html: '<p>fail</p>' }),
    /SMTP connection refused/
  );

  // Clean up
  resetTransporterForTesting(null);
});
