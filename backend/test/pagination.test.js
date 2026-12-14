import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPaginationHeaders, parsePagination } from '../src/utils/pagination.js';

test('parsePagination returns enabled=false when page and limit are absent', () => {
  const res = parsePagination({});
  assert.equal(res.enabled, false);
});

test('parsePagination clamps page and limit and computes offset', () => {
  const res = parsePagination({ page: '3', limit: '25' });
  assert.deepEqual(res, { enabled: true, page: 3, limit: 25, offset: 50 });

  const clamped = parsePagination({ page: '-2', limit: '9999' });
  assert.deepEqual(clamped, { enabled: true, page: 1, limit: 200, offset: 0 });
});

test('applyPaginationHeaders sets X-Page, X-Limit, X-Total-Count', () => {
  const headers = {};
  applyPaginationHeaders({ set: (k, v) => { headers[k] = v; } }, { page: 2, limit: 20, total: 85 });
  assert.deepEqual(headers, {
    'X-Page': '2',
    'X-Limit': '20',
    'X-Total-Count': '85',
  });
});
