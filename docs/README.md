# ClarityAI Project Docs

This docs set explains the actual project structure in this workspace, with emphasis on API connections, backend behavior, and frontend-backend data flow.

## Project summary

ClarityAI is a decision-analysis web app with:

- a Vite + React frontend
- a standalone Express backend
- an optional Gemini integration for AI-generated decision analysis
- a frontend-side fallback scoring engine when the backend response is missing, invalid, or explicitly marked as fallback

There is no database, authentication layer, session store, queue, cache, or file storage in the current project.

## Docs map

- [API Connections](./api-connections.md)
- [Backend Functionalities](./backend-functionalities.md)
- [Frontend-Backend Connections](./frontend-backend-connections.md)

## High-level architecture

```mermaid
flowchart LR
    U[User]
    F[React frontend\nsrc/App.jsx]
    B[Express backend\nbackend/index.js]
    G[Google Gemini API\nvia @google/generative-ai]
    L[Frontend local scoring\nnormalizeAnalysisResult + generateResult]
    R[Results dashboard]

    U --> F
    F -->|POST http://localhost:5000/analyze| B
    B -->|If GEMINI_API_KEY exists| G
    G --> B
    B --> F
    F -->|If backend result is valid| R
    F -->|If backend fails, is null, or is marked fallback| L
    L --> R
```

## Key files

| Path | Role |
| --- | --- |
| `src/App.jsx` | Main frontend app, page flow, question engine, loading fetch, local fallback generation, results rendering |
| `src/index.css` | Tailwind directives |
| `backend/index.js` | Express server, `/analyze` route, Gemini prompt construction, backend fallback logic |
| `package.json` | Frontend dependencies and Vite scripts |
| `backend/package.json` | Backend dependencies and start script |
| `vite.config.js` | Minimal Vite config, no proxy configured |

## Current implementation notes

- The frontend hardcodes the backend URL as `http://localhost:5000/analyze`.
- The backend enables `cors()` without origin restrictions.
- The backend expects `process.env.GEMINI_API_KEY`.
- In the current workspace, the observed key name in `backend/.env` is `Gemini_AOI_Key`, which does not match `GEMINI_API_KEY`.
- Because of that mismatch, Gemini may never initialize unless the correct environment variable is supplied elsewhere.
- If the backend cannot return a usable AI result, the frontend still renders a full report from its local scoring engine.

## Runtime shape

1. The user enters a decision prompt in the frontend.
2. The frontend generates a dynamic 10-question flow based on the decision type.
3. The frontend sends the decision text plus answers to the backend.
4. The backend either:
   - calls Gemini and returns structured JSON, or
   - returns backend fallback JSON
5. The frontend normalizes the response and may replace it with its own local fallback result.
6. The results screen renders recommendation, confidence, pros, cons, reasoning, scenarios, charts, and an action plan.

## What is not present right now

- No database writes or reads
- No user accounts or auth tokens
- No REST resource set beyond `POST /analyze`
- No health check endpoint
- No API client abstraction on the frontend
- No frontend routing library such as `react-router`
- No backend serving of the built frontend
