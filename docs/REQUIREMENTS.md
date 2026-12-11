# Requirements

## Functional Scope (Phase 1)

Phase 1 establishes the technical foundation and initial application shell:
- Clean white healthcare SaaS UI with navy blue and teal primary colors.
- Collapsible desktop sidebar and mobile navigation drawer.
- Header with application title and placeholder user area.
- Responsive layout verified across 1440px, 1024px, 768px, 390px, and 320px viewports.
- Placeholder dashboard with no fake business metrics.
- Express.js backend with environment validation, security headers (`helmet`), CORS, centralized error handling, and Zod request validation middleware.
- Prisma ORM configured for PostgreSQL with initial `Role` and `User` foundation entities.
- `GET /api/health` endpoint reporting API and database connectivity status.

## Out of Scope (All Phases)

- Finance, Payroll, Accounting, Inventory, E-commerce, Supplier Management.
- Mobile native apps or microservices.

## Future Phases (Not Implemented in Phase 1)

- **Phase 2:** Authentication, session/token handling, and RBAC enforcement.
- **Later Phases:** Implementation of the 13 scoped business modules.

