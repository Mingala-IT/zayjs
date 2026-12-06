const STATS = [
  { value: "TypeScript", label: "End-to-end type safety" },
  { value: "Modular", label: "Isolated database schemas" },
  { value: "Lightweight", label: "Minimal dependencies, maximum flexibility" },
  { value: "MIT", label: "Open source, zero vendor lock-in" },
];

export function StatsSection() {
  return (
    <section className="border-b border-fd-border bg-fd-card/50 px-6 py-8">
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 text-center sm:grid-cols-4">
        {STATS.map((item) => (
          <div key={item.label}>
            <div className="text-2xl font-semibold tracking-tight text-fd-foreground sm:text-3xl">
              {item.value}
            </div>
            <div className="mt-1 text-xs text-fd-muted-foreground">{item.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
