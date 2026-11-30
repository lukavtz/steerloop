# Commits

## 1. Inspect

```sh
git status --porcelain=v1 --untracked-files=all
git diff --stat
git diff --cached --stat
git log --oneline -10
```

Read the last ten subjects before writing one: they set the language, the scope vocabulary and the level of detail.

## 2. Split the work

One commit = one reason to revert.

- Group by concern, not by file count: a fix and its test are one commit; two unrelated fixes are two.
- Stage explicit paths: `git add path/a path/b`. Never `-A`.
- A file that contains two concerns needs interactive staging: `git add -p <path>`, and only when the interface supports interactive input. Otherwise commit the file whole inside the commit that owns most of it, and say so in the report.
- Generated files, lockfiles and pure formatting churn get their own commit whose subject says why.
- Secrets are never staged: check `git diff --cached` for keys, tokens, `.env`, credentials before committing.

## 3. Write the message

```
<type>(<scope>): <subject>

<body: what changed and why, wrapped at 72>

<footers>
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

- Scope: module or area, lowercase, no spaces.
- Subject: imperative ("add", not "added" or "adds"), at most 72 characters, no period.
- Body: the why and the trade-off. The diff already shows what.
- Footers: `Refs: #123`, `Closes #123`, `BREAKING CHANGE: <what breaks and how to migrate>`.

Russian subject is fine when the history is Russian:

```
fix(кэш): не терять запись при повторном чтении
```

A breaking change is marked in the header as `feat(api)!: ...` and explained in the footer.

## 4. Commit

```sh
git commit -F - <<'MSG'
feat(auth): rotate refresh tokens on reuse

A replayed refresh token now fails closed and the token family
is re-issued once, so a stolen token cannot outlive its use.

Closes #412
MSG
```

The heredoc keeps quotes, newlines and Cyrillic intact; chained `-m` flags mangle all three.

Hooks run. A failing hook is a finding to report, not an obstacle to remove; `--no-verify` is banned.

## 5. Verify

```sh
git show --stat HEAD
git log -1 --format='%H%n%s%n%n%b'
```

## Amend, fixup, split

- Own, unpushed commit → `git commit --amend` for message or content. Run `git show HEAD` first: amend replaces that commit.
- Pushed commit → a new commit. Never amend what someone else may have pulled.
- `git commit --fixup=<sha>` plus `git rebase -i --autosquash` only for local history.
- Splitting an existing commit keeps all changes staged and discards nothing: `git reset --soft HEAD~1`, then stage per concern and commit again.