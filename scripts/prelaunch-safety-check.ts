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

const rateFn = sql.slice(
  sql.indexOf('create or replace function public.consume_api_rate_limit'),
  sql.indexOf('revoke all on function public.consume_api_rate_limit'),
);
assert.match(rateFn, /\bv_window_start timestamptz;/);
assert.match(rateFn, /\bv_next_count integer;/);
assert.match(rateFn, /insert into public\.api_rate_limits as r \(bucket, window_start, hit_count\)/);
assert.match(rateFn, /returning r\.hit_count into v_next_count;/);
assert.match(rateFn, /delete from public\.api_rate_limits r2/);
assert.match(rateFn, /return v_next_count <= p_limit;/);
assert.doesNotMatch(rateFn, /^\s+window_start\s+/m);
assert.doesNotMatch(rateFn, /^\s+next_count\s+/m);

const tableColumns: Record<string, string[]> = {
  api_rate_limits: ['bucket', 'window_start', 'hit_count'],
  invite_links: inviteLinkColumns,
  app_launch_settings: ['id', 'invite_required', 'master_emails', 'updated_at'],
  review_inbox: ['id', 'upc', 'product_name', 'form', 'pack_count', 'inactive_lines', 'front_photo_path', 'facts_photo_path', 'submitted_by', 'status', 'gate', 'created_at'],
  dog_review_inbox: ['id', 'user_id', 'profile_id', 'product_name', 'brand_name', 'inactive_lines', 'verdict', 'front_photo_path', 'ingredients_photo_path', 'facts_photo_path', 'status', 'created_at'],
  profiles: ['id', 'email', 'created_at'],
};

function declaredLocals(block: string): string[] {
  const declare = block.match(/declare([\s\S]*?)\bbegin\b/i);
  if (!declare) return [];
  return [...declare[1].matchAll(/^\s*([a-z_][a-z0-9_]*)\s+/gm)].map((match) => match[1]);
}

function writtenTables(block: string): string[] {
  const names = new Set<string>();
  for (const match of block.matchAll(/\b(?:insert\s+into|update|delete\s+from)\s+(?:public\.)?([a-z_][a-z0-9_]*)/gi)) {
    names.add(match[1].toLowerCase());
  }
  return [...names];
}

const functionBlocks = [...sql.matchAll(/create or replace function public\.([a-z0-9_]+)\([\s\S]*?\$\$;?/gi)];
for (const match of functionBlocks) {
  const fnName = match[1];
  const block = match[0];
  const locals = declaredLocals(block);
  for (const table of writtenTables(block)) {
    const columns = tableColumns[table] ?? [];
    for (const local of locals) {
      if (columns.includes(local)) {
        throw new Error(`${fnName} local ${local} matches a column on written table ${table}`);
      }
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
