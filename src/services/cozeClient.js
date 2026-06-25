const DEFAULT_API_URL = "https://api.coze.cn/v1/workflow/run";

export function getCozeConfig() {
  return {
    apiUrl: process.env.COZE_API_URL || DEFAULT_API_URL,
    token: process.env.COZE_API_TOKEN || "",
    timeoutMs: Number(process.env.COZE_TIMEOUT_MS || 20000),
    workflows: {
      intent: process.env.COZE_WORKFLOW_INTENT || "",
      onboarding_plan: process.env.COZE_WORKFLOW_ONBOARDING || "",
      scenario_advice: process.env.COZE_WORKFLOW_SCENARIO || "",
      script_generation: process.env.COZE_WORKFLOW_SCRIPT || "",
      risk_assessment: process.env.COZE_WORKFLOW_RISK || "",
      deliverable_template: process.env.COZE_WORKFLOW_DELIVERABLE || ""
    }
  };
}

export function isCozeEnabled(feature) {
  const config = getCozeConfig();
  if (!config.token) return false;
  return Boolean(config.workflows[feature]);
}

export async function runCozeWorkflow(feature, parameters) {
  const config = getCozeConfig();
  const workflowId = config.workflows[feature];

  if (!config.token) {
    throw new Error("COZE_API_TOKEN 未配置");
  }
  if (!workflowId) {
    throw new Error(`未配置 ${feature} 对应的 Coze workflow id`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(config.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.token}`
      },
      body: JSON.stringify({
        workflow_id: workflowId,
        parameters
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`Coze 接口返回 ${response.status}`);
    }

    const payload = await response.json();
    return parseCozeResult(payload);
  } finally {
    clearTimeout(timer);
  }
}

function parseCozeResult(payload) {
  if (payload && payload.code !== undefined && payload.code !== 0) {
    throw new Error(payload.msg || "Coze 工作流执行失败");
  }

  const data = payload?.data ?? payload;

  if (typeof data === "string") {
    try {
      return JSON.parse(data);
    } catch {
      return { output: data };
    }
  }

  return data;
}
