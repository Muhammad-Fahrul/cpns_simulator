import { redirect } from 'next/navigation';

type Props = {
  params: Promise<{ category: string; sub: string }>;
};

// Eksekusi fokus pindah ke /quiz/[category]/[sub].
export default async function UjianSubRedirectPage({ params }: Props) {
  const { category, sub } = await params;
  redirect(`/quiz/${encodeURIComponent(category)}/${encodeURIComponent(sub)}`);
}
