# Testing Patterns

**Analysis Date:** 2026-12-12

## Test Framework

**Runner:**
- Node.js built-in test runner (`node:test`) in both `backend` and `frontend`
- Config: None (invoked directly via `node --test tests/*.test.js` in `backend/package.json` and `frontend/package.json`)

**Assertion Library:**
- Node.js built-in `node:assert/strict`

**Run Commands:**
```bash
npm test                                                      # Run all tests (inside backend/ or frontend/)
node --test --watch tests/*.test.js                           # Watch mode (ad hoc, no npm script)
node --test --experimental-test-coverage tests/*.test.js      # Coverage (ad hoc, no npm script)
```

## Test File Organization

**Location:**
- Separate top-level `tests/` directory in each workspace (`backend/tests/` and `frontend/tests/`).

**Naming:**
- `<feature>.test.js` (e.g., `backend/tests/health.test.js`, `backend/tests/auth.test.js`, `backend/tests/carePlans.test.js`, `frontend/tests/navigation.test.js`).

**Structure:**
```
backend/tests/
├── assignments.test.js
├── auth.test.js
├── carePlans.test.js
├── dailyCareNotes.test.js
├── health.test.js
├── medications.test.js
├── phase4To8.test.js
├── phase4To8Hardening.test.js
├── rbacMenu.test.js
├── riskAssessments.test.js
└── serviceUsers.test.js

frontend/tests/
└── navigation.test.js
```

## Test Structure

**Suite Organization:**
```javascript
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Phase 3.2 Care Plans & Reviews (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;

  before(async () => {
    prisma = getPrismaClient();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    // deleteMany cleanup in reverse dependency order
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('performs expected behavior', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
  });
});
```

**Patterns:**
- **Setup:** `before()` obtains `getPrismaClient()`, binds Express `app` to an ephemeral port (`app.listen(0, '127.0.0.1')`), and authenticates seeded admin and `/api/auth/demo-login` roles to capture Bearer tokens.
- **Teardown:** `after()` tracks created record IDs in arrays/objects and deletes them in reverse foreign-key dependency order via `prisma.<model>.deleteMany(...)`, closes the HTTP server, and calls `disconnectPrisma()`.
- **Assertions:** `assert.equal`, `assert.deepEqual`, and `assert.ok` from `node:assert/strict`.

## Mocking

**Framework:** No external mocking library; manual in-memory test doubles and callback stubs are used.

**Patterns:**
```javascript
// backend/tests/auth.test.js
function createInMemoryPrisma(seedData) {
  const state = {
    roles: [...seedData.roles],
    permissions: [...seedData.permissions],
    rolePermissions: [...seedData.rolePermissions],
    users: [...seedData.users],
    refreshTokens: [],
  };
  return {
    $queryRaw: async () => [{ '?column?': 1 }],
    $transaction: async (opsOrFn) => (typeof opsOrFn === 'function' ? opsOrFn(client) : Promise.all(opsOrFn)),
    user: { findUnique: async ({ where }) => { /* ... */ } },
    // ...
  };
}
// Injected via app.locals.prisma = createInMemoryPrisma(...)
```

**What to Mock:**
- Prisma client via `app.locals.prisma` in isolated auth/RBAC tests (`backend/tests/auth.test.js`).
- Permission predicate functions (`makeHasPermission(permissions)`) in sidebar navigation unit tests (`frontend/tests/navigation.test.js`, `backend/tests/rbacMenu.test.js`).

**What NOT to Mock:**
- Express middleware, Zod validation, JWT signing/verification, bcrypt hashing, and live PostgreSQL queries in integration suites (`backend/tests/carePlans.test.js`, `backend/tests/phase4To8.test.js`, `backend/tests/phase4To8Hardening.test.js`).

## Fixtures and Factories

**Test Data:**
```javascript
const suffix = Date.now().toString().slice(-6);
// Inline payloads using unique timestamp suffixes:
referenceCode: `SU-CP-${suffix}`
```

**Location:**
- Inline within each `*.test.js` file; no shared fixtures or factory modules exist. Integration tests also rely on seeded database roles/users (`process.env.ADMIN_SEED_EMAIL`, `process.env.ADMIN_SEED_PASSWORD`, and `/api/auth/demo-login`). Note: `.env` files exist in `backend/` and `frontend/` for environment configuration.

## Coverage

**Requirements:** None enforced (no coverage threshold or CI coverage gate configured).

**View Coverage:**
```bash
node --test --experimental-test-coverage tests/*.test.js
```

## Test Types

**Unit Tests:**
- Pure function tests for role-based sidebar visibility (`frontend/tests/navigation.test.js`, `backend/tests/rbacMenu.test.js`).
- Isolated HTTP route tests using an in-memory Prisma double (`backend/tests/auth.test.js`) and foundation error-handling checks (`backend/tests/health.test.js`).

**Integration Tests:**
- Live PostgreSQL HTTP integration suites covering CRUD, optimistic concurrency, RBAC, demo read-only enforcement, and workflow transitions (`backend/tests/serviceUsers.test.js`, `backend/tests/carePlans.test.js`, `backend/tests/assignments.test.js`, `backend/tests/dailyCareNotes.test.js`, `backend/tests/medications.test.js`, `backend/tests/riskAssessments.test.js`, `backend/tests/phase4To8.test.js`, `backend/tests/phase4To8Hardening.test.js`).

**E2E Tests:**
- Not used (no Playwright, Cypress, or React DOM component rendering tests are configured).

## Common Patterns

**Async Testing:**
```javascript
// backend/tests/phase4To8.test.js
async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, json };
}
```

**Error Testing:**
```javascript
const res = await fetch(`${baseUrl}/api/non-existent-route`);
assert.equal(res.status, 404);
const body = await res.json();
assert.equal(body.success, false);
assert.equal(body.error.code, 'ROUTE_NOT_FOUND');
```

---

*Testing analysis: 2026-12-12*
