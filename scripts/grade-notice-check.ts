/**
 * Grade-notice acknowledgment rules. Does not connect to production.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { acknowledgedLine, guardedAckTime } from '../lib/account/gradeNotice';

const sql = readFileSync('supabase/migrations/20261216220000_grade_notice_ack.sql', 'utf8');
const invites = readFileSync('app/api/master/invites/route.ts', 'utf8');
const master = readFileSync('app/master/page.tsx', 'utf8');
const notice = readFileSync('components/app/BeforeYouStart.tsx', 'utf8');
assert.match(sql, /add column if not exists grade_notice_acknowledged_at timestamptz/);
assert.match(sql, /grant update \(grade_notice_acknowledged_at\) on public\.profiles to authenticated/);
assert.match(sql, /new\.grade_notice_acknowledged_at := now\(\)/);
assert.match(sql, /new\.grade_notice_acknowledged_at := old\.grade_notice_acknowledged_at/);
assert.match(sql, /auth\.uid\(\) is distinct from new\.id/);
assert.doesNotMatch(sql, /grant update \([^)]*plan_status/i);
assert.doesNotMatch(sql, /alter table public\.rating_records/i);

const now = '2026-12-16T03:03:00.000Z';
assert.equal(guardedAckTime(null, now, true), now);
assert.equal(guardedAckTime('2026-12-15T03:03:00.000Z', now, true), '2026-12-15T03:03:00.000Z');
assert.equal(guardedAckTime(null, now, false), null);
assert.equal(acknowledgedLine(null), 'Has not acknowledged “I understand” yet');
assert.match(acknowledgedLine(now, () => 'Dec 15, 2026, 7:03 PM'), /^Acknowledged “I understand” · Dec 15, 2026, 7:03 PM$/);
assert.match(invites, /select\('id, last_active_at'\)/);
assert.match(master, /lastUsedLine\(invite\.used_by_email, invite\.last_active_at, invite\.used_at\)/);
assert.match(notice, /#27ae60/);
assert.match(notice, /#c4a035/);
assert.match(notice, /#c0392b/);
assert.match(notice, /Before you start/);
assert.match(notice, /Always ask your physician or pharmacist/);
assert.match(notice, /regardless of how it&apos;s graded on Know Your Remedy/);
assert.doesNotMatch(notice, /Do this no matter what grade/);
assert.doesNotMatch(notice, /check with your/);
assert.match(notice, /I understand/);
assert.doesNotMatch(notice, /What the grades mean/);
assert.doesNotMatch(notice, /openGradeMeanings/);
assert.match(notice, /inactive ingredients/);
assert.match(notice, /dogName \? 'ingredients' : 'inactive ingredients'/);
assert.doesNotMatch(notice, /Escape/);

console.log('grade notice check ok');
