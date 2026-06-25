const state = {
  feature: "onboarding_plan",
  options: { jobs: [], levels: [], stages: [] }
};

const signalsByLevel = {
  职员: ["不清楚转正标准", "经常返工"],
  经理: ["未完成团队盘点", "没有建立管理节奏"]
};

const predictionScenariosByLevel = {
  职员: [
    "领导故意为难，要求模糊但结果要很快",
    "领导对我不满意，经常否定我的工作",
    "试用期没有反馈，不知道能不能转正",
    "同事不配合，导致我的任务推进不下去",
    "项目出问题后别人把责任推给我",
    "领导安排不清楚，我怕一开始就做错"
  ],
  经理: [
    "下属不听安排，任务总是拖延",
    "老员工不听安排，表面答应但不执行",
    "入职初期被架空，团队信息不经过我",
    "领导故意为难，目标高但不给资源",
    "领导对我不满意，怀疑我接不住团队",
    "关键项目出问题，下属或同事把锅推给我"
  ]
};

const featureTitles = {
  onboarding_plan: "30/60/90 天入职计划",
  scenario_advice: "场景应对（分析 + 行动 + 话术）",
  script_generation: "沟通话术生成",
  risk_assessment: "试用期风险测评",
  deliverable_template: "成果物模板",
  chat: "智能对话"
};

const els = {
  job: document.getElementById("job"),
  level: document.getElementById("level"),
  stage: document.getElementById("stage"),
  tabs: document.getElementById("tabs"),
  message: document.getElementById("message"),
  messageField: document.getElementById("message-field"),
  messageLabel: document.getElementById("message-label"),
  scenarioSuggestionsField: document.getElementById("scenario-suggestions-field"),
  scenarioSuggestions: document.getElementById("scenario-suggestions"),
  signalsField: document.getElementById("signals-field"),
  signals: document.getElementById("signals"),
  submit: document.getElementById("submit"),
  result: document.getElementById("result"),
  resultTitle: document.getElementById("result-title"),
  resultMeta: document.getElementById("result-meta"),
  sourceBadge: document.getElementById("source-badge")
};

init();

async function init() {
  try {
    const res = await fetch("/api/knowledge/options");
    state.options = await res.json();
  } catch {
    state.options = {
      jobs: ["销售", "运营", "产品经理", "程序员", "人事", "项目经理"],
      levels: ["职员", "经理"],
      stages: ["入职前", "第1周", "第1月", "试用期中", "转正前"]
    };
  }

  fillSelect(els.job, state.options.jobs);
  fillSelect(els.level, state.options.levels);
  fillSelect(els.stage, state.options.stages);

  els.tabs.addEventListener("click", onTabClick);
  els.level.addEventListener("change", () => {
    renderSignals();
    renderScenarioSuggestions();
  });
  els.scenarioSuggestions.addEventListener("click", onScenarioSuggestionClick);
  els.submit.addEventListener("click", onSubmit);

  renderSignals();
  renderScenarioSuggestions();
  applyFeatureUI();
}

function fillSelect(select, items) {
  select.innerHTML = items.map((item) => `<option value="${item}">${item}</option>`).join("");
}

function onTabClick(event) {
  const button = event.target.closest(".tab");
  if (!button) return;
  state.feature = button.dataset.feature;
  [...els.tabs.children].forEach((tab) => tab.classList.toggle("active", tab === button));
  applyFeatureUI();
}

function applyFeatureUI() {
  const isRisk = state.feature === "risk_assessment";
  const isScenario = state.feature === "scenario_advice";
  els.signalsField.classList.toggle("hidden", !isRisk);
  els.scenarioSuggestionsField.classList.toggle("hidden", !isScenario);

  const labels = {
    onboarding_plan: "补充说明（可选）",
    scenario_advice: "描述你遇到的场景、背景和细节",
    script_generation: "沟通背景与目的",
    risk_assessment: "补充说明（可选）",
    deliverable_template: "想要的模板（如：周报、转正述职、项目推进表）",
    chat: "用一句话描述你的诉求"
  };
  els.messageLabel.textContent = labels[state.feature] || "补充说明";
}

