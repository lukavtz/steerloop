# Isolation and finishing

## Detect before creating

```sh
git rev-parse --git-dir
git rev-parse --git-common-dir
git branch --show-current
```

- Already isolated when the two directories differ: you are in a worktree.
- If the harness has its own isolation (subagent workspace, sandbox checkout), use it. `git worktree` is the fallback, not the first choice.

## Create a worktree

```sh
git fetch origin <default>
git worktree add ../<repo>-<slug> -b <type>/<slug> origin/<default>
```

- A project-local `.worktrees/` directory only if it is ignored: `git check-ignore -q .worktrees`.
- Then install dependencies and run the baseline tests inside the new tree. A worktree without its dependencies is not isolated, it is broken.
- `git worktree list` to confirm. Never reuse a worktree that already has changes.

## Finish a branch

1. Tests green in that tree, using the project's own command.
2. The user chooses; do not choose for them:
   - merge locally: `git switch <base> && git merge --no-ff <branch>`
   - pull request: push and `gh pr create` (`references/pr.md`)
   - keep: leave it and report the path
   - discard: only on explicit request, after confirming the diff is unneeded
3. Clean up: `git worktree remove <path>`, `git worktree prune`, and delete the merged branch with `git branch -d`.

No push, merge or deletion happens before that choice.

## Parallel work

One worktree per agent, one branch per worktree. Two agents in one worktree overwrite each other's index and staging area; the failure looks like a race but is shared state.