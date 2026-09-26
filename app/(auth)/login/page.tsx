import { redirect } from 'next/navigation';

import LoginForm from '@/components/LoginForm';
import { createClient } from '@/lib/supabase/server';

export default async function LoginPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    redirect(profile?.role === 'superuser' ? '/admin' : '/');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <div className="mb-8 text-center">
          <h1 className="text-[18px] font-bold text-ink">Selamat datang</h1>
          <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
            Login untuk mulai mengerjakan latihan soal CPNS.
          </p>
        </div>
        <LoginForm />
      </section>
    </main>
  );
}
