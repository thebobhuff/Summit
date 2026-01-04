# Quickstart: Summit Platform

**Date**: 2025-12-31
**Feature**: 001-summit-platform
**Purpose**: Get the development environment running quickly

## Prerequisites

- Node.js 18+ (recommend using nvm)
- Python 3.11+
- Docker (for local Supabase)
- Git

## 1. Clone and Setup

```bash
# Clone repository
git clone <repo-url> summit
cd summit

# Install frontend dependencies
cd frontend
npm install

# Install backend dependencies
cd ../backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

## 2. Environment Configuration

### Frontend (.env.local)

```bash
# frontend/.env.local
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
NEXT_PUBLIC_API_URL=http://localhost:8000/v1
```

### Backend (.env)

```bash
# backend/.env
# Supabase
SUPABASE_URL=http://localhost:54321
SUPABASE_SERVICE_KEY=<your-service-key>
DATABASE_URL=postgresql://postgres:postgres@localhost:54322/postgres

# Google OAuth
GOOGLE_CLIENT_ID=<your-client-id>
GOOGLE_CLIENT_SECRET=<your-client-secret>
GOOGLE_REDIRECT_URI=http://localhost:8000/v1/auth/google/callback

# OpenRouter
OPENROUTER_API_KEY=<your-api-key>

# App
SECRET_KEY=<random-secret-for-jwt>
CORS_ORIGINS=http://localhost:3000
```

## 3. Start Supabase (Local)

```bash
# From project root
npx supabase start

# Note the output for:
# - API URL (SUPABASE_URL)
# - anon key (NEXT_PUBLIC_SUPABASE_ANON_KEY)
# - service_role key (SUPABASE_SERVICE_KEY)
# - DB URL (DATABASE_URL)
```

## 4. Run Database Migrations

```bash
# Apply migrations
npx supabase db push

# Or run SQL directly
psql $DATABASE_URL -f specs/001-summit-platform/data-model.sql
```

## 5. Google Cloud Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing
3. Enable APIs:
   - Gmail API
   - Google Calendar API
   - Google Drive API
4. Configure OAuth consent screen:
   - User type: External
   - Scopes: See list below
5. Create OAuth 2.0 credentials:
   - Application type: Web application
   - Authorized redirect URIs: `http://localhost:8000/v1/auth/google/callback`

### Required OAuth Scopes

```
openid
email
profile
https://www.googleapis.com/auth/gmail.readonly
https://www.googleapis.com/auth/gmail.send
https://www.googleapis.com/auth/gmail.modify
https://www.googleapis.com/auth/calendar.readonly
https://www.googleapis.com/auth/calendar.events
https://www.googleapis.com/auth/drive.readonly
```

## 6. OpenRouter Setup

1. Go to [OpenRouter](https://openrouter.ai)
2. Create an account and get API key
3. Add credits for API usage
4. Add key to backend `.env`

## 7. Start Development Servers

### Terminal 1: Backend

```bash
cd backend
source .venv/bin/activate
uvicorn src.main:app --reload --port 8000
```

### Terminal 2: Frontend

```bash
cd frontend
npm run dev
```

### Terminal 3: Supabase (if not running)

```bash
npx supabase start
```

## 8. Verify Setup

1. Open http://localhost:3000
2. Click "Sign in with Google"
3. Grant permissions
4. Should redirect to dashboard
5. Check Supabase dashboard for user record

## Quick Commands

```bash
# Frontend
npm run dev          # Start dev server
npm run build        # Production build
npm run test         # Run tests
npm run lint         # Lint code

# Backend
uvicorn src.main:app --reload  # Start dev server
pytest                          # Run tests
ruff check .                    # Lint code

# Database
npx supabase db push    # Apply migrations
npx supabase db reset   # Reset database
npx supabase gen types typescript --local > frontend/src/lib/database.types.ts
```

## Project URLs

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8000 |
| API Docs | http://localhost:8000/docs |
| Supabase Studio | http://localhost:54323 |
| Supabase API | http://localhost:54321 |

## Troubleshooting

### "Invalid OAuth redirect"
- Check `GOOGLE_REDIRECT_URI` matches Google Cloud Console exactly
- Ensure trailing slashes match

### "Supabase connection refused"
- Run `npx supabase start`
- Check Docker is running

### "OpenRouter 401 error"
- Verify API key in `.env`
- Check account has credits

### "CORS error"
- Add frontend URL to `CORS_ORIGINS` in backend `.env`
- Restart backend server

## Next Steps

1. Complete onboarding flow implementation
2. Implement email sync background job
3. Set up triage agent
4. Build dashboard components
