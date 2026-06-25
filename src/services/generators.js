import {
  findDeliverableTemplates,
  findJobLevelProfile,
  findRiskRules,
  findScenarioKnowledge,
  findScriptTemplates
} from "./knowledge.js";

export function generateOnboardingPlan({ job, level, stage = "第1周", goal = "" }) {
  const profile = findJobLevelProfile(job, level);
  if (!profile) {
    return createError(`暂未找到 ${job}/${level} 的岗位画像。`);
  }

  return {
    feature: "onboarding_plan",
    summary: `${job}${level}在${stage}的重点是：${profile.onboardingFocus.join("、")}。`,
    profile: {
      job,
      level,
      stage,
      goal
    },
    day_0_7: {
      goal: "快速理解业务、组织关系和交付标准。",
      key_actions: [
        "确认直属负责人、关键协作人和汇报节奏",
        ...profile.onboardingFocus.slice(0, 2),
        "整理第一版问题清单并主动同步"
      ],
      deliverables: ["岗位问题清单", "业务流程笔记", profile.deliverables[0]].filter(Boolean),
      communication_targets: profile.stakeholders,
      risks: profile.risks.slice(0, 3)
    },
    day_8_30: {
      goal: profile.day30Goals?.[0] || "能独立完成基础任务。",
      key_actions: [
        ...(profile.day30Goals || []),
        "每周同步进展、风险和需要支持的事项"
      ],
      deliverables: profile.deliverables.slice(0, 2),
      communication_targets: profile.stakeholders,
      risks: profile.risks.slice(0, 3)
    },
    day_31_60: {
      goal: profile.day60Goals?.[0] || "稳定交付核心工作。",
      key_actions: [
        ...(profile.day60Goals || []),
        level === "经理" ? "建立团队周度复盘机制" : "沉淀个人执行 SOP"
      ],
      deliverables: profile.deliverables.slice(1, 3),
      communication_targets: profile.stakeholders,
      risks: profile.risks.slice(1, 4)
    },
    day_61_90: {
      goal: profile.day90Goals?.[0] || "形成可展示成果并准备转正。",
      key_actions: [
        ...(profile.day90Goals || []),
        "准备转正或阶段复盘材料"
      ],
      deliverables: profile.deliverables,
      communication_targets: profile.stakeholders,
      risks: profile.risks
    },
    recommended_script: buildStageScript(level),
    next_step: "建议先把第 1 周的沟通对象和交付物列出来，今天完成一次目标确认。"
  };
}

export function generateScenarioAdvice({ job, level, stage = "", message = "", scenario = "" }) {
  const knowledge = findScenarioKnowledge({ scenario: scenario || message, job, level });
  const scripts = findScriptTemplates({ level, target: "", tone: "自然" });
  const wechatScript = knowledge.scripts[0];
  const formalScript = knowledge.scripts[1] || knowledge.scripts[0] || scripts[0]?.template;

  return {
    feature: "scenario_advice",
    scenario: knowledge.name,
    profile: { job, level, stage },
    priority: knowledge.riskLevel,
    analysis: {
      situation: knowledge.problemAnalysis,
      background: knowledge.background || "信息有限，先确认事实再判断，不要急于下结论。",
      motivation: knowledge.motivation || "先想清楚对方在意什么、要的是什么，再决定怎么应对。"
    },
    action_response: knowledge.actionSteps,
    script_response: {
      wechat_style: wechatScript,
      formal_style: formalScript
    },
    wrong_actions: knowledge.wrongActions,
    follow_up: knowledge.followUps,
    risk_reminder: `该场景风险等级为${knowledge.riskLevel}，建议先按分析判断动机，再用行动和话术一起应对。`
  };
}

