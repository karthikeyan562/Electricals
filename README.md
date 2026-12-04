# My Electrical Stock Management

Bilingual (English & Tamil) mobile-first workshop management web application for automotive electrical repair shops.

## Tech Stack
- **Frontend**: React, Vite, React Router, CSS (mobile-first responsive design, `Inter` + `Noto Sans Tamil`)
- **Backend**: Node.js, Express, Mongoose, JWT (`bcryptjs` + `jsonwebtoken`)
- **Database**: MongoDB
- **AI & Voice**: Web Speech API (with manual fallback) + optional local Ollama integration

## Project Structure
- `client/` — Mobile-first React + Vite frontend
- `server/` — Express REST API (`config/`, `controllers/`, `middleware/`, `models/`, `routes/`, `services/`, `tests/`)

## Prerequisites
1. **Node.js** (v18+ recommended)
2. **MongoDB** running locally (`mongodb://127.0.0.1:27017/sk_electrical_stock`) or a MongoDB Atlas connection string
3. *(Optional)* **Ollama** running locally on `http://127.0.0.1:11434` (`ollama pull llama3.2`) for natural-language AI formatting. If Ollama is not running, the assistant still responds using verified MongoDB data.

## Quick Start

1. **Install dependencies** (if not already installed):
   ```powershell
   cd server
   npm install
   cd ..\client
   npm install
   ```

2. **Environment files**:
   `server\.env` and `client\.env` are pre-configured for local development. Update `server\.env` (`JWT_SECRET`, `MONGODB_URI`, `OLLAMA_MODEL`) before deploying to production.

3. **Start the Backend API** (Terminal 1):
   ```powershell
   cd server
   npm run dev
   ```

4. **Start the Frontend** (Terminal 2):
   ```powershell
   cd client
   npm run dev
   ```
   Open `http://localhost:5173` (Vite proxies `/api` requests automatically to `http://127.0.0.1:5000`, so `localhost`, `127.0.0.1`, and LAN mobile testing on the same Wi-Fi all work without CORS errors).

## Running Checks
```powershell
# Backend unit tests
cd server
npm test

# Frontend production build
cd client
npm run build
```

