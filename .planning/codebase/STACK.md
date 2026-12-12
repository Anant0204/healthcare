# Technology Stack

**Analysis Date:** 2026-12-12

## Languages

**Primary:**
- JavaScript (ES Modules, `"type": "module"`) - Backend API (`backend/src/`) and Frontend SPA (`frontend/src/`, `.js` and `.jsx`)

**Secondary:**
- SQL / PostgreSQL - Prisma schema (`backend/prisma/schema.prisma`), raw row-locking queries (`backend/src/services/`), and database dump (`health.sql`)
- CSS3 - Tailwind CSS base/theme variables (`frontend/src/index.css`)
- HTML5 - Vite SPA shell (`frontend/index.html`)

## Runtime

**Environment:**
- Node.js `v22.17.0` (uses native `node:test`, `node:crypto`, `node --watch`)
- Browser ES Modules (Vite-bundled React 19 SPA)

**Package Manager:**
- npm `10.9.2`
- Lockfile: present (`backend/package-lock.json`, `frontend/package-lock.json`)

## Frameworks

**Core:**
- Express `^4.21.2` - Backend REST API server (`backend/src/app.js`, `backend/src/routes/index.js`)
- React `^19.0.0` & React DOM `^19.0.0` - Frontend UI library (`frontend/src/main.jsx`, `frontend/src/App.jsx`)
- React Router DOM `^7.2.0` - Client-side SPA routing (`frontend/src/routes/AppRoutes.jsx`)
- Prisma ORM (`@prisma/client` `^6.5.0`, `prisma` `^6.5.0`) - PostgreSQL schema, migrations, seeding, and query client (`backend/prisma/schema.prisma`, `backend/src/config/prisma.js`)

**Testing:**
- Node.js built-in test runner (`node --test tests/*.test.js`) - Backend API/RBAC/domain tests (`backend/tests/`) and frontend navigation tests (`frontend/tests/navigation.test.js`)

**Build/Dev:**
- Vite `^4.3.4` (`@vitejs/plugin-react`) - Frontend dev server, proxy, and production bundler (`frontend/vite.config.js`)
- Tailwind CSS `^3.4.17` - Utility-first styling (`frontend/tailwind.config.js`)
- PostCSS `^8.5.3` & Autoprefixer `^10.4.20` - CSS processing (`frontend/postcss.config.js`)
- `tailwindcss-animate` `^1.0.7` - Animation utilities (`frontend/tailwind.config.js`)

## Key Dependencies

**Critical:**
- `jsonwebtoken` `^9.0.3` - JWT access and refresh token signing/verification (`backend/src/utils/jwt.js`, `backend/src/services/authService.js`)
- `bcryptjs` `^3.0.3` - Password hashing and verification (`backend/src/services/authService.js`)
- `zod` `^3.24.2` - Environment validation (`backend/src/config/env.js`) and API request payload validation
- `helmet` `^8.1.0` - HTTP security headers (`backend/src/app.js`)
- `cors` `^2.8.5` - Cross-origin resource sharing with credentials (`backend/src/app.js`)
- `cookie-parser` `^1.4.7` - HTTP-only refresh token cookie parsing (`backend/src/app.js`)

**Infrastructure:**
- `dotenv` `^16.4.7` - Environment variable loading (`backend/src/config/env.js`)
- `morgan` `^1.10.0` - HTTP request logging in non-test environments (`backend/src/app.js`)
- `lucide-react` `^0.475.0` - UI icon set (`frontend/src/`)
- `class-variance-authority` `^0.7.1`, `clsx` `^2.1.1`, `tailwind-merge` `^3.0.2` - Component variant and class name composition (`frontend/src/utils/cn.js`, shadcn-style UI primitives configured in `frontend/components.json`)

## Configuration

**Environment:**
- Backend environment loaded via `dotenv` and validated at startup with Zod in `backend/src/config/env.js` (`.env` files exist in `backend/.env` and `frontend/.env`).
- Key backend configs: `NODE_ENV`, `PORT` (default `5000`), `CORS_ORIGIN` (default `http://localhost:5173`), `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN` (`15m`), `JWT_REFRESH_EXPIRES_IN` (`7d`), and optional `DEMO_LOGIN_ENABLED` + `DEMO_*_EMAIL` flags.
- Key frontend config: `VITE_API_BASE_URL` (defaults to `/api` in `frontend/src/services/apiClient.js`).

**Build:**
- `frontend/vite.config.js` - Configures `@` path alias to `./src`, dev server on port `5173`, and `/api` proxy to `http://localhost:5000`.
- `frontend/tailwind.config.js` - Configures `class` dark mode, custom `navy`/`teal` palettes, and CSS variable theme tokens.
- `frontend/postcss.config.js` - Registers `tailwindcss` and `autoprefixer`.
- `frontend/jsconfig.json` - Maps `@/*` to `./src/*` for editor path resolution.
- `frontend/components.json` - shadcn/ui configuration (`slate` base color, CSS variables, JS/JSX without TypeScript).

## Platform Requirements

**Development:**
- Node.js `v22.x` and npm `10.x`
- PostgreSQL database instance accessible via `DATABASE_URL`
- Backend dev server (`npm run dev` on port `5000`) and Vite dev server (`npm run dev` on port `5173`)

**Production:**
- Node.js runtime executing `backend/src/server.js` (`npm start`)
- Static build output in `frontend/dist` (`npm run build`) served behind a reverse proxy or static host routing `/api` to the backend
- PostgreSQL database with Prisma migrations applied (`prisma migrate`)

---

*Stack analysis: 2026-12-12*
