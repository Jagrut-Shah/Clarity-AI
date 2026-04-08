import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenerativeAI } from "@google/generative-ai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
app.use(cors());
app.use(express.json());

function buildModelCandidates(...values) {
  return values
    .map((value) => value?.trim())
    .filter(Boolean)
    .filter((value, index, array) => array.indexOf(value) === index);
}

const QUESTION_MODEL_CANDIDATES = buildModelCandidates(
  process.env.GEMINI_QUESTION_MODEL,
  process.env.GEMINI_MODEL_NAME,
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.0-flash"
);
const ANALYSIS_MODEL_CANDIDATES = buildModelCandidates(
  process.env.GEMINI_ANALYSIS_MODEL,
  process.env.GEMINI_MODEL_NAME,
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
  "gemini-2.5-flash"
);
const PORT = Number(process.env.PORT || 5000);
const MAX_DYNAMIC_QUESTIONS = 7;
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

console.log("Gemini key exists:", Boolean(GEMINI_API_KEY));
console.log("Gemini question models:", QUESTION_MODEL_CANDIDATES.join(", "));
console.log("Gemini analysis models:", ANALYSIS_MODEL_CANDIDATES.join(", "));

function getModel(modelName) {
  if (!genAI) {
    return null;
  }

  return genAI.getGenerativeModel({ model: modelName });
}

function isModelNotFoundError(error) {
  const message = String(error?.message || "");
  return error?.status === 404 || /not found/i.test(message);
}

function isRetryableModelError(error) {
  const message = String(error?.message || "");
  return [429, 500, 502, 503, 504].includes(error?.status) || /(high demand|unavailable|try again later|timeout|overloaded)/i.test(message);
}

function extractRetryDelaySeconds(message) {
  const secondsMatch = message.match(/Please retry in\s+([\d.]+)s/i);
  if (secondsMatch) {
    return Math.max(1, Math.ceil(Number(secondsMatch[1])));
  }

  const retryInfoMatch = message.match(/"retryDelay":"(\d+)s"/i);
  if (retryInfoMatch) {
    return Math.max(1, Number(retryInfoMatch[1]));
  }

  return null;
}

function normalizeGeminiError(error, modelCandidates = []) {
  const message = String(error?.message || "Unexpected Gemini error");
  const retryDelaySeconds = extractRetryDelaySeconds(message);

  if (/reported as leaked/i.test(message)) {
    return {
      status: 401,
      message: "Your Gemini API key has been disabled by Google. Replace GEMINI_API_KEY in backend/.env with a new key from Google AI Studio.",
    };
  }

  if (isModelNotFoundError(error)) {
    return {
      status: 503,
      message: `None of the configured Gemini models are available. Tried: ${modelCandidates.join(", ")}.`,
    };
  }

  if (error?.status === 429 || /quota exceeded|too many requests|billing details|rate limit/i.test(message)) {
    const retryHint = retryDelaySeconds ? ` Try again in about ${retryDelaySeconds} seconds.` : " Try again later or increase your Gemini API quota.";
    return {
      status: 429,
      message: `Your Gemini API quota is currently exhausted for this project.${retryHint}`,
    };
  }

  if (error?.status === 503 || /high demand|service unavailable|overloaded|temporarily unavailable/i.test(message)) {
    const retryHint = retryDelaySeconds ? ` Try again in about ${retryDelaySeconds} seconds.` : " Please retry shortly.";
    return {
      status: 503,
      message: `Gemini is currently under high demand, so the live AI interview is temporarily unavailable.${retryHint}`,
    };
  }

  return {
    status: error?.status || 500,
    message,
  };
}

async function generateContentWithAvailableModel(prompt, modelCandidates) {
  let lastError = null;

  for (const modelName of modelCandidates) {
    try {
      const model = getModel(modelName);
      const result = await model.generateContent(prompt);

      return {
        modelName,
        result,
      };
    } catch (error) {
      lastError = error;

      if (!isModelNotFoundError(error) && !isRetryableModelError(error)) {
        throw error;
      }

      console.warn(`Model ${modelName} was unavailable, trying the next candidate.`);
    }
  }

  throw lastError ?? new Error("No Gemini model candidates were configured.");
}

