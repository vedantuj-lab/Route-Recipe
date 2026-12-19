export function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Privacy, Security & AI Spending Architecture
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
            workload category, and optimization parameters. RouteReceipt rejects obvious API keys
            or secret tokens pasted into workload descriptions or notes before storage.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            02. Public Report Isolation & Sanitization
          </h2>
          <p>
            Optimization receipts are private by default. Only reports explicitly switched to
            public link sharing can be retrieved at{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              /report/[id]?public=1
            </code>
            . Public views strip internal workload notes, withhold personal contact details and email
            addresses, and enforce strict database Row Level Security.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            03. Ephemeral AI Extraction & Architecture Reviews
          </h2>
          <p>
            When you explicitly invoke AI workload intake or AI architecture reviews, RouteReceipt
            routes requests strictly through server-side API endpoints with{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">store: false</code>{' '}
            on Gemini Interactions. All AI provider keys, Resend API credentials, and database
            service-role keys reside strictly in server-side runtime secrets and never enter browser
            bundles.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            04. Application-Level AI Spending Safeguard ($5.00/day Default)
          </h2>
          <p>
            RouteReceipt enforces an atomic daily budget reservation and reconciliation guard
            (default <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">$5.00 USD</code>{' '}
            per UTC day across AI providers) with concurrent request locking and automatic rollback
            on failed calls.
          </p>
          <p className="text-slate-600 text-sm">
            Important distinction: this application-level cap only governs requests routed through
            RouteReceipt and is not a hard billing cap enforced by upstream providers. Always
            configure separate provider-side spending limits in OpenAI Organization Billing Limits
            and Google Cloud Billing Budgets.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            05. Report Exports & Lifecycle Control
          </h2>
          <p>
            Export any optimization receipt to formatted PDF, CSV, or JSON for finance reviews,
            deliver saved report links via verified Resend integration, or delete saved reports at
            any time from the Saved Reports directory.
          </p>
        </section>
      </div>
    </div>
  );
}
