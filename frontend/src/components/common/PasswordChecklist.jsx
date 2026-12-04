function PasswordChecklist({ password, ruleStatus }) {
  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: "0.45rem 0 0",
        display: "grid",
        gap: "0.2rem",
        fontSize: "0.82rem",
      }}
    >
      {ruleStatus.map((rule) => (
        <li
          key={rule.key}
          style={{
            color: rule.passed
              ? "var(--success)"
              : password
                ? "var(--danger)"
                : "var(--text-muted)",
          }}
        >
          {rule.passed ? "✓" : "•"} {rule.label}
        </li>
      ))}
    </ul>
  );
}

export default PasswordChecklist;
