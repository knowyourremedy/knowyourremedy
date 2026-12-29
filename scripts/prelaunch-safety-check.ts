/**
 * Source checks for the pre-launch safety fixes.
 * Does not connect to production and does not apply migrations.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync('supabase/migrations/20261229223000_prelaunch_safety.sql', 'utf8');
assert.match(sql, /create table if not exists public\.app_launch_settings/);
assert.match(sql, /invite_required boolean not null default true/);
assert.match(sql, /create table if not exists public\.api_rate_limits/);
assert.match(sql, /revoke all on public\.api_rate_limits from public, anon, authenticated/);
assert.match(sql, /grant all on public\.api_rate_limits to service_role/);
assert.match(sql, /hook_require_founding_invite/);
assert.match(sql, /signup_invite_allowed/);
assert.match(sql, /invite_token/);
assert.match(sql, /revoke insert, update, delete on public\.review_inbox from public, anon, authenticated/);
assert.match(sql, /revoke insert, update, delete on public\.dog_review_inbox from public, anon, authenticated/);
assert.match(sql, /set search_path = public, pg_temp/);
assert.doesNotMatch(sql, /alter table public\.rating_records/i);
assert.doesNotMatch(sql, /drop policy if exists review_inbox_storage_insert/);

const readLabel = readFileSync('app/api/read-label/route.ts', 'utf8');
assert.match(readLabel, /consumeRateLimit\(`read-label:\$\{userId\}`, 30\)/);
assert.match(readLabel, /isMaster/);

const launch = readFileSync('app/api/launch-signup/route.ts', 'utf8');
assert.match(launch, /consumeRateLimit\(`launch-signup:\$\{requestIp\(request\)\}`, 5\)/);

const feedback = readFileSync('app/api/feedback/route.ts', 'utf8');
assert.match(feedback, /consumeRateLimit/);

const trends = readFileSync('app/api/trends/route.ts', 'utf8');
assert.match(trends, /consumeRateLimit\(`trends:\$\{requestIp\(request\)\}`, 300\)/);

const help = readFileSync('components/help/HelpCenter.tsx', 'utf8');
assert.match(help, /How do I sign in\?/);
assert.doesNotMatch(help, /How do I reset my password\?/);
assert.doesNotMatch(help, /Forgot your password/);

const privacy = readFileSync('app/privacy/page.tsx', 'utf8');
assert.match(privacy, /sign-in code/);
assert.doesNotMatch(privacy, /password reset/);

const headers = readFileSync('next.config.ts', 'utf8');
assert.match(headers, /X-Frame-Options/);
assert.match(headers, /frame-ancestors 'none'/);
assert.match(headers, /nosniff/);
assert.match(headers, /strict-origin-when-cross-origin/);
assert.match(headers, /camera=\(self\)/);

const auth = readFileSync('components/AuthForm.tsx', 'utf8');
assert.match(auth, /invite_token: inviteToken\.trim\(\)/);
assert.match(auth, /shouldCreateUser: true/);
assert.match(auth, /shouldCreateUser: false/);

console.log('prelaunch safety check ok');
