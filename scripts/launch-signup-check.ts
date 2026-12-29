/**
 * Launch signup validation and the unapplied migration.
 * Does not connect to production.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeLaunchEmail } from '../lib/landing/launchEmail';

assert.equal(normalizeLaunchEmail('  Person@Example.com '), 'person@example.com');
assert.equal(normalizeLaunchEmail('not-an-email'), null);
assert.equal(normalizeLaunchEmail('a@b'), null);
assert.equal(normalizeLaunchEmail('name@domain..com'), null);
assert.equal(normalizeLaunchEmail(''), null);

const sql = readFileSync('supabase/migrations/20261216060000_launch_signups.sql', 'utf8');
assert.match(sql, /create table if not exists public\.launch_signups/);
assert.match(sql, /unique \(email\)/);
assert.match(sql, /enable row level security/);
assert.match(sql, /revoke all on public\.launch_signups from public, anon, authenticated/);
assert.match(sql, /grant all on public\.launch_signups to service_role/);
assert.doesNotMatch(sql, /grant .+ to authenticated/i);
assert.doesNotMatch(sql, /alter table public\.rating_records/i);

const route = readFileSync('app/api/launch-signup/route.ts', 'utf8');
assert.match(route, /ignoreDuplicates: true/);
assert.match(route, /requireMaster/);
assert.match(route, /consumeRateLimit/);
assert.match(route, /Too many tries|RATE_LIMIT_MESSAGE/);

console.log('launch signup check ok');
