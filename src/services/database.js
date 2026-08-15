import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import {
  jobLevelProfiles,
  riskRules as seedRiskRules,
  scenarios as seedScenarios,
  scriptTemplates
} from "../data/knowledge.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbDir = join(__dirname, "..", "..", "data");
const dbPath = process.env.SQLITE_DB_PATH || join(dbDir, "jobworkhard.sqlite");

let db;

export function getDb() {
  if (!db) {
    if (!existsSync(dbDir)) mkdirSync(dbDir, { recursive: true });
    db = new DatabaseSync(dbPath);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    migrate();
    seedIfNeeded();
  }
  return db;
}

export function listJobLevelProfiles() {
  return getDb()
    .prepare("SELECT * FROM job_level_profiles ORDER BY job, level")
    .all()
    .map(rowToJobLevelProfile);
}

export function listScenarios() {
  return getDb()
    .prepare("SELECT * FROM scenarios WHERE enabled = 1 ORDER BY id")
    .all()
    .map(rowToScenario);
}

export function listRiskRules() {
  return getDb()
    .prepare("SELECT * FROM risk_rules WHERE enabled = 1 ORDER BY id")
    .all()
    .map(rowToRiskRule);
}

export function listScriptTemplates() {
  return getDb()
    .prepare("SELECT * FROM script_templates WHERE enabled = 1 ORDER BY id")
    .all()
    .map(rowToScriptTemplate);
}

export function adminListScenarios() {
  return getDb()
    .prepare("SELECT * FROM scenarios ORDER BY id DESC")
    .all()
    .map(rowToScenario);
}

export function adminListRiskRules() {
  return getDb()
    .prepare("SELECT * FROM risk_rules ORDER BY id DESC")
    .all()
    .map(rowToRiskRule);
}

