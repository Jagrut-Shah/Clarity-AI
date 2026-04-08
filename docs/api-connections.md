# API Connections

This file lists the runtime connections used by the current project, including browser-to-backend, backend-to-AI, and other external network dependencies.

## Connection inventory

| Source | Destination | Method / Type | Purpose | Notes |
| --- | --- | --- | --- | --- |
| Browser frontend | `http://localhost:5000/analyze` | `POST` JSON | Submit decision text and structured answers for analysis | Hardcoded in `src/App.jsx`; no env-based API base URL |
| Express backend | Google Gemini API | SDK call through `@google/generative-ai` | Generate structured AI decision output | Only used when `GEMINI_API_KEY` is available |
| Browser frontend | Google Fonts | CSS font request | Load `DM Sans` font family | Triggered by inline `@import` in `src/App.jsx` |

## Internal connection view

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Backend
    participant Gemini

    User->>Frontend: Enter decision and answer questions
    Frontend->>Backend: POST /analyze { query, answers }
    alt Gemini configured
        Backend->>Gemini: generateContent(prompt)
        Gemini-->>Backend: text response
        Backend-->>Frontend: JSON analysis
    else Gemini missing or request fails
        Backend-->>Frontend: fallback JSON
    end
    alt Response unusable or explicitly fallback
        Frontend->>Frontend: normalizeAnalysisResult() -> generateResult()
    else Response usable
        Frontend->>Frontend: normalizeAnalysisResult()
    end
    Frontend-->>User: Render result dashboard
```

## Frontend to backend API

### Endpoint used

- `POST http://localhost:5000/analyze`

### Request body

```json
{
  "query": "Should I take a new job offer or stay where I am?",
  "answers": [
    { "key": "urgency", "value": 8 },
    { "key": "primaryObjective", "value": "Higher income" }
  ]
}
```

### Response shape expected by the frontend

```json
{
  "recommendation": "Option A vs Option B -> Choose Option X",
  "recommendedChoice": "Option X",
  "confidence": 0,
  "reasoning": "Explanation",
  "pros": ["..."],
  "cons": ["..."],
  "barData": [{ "name": "Option A", "Score": 0 }],
  "pieData": [{ "name": "Execution risk", "value": 0 }],
  "actionPlan": [{ "step": 1, "title": "Title", "desc": "Description" }],
  "bestCaseScenario": { "title": "Title", "summary": "Summary" },
  "worstCaseScenario": { "title": "Title", "summary": "Summary" }
}
```

The frontend also tolerates partial responses and alternate field names such as `roadmap`, `bestCase`, and `worstCase`, then fills missing fields from local fallback logic.

## Backend to Gemini API

### Trigger condition

- Backend creates the Gemini client only when `process.env.GEMINI_API_KEY` is present.

### Model used

- `gemini-1.5-flash`

### What is sent

The backend builds a prompt containing:

- the raw user decision
- the structured `answers` array
- instructions to classify the decision type
- formatting rules for a strict JSON response
- content rules for confidence, scenarios, charts, and action plan

### What comes back

- raw text from Gemini
- backend strips Markdown code fences if present
- backend tries to `JSON.parse()` the result
- if parsing fails, backend falls back to a local object and inserts the raw text into `reasoning`

## Connection constraints and implications

- There is no Vite dev proxy configured in `vite.config.js`.
- The frontend is tightly coupled to `localhost:5000`.
- CORS is fully open because the backend uses `cors()` with default settings.
- There is no retry, timeout control, rate limiting, or circuit breaker around the Gemini request.
- There is no persistence layer, so every analysis request is stateless.

## Connections that do not exist

These are useful to call out because they affect how the project should be understood:

- No database connection
- No Redis or cache connection
- No analytics API connection
- No auth provider connection
- No payment API connection
- No websocket or realtime channel
- No backend call from the frontend other than `/analyze`
