# Releasing

Work happens on `develop`. `main` only moves when there is a release.

1. On `develop`, set the new version in `package.json` and in `src/manifest.ts`, and run
   `npm install` to update the lockfile.
2. Write the release's text in `release-notes/<version>.md`.
3. Commit, merge `develop` into `main`, tag that commit `v<version>`, and push
   `main` and the tag. The release workflow runs the tests and makes a draft
   release with that text.
4. Check the draft and publish it.
