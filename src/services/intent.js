const intentRules = [
  {
    intent: "script_generation",
    keywords: ["怎么说", "帮我写", "回复", "话术", "微信", "邮件", "发给"]
  },
  {
    intent: "risk_assessment",
    keywords: ["转正", "风险", "被辞退", "不满意", "试用期", "能不能留下"]
  },
  {
    intent: "deliverable_template",
    keywords: ["模板", "周报", "述职", "复盘", "计划表", "报告"]
  },
  {
    intent: "onboarding_plan",
    keywords: ["怎么做", "计划", "90天", "30天", "60天", "入职", "第一个月"]
  },
  {
    intent: "scenario_advice",
    keywords: ["怎么办", "遇到", "不配合", "冲突", "推不动", "安排不清楚", "不服管", "汇报"]
  }
];

const jobAliases = {
  销售: ["销售", "客户经理", "商务"],
  运营: ["运营", "用户运营", "内容运营", "活动运营"],
  产品经理: ["产品经理", "产品"],
  程序员: ["程序员", "开发", "工程师", "研发"],
  人事: ["人事", "HR", "招聘"],
  项目经理: ["项目经理", "PMO", "项目"]
};

const levelAliases = {
  职员: ["职员", "员工", "专员", "新人", "执行", "普通员工"],
  经理: ["经理", "主管", "负责人", "管理者", "带团队"]
};

const stageAliases = {
  入职前: ["入职前", "还没入职", "准备入职"],
  第1周: ["第一周", "第1周", "刚入职", "入职几天"],
  第1月: ["第一个月", "第1月", "入职一个月", "入职1个月"],
  试用期中: ["试用期中", "入职两个月", "入职2个月", "试用期"],
  转正前: ["转正前", "快转正", "准备转正"]
};

export function detectIntent(message = "", profile = {}) {
  const scores = intentRules.map((rule) => ({
    intent: rule.intent,
    score: rule.keywords.filter((keyword) => message.includes(keyword)).length
  }));

  const best = scores.sort((a, b) => b.score - a.score)[0];
  const intent = best && best.score > 0 ? best.intent : "general_consulting";

  const extracted = {
    job: profile.job || extractByAlias(message, jobAliases),
    level: profile.level || extractByAlias(message, levelAliases),
    stage: profile.stage || extractByAlias(message, stageAliases),
    scenario: extractScenario(message),
    communicationTarget: extractCommunicationTarget(message),
    tone: extractTone(message)
  };

  const missingFields = getMissingFields(intent, extracted);

  return {
    intent,
    confidence: best && best.score > 0 ? Math.min(0.55 + best.score * 0.15, 0.95) : 0.45,
    ...extracted,
    missingFields,
    shouldAskFollowup: missingFields.length > 0,
    followupQuestion: buildFollowupQuestion(missingFields)
  };
}

function extractByAlias(message, aliasMap) {
  for (const [value, aliases] of Object.entries(aliasMap)) {
    if (aliases.some((alias) => message.includes(alias))) {
      return value;
    }
  }
  return "";
}

function extractScenario(message) {
  const scenarios = ["领导安排不清楚", "同事不配合", "老员工不服管", "试用期没有反馈", "不知道怎么汇报"];
  return scenarios.find((scenario) => message.includes(scenario)) || message.slice(0, 80);
}

function extractCommunicationTarget(message) {
  if (message.includes("领导") || message.includes("上级")) return "直属领导";
  if (message.includes("下属") || message.includes("员工")) return "下属";
  if (message.includes("同事")) return "同事";
  if (message.includes("客户")) return "客户";
  return "";
}

function extractTone(message) {
  if (message.includes("委婉")) return "委婉";
  if (message.includes("正式")) return "正式";
  if (message.includes("直接")) return "直接";
  if (message.includes("微信")) return "微信风";
  if (message.includes("邮件")) return "邮件风";
  return "自然";
}

function getMissingFields(intent, fields) {
  const required = {
    onboarding_plan: ["job", "level", "stage"],
    scenario_advice: ["job", "level"],
    script_generation: ["communicationTarget"],
    risk_assessment: ["job", "level"],
    deliverable_template: ["job", "level"],
    general_consulting: []
  };

  return (required[intent] || [])
    .filter((field) => !fields[field])
    .map((field) => ({
      job: "岗位",
      level: "层级",
      stage: "入职阶段",
      communicationTarget: "沟通对象"
    })[field]);
}

function buildFollowupQuestion(missingFields) {
  if (missingFields.length === 0) return "";
  const firstTwo = missingFields.slice(0, 2).join("、");
  return `为了给你更准确的建议，我需要先确认：${firstTwo}。`;
}
