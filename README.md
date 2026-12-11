# Beaumont Ridge Complex Care Management System

**Current Status:** Phase 1 — Project Setup & Architecture (Foundation Shell Complete)

A bespoke online care management platform built with a React + Vite + Tailwind CSS + shadcn/ui-style frontend, a Node.js + Express.js REST API backend, and PostgreSQL with Prisma ORM.

## Scoped Business Modules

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

> **Note:** In Phase 1, only the application shell, navigation routes, placeholder dashboard, backend foundation, and initial `Role`/`User` Prisma schema are implemented. Business modules and authentication are scheduled for subsequent phases.

## Project Structure

```text
.
├── backend/          # Node.js, Express.js, Prisma ORM, PostgreSQL
├── frontend/         # React.js (JavaScript), Vite, Tailwind CSS
├── docs/             # Architecture, setup, testing, and phase documentation
├── .env.example      # Example environment variables
└── .gitignore
```

## Quick Start

### 1. Environment Variables

Copy `.env.example` to `backend/.env` and `frontend/.env` (or configure your shell environment):

```bash
cp .env.example backend/.env
cp .env.example frontend/.env
```

Update `DATABASE_URL` in `backend/.env` with your PostgreSQL credentials.

### 2. Backend Setup

```bash
cd backend
npm install
npx prisma validate
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

The backend API runs by default on `http://localhost:5000` with health check at `GET /api/health`.

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend runs by default on `http://localhost:5173`.

## Documentation

See the `docs/` directory for full technical documentation, architecture, database schema, API reference, testing strategy, and Phase 1 completion status.

