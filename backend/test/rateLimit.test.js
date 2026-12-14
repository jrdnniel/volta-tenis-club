import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimit } from '../src/middleware/rateLimit.js';

const runLimiter = (limiter, ip, path = '/test') =>
  new Promise((resolve) => {
    const headers = {};
    let statusCode = 200;
    let body = null;
    const req = { ip, baseUrl: '/api', path };
    const res = {
      set: (k, v) => { headers[k] = v; },
      status: (code) => {
        statusCode = code;
        return {
          json: (payload) => {
            body = payload;
            resolve({ nextCalled: false, statusCode, body, headers });
          },
        };
      },
    };
    limiter(req, res, () => resolve({ nextCalled: true, statusCode, body, headers }));
  });

test('createRateLimit blocks after max requests and sets Retry-After', async () => {
  const limiter = createRateLimit({
    windowMs: 60_000,
    max: 2,
    scope: 'unit-test-scope',
    message: 'Terlalu banyak permintaan.',
  });

  const r1 = await runLimiter(limiter, '10.0.0.1', '/a');
  const r2 = await runLimiter(limiter, '10.0.0.1', '/b');
  const r3 = await runLimiter(limiter, '10.0.0.1', '/c');
  const otherIp = await runLimiter(limiter, '10.0.0.2', '/a');

  assert.equal(r1.nextCalled, true);
  assert.equal(r2.nextCalled, true);
  assert.equal(r3.nextCalled, false);
  assert.equal(r3.statusCode, 429);
  assert.ok(Number(r3.headers['Retry-After']) > 0);
  assert.equal(otherIp.nextCalled, true);
});
