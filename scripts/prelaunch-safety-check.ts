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

const inviteFn = sql.slice(
  sql.indexOf('create or replace function public.signup_invite_allowed'),
  sql.indexOf('revoke all on function public.signup_invite_allowed'),
);
assert.match(inviteFn, /\bv_required boolean;/);
assert.match(inviteFn, /\bv_masters text\[\];/);
assert.match(inviteFn, /\bv_token text;/);
assert.match(inviteFn, /invite\.token = v_token/);
assert.doesNotMatch(inviteFn, /^\s+(required|masters|token|email)\s+/m);
assert.doesNotMatch(inviteFn, /invite\.token = token\b/);

const hookFn = sql.slice(
  sql.indexOf('create or replace function public.hook_require_founding_invite'),
  sql.indexOf('revoke all on function public.hook_require_founding_invite'),
);
assert.match(hookFn, /\bv_email text;/);
assert.match(hookFn, /\bv_token text;/);
assert.doesNotMatch(hookFn, /^\s+(email|token)\s+text;/m);

const inviteLinkColumns = ['id', 'token', 'label', 'plan_status', 'created_by', 'created_at', 'used_by', 'used_by_email', 'used_at', 'revoked_at'];
for (const block of [inviteFn, hookFn]) {
  const declared = [...block.matchAll(/^\s+([a-z_][a-z0-9_]*)\s+/gm)].map((match) => match[1]);
  for (const name of declared) {
    if (inviteLinkColumns.includes(name)) {
      throw new Error(`unqualified local variable ${name} matches an invite_links column`);
    }
  }
}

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
