import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
console.log("Gemini key exists:", !!process.env.GEMINI_API_KEY);
const MODEL_NAME = "gemini-1.5-flash";
const PORT = Number(process.env.PORT || 5000);
const genAI = process.env.GEMINI_API_KEY
  ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  : null;
const model = genAI?.getGenerativeModel({ model: MODEL_NAME });
const result = await model.generateContent(prompt);
const text = result.response.text();

console.log("Gemini raw response:", text);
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

function buildFallbackAnalysis(query, answers = []) {
  const answerMap = Object.fromEntries(answers.map(({ key, value }) => [key, value]));
  const { optionA, optionB } = extractComparison(query);
  const goScore =
    Number(answerMap.urgency ?? 5) +
    Number(answerMap.riskTolerance ?? 5) +
    Number(answerMap.resourceReadiness ?? 5) +
    Number(answerMap.evidenceClarity ?? 5) +
    Number(answerMap.stakeholderAlignment ?? 5);
  const chosenOption = goScore >= 28 ? optionA : optionB;
  const summary = answers.length
    ? `ClarityAI used a resilient fallback because the AI model was unavailable. It still considered ${answers.length} user-provided decision factors while shaping this recommendation.`
    : "ClarityAI used a resilient fallback because the AI model was unavailable.";

  return {
    recommendation: `${optionA} vs ${optionB} -> Choose ${chosenOption}`,
    recommendedChoice: chosenOption,
    executiveSummary: summary,
    reasoning: `For "${query}", start with the smallest reversible version of the decision, measure the outcome, and then scale up only if the signal is positive. This keeps the advice practical and grounded in real-world evidence instead of abstract optimism.`,
    pros: [
      "Reduces risk before making a full commitment",
      "Creates real-world evidence instead of guessing",
      "Makes the next step clearer and easier to justify",
    ],
    cons: [
      "May take longer than choosing immediately",
      "A short test may not answer every uncertainty",
      "Requires defining success metrics up front",
    ],
    confidence: 74,
    barData: [
      { name: "Upside", Score: 68 },
      { name: "Risk", Score: 42 },
      { name: "Flexibility", Score: 81 },
    ],
    pieData: [
      { name: "Execution risk", value: 34 },
      { name: "Financial/Practical", value: 28 },
      { name: "Regret risk", value: 38 },
    ],
    bestCaseScenario: {
      title: `Best case if you choose ${chosenOption}`,
      summary: `The choice works faster than expected, the upside becomes visible in the real world, and you gain enough evidence to stay committed with confidence.`,
    },
    worstCaseScenario: {
      title: `Worst case if you choose ${chosenOption}`,
      summary: `The practical downside shows up before the benefits do, so you need to rely on your checkpoints and stop-losses instead of doubling down emotionally.`,
    },
    actionPlan: [
      {
        step: 1,
        title: "Write the decision rule",
        desc: "Compare the two paths using clear criteria and set a date for the final call.",
      },
      {
        step: 2,
        title: "Set success criteria",
        desc: "Decide what evidence would count as a green light, yellow light, or red light in real life.",
      },
      {
        step: 3,
        title: "Collect live proof",
        desc: "Execute the smallest practical step and gather real feedback, numbers, or observations.",
      },
      {
        step: 4,
        title: "Review and commit",
        desc: "Use the results to continue, adjust, or walk away with more confidence and less guesswork.",
      },
    ],
  };
}

function extractJson(text) {
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  return fencedMatch ? fencedMatch[1] : text;
}

app.post("/analyze", async (req, res) => {
  const { query, answers = [] } = req.body;

  if (!query?.trim()) {
    return res.status(400).json({ error: "Query is required" });
  }

  try {
    if (!genAI) {
      return res.json(buildFallbackAnalysis(query, answers));
    }

    const model = genAI.getGenerativeModel({ model: MODEL_NAME });

    const prompt = `
You are an expert decision strategist.

USER DECISION:
${query}

USER ANSWERS:
${JSON.stringify(answers)}

Your task:

1. Identify the two options clearly.
2. Analyze based on:
   - risk vs reward
   - reversibility
   - time horizon
   - second-order effects

3. PERSONALIZE using:
   - urgency
   - riskTolerance
   - resourceReadiness
   - evidenceClarity
   - stakeholderAlignment

4. Generate REALISTIC scenarios:
   - best case (practical success path)
   - worst case (real failure path, not extreme)

5. Return STRICT JSON:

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

IMPORTANT:
- No generic advice
- Must reference user inputs
- Must explain tradeoffs clearly
- Output ONLY JSON
`;

    const result = await model.generateContent(prompt);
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
    console.error(error);
    res.json(buildFallbackAnalysis(query, answers));
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
