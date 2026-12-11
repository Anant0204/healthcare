import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';

/**
 * In-memory Prisma test double for verifying Express routes, JWT, bcrypt,
 * refresh token rotation/reuse detection, RBAC, and response sanitization
 * when a live PostgreSQL instance is not running.
 */
function createInMemoryPrisma(seedData) {
  const state = {
    roles: [...seedData.roles],
    permissions: [...seedData.permissions],
    rolePermissions: [...seedData.rolePermissions],
    users: [...seedData.users],
    refreshTokens: [],
  };

  function hydrateRole(role) {
    const rps = state.rolePermissions
      .filter((rp) => rp.roleId === role.id)
      .map((rp) => ({
        roleId: rp.roleId,
        permissionId: rp.permissionId,
        permission: state.permissions.find((p) => p.id === rp.permissionId),
      }));
    return { ...role, permissions: rps };
  }

  function hydrateUser(user) {
    const role = state.roles.find((r) => r.id === user.roleId);
    return { ...user, role: role ? hydrateRole(role) : null };
  }

  const client = {
    $queryRaw: async () => [{ '?column?': 1 }],
    $transaction: async (opsOrFn) => {
      if (typeof opsOrFn === 'function') {
        return opsOrFn(client);
      }
      const results = [];
      for (const op of opsOrFn) {
        results.push(await op);
      }
      return results;
    },
    user: {
      findUnique: async ({ where }) => {
        const found = state.users.find(
          (u) => (where.email && u.email === where.email) || (where.id && u.id === where.id)
        );
        return found ? hydrateUser(found) : null;
      },
      findMany: async ({ where } = {}) => {
        let list = state.users;
        if (where?.lastLoginAt?.not === null) {
          list = list.filter((u) => u.lastLoginAt !== null);
        }
        return list.map(hydrateUser);
      },
      count: async ({ where } = {}) => {
        if (where?.isActive !== undefined) {
          return state.users.filter((u) => u.isActive === where.isActive).length;
        }
        return state.users.length;
      },
      update: async ({ where, data }) => {
        const idx = state.users.findIndex((u) => u.id === where.id);
        if (idx === -1) throw { code: 'P2025' };
        state.users[idx] = { ...state.users[idx], ...data, updatedAt: new Date() };
        return hydrateUser(state.users[idx]);
      },
      create: async ({ data }) => {
        if (state.users.some((u) => u.email === data.email)) throw { code: 'P2002' };
        const created = {
          id: `user-${state.users.length + 1}`,
          createdAt: new Date(),
          updatedAt: new Date(),
          lastLoginAt: null,
          ...data,
        };
        state.users.push(created);
        return hydrateUser(created);
      },
    },
    role: {
      findUnique: async ({ where }) => {
        const r = state.roles.find((item) => item.id === where.id || item.name === where.name);
        return r ? hydrateRole(r) : null;
      },
      findMany: async () =>
        state.roles.map((r) => ({
          ...hydrateRole(r),
          _count: { users: state.users.filter((u) => u.roleId === r.id).length },
        })),
      count: async () => state.roles.length,
    },
    permission: {
      findMany: async () => state.permissions,
    },
    serviceUser: {
      count: async () => 0,
    },
    refreshToken: {
      create: async ({ data }) => {
        const rec = {
          id: `rt-${state.refreshTokens.length + 1}`,
          revokedAt: null,
          replacedByTokenHash: null,
          createdAt: new Date(),
          ...data,
        };
        state.refreshTokens.push(rec);
        return rec;
      },
      findUnique: async ({ where }) => {
        const rec = state.refreshTokens.find((t) => t.tokenHash === where.tokenHash);
        if (!rec) return null;
        const user = state.users.find((u) => u.id === rec.userId);
        return { ...rec, user: user ? hydrateUser(user) : null };
      },
      update: async ({ where, data }) => {
        const idx = state.refreshTokens.findIndex((t) => t.id === where.id);
        state.refreshTokens[idx] = { ...state.refreshTokens[idx], ...data };
        return state.refreshTokens[idx];
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        state.refreshTokens = state.refreshTokens.map((t) => {
          const matchesFamily = !where.familyId || t.familyId === where.familyId;
          const matchesRevoked = where.revokedAt === undefined || t.revokedAt === where.revokedAt;
          if (matchesFamily && matchesRevoked) {
            count++;
            return { ...t, ...data };
          }
          return t;
        });
        return { count };
      },
    },
  };

  return { client, state };
}

