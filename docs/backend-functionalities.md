# Backend Functionalities

This document explains what the backend does today, how the `/analyze` endpoint behaves, and how fallback behavior works.

## Backend stack

- Node.js runtime
- Express 5
- `cors`
- `dotenv`
- `@google/generative-ai`

## Backend responsibilities

The backend has one job: accept a decision-analysis request and return a structured JSON report.

That job is broken into these functions:

1. Load environment variables.
2. Start an Express app with JSON parsing and CORS enabled.
3. Accept `POST /analyze`.
4. Validate the incoming `query`.
5. Decide whether Gemini is available.
6. If Gemini is available, generate a prompt and call the model.
7. Parse or recover the model output into JSON.
8. If Gemini is unavailable or errors, return fallback analysis JSON.

## Backend control flow

```mermaid
flowchart TD
    A[POST /analyze] --> B{query provided?}
    B -- No --> C[Return 400 JSON error]
    B -- Yes --> D{Gemini client initialized?}
    D -- No --> E[buildFallbackAnalysis(query, answers)]
    D -- Yes --> F[Build prompt from query + answers]
    F --> G[Gemini generateContent]
    G --> H[extractJson from raw text]
    H --> I{JSON.parse succeeds?}
    I -- Yes --> J[Return parsed JSON]
    I -- No --> K[Return fallback object with raw text as reasoning]
    G -. throws .-> L[Catch error]
    L --> E
```

## Startup behavior

### Middleware

- `app.use(cors())`
- `app.use(express.json())`

### Runtime configuration

| Config | Source | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | `process.env.PORT` | `5000` | Backend listen port |
| `GEMINI_API_KEY` | `process.env.GEMINI_API_KEY` | none | Enables Gemini client creation |
| `MODEL_NAME` | hardcoded | `gemini-1.5-flash` | Gemini model selection |

### Important config note

The code expects:

```env
GEMINI_API_KEY=...
```

In the current workspace, the observed key name in `backend/.env` is:

```env
Gemini_AOI_Key=...
```

That name mismatch means the backend will likely behave as if Gemini is unavailable unless the correct env var is injected some other way.

## Route reference

## `POST /analyze`

### Input

```json
{
  "query": "Should I switch jobs or stay in my current role?",
  "answers": [
    { "key": "urgency", "value": 7 },
    { "key": "riskTolerance", "value": 6 }
  ]
}
```

### Validation

- `query` must exist and contain non-whitespace text.
- `answers` defaults to `[]` when omitted.

### Validation failure response

```json
{
  "error": "Query is required"
}
```

Status code:

- `400`

## Helper functions

### `extractComparison(query)`

Purpose:

- clean the incoming decision text
- split it into two options when the query contains `vs`, `versus`, or `or`
- return default options when the query is not easily splittable

Returned shape:

```json
{
  "optionA": "move forward now",
  "optionB": "wait and gather more evidence"
}
```

### `buildFallbackAnalysis(query, answers)`

Purpose:

- provide a guaranteed response when Gemini is not configured or fails
- generate recommendation text, confidence, pros, cons, charts, scenarios, and action plan
- reuse selected answer values such as urgency, risk tolerance, readiness, evidence clarity, and stakeholder alignment

Important note:

- this is the backend fallback
- the frontend may still discard this fallback and replace it with its own local `generateResult()` output

### `extractJson(text)`

Purpose:

- strip Markdown code fences from model output before parsing

Why it matters:

- Gemini may return JSON inside fenced blocks even when instructed not to

## Gemini prompt behavior

The backend prompt instructs Gemini to:

- classify the decision into domains such as career, business, financial, learning, relocation, or personal
- focus on tradeoffs, risk, reversibility, and second-order effects
- avoid generic advice
- return strict JSON only
- produce recommendation, choice, summary, reasoning, pros, cons, confidence, charts, scenarios, and action plan

## Response contract returned by the backend

| Field | Type | Meaning |
| --- | --- | --- |
| `recommendation` | string | Comparison string ending with the chosen option |
| `recommendedChoice` | string | Chosen option only |
| `executiveSummary` | string | Summary paragraph from Gemini or backend fallback |
| `reasoning` | string | Main explanation |
| `pros` | string[] | Positive tradeoffs |
| `cons` | string[] | Negative tradeoffs |
| `confidence` | number | Integer confidence score |
| `barData` | object[] | Bar chart data |
| `pieData` | object[] | Pie chart data totaling 100 |
| `bestCaseScenario` | object | Best-case scenario |
| `worstCaseScenario` | object | Worst-case scenario |
| `actionPlan` | object[] | Four-step action plan |

## Failure and resilience behavior

### When Gemini is not configured

- Backend skips the SDK call entirely.
- Backend returns `buildFallbackAnalysis(...)`.

### When Gemini throws an error

- Error is logged to the console.
- Backend returns `buildFallbackAnalysis(...)`.

### When Gemini returns non-JSON text

- Backend keeps the fallback object structure.
- Backend replaces `reasoning` with the raw model text.
- This prevents the frontend from crashing due to missing fields.

## Current backend limitations

- Only one route exists: `POST /analyze`
- No auth or authorization
- No rate limiting
- No request schema validation library
- No logging layer beyond `console.error`
- No tests
- No health check
- No persistence
- No caching
- No static file hosting for the frontend build
