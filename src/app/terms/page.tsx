import Link from 'next/link';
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
      <p>You may only submit products you have the right to share, and you authorize reviewers to use and test them within the scope you describe. Paid tables are funded in full before paid seats open. Payment is processed by Gumroad. Rewards for takes you approve, or that approve automatically, are owed to the reviewer and are not refundable. Rewards for seats that were never filled return to you as platform credit after the deadline, or as a cash refund to your original payment method on request (see the <Link href="/refunds">refund rules</Link>). A take you do not decide on within 5 days approves itself.</p>
      <h2>Reviewers</h2>
      <p>You keep the copyright to your takes and grant the creator a perpetual, worldwide licence to use them to improve and market their product. Rewards are credited after approval, become payable after a clearing window of 2 to 7 days depending on your level, and are paid out manually every Friday above a $20 minimum. You must give a legal name and country before your first payout, we cannot pay to sanctioned countries, and you are responsible for any taxes on what you earn. After clearing, rewards can be clawed back only for proven fraud.</p>
      <h2>Private tables and testing</h2>
      <p>If you take a seat on a private table you agree to keep its contents confidential, and the creator can see that you opened it. Security testers may only test what the creator authorized in writing on the table, and only against a domain the creator has proved they own. You work as an independent contractor, not an employee of the creator or of WHOISMOTH.</p>
      <h2>Moderation</h2>
      <p>We may hide tables, remove takes, reverse rewards obtained through fraud, and suspend accounts that break the rules.</p>
      <h2>Liability</h2>
      <p>Takes are opinions and observations from independent people, not professional advice. WHOISMOTH is provided as is.</p>
    </LegalPage>
  );
}
