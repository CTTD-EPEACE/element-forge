import { describe, expect, it } from 'vitest'
import citation from '../../CITATION.cff?raw'
import zenodoText from '../../.zenodo.json?raw'
import pkg from '../../package.json'

const zenodo = JSON.parse(zenodoText) as {
  title: string
  license: string
  creators: { name: string }[]
}

describe('CITATION.cff', () => {
  it('has the required fields and no placeholders left', () => {
    for (const key of [
      'cff-version:',
      'message:',
      'title:',
      'version:',
      'date-released:',
      'abstract:',
      'type:',
      'license:',
      'repository-code:',
      'url:',
      'authors:',
    ]) {
      expect(citation, key).toContain(key)
    }
    expect(citation).toMatch(/cff-version:\s*1\.2\.0/)
    expect(citation).toContain('CTTD EPEACE PRIVATE LIMITED')
    expect(citation).not.toContain('TODO')
  })

  it('matches the package version', () => {
    expect(citation).toContain(`version: ${pkg.version}`)
  })
})

describe('.zenodo.json', () => {
  it('carries archive metadata for the same owner', () => {
    expect(zenodo.title).toBe('Element Forge')
    expect(zenodo.creators[0].name).toBe('CTTD EPEACE PRIVATE LIMITED')
    expect(zenodo.license.length).toBeGreaterThan(0)
  })
})