export function upsertScenario(payload) {
  const scenario = normalizeScenarioPayload(payload);
  const database = getDb();

  if (scenario.id) {
    database
      .prepare(`
        UPDATE scenarios
        SET name = ?, levels = ?, jobs = ?, keywords = ?, problem_analysis = ?, background = ?,
            motivation = ?, action_steps = ?, scripts = ?, wrong_actions = ?, risk_level = ?,
            follow_ups = ?, enabled = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
      .run(
        scenario.name,
        stringify(scenario.levels),
        stringify(scenario.jobs),
        stringify(scenario.keywords),
        scenario.problemAnalysis,
        scenario.background,
        scenario.motivation,
        stringify(scenario.actionSteps),
        stringify(scenario.scripts),
        stringify(scenario.wrongActions),
        scenario.riskLevel,
        stringify(scenario.followUps),
        scenario.enabled ? 1 : 0,
        scenario.id
      );
    return getScenarioById(scenario.id);
  }

  const result = database
    .prepare(`
      INSERT INTO scenarios (
        name, levels, jobs, keywords, problem_analysis, background, motivation,
        action_steps, scripts, wrong_actions, risk_level, follow_ups, enabled
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      scenario.name,
      stringify(scenario.levels),
      stringify(scenario.jobs),
      stringify(scenario.keywords),
      scenario.problemAnalysis,
      scenario.background,
      scenario.motivation,
      stringify(scenario.actionSteps),
      stringify(scenario.scripts),
      stringify(scenario.wrongActions),
      scenario.riskLevel,
      stringify(scenario.followUps),
      scenario.enabled ? 1 : 0
    );

  return getScenarioById(Number(result.lastInsertRowid));
}

export function deleteScenario(id) {
  getDb().prepare("DELETE FROM scenarios WHERE id = ?").run(Number(id));
  return { ok: true };
}

export function upsertRiskRule(payload) {
  const rule = normalizeRiskRulePayload(payload);
  const database = getDb();

  if (rule.id) {
    database
      .prepare(`
        UPDATE risk_rules
        SET level = ?, signal = ?, score = ?, risk_level = ?, reason = ?, actions = ?,
            enabled = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
      .run(
        rule.level,
        rule.signal,
        rule.score,
        rule.riskLevel,
        rule.reason,
        stringify(rule.actions),
        rule.enabled ? 1 : 0,
        rule.id
      );
    return getRiskRuleById(rule.id);
  }

  const result = database
    .prepare(`
      INSERT INTO risk_rules (level, signal, score, risk_level, reason, actions, enabled)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      rule.level,
      rule.signal,
      rule.score,
      rule.riskLevel,
      rule.reason,
      stringify(rule.actions),
      rule.enabled ? 1 : 0
    );

  return getRiskRuleById(Number(result.lastInsertRowid));
}

export function deleteRiskRule(id) {
  getDb().prepare("DELETE FROM risk_rules WHERE id = ?").run(Number(id));
  return { ok: true };
}

function migrate() {
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS job_level_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job TEXT NOT NULL,
      level TEXT NOT NULL,
      responsibilities TEXT NOT NULL,
      onboarding_focus TEXT NOT NULL,
      stakeholders TEXT NOT NULL,
      risks TEXT NOT NULL,
      capabilities TEXT NOT NULL,
      deliverables TEXT NOT NULL,
      day_30_goals TEXT NOT NULL,
      day_60_goals TEXT NOT NULL,
      day_90_goals TEXT NOT NULL,
      management_focus TEXT NOT NULL DEFAULT '[]',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(job, level)
    );

    CREATE TABLE IF NOT EXISTS scenarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      levels TEXT NOT NULL,
      jobs TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '[]',
      problem_analysis TEXT NOT NULL,
      background TEXT NOT NULL DEFAULT '',
      motivation TEXT NOT NULL DEFAULT '',
      action_steps TEXT NOT NULL,
      scripts TEXT NOT NULL,
      wrong_actions TEXT NOT NULL,
      risk_level TEXT NOT NULL DEFAULT '中',
      follow_ups TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(name)
    );

    CREATE TABLE IF NOT EXISTS risk_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL,
      signal TEXT NOT NULL,
      score INTEGER NOT NULL DEFAULT 0,
      risk_level TEXT NOT NULL DEFAULT '中',
      reason TEXT NOT NULL,
      actions TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(level, signal)
    );

    CREATE TABLE IF NOT EXISTS script_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      level TEXT NOT NULL,
      target TEXT NOT NULL,
      tone TEXT NOT NULL,
      template TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

  `);
}

function seedIfNeeded() {
  const database = getDb();
  const scenarioCount = database.prepare("SELECT COUNT(*) AS count FROM scenarios").get().count;
  if (scenarioCount > 0) return;

  const insertProfile = database.prepare(`
    INSERT OR IGNORE INTO job_level_profiles (
      job, level, responsibilities, onboarding_focus, stakeholders, risks, capabilities,
      deliverables, day_30_goals, day_60_goals, day_90_goals, management_focus
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const profile of jobLevelProfiles) {
    insertProfile.run(
      profile.job,
      profile.level,
      stringify(profile.responsibilities),
      stringify(profile.onboardingFocus),
      stringify(profile.stakeholders),
      stringify(profile.risks),
      stringify(profile.capabilities),
      stringify(profile.deliverables),
      stringify(profile.day30Goals),
      stringify(profile.day60Goals),
      stringify(profile.day90Goals),
      stringify(profile.managementFocus || [])
    );
  }

  const insertScenario = database.prepare(`
    INSERT OR IGNORE INTO scenarios (
      name, levels, jobs, keywords, problem_analysis, background, motivation,
      action_steps, scripts, wrong_actions, risk_level, follow_ups
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const scenario of seedScenarios) {
    insertScenario.run(
      scenario.name,
      stringify(scenario.levels),
      stringify(scenario.jobs),
      stringify(scenario.keywords || []),
      scenario.problemAnalysis,
      scenario.background || "",
      scenario.motivation || "",
      stringify(scenario.actionSteps),
      stringify(scenario.scripts),
      stringify(scenario.wrongActions),
      scenario.riskLevel,
      stringify(scenario.followUps)
    );
  }

  const insertRiskRule = database.prepare(`
    INSERT OR IGNORE INTO risk_rules (level, signal, score, risk_level, reason, actions)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const rule of seedRiskRules) {
    insertRiskRule.run(
      rule.level,
      rule.signal,
      rule.score,
      rule.riskLevel,
      rule.reason,
      stringify(rule.actions)
    );
  }

  const insertScript = database.prepare(`
    INSERT INTO script_templates (type, level, target, tone, template)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const script of scriptTemplates) {
    insertScript.run(script.type, script.level, script.target, script.tone, script.template);
  }
}

function getScenarioById(id) {
  const row = getDb().prepare("SELECT * FROM scenarios WHERE id = ?").get(Number(id));
  return row ? rowToScenario(row) : null;
}

function getRiskRuleById(id) {
  const row = getDb().prepare("SELECT * FROM risk_rules WHERE id = ?").get(Number(id));
  return row ? rowToRiskRule(row) : null;
}

function rowToJobLevelProfile(row) {
  return {
    id: row.id,
    job: row.job,
    level: row.level,
    responsibilities: parse(row.responsibilities),
    onboardingFocus: parse(row.onboarding_focus),
    stakeholders: parse(row.stakeholders),
    risks: parse(row.risks),
    capabilities: parse(row.capabilities),
    deliverables: parse(row.deliverables),
    day30Goals: parse(row.day_30_goals),
    day60Goals: parse(row.day_60_goals),
    day90Goals: parse(row.day_90_goals),
    managementFocus: parse(row.management_focus),
    enabled: Boolean(row.enabled)
  };
}

function rowToScenario(row) {
  return {
    id: row.id,
    name: row.name,
    levels: parse(row.levels),
    jobs: parse(row.jobs),
    keywords: parse(row.keywords),
    problemAnalysis: row.problem_analysis,
    background: row.background,
    motivation: row.motivation,
    actionSteps: parse(row.action_steps),
    scripts: parse(row.scripts),
    wrongActions: parse(row.wrong_actions),
    riskLevel: row.risk_level,
    followUps: parse(row.follow_ups),
    enabled: Boolean(row.enabled)
  };
}

function rowToRiskRule(row) {
  return {
    id: row.id,
    level: row.level,
    signal: row.signal,
    score: Number(row.score),
    riskLevel: row.risk_level,
    reason: row.reason,
    actions: parse(row.actions),
    enabled: Boolean(row.enabled)
  };
}

function rowToScriptTemplate(row) {
  return {
    id: row.id,
    type: row.type,
    level: row.level,
    target: row.target,
    tone: row.tone,
    template: row.template,
    enabled: Boolean(row.enabled)
  };
}

function normalizeScenarioPayload(payload = {}) {
  if (!payload.name || !payload.problemAnalysis) {
    throw new Error("场景名称和场景判断不能为空");
  }

  return {
    id: payload.id ? Number(payload.id) : null,
    name: String(payload.name).trim(),
    levels: normalizeList(payload.levels),
    jobs: normalizeList(payload.jobs, ["通用"]),
    keywords: normalizeList(payload.keywords),
    problemAnalysis: String(payload.problemAnalysis).trim(),
    background: String(payload.background || "").trim(),
    motivation: String(payload.motivation || "").trim(),
    actionSteps: normalizeList(payload.actionSteps),
    scripts: normalizeList(payload.scripts),
    wrongActions: normalizeList(payload.wrongActions),
    riskLevel: payload.riskLevel || "中",
    followUps: normalizeList(payload.followUps),
    enabled: payload.enabled !== false
  };
}

function normalizeRiskRulePayload(payload = {}) {
  if (!payload.level || !payload.signal || !payload.reason) {
    throw new Error("层级、风险信号和原因不能为空");
  }

  return {
    id: payload.id ? Number(payload.id) : null,
    level: String(payload.level).trim(),
    signal: String(payload.signal).trim(),
    score: Number(payload.score || 0),
    riskLevel: payload.riskLevel || "中",
    reason: String(payload.reason).trim(),
    actions: normalizeList(payload.actions),
    enabled: payload.enabled !== false
  };
}

function normalizeList(value, fallback = []) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(/\n|,|，/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return fallback;
}

function parse(value) {
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

function stringify(value) {
  return JSON.stringify(Array.isArray(value) ? value : []);
}