function renderSignals() {
  const list = signalsByLevel[els.level.value] || [];
  els.signals.innerHTML = list
    .map(
      (signal) => `
        <label>
          <input type="checkbox" value="${signal}" />
          <span>${signal}</span>
        </label>`
    )
    .join("");
}

function renderScenarioSuggestions() {
  const list = predictionScenariosByLevel[els.level.value] || [];
  els.scenarioSuggestions.innerHTML = list
    .map((scenario) => `<button type="button" class="scenario-chip" data-scenario="${escapeAttr(scenario)}">${escapeHtml(scenario)}</button>`)
    .join("");
}

function onScenarioSuggestionClick(event) {
  const chip = event.target.closest(".scenario-chip");
  if (!chip) return;
  els.message.value = chip.dataset.scenario;
  onSubmit();
}

async function onSubmit() {
  const payload = {
    job: els.job.value,
    level: els.level.value,
    stage: els.stage.value,
    message: els.message.value.trim()
  };

  const endpointByFeature = {
    onboarding_plan: "/api/onboarding-plan",
    scenario_advice: "/api/scenario-advice",
    script_generation: "/api/script-generate",
    risk_assessment: "/api/risk-assessment",
    deliverable_template: "/api/deliverable-template",
    chat: "/api/chat"
  };

  if (state.feature === "script_generation") {
    payload.communicationTarget = "";
    payload.tone = "自然";
  }
  if (state.feature === "deliverable_template") {
    payload.templateType = els.message.value.trim();
  }
  if (state.feature === "risk_assessment") {
    payload.signals = [...els.signals.querySelectorAll("input:checked")].map((input) => input.value);
  }

  setLoading(true);
  try {
    const res = await fetch(endpointByFeature[state.feature], {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    render(data);
  } catch (error) {
    els.result.innerHTML = `<p class="error">请求失败：${error.message}</p>`;
  } finally {
    setLoading(false);
  }
}

function setLoading(loading) {
  els.submit.disabled = loading;
  els.submit.textContent = loading ? "生成中…" : "生成建议";
}

function render(data) {
  els.resultTitle.textContent = featureTitles[state.feature] || "建议结果";

  const result = data.result || data;
  const source = result.source || data.source;
  updateSourceBadge(source);
  els.resultMeta.textContent = result.fallback_reason ? `兜底原因：${result.fallback_reason}` : "";

  if (data.feature === "slot_followup") {
    els.result.innerHTML = card("需要补充信息", `<p>${data.followup_question}</p>`);
    return;
  }

  if (result.error) {
    els.result.innerHTML = `<p class="error">${result.message}</p>`;
    return;
  }

  const renderers = {
    onboarding_plan: renderOnboarding,
    scenario_advice: renderScenario,
    script_generation: renderScript,
    risk_assessment: renderRisk,
    deliverable_template: renderDeliverable
  };

  const feature = result.feature || state.feature;
  const renderer = renderers[feature] || renderGeneric;
  els.result.innerHTML = renderer(result);
  bindCopyButtons();
}

function updateSourceBadge(source) {
  if (source === "coze") {
    els.sourceBadge.textContent = "Coze 工作流";
    els.sourceBadge.classList.add("coze");
  } else if (source === "local_fallback") {
    els.sourceBadge.textContent = "本地兜底";
    els.sourceBadge.classList.remove("coze");
  } else {
    els.sourceBadge.textContent = "本地规则";
    els.sourceBadge.classList.remove("coze");
  }
}

function renderOnboarding(result) {
  const stages = [
    ["第 0-7 天", result.day_0_7],
    ["第 8-30 天", result.day_8_30],
    ["第 31-60 天", result.day_31_60],
    ["第 61-90 天", result.day_61_90]
  ];

  const stageCards = stages
    .filter(([, value]) => value)
    .map(([title, value]) =>
      card(
        title,
        `
        <p><strong>目标：</strong>${value.goal || "-"}</p>
        ${list("关键动作", value.key_actions)}
        ${list("成果物", value.deliverables)}
        ${list("沟通对象", value.communication_targets)}
        ${list("风险提醒", value.risks)}
        `
      )
    )
    .join("");

  return (
    card("阶段概览", `<p>${result.summary || ""}</p>`) +
    stageCards +
    scriptCard("推荐开场话术", result.recommended_script) +
    card("下一步", `<p>${result.next_step || ""}</p>`)
  );
}

function renderScenario(result) {
  const analysis = result.analysis || {};
  return (
    card(
      `${result.scenario || "场景应对"} ${priorityPill(result.priority)}`,
      `<p class="hint">先看清场景、背景和动机，再决定怎么应对。</p>`
    ) +
    card(
      "① 场景分析",
      `
      <p><strong>场景判断：</strong>${escapeHtml(analysis.situation)}</p>
      <p><strong>可能背景：</strong>${escapeHtml(analysis.background)}</p>
      <p><strong>对方动机：</strong>${escapeHtml(analysis.motivation)}</p>
      `
    ) +
    card("② 行动应对", list("", result.action_response)) +
    card(
      "③ 话术应对",
      `<p class="hint">把【】里的内容替换成你的真实信息后即可发送。</p>` +
        scriptInline("微信风", result.script_response?.wechat_style) +
        scriptInline("正式版", result.script_response?.formal_style)
    ) +
    card("避免的做法", list("", result.wrong_actions)) +
    card("后续跟进", list("", result.follow_up)) +
    card("风险提醒", `<p>${escapeHtml(result.risk_reminder)}</p>`)
  );
}

function renderScript(result) {
  return (
    card("沟通对象", `<p>${result.communication_target || ""}（语气：${result.tone || "自然"}）</p>`) +
    scriptCard("简短版", result.short_version) +
    scriptCard("委婉版", result.polite_version) +
    scriptCard("直接版", result.direct_version) +
    card("注意事项", list("", result.notes))
  );
}

function renderRisk(result) {
  return (
    card(
      `风险等级 ${priorityPill(result.risk_level)}`,
      `<p>${result.risk_summary || ""}</p><p><strong>评分：</strong>${result.risk_score ?? "-"}</p>`
    ) +
    card("主要原因", list("", result.main_reasons)) +
    card("未来两周行动", list("", result.next_2_weeks_actions)) +
    scriptCard("建议沟通话术", result.recommended_script) +
    card("持续观察", list("", result.what_to_observe))
  );
}

function renderDeliverable(result) {
  const structure = (result.template_structure || [])
    .map((item) => `<li><strong>${item.title}：</strong>${item.placeholder || ""}</li>`)
    .join("");

  return (
    card(result.template_name || "成果物模板", `<p>${result.usage_scenario || ""}</p>`) +
    card("模板结构", `<ul>${structure}</ul>`) +
    card("示例与提示", `<p>${result.example || ""}</p>${list("提示", result.tips)}`)
  );
}

function renderGeneric(result) {
  if (result.followup_question) {
    return card(result.summary || "提示", `<p>${result.followup_question}</p>`);
  }
  return card("结果", `<pre class="script-block">${escapeHtml(JSON.stringify(result, null, 2))}</pre>`);
}

function card(title, innerHtml) {
  return `<div class="card"><h3>${title}</h3>${innerHtml}</div>`;
}

function list(title, items) {
  if (!items || items.length === 0) return "";
  const heading = title ? `<p><strong>${title}：</strong></p>` : "";
  return `${heading}<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function scriptCard(title, text) {
  if (!text) return "";
  return card(
    title,
    `<div class="script-block">${escapeHtml(text)}</div><button class="copy-btn" data-copy="${escapeAttr(text)}">复制</button>`
  );
}

function scriptInline(label, text) {
  if (!text) return "";
  return `
    <p class="script-label">${escapeHtml(label)}</p>
    <div class="script-block">${escapeHtml(text)}</div>
    <button class="copy-btn" data-copy="${escapeAttr(text)}">复制</button>
  `;
}

function priorityPill(level) {
  const map = { 高: "high", 中: "mid", 低: "low" };
  if (!level) return "";
  return `<span class="pill ${map[level] || ""}">${level}</span>`;
}

function bindCopyButtons() {
  els.result.querySelectorAll(".copy-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        button.textContent = "已复制";
        setTimeout(() => (button.textContent = "复制"), 1500);
      } catch {
        button.textContent = "复制失败";
      }
    });
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll('"', "&quot;");
}
