const state = {
  scenarios: [],
  riskRules: []
};

const $ = (id) => document.getElementById(id);

const els = {
  stats: $("stats"),
  scenarioForm: $("scenario-form"),
  scenarioList: $("scenario-list"),
  newScenario: $("new-scenario"),
  riskRuleForm: $("risk-rule-form"),
  riskRuleList: $("risk-rule-list"),
  newRiskRule: $("new-risk-rule")
};

init();

async function init() {
  els.scenarioForm.addEventListener("submit", saveScenario);
  els.newScenario.addEventListener("click", resetScenarioForm);
  els.scenarioList.addEventListener("click", onScenarioListClick);

  els.riskRuleForm.addEventListener("submit", saveRiskRule);
  els.newRiskRule.addEventListener("click", resetRiskRuleForm);
  els.riskRuleList.addEventListener("click", onRiskRuleListClick);

  await reloadAll();
}

async function reloadAll() {
  const [summary, scenarios, riskRules] = await Promise.all([
    getJson("/api/admin/summary"),
    getJson("/api/admin/scenarios"),
    getJson("/api/admin/risk-rules")
  ]);

  state.scenarios = scenarios.items || [];
  state.riskRules = riskRules.items || [];

  renderStats(summary);
  renderScenarios();
  renderRiskRules();
}

function renderStats(summary) {
  const cards = [
    ["场景", summary.scenarios],
    ["风险规则", summary.riskRules],
    ["岗位层级画像", summary.jobLevelProfiles],
    ["话术模板", summary.scriptTemplates]
  ];

  els.stats.innerHTML = cards
    .map(([label, value]) => `<div class="stat-card"><strong>${value}</strong><span>${label}</span></div>`)
    .join("");
}

function renderScenarios() {
  els.scenarioList.innerHTML = state.scenarios
    .map(
      (item) => `
        <article class="admin-item" data-id="${item.id}">
          <div class="admin-item-header">
            <div>
              <h3>${escapeHtml(item.name)} ${riskPill(item.riskLevel)}</h3>
              <p>${escapeHtml(item.problemAnalysis)}</p>
              <div class="tags">
                ${(item.levels || []).map((level) => `<span class="tag">${escapeHtml(level)}</span>`).join("")}
                ${(item.jobs || []).map((job) => `<span class="tag">${escapeHtml(job)}</span>`).join("")}
                ${item.enabled ? '<span class="tag">启用</span>' : '<span class="tag">停用</span>'}
              </div>
            </div>
            <div class="admin-actions">
              <button class="mini-btn" data-action="edit">编辑</button>
              <button class="mini-btn danger" data-action="delete">删除</button>
            </div>
          </div>
        </article>
      `
    )
    .join("");
}

function renderRiskRules() {
  els.riskRuleList.innerHTML = state.riskRules
    .map(
      (item) => `
        <article class="admin-item" data-id="${item.id}">
          <div class="admin-item-header">
            <div>
              <h3>${escapeHtml(item.signal)} ${riskPill(item.riskLevel)}</h3>
              <p>${escapeHtml(item.reason)}</p>
              <div class="tags">
                <span class="tag">${escapeHtml(item.level)}</span>
                <span class="tag">分数 ${item.score}</span>
                ${item.enabled ? '<span class="tag">启用</span>' : '<span class="tag">停用</span>'}
              </div>
            </div>
            <div class="admin-actions">
              <button class="mini-btn" data-action="edit">编辑</button>
              <button class="mini-btn danger" data-action="delete">删除</button>
            </div>
          </div>
        </article>
      `
    )
    .join("");
}

async function saveScenario(event) {
  event.preventDefault();

  const id = $("scenario-id").value;
  const payload = {
    name: $("scenario-name").value,
    levels: lines("scenario-levels"),
    jobs: lines("scenario-jobs"),
    keywords: lines("scenario-keywords"),
    problemAnalysis: $("scenario-analysis").value,
    background: $("scenario-background").value,
    motivation: $("scenario-motivation").value,
    actionSteps: lines("scenario-actions"),
    scripts: lines("scenario-scripts"),
    wrongActions: lines("scenario-wrong-actions"),
    riskLevel: $("scenario-risk-level").value,
    followUps: lines("scenario-followups"),
    enabled: $("scenario-enabled").checked
  };

  await sendJson(id ? `/api/admin/scenarios/${id}` : "/api/admin/scenarios", id ? "PUT" : "POST", payload);
  toast("场景已保存");
  resetScenarioForm();
  await reloadAll();
}