export function generateScript({ job, level, stage = "", message = "", communicationTarget = "", tone = "自然" }) {
  const templates = findScriptTemplates({ level, target: communicationTarget, tone });
  const base = templates[0]?.template || "我想和你确认一下【事项】的目标、时间和标准，避免后续理解偏差。";

  return {
    feature: "script_generation",
    profile: { job, level, stage },
    communication_target: communicationTarget || templates[0]?.target || "对方",
    tone,
    short_version: fillTemplate(base, message),
    polite_version: `您好，${fillTemplate(base, message)}如果有需要我调整的地方，我会及时处理。`,
    direct_version: level === "经理"
      ? `我们需要先对齐【目标】和【截止时间】，我会按【动作】推进，也请相关同事按时反馈风险。`
      : `我先确认一下【目标】和【截止时间】，确认后我会按优先级推进并及时同步进度。`,
    notes: [
      "发送前把【】里的变量替换成真实信息。",
      "如果涉及风险或资源，建议用文字留痕。",
      "语气保持清晰、克制，不要把问题归因到个人。"
    ]
  };
}

export function generateRiskAssessment({ job, level, stage = "", signals = [], message = "" }) {
  const matchedRules = findRiskRules(level, signals.length > 0 ? signals : [message]);
  const score = matchedRules.reduce((sum, rule) => sum + rule.score, 0);
  const riskLevel = score >= 50 ? "高" : score >= 25 ? "中" : "低";

  return {
    feature: "risk_assessment",
    profile: { job, level, stage },
    risk_level: riskLevel,
    risk_score: Math.min(score, 100),
    risk_summary: buildRiskSummary(riskLevel),
    main_reasons: matchedRules.map((rule) => rule.reason),
    next_2_weeks_actions: unique(matchedRules.flatMap((rule) => rule.actions)),
    recommended_script: "我想和您确认一下我目前的阶段表现、转正标准和接下来两周最需要改进的重点。我也会把近期成果和问题整理出来，方便您给我反馈。",
    what_to_observe: [
      "领导是否给出明确标准",
      "你是否开始承担核心任务",
      "反馈是否从模糊变得具体",
      "未来两周是否能形成可展示成果"
    ]
  };
}

export function generateDeliverableTemplate({ job, level, templateType = "" }) {
  const templates = findDeliverableTemplates({ job, level, templateType });
  const template = templates[0];

  if (!template) {
    return createError("暂未匹配到对应成果物模板。");
  }

  return {
    feature: "deliverable_template",
    template_name: template.name,
    usage_scenario: `${job}${level}可用于入职阶段展示工作进展和阶段成果。`,
    template_structure: template.structure.map((item) => ({
      title: item,
      placeholder: `请填写${item}的具体内容`
    })),
    example: `建议围绕“目标、动作、结果、风险、下一步”填写 ${template.name}。`,
    tips: ["内容尽量量化", "问题要配下一步动作", "需要支持的事项要具体"]
  };
}

export function generateGeneralConsulting({ job, level, stage, message }) {
  if (job && level) {
    return generateScenarioAdvice({ job, level, stage, message });
  }

  return {
    feature: "general_consulting",
    summary: "我可以基于岗位、层级和入职阶段给你更准确的建议。",
    followup_question: "请告诉我你的岗位，以及你现在是职员还是经理。"
  };
}

function buildStageScript(level) {
  if (level === "经理") {
    return "我想先和您对齐一下团队当前最重要的目标、关键项目和您对我前 30 天的期待。我会在完成团队盘点后，同步一版短期推进计划。";
  }

  return "我想确认一下这个岗位当前最重要的交付标准，以及我前 30 天最应该优先做好的事情。我会先整理一版计划，再和您同步。";
}

function fillTemplate(template, message) {
  const fallback = message || "当前事项";
  return template
    .replaceAll("【目标】", fallback.slice(0, 20) || "目标")
    .replaceAll("【时间】", "约定时间")
    .replaceAll("【事项】", fallback.slice(0, 20) || "事项")
    .replaceAll("【进展】", "当前进展")
    .replaceAll("【风险】", "主要风险")
    .replaceAll("【动作】", "下一步动作")
    .replaceAll("【支持事项】", "需要支持的事项");
}

function buildRiskSummary(riskLevel) {
  if (riskLevel === "高") return "当前存在较明显试用期风险，建议尽快主动对齐标准并形成阶段成果。";
  if (riskLevel === "中") return "当前存在一些可修正风险，重点是提高同步频率和成果可见度。";
  return "当前风险较低，建议保持稳定交付并持续沉淀成果。";
}

function unique(items) {
  return [...new Set(items)];
}

function createError(message) {
  return {
    error: true,
    message
  };
}
