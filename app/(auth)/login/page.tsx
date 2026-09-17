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
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-6">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
            CPNS Simulator
          </p>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">Selamat datang</h1>
          <p className="mt-2 text-slate-600">
            Login untuk mulai mengerjakan latihan soal CPNS.
          </p>
        </div>
        <LoginForm />
      </section>
    </main>
  );
}