async function saveRiskRule(event) {
  event.preventDefault();

  const id = $("risk-rule-id").value;
  const payload = {
    level: $("risk-rule-level").value,
    signal: $("risk-rule-signal").value,
    score: Number($("risk-rule-score").value),
    riskLevel: $("risk-rule-risk-level").value,
    reason: $("risk-rule-reason").value,
    actions: lines("risk-rule-actions"),
    enabled: $("risk-rule-enabled").checked
  };

  await sendJson(id ? `/api/admin/risk-rules/${id}` : "/api/admin/risk-rules", id ? "PUT" : "POST", payload);
  toast("风险规则已保存");
  resetRiskRuleForm();
  await reloadAll();
}

async function onScenarioListClick(event) {
  const button = event.target.closest("button");
  const item = event.target.closest(".admin-item");
  if (!button || !item) return;

  const id = Number(item.dataset.id);
  const scenario = state.scenarios.find((entry) => entry.id === id);
  if (!scenario) return;

  if (button.dataset.action === "edit") {
    fillScenarioForm(scenario);
  }
  if (button.dataset.action === "delete" && confirm(`确认删除场景「${scenario.name}」？`)) {
    await sendJson(`/api/admin/scenarios/${id}`, "DELETE");
    toast("场景已删除");
    await reloadAll();
  }
}

async function onRiskRuleListClick(event) {
  const button = event.target.closest("button");
  const item = event.target.closest(".admin-item");
  if (!button || !item) return;

  const id = Number(item.dataset.id);
  const rule = state.riskRules.find((entry) => entry.id === id);
  if (!rule) return;

  if (button.dataset.action === "edit") {
    fillRiskRuleForm(rule);
  }
  if (button.dataset.action === "delete" && confirm(`确认删除规则「${rule.signal}」？`)) {
    await sendJson(`/api/admin/risk-rules/${id}`, "DELETE");
    toast("风险规则已删除");
    await reloadAll();
  }
}

function fillScenarioForm(item) {
  $("scenario-id").value = item.id;
  $("scenario-name").value = item.name;
  $("scenario-levels").value = joinLines(item.levels);
  $("scenario-jobs").value = joinLines(item.jobs);
  $("scenario-keywords").value = joinLines(item.keywords);
  $("scenario-analysis").value = item.problemAnalysis;
  $("scenario-background").value = item.background;
  $("scenario-motivation").value = item.motivation;
  $("scenario-actions").value = joinLines(item.actionSteps);
  $("scenario-scripts").value = joinLines(item.scripts);
  $("scenario-wrong-actions").value = joinLines(item.wrongActions);
  $("scenario-risk-level").value = item.riskLevel;
  $("scenario-followups").value = joinLines(item.followUps);
  $("scenario-enabled").checked = item.enabled;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function fillRiskRuleForm(item) {
  $("risk-rule-id").value = item.id;
  $("risk-rule-level").value = item.level;
  $("risk-rule-signal").value = item.signal;
  $("risk-rule-score").value = item.score;
  $("risk-rule-risk-level").value = item.riskLevel;
  $("risk-rule-reason").value = item.reason;
  $("risk-rule-actions").value = joinLines(item.actions);
  $("risk-rule-enabled").checked = item.enabled;
}

function resetScenarioForm() {
  els.scenarioForm.reset();
  $("scenario-id").value = "";
  $("scenario-jobs").value = "通用";
  $("scenario-risk-level").value = "中";
  $("scenario-enabled").checked = true;
}

function resetRiskRuleForm() {
  els.riskRuleForm.reset();
  $("risk-rule-id").value = "";
  $("risk-rule-score").value = 20;
  $("risk-rule-risk-level").value = "中";
  $("risk-rule-enabled").checked = true;
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`请求失败：${response.status}`);
  return response.json();
}

async function sendJson(url, method, payload) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined
  });
  const data = await response.json();
  if (!response.ok || data.error) throw new Error(data.message || `请求失败：${response.status}`);
  return data;
}

function lines(id) {
  return $(id)
    .value.split(/\n|,|，/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinLines(items) {
  return (items || []).join("\n");
}

function riskPill(level) {
  const cls = { 高: "high", 中: "mid", 低: "low" }[level] || "";
  return `<span class="pill ${cls}">${escapeHtml(level)}</span>`;
}

function toast(message) {
  const node = document.createElement("div");
  node.className = "admin-toast";
  node.textContent = message;
  document.body.appendChild(node);
  setTimeout(() => node.remove(), 1800);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
