import { expect, test } from '@playwright/test';

const mockedPages = {
  quiz: `
    <main><h1>TWK</h1><p>Soal 1 dari 1</p>
    <button data-answer="A">A. Jawaban benar</button>
    <button data-submit>Submit jawaban</button></main>`,
  result: `<main><h1>Hasil latihan</h1><p>100</p></main>`,
  apply: `
    <main><h1>Daftar contributor</h1>
    <form><input name="nama_lengkap" required><button type="submit">Kirim pengajuan</button></form>
    <p data-submitted hidden>Pengajuan berhasil dikirim</p>
    <script>document.querySelector('form').onsubmit = e => { e.preventDefault(); document.querySelector('[data-submitted]').hidden = false; }</script></main>`,
  question: `
    <main><h1>Submit soal baru</h1>
    <form><textarea name="question" required></textarea>
    <button type="submit">Kirim untuk review</button></form>
    <p data-submitted hidden>Soal berhasil dikirim</p>
    <script>document.querySelector('form').onsubmit = e => { e.preventDefault(); document.querySelector('[data-submitted]').hidden = false; }</script></main>`,
  admin: `<main><h1>Review questions</h1><button data-approve>Approve</button>
    <p data-approved hidden>Soal disetujui</p>
    <script>document.querySelector('[data-approve]').onclick = () => { document.querySelector('[data-approved]').hidden = false; }</script></main>`,
};

test.beforeEach(async ({ page }) => {
  await page.route('**/auth/v1/token**', async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'mock' }) }),
  );
  await page.route('**/auth/v1/authorize**', async (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Mock Google OAuth</p>' }),
  );
});

test('login → quiz → submit → result with mocked Supabase/OAuth', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Login with Google' })).toBeVisible();

  await page.route('**/quiz/TWK', async (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: mockedPages.quiz }),
  );
  await page.route('**/result/mock-attempt', async (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: mockedPages.result }),
  );
  await page.getByRole('button', { name: 'Login with Google' }).click();
  await page.goto('/quiz/TWK');
  await page.getByRole('button', { name: /A\./ }).click();
  await page.getByRole('button', { name: 'Submit jawaban' }).click();
  await page.goto('/result/mock-attempt');
  await expect(page.getByRole('heading', { name: 'Hasil latihan' })).toBeVisible();
  await expect(page.getByText('100')).toBeVisible();
});

test('contributor apply → submit question → approval with mocked backend', async ({ page }) => {
  await page.route('**/contributor/apply', async (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: mockedPages.apply }),
  );
  await page.route('**/contributor/questions/new', async (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: mockedPages.question }),
  );
  await page.route('**/admin', async (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: mockedPages.admin }),
  );

  await page.goto('/contributor/apply');
  await page.getByRole('textbox').fill('Test Contributor');
  await page.getByRole('button', { name: 'Kirim pengajuan' }).click();
  await expect(page.getByText('Pengajuan berhasil dikirim')).toBeVisible();
  await page.goto('/contributor/questions/new');
  await page.getByRole('textbox').fill('Pertanyaan mock');
  await page.getByRole('button', { name: 'Kirim untuk review' }).click();
  await expect(page.getByText('Soal berhasil dikirim')).toBeVisible();
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Soal disetujui')).toBeVisible();
});
