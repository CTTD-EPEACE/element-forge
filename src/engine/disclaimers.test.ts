import { describe, expect, it } from 'vitest'
import {
  ACCURACY_DISCLAIMER,
  FULL_DISCLAIMER,
  HAZARD_DISCLAIMER,
  HAZARD_FLAG_CAVEAT,
  SYNTHESIS_DISCLAIMER,
} from './disclaimers'

describe('disclaimers', () => {
  it('state the three caveats explicitly', () => {
    expect(FULL_DISCLAIMER).toContain(SYNTHESIS_DISCLAIMER)
    expect(FULL_DISCLAIMER).toContain(ACCURACY_DISCLAIMER)
    expect(FULL_DISCLAIMER).toContain(HAZARD_FLAG_CAVEAT)
    expect(FULL_DISCLAIMER).toContain(HAZARD_DISCLAIMER)
  })

  it('never imply the output is a procedure or a safety assessment', () => {
    expect(SYNTHESIS_DISCLAIMER).toMatch(/does not provide synthesis instructions/i)
    expect(HAZARD_FLAG_CAVEAT).toMatch(/not a safety assessment/i)
    expect(HAZARD_DISCLAIMER).toMatch(/not safety advice/i)
  })
})
