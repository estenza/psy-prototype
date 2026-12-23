export function DemoReadonlyNotice({
  description,
  title = "Демонстрационный режим",
}: {
  description: string;
  title?: string;
}) {
  return (
    <aside
      aria-label={title}
      className="surface-elevated mb-3 rounded-[20px] border border-[var(--accent-primary-soft)] px-4 py-3"
      data-demo-readonly-notice
    >
      <p className="type-body-medium text-[var(--label-primary)]">{title}</p>
      <p className="mt-1 type-caption text-[var(--label-secondary)]">{description}</p>
    </aside>
  );
}
