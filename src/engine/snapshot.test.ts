import { describe, expect, it } from 'vitest'
import { buildResultSet } from './resultSet'

/**
 * Seeded engine snapshots (EF-55). A mismatch fails CI and must be reviewed
 * before updating with `vitest -u`.
 */
describe('seeded engine snapshots', () => {
  it('matches the stored output for a seeded result set', () => {
    const results = buildResultSet({ pool: ['H', 'O', 'Na', 'Cl'], count: 8, seed: 11 })
    const projected = results.map((result) => ({
      formula: result.formula,
      rank: result.rank,
      score: result.score,
      oxidation: result.evaluation.oxidation.assignments.map(
        (assignment) => `${assignment.symbol}${assignment.state}`,
      ),
      bonds: result.evaluation.bonding.bonds.map(
        (bond) => `${bond.pair.join('-')}:${bond.bondOrder.value}`,
      ),
      materialClass: result.evaluation.material.materialClass.value,
      bandGap: result.evaluation.electronic.bandGapEv.value,
    }))
    expect(projected).toMatchSnapshot()
  })

  it('is deterministic for the same seed', () => {
    const run = () =>
      buildResultSet({ pool: ['Fe', 'O', 'C'], count: 5, seed: 3 }).map((result) => result.score)
    expect(run()).toEqual(run())
  })
})
