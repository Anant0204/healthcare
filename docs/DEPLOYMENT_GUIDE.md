# Deployment Guide (Phase 1)

## Prerequisites

- Node.js `v20+` (developed on `v22.14.0`)
- PostgreSQL `14+`

## Environment Variables

Configure `backend/.env` and `frontend/.env` based on `.env.example`:
- `NODE_ENV`: `development` or `production`
- `PORT`: Backend HTTP port (default `5000`)
- `CORS_ORIGIN`: Allowed frontend origin(s), comma-separated
- `DATABASE_URL`: PostgreSQL connection string
- `VITE_API_BASE_URL`: Frontend API base URL (e.g., `http://localhost:5000/api`)

## Build & Run Commands

### Backend
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm start
```

### Frontend
```bash
cd frontend
npm install
npm run build
```
Serve `frontend/dist/` using a static web server or reverse proxy forwarding `/api` to the Express backend.

