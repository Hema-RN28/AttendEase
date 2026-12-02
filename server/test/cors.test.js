import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import cors from 'cors';
import express from 'express';
import { createCorsOptions } from '../src/cors.js';

const productionOrigin = 'https://attend-ease-gules.vercel.app';
let server;
let apiUrl;

before(async () => {
  const app = express();
  app.use(cors(createCorsOptions('https://preview.example, http://localhost:5300')));
  app.use(express.json());
  app.post('/api/ai/guidance', (req, res) => {
    res.status(req.get('authorization') === 'Bearer test-token' ? 200 : 401).json({ ok: true });
  });
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  apiUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test('preflight allows production and configured development origins and required headers', async () => {
  for (const origin of [productionOrigin, 'http://localhost:5173', 'http://localhost:5300', 'https://preview.example']) {
    const response = await fetch(`${apiUrl}/api/ai/guidance`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.match(response.headers.get('access-control-allow-methods'), /\bPOST\b/);
    assert.match(response.headers.get('access-control-allow-methods'), /\bOPTIONS\b/);
    assert.match(response.headers.get('access-control-allow-headers'), /authorization/i);
    assert.match(response.headers.get('access-control-allow-headers'), /content-type/i);
  }
});

test('non-allowlisted origins receive no allow-origin header', async () => {
  const response = await fetch(`${apiUrl}/api/ai/guidance`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://untrusted.example',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  });

  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('authorization header reaches the API route without cookie credentials', async () => {
  const response = await fetch(`${apiUrl}/api/ai/guidance`, {
    method: 'POST',
    headers: {
      Origin: productionOrigin,
      Authorization: 'Bearer test-token',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ question: 'Hello' }),
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), productionOrigin);
  assert.equal(response.headers.get('access-control-allow-credentials'), null);
});
