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

The rental overlap exclusion constraint uses PostgreSQL's `btree_gist` extension. Enable it once before migrations:
```bash
docker compose exec db psql -U farm_user -d farm_rental -c "CREATE EXTENSION IF NOT EXISTS btree_gist;"
```

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py makemigrations accounts equipment rentals
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```
API: http://localhost:8000/api/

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
1. Sign up with an email and password, selecting Owner or Renter.
2. Confirm email if email confirmation is enabled in Supabase.
3. Sign in. The frontend syncs the Supabase identity with Django using the access token.
4. Owners create equipment; renters book date ranges.
5. Open an equipment detail page to see the availability calendar.

The first role selected during `/api/auth/sync/` is stored in Django. Subsequent sync requests do not overwrite it. For a real production system, role assignment should be performed by a trusted admin or Supabase server-side workflow rather than relying on self-selection.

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
The API validates that `end_date > start_date`. It also checks overlaps inside a transaction while locking the equipment row. PostgreSQL has an additional exclusion constraint for active rentals, providing a final concurrency-safe guarantee. Date intervals are inclusive: the selected end date is a booked day, and another rental cannot start on that same date. Revenue counts both start and end dates.

## Tests
```bash
python manage.py test
```
The test suite covers valid booking, invalid dates, overlapping booking and role restrictions. Use a PostgreSQL database for testing the exclusion constraint.

## Deployment checklist
- Deploy Django and PostgreSQL (Render, Railway, or equivalent).
- Set `DEBUG=False`, a strong `SECRET_KEY`, `ALLOWED_HOSTS`, database URL, and Supabase JWKS URL.
- Run migrations during deployment.
- Deploy `frontend/` to Vercel and set the three `NEXT_PUBLIC_*` variables.
- Add the deployed frontend domain to Supabase Auth URL configuration and CORS allowed origins.
- Enforce HTTPS, configure email verification, backups, logging and rate limiting.
- For production role administration, replace self-selected signup roles with trusted admin-managed roles.
