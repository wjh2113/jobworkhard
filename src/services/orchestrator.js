import { isCozeEnabled, runCozeWorkflow } from "./cozeClient.js";
import {
  generateDeliverableTemplate,
  generateGeneralConsulting,
  generateOnboardingPlan,
  generateRiskAssessment,
  generateScenarioAdvice,
  generateScript
} from "./generators.js";

const localGenerators = {
  onboarding_plan: generateOnboardingPlan,
  scenario_advice: generateScenarioAdvice,
  script_generation: generateScript,
  risk_assessment: generateRiskAssessment,
  deliverable_template: generateDeliverableTemplate,
  general_consulting: generateGeneralConsulting
};

export async function runFeature(feature, input) {
  const localGenerator = localGenerators[feature] || generateGeneralConsulting;

  if (!isCozeEnabled(feature)) {
    return withSource(localGenerator(input), "local");
  }

  try {
    const cozeResult = await runCozeWorkflow(feature, toCozeParameters(input));
    return withSource(cozeResult, "coze");
  } catch (error) {
    const fallback = withSource(localGenerator(input), "local_fallback");
    fallback.fallback_reason = error.message || "Coze 调用失败，已使用本地兜底";
    return fallback;
  }
}

function toCozeParameters(input = {}) {
  return {
    message: input.message || "",
    job: input.job || "",
    level: input.level || "",
    stage: input.stage || "",
    goal: input.goal || "",
    scenario: input.scenario || "",
    communication_target: input.communicationTarget || "",
    tone: input.tone || "",
    template_type: input.templateType || "",
    signals: input.signals || []
  };
}

function withSource(result, source) {
  if (!result || typeof result !== "object") {
    return { source, output: result };
  }
  return { source, ...result };
}
