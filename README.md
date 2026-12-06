# My Electrical Stock Management

Bilingual (English & Tamil) mobile-first workshop management web application for automotive electrical repair shops.

## Storage & Architecture
- **Frontend**: React, Vite, React Router, CSS (dark obsidian & amber-gold theme, `Inter` + `Noto Sans Tamil`)
- **Data Storage**: Browser `LocalStorage` (workshop accounts, customers, vehicles, spare parts, stock history, bills, labour charges, payments — **zero external database or MongoDB required**)
- **Backend (`server/`)**: Lightweight database-free Express server (`/api/health` and optional local `/api/assistant/ask` Ollama helper)

## Quick Start

1. **Install dependencies**:
   ```powershell
   cd server
   npm install
   cd ..\client
   npm install
   ```

2. **Start the Backend** (Terminal 1):
   ```powershell
   cd server
   npm run dev
   ```

3. **Start the Frontend** (Terminal 2):
   ```powershell
   cd client
   npm run dev
   ```
   Open `http://localhost:5173`. Create your workshop account on `/login`, and all workshop records save automatically in browser `LocalStorage`.

## Running Checks
```powershell
# Backend tests
cd server
npm test

# Frontend LocalStorage store tests & production build
cd client
node --test tests/*.test.mjs
npm run build
```

## Deploying as ONE Vercel Multi-Service Project
1. Push the repository to GitHub (`https://github.com/karthikeyan562/Electricals`).
2. Open [vercel.com/new](https://vercel.com/new) and import **`karthikeyan562/Electricals`** (Vercel detects `vercel.json` at the repo root with `frontend` in `client/` and `backend` in `server/`).
3. **No database or `MONGODB_URI` environment variables are required.**
4. Click **Deploy** to get your single public `.vercel.app` URL.
