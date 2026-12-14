import assert from 'node:assert/strict';
import { isFoundingPlan, showLiveDeals } from '../lib/deals/dealsGate';

assert.equal(isFoundingPlan('founding_free'), true);
assert.equal(isFoundingPlan('trial'), false);
assert.equal(isFoundingPlan('active'), false);
assert.equal(isFoundingPlan(null), false);

assert.equal(showLiveDeals({ isMaster: true, isFounding: false, signedIn: true }), true);
assert.equal(showLiveDeals({ isMaster: false, isFounding: true, signedIn: true }), true);
assert.equal(showLiveDeals({ isMaster: false, isFounding: false, signedIn: true }), false);
assert.equal(showLiveDeals({ isMaster: false, isFounding: false, signedIn: false }), false);
assert.equal(showLiveDeals({ isMaster: false, isFounding: true, signedIn: false }), false);

console.log('deals-gate-check ok');
