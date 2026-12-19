# Bill Desk

Dashboard for bill image upload, Gemini vision extraction, and searchable Supabase storage.

**Live demo:** https://bill-desk-seven.vercel.app (login required; ask the author for demo credentials).

Deployed on Vercel with Supabase (Postgres + private Storage). The API routes reject requests without a login session.

## Features

- Demo login (`ADMIN_USER` / `ADMIN_PASS`)
- Single + bulk image upload (JPG / PNG / WebP, up to 20)
- Automatic Gemini extraction → Supabase `bills` table + `bills` storage bucket
- Dashboard table with search and filters (status, category, date range, amount)
- Bill detail modal (line items + signed image preview) and delete

## Setup

### 1. Supabase schema

In the Supabase SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql).  
This creates the `bills` table and a private `bills` storage bucket.

### 2. Env

```bash
cp .env.example .env.local
```

Fill in:

| Variable | Notes |
|----------|--------|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role (server only) |
| `GEMINI_API_KEY` | Google AI Studio / Gemini key |
| `GEMINI_VISION_MODEL` | Default `gemini-2.0-flash` |
| `ADMIN_USER` / `ADMIN_PASS` | Demo login |
| `SESSION_SECRET` | Long random string for cookie HMAC |

### 3. Install & run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in.

## Flow

1. Log in with demo credentials  
2. **Upload** → drop one or many bill images  
3. Each file is stored, extracted, and saved as `done` (or `failed`)  
4. **Bills** dashboard → search / filter / open detail / delete  

## Notes

- Auth is a single shared demo user (not multi-tenant).  
- Upload processing is sequential in the API request (wait for extraction to finish).  
- Max 20 images per bulk upload.
