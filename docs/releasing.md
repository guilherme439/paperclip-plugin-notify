# Releasing

1. Set the new version in `package.json` and in `src/manifest.ts`, and run
   `npm install` to update the lockfile.
2. Write the release's text in `release-notes/<version>.md`.
3. Commit, then tag the commit `v<version>` and push the tag. The release workflow
   runs the tests and makes a draft release with that text.
4. Check the draft and publish it.
