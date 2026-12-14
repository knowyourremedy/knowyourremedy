/**
 * Static check for the profile column lockdown.
 * Does not connect to production.
 *
 * Live check, after the migration is applied, as a signed-in test user
 * (anon key + that user's JWT, not the service role):
 *   update plan_status  -> permission denied (42501)
 *   update last_active_at -> success
 */
import { readFileSync } from 'node:fs';

const sql = readFileSync(
  'supabase/migrations/20261214160000_profiles_column_lockdown.sql',
  'utf8',
);

const granted = [
  'date_of_birth',
  'is_guardian',
  'terms_agreed_at',
  'terms_version',
  'privacy_agreed_at',
  'privacy_version',
  'last_active_at',
  'deal_zip',
];
const locked = [
  'plan_status',
  'subscription_tier',
  'is_founding_member',
  'founding_invite_id',
  'plan_granted_at',
  'subscription_started_at',
  'selected_tier_at_signup',
];

for (const column of granted) {
  if (!sql.includes(`'${column}'`)) {
    throw new Error(`granted column missing from migration: ${column}`);
  }
}
const grantBlock = sql.slice(sql.indexOf('wanted text[]'), sql.indexOf('foreach col'));
for (const column of locked) {
  if (grantBlock.includes(`'${column}'`)) {
    throw new Error(`locked column is in the client grant list: ${column}`);
  }
}
if (!sql.includes('revoke insert, update on public.profiles')) {
  throw new Error('profiles insert/update revoke is missing');
}
if (!sql.includes("errcode = '42501'")) {
  throw new Error('plan-field trigger does not raise permission denied');
}

console.log('profile column lockdown migration keeps plan columns off the client grant');
console.log('Live: authenticated update of plan_status must fail with permission denied.');
console.log('Live: authenticated update of last_active_at must succeed.');
