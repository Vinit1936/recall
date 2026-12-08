import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { isAdminEmail } from '@/lib/admin';
import { AdminDashboard } from '@/components/admin/admin-dashboard';

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/auth/login?callbackUrl=%2Fadmin');
  }
  if (!isAdminEmail(session.user.email)) {
    redirect('/dashboard');
  }

  return <AdminDashboard />;
}
