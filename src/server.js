import { createServer } from "node:http";
import { URL } from "node:url";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, extname, join, normalize } from "node:path";
import { detectIntent } from "./services/intent.js";
import { getOptions } from "./services/knowledge.js";
import { runFeature } from "./services/orchestrator.js";

const port = Number(process.env.PORT || 3000);
const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, "..", "public");

const apiRoutes = {
  "GET /health": () => ({
    ok: true,
    service: "jobworkhard-mvp",
    version: "0.2.0"
  }),
  "GET /api/knowledge/options": () => getOptions(),
  "POST /api/chat": handleChat,
  "POST /api/onboarding-plan": (body) => runFeature("onboarding_plan", normalizeInput(body)),
  "POST /api/scenario-advice": (body) => runFeature("scenario_advice", normalizeInput(body)),
  "POST /api/script-generate": (body) => runFeature("script_generation", normalizeInput(body)),
  "POST /api/risk-assessment": (body) => runFeature("risk_assessment", normalizeInput(body)),
  "POST /api/deliverable-template": (body) => runFeature("deliverable_template", normalizeInput(body))
};

const server = createServer(async (request, response) => {
  setCorsHeaders(response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url, `http://${request.headers.host}`);
  const routeKey = `${request.method} ${url.pathname}`;
  const handler = apiRoutes[routeKey];

  if (handler) {
    try {
      const body = await readJsonBody(request);
      const result = await handler(body, url);
      sendJson(response, result?.error ? 400 : 200, result);
    } catch (error) {
      sendJson(response, 500, {
        error: true,
        message: error.message || "Internal server error"
      });
    }
    return;
  }

  if (request.method === "GET") {
    await serveStatic(url.pathname, response);
    return;
  }

  sendJson(response, 404, {
    error: true,
    message: "Route not found"
  });
});

server.listen(port, () => {
  console.log(`MVP API is running at http://localhost:${port}`);
});

async function handleChat(body) {
  const normalized = normalizeInput(body);
  const intentResult = detectIntent(normalized.message, normalized);

  if (intentResult.shouldAskFollowup) {
    return {
      feature: "slot_followup",
      intent: intentResult.intent,
      confidence: intentResult.confidence,
      missing_fields: intentResult.missingFields,
      followup_question: intentResult.followupQuestion
    };
  }

  const input = {
    ...normalized,
    ...intentResult,
    communicationTarget: normalized.communicationTarget || intentResult.communicationTarget,
    tone: normalized.tone || intentResult.tone
  };

  const result = await runFeature(intentResult.intent, input);

  return {
    intent: intentResult,
    result
  };
}

function normalizeInput(body = {}) {
  const profile = body.profile || {};

  return {
    message: body.message || body.user_message || "",
    job: body.job || profile.job || "",
    level: body.level || profile.level || "",
    stage: body.stage || profile.stage || "",
    goal: body.goal || profile.goal || "",
    scenario: body.scenario || "",
    communicationTarget: body.communicationTarget || body.communication_target || "",
    tone: body.tone || "自然",
    templateType: body.templateType || body.template_type || "",
    signals: Array.isArray(body.signals) ? body.signals : []
  };
}

async function readJsonBody(request) {
  if (request.method === "GET") return {};

  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Request body must be valid JSON");
  }
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

async function serveStatic(pathname, response) {
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const safePath = normalize(join(publicDir, relativePath));

  if (!safePath.startsWith(publicDir)) {
    sendJson(response, 403, { error: true, message: "Forbidden" });
    return;
  }

  try {
    const file = await readFile(safePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(safePath)] || "application/octet-stream"
    });
    response.end(file);
  } catch {
    sendJson(response, 404, { error: true, message: "Not found" });
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload, null, 2));
}

function setCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
}
