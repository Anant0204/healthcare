import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

const PASSWORD = 'OriginalPass123';

describe('Staff termination & password management (Live PostgreSQL)', () => {
  const suffix = randomUUID().slice(0, 8);
  const users = {};
  let prisma;
  let server;
  let baseUrl;
  let passwordHash;

  async function api(path, { method = 'GET', token, body, cookie } = {}) {
    const res = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return {
      status: res.status,
      body: await res.json(),
      cookie: res.headers.get('set-cookie')?.split(';')[0],
    };
  }

  async function createUser(key, roleName) {
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    users[key] = await prisma.user.create({
      data: {
        email: `sec.${key}.${suffix}@example.test`,
        passwordHash,
        firstName: 'Sec',
        lastName: key,
        roleId: role.id,
      },
    });
    return users[key];
  }

  async function login(key, password = PASSWORD) {
    const res = await api('/auth/login', {
      method: 'POST',
      body: { email: users[key].email, password },
    });
    return { status: res.status, code: res.body.error?.code, token: res.body.data?.accessToken, cookie: res.cookie };
  }

  const refresh = (cookie) => api('/auth/refresh', { method: 'POST', cookie });

  function createStaff(key, token, extra = {}) {
    return api('/staff', {
      method: 'POST',
      token,
      body: {
        employeeCode: `SEC-${key}-${suffix}`,
        firstName: 'Sec',
        lastName: key,
        email: users[key].email,
        userId: users[key].id,
        jobTitle: 'Support Worker',
        startDate: '2026-01-01',
        ...extra,
      },
    });
  }

  const patchStaff = (id, token, body) => api(`/staff/${id}`, { method: 'PATCH', token, body });

  before(async () => {
    prisma = getPrismaClient();
    passwordHash = await bcrypt.hash(PASSWORD, 4);
    await createUser('admin', 'ADMIN');
    await createUser('manager', 'CARE_MANAGER');
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    const ids = Object.values(users).map((u) => u.id);
    await prisma.staffProfile.deleteMany({ where: { createdById: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await disconnectPrisma();
  });

  it('terminating an employee blocks their login and every existing session', async () => {
    await createUser('leaver', 'CARE_WORKER');
    const manager = await login('manager');
    const leaver = await login('leaver');
    const staff = (await createStaff('leaver', manager.token)).body.data.staff;

    // Other statuses leave the login alone.
    assert.equal((await patchStaff(staff.id, manager.token, { employmentStatus: 'ON_LEAVE' })).status, 200);
    assert.equal((await api('/auth/me', { token: leaver.token })).status, 200);

    const res = await patchStaff(staff.id, manager.token, { employmentStatus: 'TERMINATED' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.staff.user.isActive, false);
    assert.equal((await api('/auth/me', { token: leaver.token })).body.error.code, 'ACCOUNT_DISABLED');
    assert.equal((await refresh(leaver.cookie)).status, 401);
    assert.equal((await login('leaver')).code, 'ACCOUNT_DISABLED');

    // An administrator can reactivate, and later edits to the profile must not undo that.
    const admin = await login('admin');
    await api(`/users/${users.leaver.id}`, { method: 'PATCH', token: admin.token, body: { isActive: true } });
    await patchStaff(staff.id, manager.token, { phone: '0123', employmentStatus: 'TERMINATED' });
    assert.equal((await login('leaver')).status, 200);
  });

  it('deactivates a login linked to an already terminated or newly created terminated profile', async () => {
    await createUser('late', 'CARE_WORKER');
    await createUser('direct', 'CARE_WORKER');
    const { token } = await login('admin');
    // An unlinked profile cannot use a login's email, so it starts with its own.
    const unlinked = { userId: null, email: `unlinked.${suffix}@example.test`, employmentStatus: 'TERMINATED' };
    const staff = (await createStaff('late', token, unlinked)).body.data.staff;
    assert.equal((await login('late')).status, 200);
    assert.equal((await patchStaff(staff.id, token, { userId: users.late.id, email: users.late.email })).status, 200);
    assert.equal((await login('late')).code, 'ACCOUNT_DISABLED');

    assert.equal((await createStaff('direct', token, { employmentStatus: 'TERMINATED' })).status, 201);
    assert.equal((await login('direct')).code, 'ACCOUNT_DISABLED');
  });

  it('protects your own login, and admins from staff managers, without saving the termination', async () => {
    const admin = await login('admin');
    const manager = await login('manager');
    const adminStaff = (await createStaff('admin', admin.token)).body.data.staff;
    const terminate = { employmentStatus: 'TERMINATED' };

    const self = await patchStaff(adminStaff.id, admin.token, terminate);
    assert.equal(self.body.error.code, 'SELF_DEACTIVATION_FORBIDDEN');
    assert.equal((await patchStaff(adminStaff.id, manager.token, terminate)).status, 403);

    const row = await prisma.staffProfile.findUnique({ where: { id: adminStaff.id } });
    assert.equal(row.employmentStatus, 'ACTIVE');
    assert.equal((await login('admin')).status, 200);
  });

  it('lets a user change their own password and keeps only the current session', async () => {
    await createUser('changer', 'CARE_WORKER');
    const here = await login('changer');
    const elsewhere = await login('changer');
    const change = (body) =>
      api('/auth/change-password', { method: 'POST', token: here.token, cookie: here.cookie, body });

    const wrong = await change({ currentPassword: 'nope', newPassword: 'BrandNewPass123' });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.body.error.code, 'INVALID_CURRENT_PASSWORD');
    assert.equal((await change({ currentPassword: PASSWORD, newPassword: 'weak' })).status, 400);
    assert.equal((await change({ currentPassword: PASSWORD, newPassword: PASSWORD })).status, 400);
    assert.equal((await api('/auth/change-password', { method: 'POST', body: {} })).status, 401);

    assert.equal((await change({ currentPassword: PASSWORD, newPassword: 'BrandNewPass123' })).status, 200);
    assert.equal((await login('changer')).status, 401);
    assert.equal((await login('changer', 'BrandNewPass123')).status, 200);
    assert.equal((await refresh(here.cookie)).status, 200);
    assert.equal((await refresh(elsewhere.cookie)).status, 401);
  });

  it('lets only an administrator reset another user password', async () => {
    await createUser('forgetful', 'NURSE');
    const session = await login('forgetful');
    const admin = await login('admin');
    const manager = await login('manager');
    const reset = (id, token, password = 'ResetByAdmin123') =>
      api(`/users/${id}/reset-password`, { method: 'POST', token, body: { password } });

    assert.equal((await reset(users.forgetful.id, manager.token)).status, 403);
    assert.equal((await reset(users.forgetful.id, admin.token, 'weak')).status, 400);
    assert.equal((await reset(users.admin.id, admin.token)).status, 400);
    assert.equal((await reset(randomUUID(), admin.token)).status, 404);

    const ok = await reset(users.forgetful.id, admin.token);
    assert.equal(ok.status, 200);
    assert.equal(JSON.stringify(ok.body).includes('ResetByAdmin123'), false);
    assert.equal((await refresh(session.cookie)).status, 401);
    assert.equal((await login('forgetful')).status, 401);
    assert.equal((await login('forgetful', 'ResetByAdmin123')).status, 200);
  });
});
