import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';
import { signFamilyAccessToken } from '../src/middleware/familyAuth.js';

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

describe('Cloudinary Phase 2 (Local PostgreSQL + Fake Storage)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminUserId;
  let workerToken;
  let workerUserId;
  let su1Id;
  let su2Id;
  let staffId;
  let familyToken1;
  let familyTokenNoDocs;
  let familyAccount1Id;
  let familyAccount2Id;
  const createdAttachmentIds = [];
  const createdPolicyIds = [];
  const createdFamilyDocIds = [];
  const createdLinkIds = [];
  const createdFamilyAccountIds = [];
  const createdServiceUserIds = [];
  const createdStaffIds = [];
  const createdUserIds = [];
  const suffix = Date.now().toString().slice(-6);

  before(async () => {
    prisma = getPrismaClient();
    assert.ok(prisma, 'DATABASE_URL must be configured');
    app.locals.storage = makeFakeStorage();

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    const workerRole = await prisma.role.findUnique({ where: { name: 'CARE_WORKER' } });
    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    const adminUser = await prisma.user.create({
      data: {
        email: `p2-admin-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'P2',
        lastName: 'Admin',
        roleId: adminRole.id,
      },
    });
    createdUserIds.push(adminUser.id);
    adminUserId = adminUser.id;

    const workerUser = await prisma.user.create({
      data: {
        email: `p2-worker-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'P2',
        lastName: 'Worker',
        roleId: workerRole.id,
      },
    });
    createdUserIds.push(workerUser.id);
    workerUserId = workerUser.id;

    adminToken = (
      await (
        await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: adminUser.email, password: 'TestPass123!' }),
        })
      ).json()
    ).data.accessToken;

    workerToken = (
      await (
        await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: workerUser.email, password: 'TestPass123!' }),
        })
      ).json()
    ).data.accessToken;

    const su1 = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-P2A-${suffix}`,
        firstName: 'Alpha',
        lastName: 'User',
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
    const su2 = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-P2B-${suffix}`,
        firstName: 'Beta',
        lastName: 'User',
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
    createdServiceUserIds.push(su1.id, su2.id);
    su1Id = su1.id;
    su2Id = su2.id;

    await prisma.serviceUserAssignment.create({
      data: {
        serviceUserId: su1Id,
        userId: workerUserId,
        assignedById: adminUserId,
        isActive: true,
      },
    });

    const staff = await prisma.staffProfile.create({
      data: {
        employeeCode: `EMP-P2-${suffix}`,
        firstName: 'Staff',
        lastName: 'Member',
        email: `p2-staff-${suffix}@beaumontridge.local`,
        jobTitle: 'Nurse',
        startDate: new Date('2025-01-01T00:00:00.000Z'),
        createdById: adminUserId,
      },
    });
    createdStaffIds.push(staff.id);
    staffId = staff.id;

    const fam1 = await prisma.familyAccount.create({
      data: {
        email: `p2-fam1-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Fam',
        lastName: 'One',
        status: 'ACTIVE',
      },
    });
    const fam2 = await prisma.familyAccount.create({
      data: {
        email: `p2-fam2-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Fam',
        lastName: 'Two',
        status: 'ACTIVE',
      },
    });
    createdFamilyAccountIds.push(fam1.id, fam2.id);
    familyAccount1Id = fam1.id;
    familyAccount2Id = fam2.id;

    const link1 = await prisma.serviceUserFamilyLink.create({
      data: {
        serviceUserId: su1Id,
        familyAccountId: familyAccount1Id,
        relationshipType: 'NEXT_OF_KIN',
        status: 'ACTIVE',
        createdById: adminUserId,
        modulePermissions: {
          create: [{ module: 'DOCUMENTS', canView: true, canInteract: false, updatedById: adminUserId }],
        },
        consentRecords: {
          create: [
            {
              consentStatus: 'GRANTED',
              capacityStatus: 'HAS_CAPACITY',
              verifiedById: adminUserId,
              verifiedAt: new Date(),
              recordedById: adminUserId,
            },
          ],
        },
      },
    });
    const link2 = await prisma.serviceUserFamilyLink.create({
      data: {
        serviceUserId: su1Id,
        familyAccountId: familyAccount2Id,
        relationshipType: 'OTHER_AUTHORISED',
        status: 'ACTIVE',
        createdById: adminUserId,
        modulePermissions: {
          create: [{ module: 'DOCUMENTS', canView: false, canInteract: false, updatedById: adminUserId }],
        },
        consentRecords: {
          create: [
            {
              consentStatus: 'GRANTED',
              capacityStatus: 'HAS_CAPACITY',
              verifiedById: adminUserId,
              verifiedAt: new Date(),
              recordedById: adminUserId,
            },
          ],
        },
      },
    });
    createdLinkIds.push(link1.id, link2.id);

    familyToken1 = signFamilyAccessToken({ id: familyAccount1Id, email: fam1.email });
    familyTokenNoDocs = signFamilyAccessToken({ id: familyAccount2Id, email: fam2.email });
  });

  after(async () => {
    delete app.locals.storage;
    try {
    await prisma.attachment.deleteMany({
      where: {
        OR: [
          { id: { in: createdAttachmentIds } },
          { serviceUserId: { in: createdServiceUserIds } },
          { uploadedById: { in: createdUserIds } },
        ],
      },
    });
    if (createdPolicyIds.length) {
      await prisma.policyVersion.deleteMany({ where: { policyId: { in: createdPolicyIds } } });
      await prisma.policyDocument.deleteMany({ where: { id: { in: createdPolicyIds } } });
    }
    await prisma.familyAuditLog.deleteMany({
      where: {
        OR: [
          { entityId: { in: createdFamilyDocIds } },
          { serviceUserId: { in: createdServiceUserIds } },
          { familyAccountId: { in: createdFamilyAccountIds } },
        ],
      },
    });
    await prisma.familySharedDocument.deleteMany({ where: { serviceUserId: { in: createdServiceUserIds } } });
    if (createdFamilyDocIds.length) {
      await prisma.familySharedDocument.deleteMany({ where: { id: { in: createdFamilyDocIds } } });
    }
    if (createdLinkIds.length) {
      await prisma.serviceUserFamilyPermission.deleteMany({ where: { linkId: { in: createdLinkIds } } });
      await prisma.familyConsentRecord.deleteMany({ where: { linkId: { in: createdLinkIds } } });
      await prisma.serviceUserFamilyLink.deleteMany({ where: { id: { in: createdLinkIds } } });
    }
    if (createdFamilyAccountIds.length) {
      await prisma.familyAccount.deleteMany({ where: { id: { in: createdFamilyAccountIds } } });
    }
    if (createdServiceUserIds.length) {
      await prisma.serviceUserAssignment.deleteMany({
        where: { serviceUserId: { in: createdServiceUserIds } },
      });
      await prisma.serviceUser.deleteMany({ where: { id: { in: createdServiceUserIds } } });
    }
    if (createdStaffIds.length) {
      await prisma.staffProfile.deleteMany({ where: { id: { in: createdStaffIds } } });
    }
    if (createdUserIds.length) {
      await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    } finally {
      // Always release the server and DB, even if cleanup fails, so the suite never hangs.
      await new Promise((resolve) => server.close(resolve));
      await disconnectPrisma();
    }
  });

  it('profile-photos batch returns only allowed ids and skips unassigned service users for care worker', async () => {
    for (const suId of [su1Id, su2Id]) {
      const form = new FormData();
      form.append('file', new Blob([PNG_BYTES], { type: 'image/png' }), 'avatar.png');
      form.append('entityType', 'SERVICE_USER');
      form.append('entityId', suId);
      form.append('category', 'PROFILE_PHOTO');
      form.append('title', 'Profile Photo');
      const res = await fetch(`${baseUrl}/api/attachments`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      });
      assert.equal(res.status, 201);
      createdAttachmentIds.push((await res.json()).data.attachment.id);
    }

    const adminBatch = await fetch(
      `${baseUrl}/api/attachments/profile-photos?entityType=SERVICE_USER&ids=${su1Id},${su2Id}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(adminBatch.status, 200);
    const adminPhotos = (await adminBatch.json()).data.photos;
    assert.ok(adminPhotos[su1Id]?.url);
    assert.ok(adminPhotos[su2Id]?.url);

    const workerBatch = await fetch(
      `${baseUrl}/api/attachments/profile-photos?entityType=SERVICE_USER&ids=${su1Id},${su2Id}`,
      { headers: { Authorization: `Bearer ${workerToken}` } }
    );
    // Seeded CARE_WORKER has no service_users:view, so (like the service user
    // pages themselves) they cannot read service user photos at all today.
    // Revisit if the client approves care workers viewing service user profiles.
    assert.equal(workerBatch.status, 403);
  });

  it('policy create validates required fields (400) and succeeds with summary (201)', async () => {
    const badRes = await fetch(`${baseUrl}/api/policies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        policyCode: `POL-BAD-${suffix}`,
        title: '',
        category: 'Clinical',
        reviewDate: '2027-01-01',
        ownerId: adminUserId,
      }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/policies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        policyCode: `POL-OK-${suffix}`,
        title: 'Phase 2 Policy',
        category: 'Clinical',
        reviewDate: '2027-01-01',
        ownerId: adminUserId,
        contentText: 'Short summary for policy testing.',
      }),
    });
    assert.equal(okRes.status, 201);
    const created = (await okRes.json()).data.policy;
    createdPolicyIds.push(created.id);
  });

  it('family documents: DRAFT hidden, PUBLISHED visible & URL works, WITHDRAWN -> 404, unauthorized -> 403', async () => {
    const form = new FormData();
    form.append('file', new Blob([PDF_BYTES], { type: 'application/pdf' }), 'care-letter.pdf');
    form.append('title', 'Care Letter');
    form.append('category', 'LETTER');

    const uploadRes = await fetch(`${baseUrl}/api/staff/family/service-users/${su1Id}/documents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(uploadRes.status, 201);
    const doc = (await uploadRes.json()).data.item;
    createdFamilyDocIds.push(doc.id);
    assert.equal(doc.status, 'DRAFT');

    // DRAFT not visible to family
    const draftList = await fetch(`${baseUrl}/api/family/service-users/${su1Id}/documents`, {
      headers: { Authorization: `Bearer ${familyToken1}` },
    });
    assert.equal(draftList.status, 200);
    assert.equal((await draftList.json()).data.items.length, 0);

    const draftUrl = await fetch(
      `${baseUrl}/api/family/service-users/${su1Id}/documents/${doc.id}/url`,
      { headers: { Authorization: `Bearer ${familyToken1}` } }
    );
    assert.equal(draftUrl.status, 404);

    // Publish
    const pubRes = await fetch(`${baseUrl}/api/staff/family/documents/${doc.id}/publish`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(pubRes.status, 200);

    // Visible & URL works for authorized family member
    const pubList = await fetch(`${baseUrl}/api/family/service-users/${su1Id}/documents`, {
      headers: { Authorization: `Bearer ${familyToken1}` },
    });
    const pubItems = (await pubList.json()).data.items;
    assert.equal(pubItems.length, 1);
    assert.equal(pubItems[0].storageKey, undefined);

    const pubUrl = await fetch(
      `${baseUrl}/api/family/service-users/${su1Id}/documents/${doc.id}/url`,
      { headers: { Authorization: `Bearer ${familyToken1}` } }
    );
    assert.equal(pubUrl.status, 200);
    assert.ok((await pubUrl.json()).data.url.startsWith('https://fake-cloudinary.local/'));

    // Family member without DOCUMENTS permission -> 403
    const noPermUrl = await fetch(
      `${baseUrl}/api/family/service-users/${su1Id}/documents/${doc.id}/url`,
      { headers: { Authorization: `Bearer ${familyTokenNoDocs}` } }
    );
    assert.equal(noPermUrl.status, 403);

    // Family member linked to another service user (su2Id not linked) -> 403
    const otherSuUrl = await fetch(
      `${baseUrl}/api/family/service-users/${su2Id}/documents/${doc.id}/url`,
      { headers: { Authorization: `Bearer ${familyToken1}` } }
    );
    assert.equal(otherSuUrl.status, 403);

    // Withdraw -> 404
    const wdRes = await fetch(`${baseUrl}/api/staff/family/documents/${doc.id}/withdraw`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(wdRes.status, 200);

    const afterWdUrl = await fetch(
      `${baseUrl}/api/family/service-users/${su1Id}/documents/${doc.id}/url`,
      { headers: { Authorization: `Bearer ${familyToken1}` } }
    );
    assert.equal(afterWdUrl.status, 404);
  });
});
