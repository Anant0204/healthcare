import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');

function makeFakeStorage() {
  return {
    async upload(buffer, { folder, publicId, resourceType }) {
      return {
        storageKey: `${folder}/${publicId}`,
        resourceType,
        bytes: buffer.length,
      };
    },
    async signedUrl(key, resourceType, ttlSeconds = 300) {
      return {
        url: `https://fake-cloudinary.local/${resourceType}/${encodeURIComponent(key)}?ttl=${ttlSeconds}`,
        expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
      };
    },
  };
}

describe('Attachments API (Local PostgreSQL + Fake Storage)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminUserId;
  let workerToken;
  let workerUserId;
  let serviceUserId;
  let unassignedServiceUserId;
  const createdAttachmentIds = [];
  const createdServiceUserIds = [];
  const createdUserIds = [];
  const suffix = Date.now().toString().slice(-6);

  before(async () => {
    prisma = getPrismaClient();
    assert.ok(prisma, 'DATABASE_URL must be configured for PostgreSQL integration tests');

    app.locals.storage = makeFakeStorage();

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });

    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    const workerRole = await prisma.role.findUnique({ where: { name: 'CARE_WORKER' } });
    assert.ok(adminRole && workerRole, 'Seeded roles ADMIN and CARE_WORKER are required');

    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    const adminUser = await prisma.user.create({
      data: {
        email: `att-admin-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Test',
        lastName: 'Admin',
        roleId: adminRole.id,
      },
    });
    createdUserIds.push(adminUser.id);
    adminUserId = adminUser.id;

    const workerUser = await prisma.user.create({
      data: {
        email: `att-worker-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Test',
        lastName: 'Worker',
        roleId: workerRole.id,
      },
    });
    createdUserIds.push(workerUser.id);
    workerUserId = workerUser.id;

    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminUser.email, password: 'TestPass123!' }),
    });
    adminToken = (await adminLogin.json()).data.accessToken;

    const workerLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: workerUser.email, password: 'TestPass123!' }),
    });
    workerToken = (await workerLogin.json()).data.accessToken;

    const su1 = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-ATT1-${suffix}`,
        firstName: 'Assigned',
        lastName: 'Resident',
        dateOfBirth: new Date('1950-01-01'),
        addressLine1: '1 Test Street',
        city: 'Leeds',
        postcode: 'LS1 1AA',
        emergencyContactName: 'Test Contact',
        emergencyContactPhone: '07700900000',
        emergencyContactRel: 'Sibling',
        createdById: adminUserId,
      },
    });
    createdServiceUserIds.push(su1.id);
    serviceUserId = su1.id;

    const su2 = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-ATT2-${suffix}`,
        firstName: 'Unassigned',
        lastName: 'Resident',
        dateOfBirth: new Date('1950-01-01'),
        addressLine1: '1 Test Street',
        city: 'Leeds',
        postcode: 'LS1 1AA',
        emergencyContactName: 'Test Contact',
        emergencyContactPhone: '07700900000',
        emergencyContactRel: 'Sibling',
        createdById: adminUserId,
      },
    });
    createdServiceUserIds.push(su2.id);
    unassignedServiceUserId = su2.id;

    await prisma.serviceUserAssignment.create({
      data: {
        serviceUserId,
        userId: workerUserId,
        assignedById: adminUserId,
        isActive: true,
      },
    });
  });

  after(async () => {
    delete app.locals.storage;

    await prisma.attachment.deleteMany({
      where: {
        OR: [
          { id: { in: createdAttachmentIds } },
          { serviceUserId: { in: createdServiceUserIds } },
          { uploadedById: { in: createdUserIds } },
        ],
      },
    });
    if (createdServiceUserIds.length) {
      await prisma.serviceUserAssignment.deleteMany({
        where: { serviceUserId: { in: createdServiceUserIds } },
      });
      await prisma.serviceUser.deleteMany({ where: { id: { in: createdServiceUserIds } } });
    }
    if (createdUserIds.length) {
      await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }

    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('uploads a valid PDF and returns it in list without storageKey, then soft-deletes it', async () => {
    const form = new FormData();
    form.append('file', new Blob([PDF_BYTES], { type: 'application/pdf' }), 'care-summary.pdf');
    form.append('entityType', 'SERVICE_USER');
    form.append('entityId', serviceUserId);
    form.append('category', 'GENERAL');
    form.append('title', 'Care Summary PDF');

    const uploadRes = await fetch(`${baseUrl}/api/attachments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(uploadRes.status, 201);
    const uploadJson = await uploadRes.json();
    const attachment = uploadJson.data.attachment;
    createdAttachmentIds.push(attachment.id);

    assert.equal(attachment.title, 'Care Summary PDF');
    assert.equal(attachment.resourceType, 'image'); // PDFs are delivered inline as Cloudinary 'image'
    assert.equal(attachment.storageKey, undefined);

    const listRes = await fetch(
      `${baseUrl}/api/attachments?entityType=SERVICE_USER&entityId=${serviceUserId}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.data.attachments.length, 1);
    assert.equal(listJson.data.attachments[0].storageKey, undefined);

    const urlRes = await fetch(`${baseUrl}/api/attachments/${attachment.id}/url`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(urlRes.status, 200);
    const urlJson = await urlRes.json();
    assert.ok(urlJson.data.url.startsWith('https://fake-cloudinary.local/'));
    assert.ok(urlJson.data.expiresAt);

    const delRes = await fetch(`${baseUrl}/api/attachments/${attachment.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delRes.status, 200);

    const listAfterDel = await fetch(
      `${baseUrl}/api/attachments?entityType=SERVICE_USER&entityId=${serviceUserId}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    const listAfterJson = await listAfterDel.json();
    assert.equal(listAfterJson.data.attachments.length, 0);
  });

  it('rejects unsupported file types with 400', async () => {
    const form = new FormData();
    form.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
    form.append('entityType', 'SERVICE_USER');
    form.append('entityId', serviceUserId);
    form.append('category', 'GENERAL');
    form.append('title', 'Invalid text file');

    const res = await fetch(`${baseUrl}/api/attachments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(res.status, 400);
  });

  it('rejects a file spoofed as .pdf with PNG bytes with 400', async () => {
    const form = new FormData();
    form.append('file', new Blob([PNG_BYTES], { type: 'application/pdf' }), 'spoofed.pdf');
    form.append('entityType', 'SERVICE_USER');
    form.append('entityId', serviceUserId);
    form.append('category', 'GENERAL');
    form.append('title', 'Spoofed PDF');

    const res = await fetch(`${baseUrl}/api/attachments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(res.status, 400);
  });

  it('rejects oversized files with 400', async () => {
    const maxMb = Number(process.env.UPLOAD_MAX_FILE_MB || 10);
    const oversized = Buffer.alloc(maxMb * 1024 * 1024 + 1024, 0x25);
    const form = new FormData();
    form.append('file', new Blob([oversized], { type: 'application/pdf' }), 'huge.pdf');
    form.append('entityType', 'SERVICE_USER');
    form.append('entityId', serviceUserId);
    form.append('category', 'GENERAL');
    form.append('title', 'Too Large');

    const res = await fetch(`${baseUrl}/api/attachments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(res.status, 400);
  });

  it('lets a care worker view (not upload) documents of an unassigned service user profile', async () => {
    const listRes = await fetch(
      `${baseUrl}/api/attachments?entityType=SERVICE_USER&entityId=${unassignedServiceUserId}`,
      { headers: { Authorization: `Bearer ${workerToken}` } }
    );
    assert.equal(listRes.status, 200);

    const form = new FormData();
    form.append('file', new Blob([PDF_BYTES], { type: 'application/pdf' }), 'doc.pdf');
    form.append('entityType', 'SERVICE_USER');
    form.append('entityId', unassignedServiceUserId);
    form.append('category', 'GENERAL');
    form.append('title', 'Worker Upload');
    const uploadRes = await fetch(`${baseUrl}/api/attachments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerToken}` },
      body: form,
    });
    assert.equal(uploadRes.status, 403);
  });

  it('returns 403 when user lacks module write permission', async () => {
    const form = new FormData();
    form.append('file', new Blob([PDF_BYTES], { type: 'application/pdf' }), 'doc.pdf');
    form.append('entityType', 'SERVICE_USER');
    form.append('entityId', serviceUserId);
    form.append('category', 'GENERAL');
    form.append('title', 'No Permission');

    const res = await fetch(`${baseUrl}/api/attachments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerToken}` },
      body: form,
    });
    assert.equal(res.status, 403);
  });

  it('returns 503 STORAGE_NOT_CONFIGURED when Cloudinary keys are missing', async () => {
    const savedStorage = app.locals.storage;
    const savedKey = env.CLOUDINARY_API_KEY;
    delete app.locals.storage;
    // Simulate missing keys even when a developer has real keys in .env,
    // so this test never uploads to the real Cloudinary account.
    env.CLOUDINARY_API_KEY = '';
    try {
      const form = new FormData();
      form.append('file', new Blob([PDF_BYTES], { type: 'application/pdf' }), 'doc.pdf');
      form.append('entityType', 'SERVICE_USER');
      form.append('entityId', serviceUserId);
      form.append('category', 'GENERAL');
      form.append('title', 'No Storage');

      const res = await fetch(`${baseUrl}/api/attachments`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      });
      assert.equal(res.status, 503);
      const body = await res.json();
      assert.equal(body.error.code, 'STORAGE_NOT_CONFIGURED');
    } finally {
      env.CLOUDINARY_API_KEY = savedKey;
      app.locals.storage = savedStorage;
    }
  });
});
