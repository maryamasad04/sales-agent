# SALES AGENT

**SALES AGENT** is a standalone, high-performance sales management and dynamic commission calculation platform. It is architected for transparency, precision, and enterprise-grade scalability.

---

## 1. Project Overview & Architecture

The project is structured as a TypeScript monorepo with clean separation between the frontend interface and backend service layer:

```text
sales-agent/
├── backend/                  # Node.js + Express + Prisma REST API
│   ├── prisma/
│   │   └── schema.prisma     # PostgreSQL Prisma schema
│   ├── src/
│   │   ├── config/           # Environment and app configuration (Zod validated)
│   │   ├── controllers/      # Route controllers (Health Check)
│   │   ├── routes/           # REST endpoints (/api/health, /health)
│   │   ├── app.ts            # Express application setup & middleware
│   │   └── server.ts         # Server bootstrap entrypoint
│   ├── tests/                # Automated API integration tests (Vitest + Supertest)
│   ├── .env.example          # Backend environment configuration template
│   ├── package.json
│   ├── tsconfig.json
│   └── vitest.config.ts
├── frontend/                 # React + TypeScript client (Vite)
│   ├── src/
│   │   ├── App.tsx           # SALES AGENT application shell
│   │   ├── App.css           # Modern dark-theme & glassmorphic styling
│   │   ├── index.css         # Global design tokens and reset
│   │   ├── main.tsx          # Client React DOM entrypoint
│   │   └── setupTests.ts     # Vitest DOM test setup
│   ├── index.html            # HTML shell with typography & SEO metadata
│   ├── .env.example          # Frontend environment configuration template
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── .env.example              # Root environment template
├── .gitignore                # Excludes secrets, node_modules, and builds
├── package.json              # Monorepo workspaces & centralized scripts
└── README.md
```

---

## 2. Prerequisites

- **Node.js**: `v20.x` or higher
- **npm**: `v10.x` or higher
- **PostgreSQL**: `v15.x` or higher (configured for later database migrations)

---

## 3. Installation

From the project root, install all workspace dependencies:

```bash
npm install
```

This installs dependencies across the root, `backend`, and `frontend` packages via npm workspaces.

---

## 4. Environment Configuration

1. Copy `.env.example` to `.env` in the project root:
   ```bash
   cp .env.example .env
   ```

2. Also create `.env` in `backend/`:
   ```bash
   cp backend/.env.example backend/.env
   ```

3. Configure your local parameters as needed:
   - `PORT`: HTTP port for Express backend (default: `5000`)
   - `NODE_ENV`: Runtime environment (`development`, `test`, `production`)
   - `CORS_ORIGIN`: Allowed origins for CORS (default: `http://localhost:5173`)
   - `DATABASE_URL`: PostgreSQL connection string (e.g. `postgresql://postgres:postgres@localhost:5432/sales_agent?schema=public`)
   - `VITE_API_BASE_URL`: API prefix for frontend queries (default: `http://localhost:5000/api`)

> [!NOTE]
> `.env` files and secrets are excluded from version control via `.gitignore`. Never commit credentials.

---

## 5. Database Setup (Prisma & PostgreSQL)

The backend uses **Prisma ORM** targeting **PostgreSQL**.

- **Validate the schema**:
  ```bash
  npm run prisma:validate
  ```

- **Generate the Prisma Client**:
  ```bash
  npm run prisma:generate
  ```

- **Apply database migrations (when database server is active)**:
  ```bash
  npx prisma migrate dev --schema=backend/prisma/schema.prisma --name init
  ```

---

## 6. Development Workflow

### Run Backend Development Server
Starts the Express API with `tsx` auto-reloading on port 5000:
```bash
npm run dev:backend
```

### Run Frontend Development Server
Starts the Vite dev server with Hot Module Replacement (HMR) on port 5173:
```bash
npm run dev:frontend
```

---

## 7. Automated Testing

The project uses **Vitest** for unit and integration testing across both frontend and backend.

- **Run all automated tests**:
  ```bash
  npm test
  ```

- **Run backend API tests only**:
  ```bash
  npm run test:backend
  ```

- **Run frontend component tests only**:
  ```bash
  npm run test:frontend
  ```

---

## 8. Production Build

To compile TypeScript and bundle assets for production:

```bash
npm run build
```

Or individually:
```bash
npm run build:backend     # Compiles backend TypeScript to backend/dist/
npm run build:frontend    # Bundles React application with Vite to frontend/dist/
```

To run the compiled backend production build:
```bash
cd backend
npm start
```

---

## 9. Health Check Verification

The backend exposes an operational health endpoint:

- **Endpoint**: `GET http://localhost:5000/health` or `GET http://localhost:5000/api/health`
- **Sample 200 OK Response**:
  ```json
  {
    "status": "ok",
    "app": "SALES AGENT",
    "version": "1.0.0",
    "timestamp": "2026-10-28T06:02:08.246Z",
    "uptime": 7.85
  }
  ```
