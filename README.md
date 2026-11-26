# MilkGuard — Milk Quality & Safety Management System

A GitHub-ready starter implementation for managing milk suppliers, milk lots, collection history, quality checks, automatic failed-lot holds, tanker safety calculations, and role-based access.

## Stack
- Frontend: React + Vite
- Backend: Python + FastAPI
- Database: SQLite (created automatically)
- Authentication: JWT bearer tokens with `collector` and `qualityOfficer` roles

## Run locally

### 1. Start backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API docs: http://127.0.0.1:8000/docs

### 2. Start frontend (new terminal)
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL shown in the terminal (normally http://localhost:5173).

## Demo login accounts
The backend seeds two development accounts on first run:
- Collector: `collector` / `MilkGuard123!`
- Quality officer: `quality` / `MilkGuard123!`

Change `SECRET_KEY` and demo passwords before deployment. Demo credentials are for local development only.

## Main workflows
1. Sign in as a collector and register a supplier.
2. Create a milk lot with supplier, volume and collection details.
3. Sign in as a quality officer and submit test results.
4. A lot is automatically placed on `HOLD` when any configured quality threshold fails.
5. Review collection history and use the tanker capacity/safety calculator.

## Quality thresholds in this starter
- Fat: minimum 3.0%
- SNF: minimum 8.0%
- Temperature: maximum 8°C
- Adulterant indicator: must be `false`

These are example application thresholds, not a substitute for applicable regulatory, laboratory, or organization-specific standards. Configure them for your actual operating requirements.

## Tanker calculator
The API checks that loaded volume is positive and does not exceed the entered safe capacity. It reports remaining capacity and utilization. This is a simple capacity validation, not a roadworthiness, weight-distribution, or legal transport certification.

## Notes
- This is an independent starter project, not an export of any existing hosted app.
- SQLite is suitable for local development. Use PostgreSQL and managed secrets for production.
- Add HTTPS, rate limiting, audit/backup policies, stronger password policy, and deployment-specific CORS settings before production.
