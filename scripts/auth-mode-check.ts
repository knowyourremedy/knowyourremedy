import { resolveAuthMode } from '../lib/account/authMode';

function check(label: string, got: string, expected: string) {
  if (got !== expected) throw new Error(`${label}: ${got} expected ${expected}`);
}

check('no invite', resolveAuthMode({}), 'login');
check('blank invite', resolveAuthMode({ invite: '   ' }), 'login');
check('invite', resolveAuthMode({ invite: 'abc' }), 'signup');
check('explicit login', resolveAuthMode({ initialMode: 'login', invite: 'abc' }), 'login');
check('explicit signup', resolveAuthMode({ initialMode: 'signup' }), 'signup');
check('signup path', resolveAuthMode({ pathname: '/signup' }), 'signup');
check('home path', resolveAuthMode({ pathname: '/' }), 'login');
check('signup flag', resolveAuthMode({ signup: true }), 'signup');
check('explicit login wins', resolveAuthMode({ signup: true, initialMode: 'login' }), 'login');

console.log('auth mode checks ok');
