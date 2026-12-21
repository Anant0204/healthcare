-- Client feedback 3.1: care workers can view all service user profiles and documents.
INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."name" = 'CARE_WORKER' AND p."key" = 'service_users:view'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
