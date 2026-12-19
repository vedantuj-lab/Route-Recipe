export function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Privacy & Data Handling Architecture
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-2">
          RouteReceipt computes financial optimization receipts from aggregate token shapes and
          provider rate cards—never requiring production prompt logs or customer PII.
        </p>
      </div>

      <div className="space-y-8 text-sm sm:text-base text-slate-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            01. Zero Production Payload Ingestion
          </h2>
          <p>
            Cost modeling only uses monthly request volume, average input/output token counts,
            workload category, and optimization slider percentages. Never paste regulated customer
            data or secrets into workload notes.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            02. Ephemeral AI Architecture Reviews
          </h2>
          <p>
            When you explicitly click “Run AI Architecture Review,” RouteReceipt sends only the
            summarized workload metadata (model names, token averages, and optional SLA notes) to
            our server-side Gemini endpoint with <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">store: false</code> so
            inputs are not retained in upstream conversation state.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            03. Server-Side Credential Isolation
          </h2>
          <p>
            All AI API keys remain strictly on the server runtime environment and are never
            transmitted to browser bundles. Saved optimization receipts and lead inquiries are
            validated with Zod schemas and stored in server-side persistence.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            04. Report Lifecycle Control
          </h2>
          <p>
            You can export any optimization receipt to CSV or JSON for internal finance reviews and
            delete saved reports at any time from the Saved Reports directory.
          </p>
        </section>
      </div>
    </div>
  );
}
