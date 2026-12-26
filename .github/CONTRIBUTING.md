# Contributing to Coaching Fee Manager

Thank you for contributing to **Coaching Fee Manager**. Whether you are fixing a bug, improving documentation, strengthening security, or adding a feature, please follow these guidelines to keep the codebase clean and reliable.

## Prerequisites

- **Node.js** 20+ (CI uses Node 22) and `npm`
- **Python** 3.12+
- A **Supabase** project (optional if running locally in mock mode)
- A **Google Gemini API key** (optional; mock extraction runs when unset)

## Development Workflow

1. **Fork** the repository on GitHub.
2. **Clone** your fork and create a feature branch:
   ```bash
   git checkout -b feat/short-descriptive-name
   ```
   Use clear prefixes: `feat/`, `fix/`, `docs/`, `refactor/`, `test/`, or `chore/`.
3. **Install dependencies**:
   - Frontend: `cd frontend && npm ci`
   - Backend: `cd backend && python -m venv .venv` then activate and run `pip install -r requirements.txt`
4. **Configure environment files** from `.env.example` without committing real secrets.
5. **Make focused, modular changes** matching existing architecture:
   - Keep frontend API calls inside `frontend/src/services/`, state in `context/`, and reusable UI in `components/`.
   - Keep FastAPI business logic inside `backend/app/services/` rather than routers or `main.py`.
   - Create additive SQL migration files in `supabase/migrations/` rather than editing historical migrations.

## Verification Checklist Before Opening a PR

Run these checks locally:

```bash
# Frontend lint and production build
cd frontend
npm run lint
npm run build

# Backend test suite (offline mock mode)
cd ../backend
APP_ENV=staging USE_MOCK_DATA=true SUPABASE_JWT_SECRET=local-test-secret-minimum-32-chars python -m unittest discover -s tests -v
```

## Security Guidelines

- Never commit `.env`, `.env.local`, API keys, JWT secrets, or Supabase service-role keys.
- Never place private keys in `VITE_*` frontend variables.
- Always scope backend database queries and Supabase Storage paths by the authenticated teacher's `owner_id`.
- Report suspected security vulnerabilities privately rather than opening a public issue containing exploit details.

## Submitting a Pull Request

- Keep PRs concise and focused on a single concern.
- Fill out the pull request template clearly, including verification output.
- Include screenshots for UI or layout changes (both desktop and mobile where relevant).
