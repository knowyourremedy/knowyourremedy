/**
 * KF-152 sign-up screens keep the existing invite, code, age, and terms checks.
 * Does not create accounts or redeem invites.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const auth = readFileSync('components/AuthForm.tsx', 'utf8');
assert.match(auth, /What should we call your Cabinet\?/);
assert.match(auth, /Step \{stepNumber\} of 4/);
assert.match(auth, /You're invited|You&apos;re invited/);
assert.match(auth, /Start free trial/);
assert.match(auth, /Deal\$ on clean picks|SignupFeatureCards deals/);
assert.match(auth, /invite_token: inviteToken\.trim\(\)/);
assert.match(auth, /shouldCreateUser: true/);
assert.match(auth, /shouldCreateUser: false/);
assert.match(auth, /\/api\/invites\/validate/);
assert.match(auth, /recheckInvite/);
assert.match(auth, /\/api\/invites\/redeem/);
assert.match(auth, /terms_accepted_at/);
assert.match(auth, /\/api\/account\/accept-terms/);
assert.match(auth, /age < 18/);
assert.match(auth, /saveSelfProfileName/);
assert.match(auth, /ensureOwnerCabinet/);
assert.match(auth, /notifyDealsAccessChanged\(\)/);
assert.doesNotMatch(auth, /type="password"/);

const cards = readFileSync('components/account/SignupFeatureCards.tsx', 'utf8');
assert.match(cards, /Scan any bottle/);
assert.match(cards, /Know what's inside/);
assert.match(cards, /A Cabinet for everyone/);
assert.match(cards, /Deal\$ on clean picks/);

const launch = readFileSync('app/api/invites/launch/route.ts', 'utf8');
assert.match(launch, /invite_required/);
assert.doesNotMatch(launch, /master_emails/);

const account = readFileSync('app/account/page.tsx', 'utf8');
assert.match(account, /signupStillFinishing/);

console.log('signup flow check ok');
