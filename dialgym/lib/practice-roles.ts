export const practiceRoles = [
  { value: "cold_caller", label: "Cold caller" },
  { value: "sales", label: "Sales representative" },
  { value: "advisor", label: "Customer advisor" },
  { value: "recruitment", label: "Recruitment" },
  { value: "fundraising", label: "Fundraising" },
  { value: "real_estate", label: "Real estate" },
  { value: "customer_support", label: "Customer support" },
  { value: "account_management", label: "Account management" },
  { value: "collections", label: "Collections" },
  { value: "interview", label: "Interview practice" },
  { value: "other", label: "Other" },
] as const;

export type PracticeRole = typeof practiceRoles[number]["value"];
export function isPracticeRole(value: unknown): value is PracticeRole {
  return typeof value === "string" && practiceRoles.some(role => role.value === value);
}
export function roleLabel(value: string, custom?: string | null) {
  return value === "other" && custom?.trim() ? custom.trim() : practiceRoles.find(role => role.value === value)?.label ?? "Cold caller";
}

export function roleGoals(value: string, custom?: string | null) {
  const label = roleLabel(value, custom);
  const goals: Record<string, string> = {
    cold_caller: "earn permission, handle a concern, and secure an agreed transfer or next step",
    sales: "understand needs, explain value accurately, handle objections, and reach a suitable buying decision or next step",
    advisor: "understand the customer's situation, give accurate guidance, resolve the issue, or agree a useful next step",
    recruitment: "build rapport, understand the candidate's experience and goals, and agree a relevant next step",
    fundraising: "connect the cause to the donor's interests, answer concerns honestly, and reach a respectful commitment or next step",
    real_estate: "understand the client's needs, provide relevant property guidance, and agree a viewing or next step",
    customer_support: "diagnose the issue, explain a clear solution, confirm it helped, or set an appropriate follow-up",
    account_management: "understand account priorities, address concerns, and agree on a useful action or renewal step",
    collections: "discuss the balance respectfully, understand constraints, and agree on an affordable, policy-compliant resolution",
    interview: "answer clearly with relevant evidence, demonstrate fit, and ask thoughtful questions",
  };
  return goals[value] ?? `practice a realistic ${label.toLowerCase()} conversation, understand the other person's needs, and agree on an appropriate outcome`;
}
