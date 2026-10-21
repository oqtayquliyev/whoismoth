import type { Metadata } from 'next';
import { LegalPage } from '@/components/Legal.tsx';
import { REJECT_REASONS, MAX_REVISIONS } from '@/lib/takes.ts';
import { XP } from '@/lib/roles.ts';

export const metadata: Metadata = { title: 'Reviewer rules' };

export default function Guidelines() {
  return (
    <LegalPage title="Reviewer rules">
      <p>WHOISMOTH works when takes are honest and specific. These rules apply to every seat and every table.</p>
      <h2>Writing a take</h2>
      <ul>
        <li>Answer your seat’s question and the creator’s main question.</li>
        <li>Be specific: where it happens, what you saw, why it matters, what to do instead.</li>
        <li>Say what you tested and what is opinion. Never claim testing you did not do.</li>
        <li>Only test what the creator authorized in “What testers may test”. No attacks, no load testing, no access to other people’s data.</li>
        <li>Declare any connection to the product or its competitors.</li>
      </ul>
      <h2>How creators decide</h2>
      <p>Creators approve a take, ask for a revision (up to {MAX_REVISIONS} times, with a written reason), or reject it for one of these published reasons only:</p>
      <ul>
        {Object.values(REJECT_REASONS).map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <p>Negative feedback is not a reason to reject. A take the creator does not decide within 7 days approves itself.</p>
      <h2>Appeals</h2>
      <p>A rejected reviewer can appeal once. An admin compares the take with the rejection reason and either upholds it or overturns it, which approves the take and releases any reward.</p>
      <h2>Rewards and XP</h2>
      <p>
        Approved takes earn {XP.approvedTake} XP. A seat chosen by spinning the bottle earns {XP.spinBonus} more. The creator can pass the bottle to the single best take at their table for {XP.topTake} XP.
        On funded tables, the seat’s reward is credited to your balance on approval and paid out by the team to your payout method.
      </p>
      <h2>Quality checks</h2>
      <p>Takes that match another take word-for-word, or that are very short, are flagged for moderators. Repeated low-effort or copied takes lead to suspension.</p>
    </LegalPage>
  );
}
