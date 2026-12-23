# Releasing Element Forge

Element Forge follows semantic versioning (`MAJOR.MINOR.PATCH`) and is archived
on Zenodo for citable releases.

## Checklist

1. **Tests and build**: `npm run test:run` and `npm run build` must pass.
2. **Version**: `npm version <x.y.z> --no-git-tag-version` (updates
   `package.json` and the lockfile).
3. **CITATION.cff**: bump `version` and `date-released`.
4. **Docs**: update `docs/` (methodology, glossary) and the README if behaviour
   changed.
5. **Commit**: `chore(release): v<x.y.z>`.
6. **Tag and push**:
   ```bash
   git tag v<x.y.z>
   git push origin main --tags
   ```
   The `Release` workflow runs the tests, builds, and creates a GitHub Release
   with generated notes.
7. **Zenodo DOI**: enable the repository in
   [Zenodo's GitHub settings](https://zenodo.org/account/settings/github/)
   (once, by the repository owner). Zenodo archives each new GitHub Release and
   mints a DOI automatically.
8. **Record the DOI**: add it to `CITATION.cff` (`doi:`), the README badge and
   the GitHub Release notes.
9. **Deploy**: rebuild and deploy the production site (see the deployment notes
   in issue #69).

## Notes

- The Zenodo GitHub integration is configured on zenodo.org by the account
  owner - CI cannot enable it.
- `.zenodo.json` carries the archive metadata (title, creators, license).
- A DOI is permanent: never reuse one for a different release.
