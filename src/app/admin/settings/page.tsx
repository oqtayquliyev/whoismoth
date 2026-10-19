import { requireAdminPage } from '@/lib/adminPage.ts';
import { getSettings } from '@/lib/settings.ts';
import { AdminShell } from '@/components/AdminShell.tsx';
import { SettingsForm } from '@/components/SettingsForm.tsx';

export const dynamic = 'force-dynamic';

export default async function AdminSettings() {
  const user = await requireAdminPage();
  return (
    <AdminShell email={user.email} active="/admin/settings">
      <SettingsForm initial={await getSettings()} />
    </AdminShell>
  );
}
