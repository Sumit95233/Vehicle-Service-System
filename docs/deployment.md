# Deployment Guide

## Docker Compose (Recommended)
```bash
cp backend/.env.example backend/.env
docker compose up --build -d
```
- Frontend Nginx UI: `http://localhost:8080`
- Backend FastAPI API: `http://localhost:8000/docs`

## Separate Hosting (e.g. Vercel + Railway/Render)
1. Deploy `backend/` with `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
   Set `SECRET_KEY`, `DATABASE_URL` (PostgreSQL recommended), and `CORS_ORIGINS`.
2. Deploy `frontend/` with root directory `frontend`, build command `npm run build`, output directory `dist`, and environment variable `VITE_API_BASE_URL=https://<backend-host>/api/v1`.
