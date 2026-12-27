import { currentUser } from '@/lib/session.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { getSubscriptionForUser, listOwnerBusinesses } from '@/lib/commerce/store.ts';
import { SellerDashboard } from '@/components/commerce/SellerDashboard.tsx';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Seller Dashboard',
  description: 'Manage your Whoismoth stores, products, margins, orders, readiness checks, and Whop billing.',
};

export default async function DashboardPage() {
  const [user, owner] = await Promise.all([currentUser().catch(() => null), getOwnerContext()]);
  const [businesses, billing] = await Promise.all([
    listOwnerBusinesses(owner),
    getSubscriptionForUser(owner.userId),
  ]);
  return (
    <SellerDashboard
      initialBusinesses={businesses}
      initialBilling={billing}
      isSignedIn={Boolean(user)}
      userEmail={user?.email}
    />
  );
}
