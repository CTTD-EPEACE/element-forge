/**
 * Central disclaimer text (EF-54).
 *
 * One place for every caveat that must travel with the app and with every
 * exported artifact: it is not synthesis guidance, the numbers are heuristic
 * estimates, and hazard flags are not a safety assessment.
 */

export const SYNTHESIS_DISCLAIMER =
  'Element Forge does not provide synthesis instructions: its outputs are estimates, not procedures, and must not be used to plan experiments with hazardous materials.'

export const ACCURACY_DISCLAIMER =
  'Element Forge is a research and education tool built on heuristic estimates, not a simulation. Values carry a confidence label and can be wrong.'

export const HAZARD_DISCLAIMER =
  'Hazard flags are informational only and are not safety advice. Consult a qualified professional and the substance safety data sheet (SDS) before handling, storing or disposing of any material.'

export const HAZARD_FLAG_CAVEAT =
  'Hazard flags come from a curated dataset and simple rules - they are incomplete and are not a safety assessment.'

/** Everything, in one paragraph, for footers and first-run notices. */
export const FULL_DISCLAIMER = [
  SYNTHESIS_DISCLAIMER,
  ACCURACY_DISCLAIMER,
  HAZARD_FLAG_CAVEAT,
  HAZARD_DISCLAIMER,
].join(' ')
