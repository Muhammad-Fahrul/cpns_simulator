#!/usr/bin/env node
/**
 * Runner asersi SQL keamanan (issue #53).
 *
 * Menjalankan supabase/security-tests/*.sql berurutan terhadap database
 * STAGING via `psql`, dengan token __...__ diganti dari
 * e2e/security-seed.json. Tiap file yang gagal (RAISE EXCEPTION di DB
 * atau psql exit non-nol) menggagalkan keseluruhan (exit 1).
 *
 * Dipakai psql (bukan `supabase db query`) karena psql adalah klien
 * referensi Postgres: menangani multi-statement + blok DO dengan benar
 * di semua versi CLI. Butuh `postgresql-client` terinstal.
 *
 * Prasyarat:
 *   - node scripts/seed-security-staging.mjs sudah dijalankan
 *   - env STAGING_DB_URL (dipakai CI maupun lokal)
 *
 * File SQL tidak diubah di tempat: substitusi dilakukan ke salinan di
 * direktori temp yang dihapus setelah tiap file selesai.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TEST_DIR = 'supabase/security-tests';
const SEED_FILE = 'e2e/security-seed.json';

function main() {
  let seed;
  try {
    seed = JSON.parse(readFileSync(SEED_FILE, 'utf8'));
  } catch {
    console.error(`Gagal baca ${SEED_FILE} — jalankan node scripts/seed-security-staging.mjs dulu.`);
    process.exit(2);
  }

  const tokens = {
    __USER_ID__: seed.userId,
    __OWNER_ID__: seed.ownerId,
    __SUPERUSER_ID__: seed.superuserId,
    __CATEGORY_ID__: seed.categoryId,
    __PUBLIC_QID__: seed.publicQuestionId,
    __PRIVATE_QID__: seed.privateQuestionId,
    __ATTEMPT_ID__: seed.attemptId,
  };
  for (const [token, value] of Object.entries(tokens)) {
    if (!value) {
      console.error(`Seed tidak lengkap: ${token} kosong. Seed ulang staging.`);
      process.exit(2);
    }
  }

  const dbUrl = process.env.STAGING_DB_URL;
  if (!dbUrl) {
    console.error('Butuh env STAGING_DB_URL (connection string postgres staging).');
    process.exit(2);
  }

  const files = readdirSync(TEST_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  if (!files.length) {
    console.error(`Tidak ada file .sql di ${TEST_DIR}.`);
    process.exit(2);
  }

  const workdir = mkdtempSync(join(tmpdir(), 'security-tests-'));
  let failed = 0;

  for (const file of files) {
    const raw = readFileSync(join(TEST_DIR, file), 'utf8');
    let sql = raw;
    for (const [token, value] of Object.entries(tokens)) {
      sql = sql.split(token).join(value);
    }
    const unresolved = sql.match(/__[A-Z_]+__/);
    if (unresolved) {
      console.error(`FAIL ${file}: token ${unresolved[0]} tidak dikenal/tidak terganti.`);
      failed += 1;
      continue;
    }

    const tmpFile = join(workdir, file);
    writeFileSync(tmpFile, sql);
    // ON_ERROR_STOP: psql berhenti + exit non-nol pada error SQL pertama.
    // --pset footer=off: output ringkas agar marker PASS mudah dibaca.
    const psqlEnv = { ...process.env, PGSSLMODE: process.env.PGSSLMODE ?? 'require' };
    let output;
    try {
      output = execFileSync(
        'psql',
        [dbUrl, '-v', 'ON_ERROR_STOP=1', '-X', '-q', '--pset', 'footer=off', '-f', tmpFile],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: psqlEnv },
      );
    } catch (error) {
      console.error(`FAIL ${file}:`);
      console.error((error.stderr ?? '').slice(-2000) || error.message);
      failed += 1;
      continue;
    } finally {
      rmSync(tmpFile, { force: true });
    }

    const expected = `${file.replace(/\.sql$/, '')}: PASS`;
    if (output.includes(expected)) {
      console.log(`ok: ${file}`);
    } else {
      console.error(`FAIL ${file}: marker PASS tidak ditemukan di output psql.`);
      console.error(output.slice(-2000));
      failed += 1;
    }
  }

  rmSync(workdir, { force: true, recursive: true });
  console.log(failed === 0 ? `\nSemua ${files.length} berkas lolos.` : `\n${failed}/${files.length} berkas GAGAL.`);
  process.exit(failed === 0 ? 0 : 1);
}

main();
