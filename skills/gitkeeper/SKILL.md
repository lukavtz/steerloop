---
name: gitkeeper
description: "Covers git and GitHub work: commits, branches, merges and conflicts, rebases, worktrees, history recovery, pull requests, review feedback, releases, and gh output. Use when a task commits or splits changes, hits a merge or rebase conflict, rewrites or pushes a branch, recovers lost commits or a deleted branch, opens or updates a PR, answers review comments, cuts a release, or reads gh output. Never destroy uncommitted work, force-push, or bypass hooks with --no-verify."
license: MIT
compatibility: Any agent that can run shell commands. Needs git; GitHub work needs an authenticated gh. Branching conventions, default branch, and commit language are detected from the repository, not assumed.
---

# Gitkeeper — history you can trust, work you can recover

Git is the safety net. An agent that spends a user's uncommitted work, rewrites shared history, or bypasses a hook to make a task look finished has failed, however green the output.

Pair with `steerloop` for the interaction gates and `craftloop` for engineering depth when both are installed. This skill governs git and GitHub operations: where another skill (`craftloop` §9 included) describes pushing, opening a PR or merging differently, this one wins.

## Safety policy

Hard rules. A task does not override them; only the user can, in one explicit sentence.

| Never | Because |
| --- | --- |
| `git reset --hard`, `git checkout -- .`, `git restore .`, `git clean -fd` while the tree is dirty | the reflog cannot recover uncommitted changes |
| `git push --force` / `-f`; rebasing or amending a pushed shared branch | collaborators lose work |
| `--no-verify`, committed hook edits, `GIT_*` env that skips checks | hides a real failure |
| `git add -A` / `git add .` without reading the resulting list | commits secrets, junk, unrelated edits |
| rewriting someone else's commit, changing `user.*` config | it is not yours to change |
| deleting branches, tags, worktrees or stashes without naming what is lost | recovery gets expensive |

Force-pushing your own branch is allowed only as `--force-with-lease`, only after the user asked, and only when a backup branch exists.

## First, read the state

Every operation starts with the same commands; skip none:

```sh
git status --porcelain=v1 --branch --untracked-files=all
git log --oneline -5
git branch -vv
```

- Dirty tree → decide once: commit, stash, or stop. Never "tidy up" to proceed.
- Ahead or behind (shown by `status -sb`) → `git fetch` before rebasing or merging.
- Detached HEAD, or a merge/rebase/cherry-pick already in progress → finish or name it; never start a second operation on top.

## Route by task

| Task | Read |
| --- | --- |
| commit, split a dirty tree, amend, message format | `references/commits.md` |
| branch, push, PR, review, issues, stacked PR | `references/pr.md` |
| merge, rebase or cherry-pick conflict | `references/conflicts.md` |
| lost commit, deleted branch, bisect, reset semantics, revert | `references/recovery.md` |
| parallel work, isolated checkout, finishing a branch | `references/worktrees.md` |
| gh output, JSON, `gh api`, pagination, enterprise host | `references/gh.md` |
| version bump, tag, release, changelog | `references/releases.md` |

Read the one reference the task needs, not all of them.

## Branch and history

- Trunk-based by default: a short-lived branch, one logical change, merged within days. `git switch -c <type>/<slug>`.
- Rebase only commits that were never pushed. On a shared branch, merge.
- Before any rewrite: `git branch backup/<slug>-$(date +%Y%m%d%H%M)`.
- Never rebase a default branch onto itself; rebase onto the fetched remote-tracking ref, not a stale local one.
- The default branch is whatever the remote's `HEAD` says, not `main` by assumption.

## Commits

- Conventional Commits. Type and scope in English (`feat(auth):`), subject imperative, at most 72 characters, no trailing period.
- Subject language matches the repository history. Russian is fine; the type stays English.
- One logical change per commit. A subject that needs "and" is two commits.

## GitHub

- All GitHub access goes through an authenticated `gh`; never `curl` or a fetch tool against github.com.
- Machine-readable output only: `--json` plus `--jq`. Table output is for humans and changes between releases.
- Lists get `--paginate`. Enterprise hosts get `--hostname <host>` or `GH_HOST`.

## Gotchas

- `git add -p` and `git rebase -i` read from a terminal; a non-interactive shell stalls or feeds EOF and aborts. Stage explicit paths, pass `-F -` for the message, and leave `-p`/`-i` to an interactive session.
- `--force-with-lease` rejected as `stale info` means the remote moved since the last fetch. That is the protection working, not a transient error; fetch, read the new commits, then decide. `--force` throws the check away.
- A branch's reflog dies with the branch: after deletion `git reflog show <branch>` fails, and the commits are reachable only through `git fsck --lost-found` until gc prunes them. Create the backup branch before deleting.
- `git restore .` restores the working tree from the index, not from HEAD: staged edits survive and later unstaged edits are lost. `git restore --staged` only unstages.
- `git clean -fd` removes untracked files and directories but leaves ignored files (`-x`) and nested repositories (`-ff`). Run it with `-n` first; untracked work has no reflog.
- In a conflicted merge, `git diff` prints a combined diff that hides the common base. Read `git show :1:<file>` (base), `:2:` (ours) and `:3:` (theirs).
- A failing `git stash pop` keeps the stash entry: the restore conflicted, nothing was dropped. `git stash apply` never drops it, so prefer it while unsure.
- `git branch -d` refuses an unmerged branch; that refusal is the check firing. `-D` deletes the last reference, so confirm with `git log <base>..<branch>` first.
- `gh api` targets github.com even inside an Enterprise checkout, while `gh pr` and `gh issue` take the host from the remote. Pass `--hostname <host>` on every `gh api` call there.
- `git status -sb` ahead/behind counts compare against the last fetched remote-tracking ref, so a stale `origin/*` makes them wrong. Fetch before reading them as push state.

## Done means

Run `git status --porcelain=v1 --branch` after the last operation and show it. "Pushed", "created", "merged" and "passed" appear in a report only next to the command output that proves it. A blocked operation reports the exact command, the error, and what was left untouched.

## Before you report

- [ ] The described state matches `git status --porcelain=v1 --branch`.
- [ ] Every command named in the report actually ran, and its output is the one reported.
- [ ] Nothing is half-finished: no merge, rebase, cherry-pick or bisect in progress, and no staged or stashed leftovers the user did not ask for.
