# Nexus Terminal - Backend Implementation Roadmap

This document serves as the master plan for converting Nexus Terminal from a frontend-only demo to a functional trading application.

## ⚠️ Architecture Overview
- **Frontend:** React + Tailwind (Current `src` folder)
- **Backend:** Node.js + Express (To be created in `server/`)
- **Library:** CCXT (For multi-exchange connection)
- **Database:** MongoDB (For user data/API keys) or LowDB (for local testing)

---

## 📅 Phase 1: Server Skeleton & Connectivity
**Trigger Prompt:** "Implement Phase 1 from BACKEND_ROADMAP.md"

**Tasks:**
1. Create a `server/` directory.
2. Initialize `package.json` with dependencies: `express`, `cors`, `dotenv`, `ccxt`, `nodemon`.
3. Create `server/index.js` (Entry point).
4. Create `server/config/exchanges.js` to initialize CCXT.
5. Create a test endpoint `GET /api/status` that returns the server latency.
6. Create a test endpoint `GET /api/market/btc` that fetches the real price of BTC from Binance via CCXT (no API keys required for public data).

---

## 📅 Phase 2: Secure API Key Management
**Trigger Prompt:** "Implement Phase 2 from BACKEND_ROADMAP.md"

**Tasks:**
1. **Security First:** Create an encryption helper using `crypto` (AES-256) to encrypt user API Keys before saving them. **Never save raw keys.**
2. Set up a simple local database (LowDB or SQLite) to store:
   - User ID
   - Encrypted API Key
   - Encrypted Secret Key
3. Create API Endpoint: `POST /api/keys` to save user credentials securely.
4. Update React Frontend: Create a simple "Settings" modal to input API Keys.

---

## 📅 Phase 3: Real-Time Balance & Portfolio
**Trigger Prompt:** "Implement Phase 3 from BACKEND_ROADMAP.md"

**Tasks:**
1. Create API Endpoint: `GET /api/balance`.
2. Backend Logic:
   - Decrypt user keys.
   - Instantiate CCXT with keys.
   - Call `exchange.fetchBalance()`.
   - Filter out zero balances.
3. Update `WalletView.tsx` in React to fetch from this endpoint instead of using mock data.

---

## 📅 Phase 4: Trade Execution (Spot)
**Trigger Prompt:** "Implement Phase 4 from BACKEND_ROADMAP.md"

**Tasks:**
1. Create API Endpoint: `POST /api/order`.
   - Body: `{ symbol, side (buy/sell), type (limit/market), amount, price }`
2. Backend Logic:
   - Validate inputs.
   - Call `exchange.createOrder(...)`.
   - Handle errors (Insufficient funds, Minimum order size).
3. Update `SpotTrading.tsx` "Buy/Sell" buttons to call this API.

---

## 📅 Phase 5: Trade Execution (Futures)
**Trigger Prompt:** "Implement Phase 5 from BACKEND_ROADMAP.md"

**Tasks:**
1. Enable Futures in CCXT (`options: { defaultType: 'future' }`).
2. Create API Endpoint: `POST /api/futures/order`.
3. Create API Endpoint: `POST /api/futures/leverage` to set leverage.
4. Update `FuturesTrading.tsx` to use these endpoints.

---

## 🚀 How to Run
1. **Frontend:** `npm start` (Runs on localhost:3000)
2. **Backend:** `cd server && npm run dev` (Runs on localhost:5000)
