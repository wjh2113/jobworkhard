import {
  deliverableTemplates,
  jobLevelProfiles,
  jobs,
  levels,
  riskRules,
  scenarios,
  scriptTemplates,
  stages
} from "../data/knowledge.js";

export function getOptions() {
  return {
    jobs,
    levels,
    stages,
    intents: [
      "onboarding_plan",
      "scenario_advice",
      "script_generation",
      "risk_assessment",
      "deliverable_template",
      "general_consulting"
    ]
  };
}

export function findJobLevelProfile(job, level) {
  return (
    jobLevelProfiles.find((profile) => profile.job === job && profile.level === level) ||
    jobLevelProfiles.find((profile) => profile.level === level) ||
    null
  );
}

export function findScenarioKnowledge({ scenario = "", job = "", level = "" }) {
  const text = String(scenario || "");

  const exact = scenarios.find(
    (item) => item.name === scenario && matchesLevel(item, level) && matchesJob(item, job)
  );
  if (exact) return exact;

  const candidates = scenarios.filter((item) => matchesLevel(item, level));
  const pool = candidates.length > 0 ? candidates : scenarios;

  let best = null;
  let bestScore = 0;
  for (const item of pool) {
    const score = scoreScenario(item, text);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (best && bestScore > 0) return best;

  return pool.find((item) => matchesJob(item, "通用")) || pool[0] || scenarios[0];
}

function scoreScenario(item, text) {
  if (!text) return 0;
  let score = 0;
  if (item.name && text.includes(item.name)) score += 5;
  for (const keyword of item.keywords || []) {
    if (keyword && text.includes(keyword)) score += 2;
  }
  return score;
}

export function findScriptTemplates({ level = "", target = "", tone = "" }) {
  const matched = scriptTemplates.filter((item) => {
    const levelMatched = !level || item.level === level;
    const targetMatched = !target || item.target === target;
    const toneMatched = !tone || item.tone === tone || tone === "自然";
    return levelMatched && targetMatched && toneMatched;
  });

  if (matched.length > 0) return matched;
  return scriptTemplates.filter((item) => !level || item.level === level);
}

export function findRiskRules(level, signals = []) {
  const normalizedSignals = signals.filter(Boolean);
  const byLevel = riskRules.filter((rule) => rule.level === level);

  if (normalizedSignals.length === 0) return byLevel.slice(0, 2);

  const matched = byLevel.filter((rule) =>
    normalizedSignals.some((signal) => signal.includes(rule.signal) || rule.signal.includes(signal))
  );

  return matched.length > 0 ? matched : byLevel.slice(0, 2);
}

export function findDeliverableTemplates({ job = "", level = "", templateType = "" }) {
  return deliverableTemplates.filter((template) => {
    const levelMatched = !level || template.levels.includes(level);
    const jobMatched = !job || template.jobs.includes(job) || template.jobs.includes("通用");
    const typeMatched = !templateType || template.name.includes(templateType) || templateType.includes(template.name);
    return levelMatched && jobMatched && typeMatched;
  });
}

function matchesLevel(item, level) {
  return !level || item.levels.includes(level);
}

function matchesJob(item, job) {
  return !job || item.jobs.includes(job) || item.jobs.includes("通用");
}
