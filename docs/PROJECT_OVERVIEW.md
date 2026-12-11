# Project Overview

## Beaumont Ridge Complex Care Management System

Beaumont Ridge is a bespoke web-based care management platform designed to centralize workforce administration, regulatory governance, and clinical care operations in a single unified system.

### Technology Stack

- **Frontend:** React.js (JavaScript), Vite, Tailwind CSS, shadcn/ui-style component primitives, Lucide icons, React Router
- **Backend:** Node.js, Express.js (REST API), Zod request validation, Helmet, CORS
- **Database:** PostgreSQL with Prisma ORM

### Scoped Modules

The system scope is strictly limited to 13 business modules:
1. HR Management
2. Staff Records
3. Recruitment Management
4. Training & Development
5. Compliance Management
6. Policies & Procedures
7. Audits & Inspections
8. Care Plans
9. Risk Assessments
10. Daily Care Notes
11. Medication Records (MAR)
12. Action Plans
13. Management Dashboard

### Current Phase

**Phase 1: Project Setup & Architecture**
- Implemented: Project directory structure, Express API server, centralized error handling, Zod validation middleware, `GET /api/health` endpoint, initial Prisma `Role` and `User` foundation models, responsive React application shell with collapsible sidebar / mobile drawer, reusable UI components, and placeholder dashboard.
- Not yet implemented: Authentication (Phase 2) and business module workflows/tables (future phases).

