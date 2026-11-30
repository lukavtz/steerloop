# Releases and changelog

## Decide the version

| Change | Bump |
| --- | --- |
| breaking public contract | major |
| new capability, still compatible | minor |
| fix, performance, shipped docs | patch |

The decision comes from observable behavior, not from the size of the diff.

## Prepare

- Green CI on the exact commit to be tagged: `git rev-parse HEAD`, then `gh pr checks <n>` or `gh run list --branch <b>`.
- Feed the changelog from conventional commits since the last tag:

```sh
git log --no-merges --pretty='%s' "$(git describe --tags --abbrev=0)"..HEAD
```

- Group by Keep a Changelog sections: Added, Changed, Deprecated, Removed, Fixed, Security. Write user-visible wording, not commit titles.
- The manifest version, the lockfile and the tag must agree. A tag that disagrees with the manifest is a bug, not a detail.

## Tag and release

```sh
git tag -a v1.4.0 -m "v1.4.0"
git push origin v1.4.0
gh release create v1.4.0 --title "v1.4.0" --notes-file CHANGELOG-section.md --draft
```

- `--generate-notes` produces a starting point; review every line it wrote before publishing.
- Annotated tags only: lightweight tags lose author and date.
- Never move or re-tag a published version. Cut a new patch instead.

## Verify

```sh
git tag --list 'v*' --sort=-v:refname | head -5
gh release view v1.4.0 --json url,isDraft,assets
```

Report the release URL from that output, not from memory.