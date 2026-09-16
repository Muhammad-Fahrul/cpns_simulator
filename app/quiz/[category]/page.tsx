import { redirect } from 'next/navigation';

import { logout } from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

type QuizPageProps = {
  params: Promise<{ category: string }>;
};

export default async function QuizPage({ params }: QuizPageProps) {
  const { category } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              Latihan soal
            </p>
            <h1 className="mt-2 text-3xl font-bold uppercase text-slate-900">{category}</h1>
          </div>
          <form action={logout}>
            <button type="submit" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Logout
            </button>
          </form>
        </div>
        <p className="mt-8 text-slate-600">
          Halaman quiz siap digunakan. Soal dan pengerjaan akan ditambahkan pada issue berikutnya.
        </p>
      </div>
    </main>
  );
}
