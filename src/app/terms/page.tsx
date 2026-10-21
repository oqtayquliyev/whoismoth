import type { Metadata } from 'next';
import { LegalPage } from '@/components/Legal.tsx';

export const metadata: Metadata = { title: 'Terms' };

export default function Terms() {
  return (
    <LegalPage title="Terms">
      <p>By using WHOISMOTH you agree to these terms and to the reviewer rules.</p>
      <h2>Accounts</h2>
      <p>You sign in with Google or with an email and password. You are responsible for activity on your account. One person, one account.</p>
      <h2>Creators</h2>
      <p>You may only submit products you have the right to share, and you authorize reviewers to use and test them within the scope you describe. Paid tables are funded in full before paid seats open. Payment is processed by Gumroad. Rewards for takes you approve, or that approve automatically, are owed to the reviewer and are not refundable. Rewards for seats that were never filled are refunded after the deadline.</p>
      <h2>Reviewers</h2>
      <p>You keep the copyright to your takes and grant the creator a perpetual, worldwide licence to use them to improve and market their product. Rewards are credited after approval and paid out manually; you are responsible for any taxes on them.</p>
      <h2>Moderation</h2>
      <p>We may hide tables, remove takes, reverse rewards obtained through fraud, and suspend accounts that break the rules.</p>
      <h2>Liability</h2>
      <p>Takes are opinions and observations from independent people, not professional advice. WHOISMOTH is provided as is.</p>
    </LegalPage>
  );
}
