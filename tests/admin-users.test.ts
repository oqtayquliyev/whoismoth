import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser, makeTable } from './helpers.ts';
import { registerWithEmail } from '../src/lib/auth.ts';
import { listNotifications } from '../src/lib/notify.ts';
import { adminUserDetail } from '../src/lib/admin.ts';

test('admins are told about new sign-ups and new projects; the admin user view has the details', async () => {
  freshDb();
  const e = testEnv();
  const admin = await registerWithEmail({ name: 'Boss', email: 'admin@example.com', password: 'correct horse battery' });
  assert.ok(admin.ok);
  const adminId = (admin as { userId: string }).userId;
  const userId = await makeUser('Nadia Rahimova');

  const afterSignup = await listNotifications(adminId);
  const signup = afterSignup.find((n) => n.text.startsWith('New user: Nadia Rahimova'));
  assert.ok(signup, 'admin got a sign-up alert');
  assert.equal(signup.href, `/admin/users/${userId}`);

  await makeTable(userId, e);
  const afterProject = await listNotifications(adminId);
  assert.ok(afterProject.some((n) => n.text.startsWith('New project:') && n.text.includes('@nadiarahimova')), 'admin got a project alert');
  // The person themselves gets no admin alerts.
  assert.ok(!(await listNotifications(userId)).some((n) => n.text.startsWith('New ')));

  const d = await adminUserDetail(userId);
  assert.ok(d);
  assert.equal(d.user.name, 'Nadia Rahimova');
  assert.equal(d.counts.projects, 1);
  assert.equal(d.signIn.password, true);
  assert.ok(!('password_hash' in d.user) && !('totp_secret' in d.user) && !('payout_details' in d.user) && !('tax_id_enc' in d.user), 'no secrets');
  assert.equal(await adminUserDetail('nope'), null);
});
