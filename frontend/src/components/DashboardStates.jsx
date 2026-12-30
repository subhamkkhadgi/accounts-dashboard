const stateStyles = {
  stack: { display: "grid", gap: 10, padding: 16 },
  skeletonRow: {
    height: 44,
    borderRadius: 8,
    background: "rgba(255, 255, 255, 0.06)",
    border: "1px solid var(--border)",
  },
  empty: {
    padding: "32px 20px",
    textAlign: "center",
    borderRadius: 12,
    border: "1px dashed var(--border)",
    color: "var(--text)",
  },
  emptyTitle: { margin: 0, fontSize: 15, fontWeight: 600 },
  emptyCopy: {
    margin: "6px auto 0",
    maxWidth: 360,
    fontSize: 13,
    opacity: 0.72,
    lineHeight: 1.45,
  },
  actionBtn: {
    marginTop: 14,
    padding: "8px 14px",
    borderRadius: 8,
    border: "1px solid var(--accent)",
    background: "var(--accent)",
    color: "#fff",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
};

export function TableSkeleton({ rows = 5 }) {
  return (
    <div style={stateStyles.stack} aria-busy="true" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} style={{ ...stateStyles.skeletonRow, opacity: 1 - i * 0.14 }} />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div style={stateStyles.empty}>
      <p style={stateStyles.emptyTitle}>{title}</p>
      {description ? <p style={stateStyles.emptyCopy}>{description}</p> : null}
      {actionLabel && onAction ? (
        <button type="button" onClick={onAction} style={stateStyles.actionBtn}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}