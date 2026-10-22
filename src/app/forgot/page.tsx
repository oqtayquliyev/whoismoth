import Link from 'next/link';
import type { Metadata } from 'next';
import { forgotAction } from '@/app/actions/auth.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { AuthCard, AuthSwitch } from '@/components/AuthCard.tsx';

export const metadata: Metadata = { title: 'Reset your password' };

export default function Forgot() {
  return (
    <AuthCard title="Reset your password" sub="Enter your email and we will send a reset link.">
      <ActionForm action={forgotAction}>
        <label className="field">
          <span className="label">Email</span>
          <input className="input" type="email" name="email" autoComplete="email" maxLength={254} required />
        </label>
        <div style={{ marginTop: 20 }}>
          <SubmitButton className="btn btn-ember btn-block" pendingText="Sending…">
            Send reset link
          </SubmitButton>
        </div>
      </ActionForm>
      <AuthSwitch>
        <Link className="link" href="/login">
          Back to sign in
        </Link>
      </AuthSwitch>
    </AuthCard>
  );
}
