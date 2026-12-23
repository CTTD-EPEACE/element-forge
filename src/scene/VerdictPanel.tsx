import type { EngineEvaluation } from '../engine/evaluate'

/** Virtual-vs-reality verdict panel (EF-67). */
export default function VerdictPanel({ evaluation }: { evaluation: EngineEvaluation }) {
  const { verdict, plausibility, reality } = evaluation

  return (
    <section
      aria-label="Virtual vs reality verdict"
      className="rounded-lg border border-slate-800 bg-slate-900/40 p-2"
    >
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
        Virtual vs reality
      </h3>

      <div className="mt-1 grid grid-cols-2 gap-2 text-[11px]">
        <div
          className={`rounded border p-2 ${
            verdict.chemistryPositive
              ? 'border-emerald-500/40 bg-emerald-500/5'
              : 'border-slate-700'
          }`}
        >
          <h4 className="text-[10px] uppercase tracking-widest text-slate-500">Virtual</h4>
          <p className="font-semibold text-slate-200">{verdict.chemistry}</p>
          <p className="text-slate-400">
            plausibility {plausibility.plausibility.value?.toFixed(2) ?? 'unknown'}
          </p>
          <p className="text-slate-500">
            ΔG {evaluation.thermodynamics.metrics.gibbsKjMol.value ?? 'unknown'} kJ/mol
          </p>
        </div>

        <div
          className={`rounded border p-2 ${
            verdict.realityPositive ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-slate-700'
          }`}
        >
          <h4 className="text-[10px] uppercase tracking-widest text-slate-500">Reality</h4>
          <p className="font-semibold text-slate-200">{reality.verdict.value}</p>
          <p className="text-slate-400">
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
            ? 'border border-amber-500/40 bg-amber-500/10 text-amber-200'
            : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
        }`}
      >
        {verdict.mismatch
          ? 'Mismatch: the virtual verdict and the reality check disagree.'
          : 'Consistent: the virtual verdict and the reality check agree.'}
      </p>

      <p className="mt-1 text-[11px] text-slate-300">{verdict.narrative}</p>

      {verdict.reasons.length > 0 && (
        <ul
          aria-label="Reconciliation reasons"
          className="mt-1 list-disc pl-4 text-[10px] text-slate-400"
        >
          {verdict.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}

      <p className="mt-1 text-[10px] text-slate-600">
        confidence: {verdict.confidence} · included in the JSON export
      </p>
    </section>
  )
}
