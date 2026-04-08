# Frontend-Backend Connections

This document explains how the React app prepares data for the backend, how it handles responses, and how it renders the final report.

## Frontend structure

The frontend is effectively a single-page app managed inside `src/App.jsx`.

It does not use `react-router`. Instead, it switches screens through a `page` state variable with these values:

- `landing`
- `input`
- `questions`
- `loading`
- `results`

## Frontend state flow

```mermaid
flowchart TD
    A[LandingPage] --> B[InputPage]
    B -->|setDecision| C[QuestionFlow]
    C -->|setAnswers| D[LoadingPage]
    D -->|fetch POST /analyze| E[Backend]
    E -->|analysis JSON| D
    D -->|setAnalysis + setPage('results')| F[ResultDashboard]
    D -->|setAnalysis(null) on fetch failure| F
    F -->|normalizeAnalysisResult| G[Rendered report]
    G -->|if response missing or fallback| H[generateResult local fallback]
```

## Main frontend responsibilities before the backend call

### 1. Collect the decision prompt

`InputPage` stores the user text and only allows progress when the input has at least 4 non-whitespace characters.

### 2. Infer the decision type

`DECISION_PROFILES` classifies the prompt into one of these categories:

- career
- financial
- relocation
- learning
- business
- general fallback

Each profile defines:

- objectives
- downside options
- time horizons
- regret options
- default alternatives
- action plan title templates

### 3. Build the dynamic questionnaire

`buildQuestions(decision)` creates a 10-question flow with a mix of:

- sliders
- dropdowns

The questions are shaped by the detected decision profile and extracted choice options.

## Answer payload sent to the backend

The frontend serializes answers into this structure:

```json
[
  { "key": "urgency", "value": 8 },
  { "key": "primaryObjective", "value": "Higher income" },
  { "key": "riskTolerance", "value": 6 }
]
```

### Answer keys used by the system

| Key | Type | Meaning |
| --- | --- | --- |
| `urgency` | number | How fast the decision needs action |
| `primaryObjective` | string | Main desired outcome |
| `riskTolerance` | number | Comfort with uncertainty |
| `biggestConcern` | string | Main downside worry |
| `reversibility` | number | How hard the choice is to unwind |
| `resourceReadiness` | number | Available time, money, support |
| `evidenceClarity` | number | How much real evidence exists |
| `stakeholderAlignment` | number | Alignment with people and constraints |
| `timeHorizon` | string | When the decision should start paying off |
| `regretBias` | string | Which regret feels worse later |

## Loading page behavior

`LoadingPage` does two things in parallel:

1. It animates progress phases for the UI.
2. It sends the backend request.

### Loading phases shown to the user

- Parsing decision context
- Running risk models
- Scoring all options
- Generating insights
- Finalizing report

### Actual API call

```js
fetch("http://localhost:5000/analyze", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ query: decision, answers }),
})
```

### Important frontend behavior

- If the request succeeds, `setAnalysis(data)` stores the backend response.
- If the request fails, `setAnalysis(null)` is stored.
- Regardless of success or failure, the UI still navigates to the results screen after the loading timer completes.

## How the frontend handles backend responses

The frontend does not blindly trust the backend response. It normalizes it through `normalizeAnalysisResult(aiResult, decision, answers)`.

### Normalization rules

If `analysis` is missing:

- frontend uses local `generateResult(decision, answers)`

If backend `executiveSummary` contains the text indicating backend fallback:

- frontend ignores the backend fallback object
- frontend uses local `generateResult(decision, answers)`

If backend returns partial data:

- frontend fills missing fields from local fallback data

If backend returns alternate names:

- `roadmap` can be converted into `actionPlan`
- `bestCase` can be normalized into `bestCaseScenario`
- `worstCase` can be normalized into `worstCaseScenario`

## Local frontend intelligence

The frontend has a substantial non-AI scoring engine of its own.

### Key local functions

| Function | Responsibility |
| --- | --- |
| `inferDecisionProfile()` | Detect decision category |
| `extractDecisionOptions()` | Split the decision into option A and option B |
| `scoreDecisionOption()` | Score each option using question answers and trait heuristics |
| `generateResult()` | Build a full report locally |
| `normalizeAnalysisResult()` | Merge backend data with local fallback data |

### What `generateResult()` creates locally

- recommendation text
- selected choice
- confidence score
- reasoning paragraph
- pros and cons
- bar chart data
- pie chart data
- best- and worst-case scenarios
- four-step action plan

## Result rendering contract

`ResultDashboard` renders these sections from the normalized result:

- top recommendation
- confidence meter
- pros
- cons
- reasoning
- best case
- worst case
- bar chart
- pie chart
- action plan

## End-to-end sequence

```mermaid
sequenceDiagram
    participant User
    participant InputPage
    participant QuestionFlow
    participant LoadingPage
    participant Backend
    participant ResultDashboard

    User->>InputPage: Enter decision
    InputPage->>QuestionFlow: setDecision() + setPage('questions')
    User->>QuestionFlow: Answer 10 questions
    QuestionFlow->>LoadingPage: setAnswers() + setPage('loading')
    LoadingPage->>Backend: POST /analyze
    alt request succeeds
        Backend-->>LoadingPage: analysis JSON
        LoadingPage->>LoadingPage: setAnalysis(data)
    else request fails
        LoadingPage->>LoadingPage: setAnalysis(null)
    end
    LoadingPage->>ResultDashboard: setPage('results')
    ResultDashboard->>ResultDashboard: normalizeAnalysisResult()
    alt backend response missing or fallback
        ResultDashboard->>ResultDashboard: generateResult()
    end
    ResultDashboard-->>User: Show charts, scenarios, and action plan
```

## Important architectural implications

- The frontend can operate in a degraded but functional mode even when the backend fails.
- The backend fallback is not the final fallback seen by the user; the frontend has its own stronger fallback path.
- Because the API URL is hardcoded, environment-based deployment is not wired yet.
- Most project logic lives in one large file, `src/App.jsx`, so UI flow, question generation, scoring, and rendering are tightly coupled.
