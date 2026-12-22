# Farm Equipment Rental Platform

Full-stack starter: Next.js + TypeScript + Tailwind, Django REST Framework, PostgreSQL and Supabase Auth.

## Requirements
- Python 3.11+
- Node.js 20+
- Docker Desktop (recommended)
- A Supabase project (Auth enabled)

## 1. Configure Supabase
Create a Supabase project. In **Authentication → Providers**, enable Email.
Copy the project URL and anon/publishable key.

The backend verifies access tokens against the project's JWKS endpoint:
`https://YOUR_PROJECT_REF.supabase.co/auth/v1/.well-known/jwks.json`

For production, assign the `SUPABASE_JWKS_URL` and `SUPABASE_URL` values in backend environment variables. Do not put the Supabase service-role key in the frontend.

## 2. Start PostgreSQL
From the project root:
```bash
docker compose up -d db
```

## 3. Start Django
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```
API: http://localhost:8000/api/

The development environment uses `DEBUG=True` and a development-only key from
`backend/.env.example`. If `SECRET_KEY` is omitted while `DEBUG=True`, Django
generates a temporary key for that process. Do not use the example key in
production; production requires a configured, non-placeholder key of at least
50 characters and fails at startup if it is missing or weak.

## 4. Start Next.js
In another terminal:
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
Frontend: http://localhost:3000

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_URL` in `frontend/.env.local`.

## Demo workflow
1. Sign up with an email and password. New accounts receive the renter role.
2. Confirm email if email confirmation is enabled in Supabase, then sign in.
3. The frontend syncs the Supabase identity with Django using the access token. Sync requests cannot set or change an account role.
4. Owners create equipment; renters book date ranges.
5. Open an equipment detail page to see the availability calendar.

Promote accounts through trusted Django administrators; never use frontend or Supabase user metadata as an authorization source. Existing owner roles are preserved during auth sync.

## API
- `POST /api/auth/sync/` – create local profile after Supabase signup/login.
- `GET/POST /api/equipment/`
- `GET/PATCH/DELETE /api/equipment/{id}/`
- `GET/POST /api/rentals/`
- `GET/PATCH/DELETE /api/rentals/{id}/`
- `GET /api/analytics/revenue/`
- `GET /api/equipment/{id}/availability/?start=YYYY-MM-DD&end=YYYY-MM-DD`

All API endpoints except health check require a valid Supabase access token:
`Authorization: Bearer <access_token>`

## Booking safety
The API validates that `end_date > start_date`. It checks overlaps inside a transaction while locking the equipment row. Date intervals are inclusive: the selected end date is a booked day, and another rental cannot start on that same date. Revenue counts both start and end dates.

The row lock serializes conflicting booking requests on PostgreSQL. SQLite does not implement row-level `SELECT FOR UPDATE`, so it cannot provide this concurrency guarantee; use PostgreSQL in production and for concurrency tests.

## Tests
```bash
python manage.py test
```
The test suite covers valid booking, invalid dates, overlapping booking and role restrictions. Use PostgreSQL when testing concurrent bookings.

## Deployment checklist
- Create a Render Blueprint from the repository root using `render.yaml`. The web service runs on Render's free plan; this Blueprint does not create a database. The service start command does not apply migrations automatically. Review, back up, and apply migrations only as a separate approved deployment operation.
- In the Supabase SQL Editor, create an isolated schema with `CREATE SCHEMA IF NOT EXISTS farm_rental AUTHORIZATION postgres;`. In Render, set `DATABASE_URL` using the Supabase PostgreSQL Session pooler URL, `DB_SCHEMA=farm_rental`, `SUPABASE_URL`, and `SUPABASE_JWKS_URL`. The isolated schema keeps existing public tables untouched; the legacy import migrations copy compatible equipment, rental, and Supabase user records into it. The rental import requires a `status` column containing only `pending`, `confirmed`, or `cancelled`; it aborts rather than guessing if statuses are missing or unsupported. Inspect the source schema and data before approving those imports.
- Set `CORS_ALLOWED_ORIGINS` to the exact deployed frontend origin, for example `https://farm-equipment-rental.vercel.app`. Add `http://localhost:3000` only if local development is also needed. Render supplies the API hostname automatically; the Blueprint generates `SECRET_KEY`.
- Import the repository into Vercel with `frontend/` as the root directory. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_URL` to the Supabase project and deployed Render API URLs.
- Add the deployed frontend origin to Supabase Auth URL configuration and backend `CORS_ALLOWED_ORIGINS`.
- Enforce HTTPS, configure email verification, backups, logging and rate limiting.
- For production role administration, replace self-selected signup roles with trusted admin-managed roles.