function extractComparison(query) {
  const cleaned = query
    .replace(/\s+/g, " ")
    .replace(/\?+$/g, "")
    .replace(/^(should i|do i|is it better to|whether i should)\s+/i, "")
    .replace(/^(i(?:'m| am)\s+)?(?:trying\s+)?to\s+decide\s+whether\s+to\s+/i, "")
    .trim();

  const parts = cleaned
    .split(/\s+(?:vs\.?|versus|or)\s+/i)
    .map((part) => part.replace(/^[\s"'`]+|[\s"'`.,!?;:]+$/g, "").trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return {
      optionA: parts[0],
      optionB: parts.slice(1).join(" or "),
    };
  }

  return {
    optionA: "move forward now",
    optionB: "wait and gather more evidence",
  };
}

function extractJson(text) {
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  return fencedMatch ? fencedMatch[1] : text;
}

function normalizeAnswerValue(value) {
  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (value == null) {
    return "";
  }

  return String(value).trim();
}

function serializeInterview(answers = []) {
  if (!answers.length) {
    return "No answers yet.";
  }

  return answers
    .map((answer, index) => {
      const question = answer.question || answer.prompt || `Question ${index + 1}`;
      const value = normalizeAnswerValue(answer.displayValue ?? answer.value) || "No answer provided";
      return `${index + 1}. Q: ${question}\n   A: ${value}`;
    })
    .join("\n");
}

function buildFallbackAnalysis(query, answers = []) {
  const transcript = serializeInterview(answers);
  const { optionA, optionB } = extractComparison(query);
  const chosenOption = answers.length >= 4 ? optionA : optionB;
  const summary = answers.length
    ? `ClarityAI used a resilient fallback because the AI model was unavailable. It still considered ${answers.length} dynamic interview answers while shaping this recommendation.`
    : "ClarityAI used a resilient fallback because the AI model was unavailable.";

  return {
    recommendation: `${optionA} vs ${optionB} -> Choose ${chosenOption}`,
    recommendedChoice: chosenOption,
    executiveSummary: summary,
    reasoning: `For "${query}", the safest practical move is to compare the upside of ${chosenOption} against the downside of moving too fast. Interview context considered: ${transcript}`,
    pros: [
      "Keeps the decision grounded in the interview context you already shared",
      "Focuses on practical evidence instead of abstract optimism",
      "Leaves room to adapt if new information appears",
    ],
    cons: [
      "Fallback logic is less personalized than a live Gemini analysis",
      "It cannot infer nuance as well as the full interview model",
      "Some tradeoffs may need a human check before you commit fully",
    ],
    confidence: 68,
    barData: [
      { name: "Upside", Score: 66 },
      { name: "Risk", Score: 44 },
      { name: "Flexibility", Score: 78 },
    ],
    pieData: [
      { name: "Execution risk", value: 35 },
      { name: "Financial/Practical", value: 30 },
      { name: "Regret risk", value: 35 },
    ],
    bestCaseScenario: {
      title: `Best case if you choose ${chosenOption}`,
      summary: "The path starts producing visible progress quickly, and the main risks stay manageable because you review the evidence early.",
    },
    worstCaseScenario: {
      title: `Worst case if you choose ${chosenOption}`,
      summary: "The commitment is heavier than expected, so you need checkpoints and a clear fallback instead of pushing forward on hope alone.",
    },
    actionPlan: [
      {
        step: 1,
        title: "Summarize the real goal",
        desc: "Write the one outcome this decision must deliver so you can judge both paths against the same standard.",
      },
      {
        step: 2,
        title: "Name the main risk",
        desc: "Clarify the downside that would make this choice feel wrong so you can watch for it early.",
      },
      {
        step: 3,
        title: "Gather one proof point",
        desc: "Talk to someone, run a small test, or verify one number that can reduce uncertainty quickly.",
      },
      {
        step: 4,
        title: "Commit with a review date",
        desc: "Take the next practical step and set a checkpoint to continue, revise, or stop based on evidence.",
      },
    ],
  };
}

function buildInterviewPrompt(query) {
  return `
You are ClarityAI's adaptive interview engine.

USER DECISION:
${query}

Your task:
- Generate the full interview in one response.
- Create exactly ${MAX_DYNAMIC_QUESTIONS} questions that are fully tailored to this decision.
- The sequence should feel coherent, with each question revealing something new that helps a final recommendation.
- Do not use a canned assessment or generic template.
- Cover the most decision-relevant areas such as goal, constraints, time, risk, evidence, motivation, reversibility, tradeoffs, prior experience, support, or deal-breakers when relevant.
- Keep the wording natural and specific to the user's actual decision.
- Spread response types across the interview when useful.

Question rules:
- Each question should be easy to answer in one step.
- Use one of these response types only:
  1. "single_choice" with 3 to 6 specific options
  2. "scale" with a numeric range and meaningful endpoint labels
  3. "short_text" for a concise free-form answer
- The question should not exceed 160 characters.
- helperText should not exceed 120 characters.
- whyThisMatters should briefly explain what the question clarifies.

Return strict JSON only in this shape:
{
  "maxQuestions": ${MAX_DYNAMIC_QUESTIONS},
  "questions": [
    {
      "id": "q_1",
      "questionNumber": 1,
      "question": "",
      "responseType": "single_choice",
      "helperText": "",
      "options": [],
      "scale": {
        "min": 1,
        "max": 5,
        "minLabel": "",
        "maxLabel": ""
      },
      "placeholder": "",
      "whyThisMatters": ""
    }
  ]
}

Requirements by response type:
- single_choice: include "options" and leave "scale" null
- scale: include "scale" and leave "options" empty
- short_text: include "placeholder", leave "options" empty and "scale" null

Output JSON only.
`;
}

function normalizeQuestionPayload(payload, questionNumber) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Question payload was not an object");
  }

  const responseType = ["single_choice", "scale", "short_text"].includes(payload.responseType)
    ? payload.responseType
    : "short_text";
  const question = typeof payload.question === "string" ? payload.question.trim() : "";

  if (!question) {
    throw new Error("Question text missing");
  }

  const baseQuestion = {
    id: typeof payload.id === "string" && payload.id.trim() ? payload.id.trim() : `q_${questionNumber}`,
    questionNumber,
    maxQuestions: MAX_DYNAMIC_QUESTIONS,
    question,
    responseType,
    helperText: typeof payload.helperText === "string" ? payload.helperText.trim() : "",
    placeholder: typeof payload.placeholder === "string" ? payload.placeholder.trim() : "",
    whyThisMatters: typeof payload.whyThisMatters === "string" ? payload.whyThisMatters.trim() : "",
  };

  if (responseType === "single_choice") {
    const options = Array.isArray(payload.options)
      ? payload.options.map((option) => String(option).trim()).filter(Boolean).slice(0, 6)
      : [];

    if (options.length < 2) {
      return {
        ...baseQuestion,
        responseType: "short_text",
        options: [],
        scale: null,
      };
    }

    return {
      ...baseQuestion,
      options,
      scale: null,
    };
  }

  if (responseType === "scale") {
    const min = Number(payload?.scale?.min);
    const max = Number(payload?.scale?.max);

    return {
      ...baseQuestion,
      options: [],
      scale: {
        min: Number.isFinite(min) ? min : 1,
        max: Number.isFinite(max) && max > min ? max : 10,
        minLabel: typeof payload?.scale?.minLabel === "string" ? payload.scale.minLabel.trim() : "Low",
        maxLabel: typeof payload?.scale?.maxLabel === "string" ? payload.scale.maxLabel.trim() : "High",
      },
    };
  }

  return {
    ...baseQuestion,
    options: [],
    scale: null,
  };
}

async function generateDynamicQuestion(query, answers = []) {
  if (!genAI) {
    const error = new Error("Dynamic question generation requires Gemini to be configured.");
    error.status = 503;
    throw error;
  }

  const { result } = await generateContentWithAvailableModel(buildInterviewPrompt(query), QUESTION_MODEL_CANDIDATES);
  const text = extractJson(result.response.text());
  const parsed = JSON.parse(text);

  const questions = Array.isArray(parsed?.questions)
    ? parsed.questions.slice(0, MAX_DYNAMIC_QUESTIONS).map((question, index) => normalizeQuestionPayload(question, index + 1))
    : [];

  if (questions.length !== MAX_DYNAMIC_QUESTIONS) {
    throw new Error(`Gemini returned ${questions.length} interview questions instead of ${MAX_DYNAMIC_QUESTIONS}.`);
  }

  return {
    maxQuestions: MAX_DYNAMIC_QUESTIONS,
    questions,
  };
}

function buildAnalysisPrompt(query, answers = []) {
  return `
You are an expert decision strategist.

USER DECISION:
${query}

DYNAMIC INTERVIEW TRANSCRIPT:
${serializeInterview(answers)}

Your job:
1. Infer the real decision options even if the user did not phrase them perfectly.
2. Use the interview transcript to identify goals, constraints, experience level, available time, risk tolerance, evidence, and hidden blockers.
3. Recommend the strongest path right now.
4. Explain tradeoffs clearly, using details from the interview instead of generic advice.
5. Produce realistic best-case and worst-case scenarios.
6. Give a concrete 4-step action plan.

Return STRICT JSON:
{
  "recommendedChoice": "",
  "recommendation": "",
  "executiveSummary": "",
  "reasoning": "",
  "pros": [],
  "cons": [],
  "confidence": 0,
  "barData": [],
  "pieData": [],
  "bestCaseScenario": {
    "title": "",
    "summary": ""
  },
  "worstCaseScenario": {
    "title": "",
    "summary": ""
  },
  "actionPlan": [
    { "step": 1, "title": "", "desc": "" }
  ]
}

Requirements:
- Reference the actual interview answers.
- Do not mention being an AI or say information is missing unless it truly is.
- Make "recommendation" a direct comparison that ends with the chosen path.
- Keep confidence as an integer from 0 to 100.
- barData should have 3 entries with "name" and "Score".
- pieData should total about 100 with "name" and "value".
- Output JSON only.
`;
}

app.post("/questions", async (req, res) => {
  const { query } = req.body;

  if (!query?.trim()) {
    return res.status(400).json({ error: "Query is required" });
  }

  try {
    const interview = await generateDynamicQuestion(query);

    res.json({
      maxQuestions: interview.maxQuestions,
      questions: interview.questions,
    });
  } catch (error) {
    const normalizedError = normalizeGeminiError(error, QUESTION_MODEL_CANDIDATES);
    console.error("Question generation failed:", normalizedError.message);
    res.status(normalizedError.status).json({
      error: normalizedError.message,
    });
  }
});

app.post("/analyze", async (req, res) => {
  const { query, answers = [] } = req.body;

  if (!query?.trim()) {
    return res.status(400).json({ error: "Query is required" });
  }

  try {
    if (!genAI) {
      return res.json(buildFallbackAnalysis(query, answers));
    }

    const { result } = await generateContentWithAvailableModel(buildAnalysisPrompt(query, answers), ANALYSIS_MODEL_CANDIDATES);
    const text = extractJson(result.response.text());

    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = {
        ...buildFallbackAnalysis(query, answers),
        reasoning: text,
      };
    }

    res.json(json);
  } catch (error) {
    const normalizedError = normalizeGeminiError(error, ANALYSIS_MODEL_CANDIDATES);
    console.error("Analysis failed:", normalizedError.message);
    res.json(buildFallbackAnalysis(query, answers));
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
