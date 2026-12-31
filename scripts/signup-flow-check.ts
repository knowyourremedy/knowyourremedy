/**
 * KF-152 sign-up screens keep the existing invite, code, age, and terms checks.
 * Does not create accounts or redeem invites.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const auth = readFileSync('components/AuthForm.tsx', 'utf8');
assert.match(auth, /What should we call your Cabinet\?/);
assert.doesNotMatch(auth, /Step \{stepNumber\} of 4/);
assert.match(auth, /signupStep === 'cabinet' \? 1 : signupStep === 'birthday' \? 2 : signupStep === 'email' \? 3 : signupStep === 'code' \? 4/);
assert.match(auth, /You're invited|You&apos;re invited/);
assert.match(auth, /Start free trial/);
assert.match(auth, /Deal\$ on clean picks|SignupFeatureCards deals/);
assert.match(auth, /terms_accepted_at: termsAcceptedAt, invite_token: inviteToken\.trim\(\)/);
assert.match(auth, /shouldCreateUser: true/);
assert.match(auth, /shouldCreateUser: false/);
assert.match(auth, /\/api\/invites\/validate/);
assert.match(auth, /recheckInvite/);
assert.match(auth, /\/api\/invites\/redeem/);
assert.match(auth, /\/api\/account\/accept-terms/);
assert.match(auth, /age < 18/);
assert.match(auth, /saveSelfProfileName/);
assert.match(auth, /ensureOwnerCabinet/);
assert.match(auth, /notifyDealsAccessChanged\(\)/);
assert.doesNotMatch(auth, /type="password"/);
assert.doesNotMatch(auth, /signupProgress|signupStillFinishing|readSignupUnfinished/);

const sendCode = auth.slice(auth.indexOf('const sendSignupCode'), auth.indexOf('const verifySignupCode'));
assert.match(sendCode, /isMinor/);
assert.match(sendCode, /agreedToTerms/);
assert.match(sendCode, /dateOfBirth/);
assert.match(sendCode, /recheckInvite/);
assert.match(sendCode, /isDisposableEmail/);
assert.match(sendCode, /\/api\/account\/email-check/);
assert.match(sendCode, /signInWithOtp/);
assert.ok(sendCode.indexOf('isMinor') < sendCode.indexOf('signInWithOtp'));
assert.ok(sendCode.indexOf('agreedToTerms') < sendCode.indexOf('signInWithOtp'));
assert.ok(sendCode.indexOf('recheckInvite') < sendCode.indexOf('signInWithOtp'));

const verify = auth.slice(auth.indexOf('const verifySignupCode'), auth.indexOf('const saveCabinetStep'));
assert.match(verify, /verifyOtp/);
assert.match(verify, /finishAccount/);
assert.match(verify, /saveSelfProfileName/);
assert.ok(verify.indexOf('verifyOtp') < verify.indexOf('finishAccount'));
assert.ok(verify.indexOf('finishAccount') < verify.indexOf('saveSelfProfileName'));

const finish = auth.slice(auth.indexOf('const finishAccount'), auth.indexOf('const sendSignupCode'));
assert.match(finish, /date_of_birth/);
assert.match(finish, /terms_agreed_at/);
assert.match(finish, /\/api\/account\/accept-terms/);
assert.match(finish, /\/api\/invites\/redeem/);
assert.ok(finish.indexOf('accept-terms') < finish.indexOf('invites/redeem'));

const cards = readFileSync('components/account/SignupFeatureCards.tsx', 'utf8');
assert.match(cards, /Scan any bottle/);
assert.match(cards, /Know what's inside/);
assert.match(cards, /A Cabinet for everyone/);
assert.match(cards, /Deal\$ on clean picks/);

const launch = readFileSync('app/api/invites/launch/route.ts', 'utf8');
assert.match(launch, /invite_required/);
assert.match(launch, /inviteRequired: true/);
assert.doesNotMatch(launch, /master_emails/);

const account = readFileSync('app/account/page.tsx', 'utf8');
assert.doesNotMatch(account, /signupStillFinishing|signupOpen|readSignupUnfinished/);

const gate = readFileSync('components/scan/ScannerAuthGate.tsx', 'utf8');
assert.doesNotMatch(gate, /signupStillFinishing|signupOpen|readSignupUnfinished/);

console.log('signup flow check ok');