function extractCookie(setCookieHeader, name) {
  const cookies = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader].filter(Boolean);
  for (const c of cookies) {
    const [pair] = c.split(';');
    const [k, v] = pair.split('=');
    if (k.trim() === name) return v;
  }
  return null;
}

describe('Phase 2 Authentication, RBAC & Dashboard API', () => {
  let server;
  let baseUrl;
  let db;

  before(async () => {
    const adminPasswordHash = await bcrypt.hash('AdminStrongPass123', 10);
    const workerPasswordHash = await bcrypt.hash('WorkerStrongPass123', 10);

    const permissions = [
      { id: 'p1', key: 'dashboard:view', module: 'Management Dashboard' },
      { id: 'p2', key: 'users:manage', module: 'System Administration' },
      { id: 'p3', key: 'roles:manage', module: 'System Administration' },
      { id: 'p4', key: 'daily_care_notes:view', module: 'Daily Care Notes' },
      { id: 'p5', key: 'medication_records:view', module: 'Medication Records (MAR)' },
      { id: 'p6', key: 'compliance:view', module: 'Compliance Management' },
    ];
    const roles = [
      { id: '11111111-1111-1111-1111-111111111111', name: 'ADMIN', description: 'Admin', isSystem: true },
      { id: '22222222-2222-2222-2222-222222222222', name: 'CARE_WORKER', description: 'Worker', isSystem: false },
      { id: '33333333-3333-3333-3333-333333333333', name: 'CARE_MANAGER', description: 'Manager', isSystem: false },
      { id: '44444444-4444-4444-4444-444444444444', name: 'NURSE', description: 'Nurse', isSystem: false },
    ];
    const rolePermissions = [
      { roleId: roles[0].id, permissionId: 'p1' },
      { roleId: roles[0].id, permissionId: 'p2' },
      { roleId: roles[0].id, permissionId: 'p3' },
      { roleId: roles[0].id, permissionId: 'p4' },
      { roleId: roles[0].id, permissionId: 'p5' },
      { roleId: roles[0].id, permissionId: 'p6' },
      { roleId: roles[1].id, permissionId: 'p1' },
      { roleId: roles[1].id, permissionId: 'p4' },
      { roleId: roles[2].id, permissionId: 'p1' },
      { roleId: roles[2].id, permissionId: 'p4' },
      { roleId: roles[2].id, permissionId: 'p5' },
      { roleId: roles[2].id, permissionId: 'p6' },
      { roleId: roles[3].id, permissionId: 'p1' },
      { roleId: roles[3].id, permissionId: 'p4' },
      { roleId: roles[3].id, permissionId: 'p5' },
    ];
    const demoPasswordHash = await bcrypt.hash('DemoStrongPass123', 10);
    const users = [
      {
        id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        email: 'admin@beaumontridge.test',
        passwordHash: adminPasswordHash,
        firstName: 'Alice',
        lastName: 'Admin',
        isActive: true,
        roleId: roles[0].id,
        lastLoginAt: null,
        createdAt: new Date(),
      },
      {
        id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        email: 'worker@beaumontridge.test',
        passwordHash: workerPasswordHash,
        firstName: 'Bob',
        lastName: 'Worker',
        isActive: true,
        roleId: roles[1].id,
        lastLoginAt: null,
        createdAt: new Date(),
      },
      {
        id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
        email: 'admin.demo@beaumontridge.test',
        passwordHash: demoPasswordHash,
        firstName: 'Demo',
        lastName: 'Admin',
        isActive: true,
        roleId: roles[0].id,
        lastLoginAt: null,
        createdAt: new Date(),
      },
      {
        id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
        email: 'manager.demo@beaumontridge.test',
        passwordHash: demoPasswordHash,
        firstName: 'Demo',
        lastName: 'Care Manager',
        isActive: true,
        roleId: roles[2].id,
        lastLoginAt: null,
        createdAt: new Date(),
      },
      {
        id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
        email: 'nurse.demo@beaumontridge.test',
        passwordHash: demoPasswordHash,
        firstName: 'Demo',
        lastName: 'Nurse',
        isActive: true,
        roleId: roles[3].id,
        lastLoginAt: null,
        createdAt: new Date(),
      },
      {
        id: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
        email: 'worker.demo@beaumontridge.test',
        passwordHash: demoPasswordHash,
        firstName: 'Demo',
        lastName: 'Care Worker',
        isActive: true,
        roleId: roles[1].id,
        lastLoginAt: null,
        createdAt: new Date(),
      },
    ];

    db = createInMemoryPrisma({ roles, permissions, rolePermissions, users });
    app.locals.prisma = db.client;

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    delete app.locals.prisma;
    await new Promise((resolve) => server.close(resolve));
  });

  it('rejects unknown email and invalid password with generic 401 INVALID_CREDENTIALS', async () => {
    const unknownRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@beaumontridge.test', password: 'SomePassword123' }),
    });
    assert.equal(unknownRes.status, 401);
    const unknownBody = await unknownRes.json();
    assert.equal(unknownBody.error.code, 'INVALID_CREDENTIALS');

    const badPassRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@beaumontridge.test', password: 'WrongPassword!' }),
    });
    assert.equal(badPassRes.status, 401);
    const badPassBody = await badPassRes.json();
    assert.equal(badPassBody.error.code, 'INVALID_CREDENTIALS');
  });

  it('valid login returns accessToken, sets HttpOnly refresh cookie, and omits passwordHash', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@beaumontridge.test', password: 'AdminStrongPass123' }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.ok(body.data.accessToken);
    assert.equal(body.data.user.email, 'admin@beaumontridge.test');
    assert.equal('passwordHash' in body.data.user, false);

    const setCookie = res.headers.getSetCookie?.() || res.headers.get('set-cookie');
    const refreshCookie = extractCookie(setCookie, 'br_refresh_token');
    assert.ok(refreshCookie);
  });

  it('rejects unauthenticated requests and expired access tokens', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauthRes.status, 401);

    const expiredToken = jwt.sign(
      { sub: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', role: 'ADMIN', permissions: ['dashboard:view'] },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '-10s', issuer: 'beaumont-ridge-api', audience: 'beaumont-ridge-client' }
    );
    const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);
    const expiredBody = await expiredRes.json();
    assert.equal(expiredBody.error.code, 'TOKEN_EXPIRED');
  });

  it('enforces RBAC permissions on backend endpoints and protects user privacy', async () => {
    const workerLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'worker@beaumontridge.test', password: 'WorkerStrongPass123' }),
    });
    const workerData = await workerLogin.json();
    const workerToken = workerData.data.accessToken;

    // Care worker CAN access dashboard summary
    const dashRes = await fetch(`${baseUrl}/api/dashboard/summary`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(dashRes.status, 200);
    const dashBody = await dashRes.json();
    assert.equal(dashBody.data.widgets.totalStaff.status, 'module_pending');
    assert.equal(dashBody.data.widgets.totalStaff.value, null);
    assert.equal(dashBody.data.widgets.medicationAlerts.items.length, 0);

    // Care worker CANNOT access admin /api/users or /api/roles
    const usersRes = await fetch(`${baseUrl}/api/users`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(usersRes.status, 403);
    const usersBody = await usersRes.json();
    assert.equal(usersBody.error.code, 'FORBIDDEN');

    // Admin CAN access /api/users and passwordHash is never returned
    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@beaumontridge.test', password: 'AdminStrongPass123' }),
    });
    const adminToken = (await adminLogin.json()).data.accessToken;
    const adminUsersRes = await fetch(`${baseUrl}/api/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminUsersRes.status, 200);
    const adminUsersBody = await adminUsersRes.json();
    for (const u of adminUsersBody.data.users) {
      assert.equal('passwordHash' in u, false);
    }
  });

  it('rotates refresh token, detects replay/reuse, and revokes on logout', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@beaumontridge.test', password: 'AdminStrongPass123' }),
    });
    const firstCookie = extractCookie(
      loginRes.headers.getSetCookie?.() || loginRes.headers.get('set-cookie'),
      'br_refresh_token'
    );
    assert.ok(firstCookie);

    // Rotate once
    const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `br_refresh_token=${firstCookie}` },
    });
    assert.equal(refreshRes.status, 200);
    const rotatedCookie = extractCookie(
      refreshRes.headers.getSetCookie?.() || refreshRes.headers.get('set-cookie'),
      'br_refresh_token'
    );
    assert.ok(rotatedCookie);
    assert.notEqual(rotatedCookie, firstCookie);

    // Replay the old firstCookie -> must trigger REFRESH_TOKEN_REUSED and revoke family
    const replayRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `br_refresh_token=${firstCookie}` },
    });
    assert.equal(replayRes.status, 401);
    const replayBody = await replayRes.json();
    assert.equal(replayBody.error.code, 'REFRESH_TOKEN_REUSED');

    // Rotated cookie is now also revoked because family was compromised
    const revokedFamilyRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `br_refresh_token=${rotatedCookie}` },
    });
    assert.equal(revokedFamilyRes.status, 401);

    // Fresh login + logout revokes session
    const login2 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@beaumontridge.test', password: 'AdminStrongPass123' }),
    });
    const cookie2 = extractCookie(
      login2.headers.getSetCookie?.() || login2.headers.get('set-cookie'),
      'br_refresh_token'
    );
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: `br_refresh_token=${cookie2}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `br_refresh_token=${cookie2}` },
    });
    assert.equal(afterLogoutRes.status, 401);
  });

  it('returns 503 DEMO_NOT_CONFIGURED when demo login is disabled', async () => {
    app.locals.demoConfig = { demoEnabled: false, demoEmails: {} };
    const res = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'ADMIN' }),
    });
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.error.code, 'DEMO_NOT_CONFIGURED');
    delete app.locals.demoConfig;
  });

  it('authenticates all 4 role-based demo accounts and enforces backend read-only mode', async () => {
    app.locals.demoConfig = {
      demoEnabled: true,
      demoEmails: {
        ADMIN: 'admin.demo@beaumontridge.test',
        CARE_MANAGER: 'manager.demo@beaumontridge.test',
        NURSE: 'nurse.demo@beaumontridge.test',
        CARE_WORKER: 'worker.demo@beaumontridge.test',
      },
    };

    try {
      for (const role of ['ADMIN', 'CARE_MANAGER', 'NURSE', 'CARE_WORKER']) {
        const res = await fetch(`${baseUrl}/api/auth/demo-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role }),
        });
        assert.equal(res.status, 200);
        const body = await res.json();
        assert.equal(body.data.user.role.name, role);
        assert.equal(body.data.user.isDemo, true);
        assert.equal('passwordHash' in body.data.user, false);
        assert.ok(body.data.accessToken);

        const dashRes = await fetch(`${baseUrl}/api/dashboard/summary`, {
          headers: { Authorization: `Bearer ${body.data.accessToken}` },
        });
        assert.equal(dashRes.status, 200);
      }

      // Demo Admin can READ /api/users and /api/roles, but writes return 403 DEMO_READ_ONLY
      const demoAdminRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'ADMIN' }),
      });
      const demoAdminToken = (await demoAdminRes.json()).data.accessToken;
      const demoAdminCookie = extractCookie(
        demoAdminRes.headers.getSetCookie?.() || demoAdminRes.headers.get('set-cookie'),
        'br_refresh_token'
      );

      const usersGet = await fetch(`${baseUrl}/api/users`, {
        headers: { Authorization: `Bearer ${demoAdminToken}` },
      });
      assert.equal(usersGet.status, 200);

      const usersPost = await fetch(`${baseUrl}/api/users`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${demoAdminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: 'blocked@beaumontridge.test',
          password: 'NewUserPass123',
          firstName: 'Blocked',
          lastName: 'User',
          roleId: '11111111-1111-1111-1111-111111111111',
        }),
      });
      assert.equal(usersPost.status, 403);
      assert.equal((await usersPost.json()).error.code, 'DEMO_READ_ONLY');

      const rolePut = await fetch(
        `${baseUrl}/api/roles/22222222-2222-2222-2222-222222222222/permissions`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${demoAdminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ permissionKeys: ['dashboard:view'] }),
        }
      );
      assert.equal(rolePut.status, 403);
      assert.equal((await rolePut.json()).error.code, 'DEMO_READ_ONLY');

      // Refresh & logout work for demo sessions
      const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
        method: 'POST',
        headers: { Cookie: `br_refresh_token=${demoAdminCookie}` },
      });
      assert.equal(refreshRes.status, 200);
      const refreshBody = await refreshRes.json();
      assert.equal(refreshBody.data.user.isDemo, true);
      const rotatedCookie = extractCookie(
        refreshRes.headers.getSetCookie?.() || refreshRes.headers.get('set-cookie'),
        'br_refresh_token'
      );

      const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { Cookie: `br_refresh_token=${rotatedCookie}` },
      });
      assert.equal(logoutRes.status, 200);
    } finally {
      delete app.locals.demoConfig;
    }
  });
});

