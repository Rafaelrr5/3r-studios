// Regression gate: fails on the former password/session-only login handler.
import assert from 'node:assert/strict';
const loginModule = await import('../functions/api/painel/login.js');
const { onRequestGet } = loginModule;

const env = {
  GOOGLE_CLIENT_ID: 'example.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'not-a-real-secret',
  GOOGLE_REDIRECT_URI: 'https://3rstudios.com.br/api/painel/callback',
  PAINEL_SESSION_SECRET: 'example-only-session-secret-'.padEnd(48, 'x'),
};
const response = await onRequestGet({ request: new Request('https://3rstudios.com.br/api/painel/login'), env });
assert.equal(response.status, 302, 'login must redirect into Google OAuth');
const destination = new URL(response.headers.get('location'));
assert.equal(destination.hostname, 'accounts.google.com');
assert.equal(destination.searchParams.get('response_type'), 'code');
assert.equal(destination.searchParams.get('code_challenge_method'), 'S256');
assert.equal(typeof loginModule.onRequestPost, 'undefined', 'password POST handler must not exist');
console.log('Google-only login contract: PASS');
