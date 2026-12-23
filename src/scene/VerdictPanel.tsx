import type { EngineEvaluation } from '../engine/evaluate'

/** Virtual-vs-reality verdict panel (EF-67). */
export default function VerdictPanel({ evaluation }: { evaluation: EngineEvaluation }) {
  const { verdict, plausibility, reality } = evaluation

  return (
    <section
      aria-label="Virtual vs reality verdict"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
        Virtual vs reality
      </h3>

      <div className="mt-1 grid grid-cols-2 gap-2 text-[11px]">
        <div
          className={`rounded border p-2 ${
            verdict.chemistryPositive
              ? 'border-emerald-300 bg-emerald-50'
              : 'border-slate-300'
          }`}
        >
          <h4 className="text-[11px] uppercase tracking-widest text-slate-500">Virtual</h4>
          <p className="font-semibold text-slate-800">{verdict.chemistry}</p>
          <p className="text-slate-500">
            plausibility {plausibility.plausibility.value?.toFixed(2) ?? 'unknown'}
          </p>
          <p className="text-slate-500">
            ΔG {evaluation.thermodynamics.metrics.gibbsKjMol.value ?? 'unknown'} kJ/mol
          </p>
        </div>

        <div
          className={`rounded border p-2 ${
            verdict.realityPositive ? 'border-emerald-300 bg-emerald-50' : 'border-slate-300'
          }`}
        >
          <h4 className="text-[11px] uppercase tracking-widest text-slate-500">Reality</h4>
          <p className="font-semibold text-slate-800">{reality.verdict.value}</p>
          <p className="text-slate-500">
            feasibility {reality.synthesisFeasibility.value?.toFixed(2) ?? 'unknown'}
          </p>
          <p className="text-slate-500">
            resources {reality.resourceAvailability.value?.toFixed(2) ?? 'unknown'}
          </p>
        </div>
      </div>

      <p
        className={`mt-2 rounded px-2 py-1 text-[11px] ${
          verdict.mismatch
            ? 'border border-amber-300 bg-amber-50 text-amber-800'
            : 'border border-emerald-300 bg-emerald-50 text-emerald-800'
        }`}
      >
        {verdict.mismatch
          ? 'Mismatch: the virtual verdict and the reality check disagree.'
          : 'Consistent: the virtual verdict and the reality check agree.'}
      </p>

      <p className="mt-1 text-[11px] text-slate-700">{verdict.narrative}</p>

      {verdict.reasons.length > 0 && (
        <ul
          aria-label="Reconciliation reasons"
          className="mt-1 list-disc pl-4 text-[11px] text-slate-500"
        >
          {verdict.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}

      <p className="mt-1 text-[11px] text-slate-500">
        confidence: {verdict.confidence} · included in the JSON export
      </p>
    </section>
  )
}
