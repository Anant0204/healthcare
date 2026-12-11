# Database Schema (Phase 2)

## ORM & Database

- **Database:** PostgreSQL
- **ORM:** Prisma (`backend/prisma/schema.prisma`)

## Implemented Entities

### `Role` (`roles`)
- `id`: `String` (UUID, PK)
- `name`: `String` (unique)
- `description`: `String?`
- `isSystem`: `Boolean` (default `false`)
- `createdAt`, `updatedAt`: `DateTime`

### `Permission` (`permissions`)
- `id`: `String` (UUID, PK)
- `key`: `String` (unique, e.g., `dashboard:view`, `users:manage`, `care_plans:view`)
- `module`: `String`
- `description`: `String?`
- `createdAt`, `updatedAt`: `DateTime`

### `RolePermission` (`role_permissions`)
- `roleId`: `String` (FK -> `roles.id`, `onDelete: Cascade`)
- `permissionId`: `String` (FK -> `permissions.id`, `onDelete: Cascade`)
- Composite PK: `@@id([roleId, permissionId])`

### `User` (`users`)
- `id`: `String` (UUID, PK)
- `email`: `String` (unique)
- `passwordHash`: `String` (bcrypt hash, never returned in API responses)
- `firstName`: `String`
- `lastName`: `String`
- `isActive`: `Boolean` (default `true`)
- `roleId`: `String` (FK -> `roles.id`, `onDelete: Restrict`)
- `lastLoginAt`: `DateTime?`
- `createdAt`, `updatedAt`: `DateTime`

### `RefreshToken` (`refresh_tokens`)
- `id`: `String` (UUID, PK)
- `tokenHash`: `String` (unique, SHA-256 hash of refresh JWT)
- `familyId`: `String` (indexed, tracks token rotation family for reuse detection)
- `userId`: `String` (FK -> `users.id`, `onDelete: Cascade`)
- `expiresAt`: `DateTime`
- `revokedAt`: `DateTime?`
- `replacedByTokenHash`: `String?`
- `userAgent`, `ipAddress`: `String?`
- `createdAt`: `DateTime`
