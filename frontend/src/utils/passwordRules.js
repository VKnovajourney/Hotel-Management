export const PASSWORD_RULES = [
  {
    key: "length",
    label: "At least 8 characters",
    test: (pw) => pw.length >= 8,
  },
  {
    key: "upper",
    label: "At least 1 uppercase letter (A-Z)",
    test: (pw) => /[A-Z]/.test(pw),
  },
  {
    key: "lower",
    label: "At least 1 lowercase letter (a-z)",
    test: (pw) => /[a-z]/.test(pw),
  },
  {
    key: "number",
    label: "At least 1 number (0-9)",
    test: (pw) => /\d/.test(pw),
  },
  {
    key: "special",
    label: "At least 1 special character (!@#$...)",
    test: (pw) => /[^A-Za-z0-9\s]/.test(pw),
  },
];

export const PASSWORD_POLICY_ERROR =
  "Password must be at least 8 characters with uppercase, lowercase, a number, and a special character";

export function evaluatePassword(password) {
  const ruleStatus = PASSWORD_RULES.map((rule) => ({
    ...rule,
    passed: rule.test(password),
  }));
  return {
    ruleStatus,
    isValid: ruleStatus.every((rule) => rule.passed),
  };
}
