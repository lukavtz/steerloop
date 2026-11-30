# Recovery

## Before anything

`git status`. Do not run a second state-changing command while recovering.

## Reflog

```sh
git reflog                  # every HEAD movement
git reflog show <branch>    # a branch's own history; deleted with the branch
git fsck --lost-found       # dangling commits after a lost branch
git branch recovered <sha>  # attach it back
```

Limits: reachable reflog entries expire after 90 days, unreachable ones after 30 (`gc.reflogExpire`, `gc.reflogExpireUnreachable`). Uncommitted changes are never in the reflog.

## Reset semantics

| Command | Index | Working tree | Uncommitted edits |
| --- | --- | --- | --- |
| `--soft` | kept | kept | kept |
| `--mixed` (default) | reset | kept | kept |
| `--hard` | reset | reset | **lost** |

`--hard` only with a clean tree, or after `git stash push -u` plus a backup branch. The reflog restores commits, not edited files.

## Undo a published commit

```sh
git revert <sha>        # a new commit; safe on shared branches
```

Never reset or force a shared branch to undo something others may have pulled.

## Stash

```sh
git stash push -u -m "<why>"   # -u includes untracked files
git stash list
git stash show -p stash@{0}
```

`git stash pop` keeps the entry when restoring conflicts; `git stash apply` never drops it. Prefer `apply` while unsure.

## Cherry-pick

```sh
git cherry-pick <sha>        # one commit
git cherry-pick A..B         # exclusive start
git cherry-pick -n <sha>     # stage without committing
```

Conflicts are handled like a merge (`references/conflicts.md`).

## Bisect

```sh
git bisect start HEAD <good-sha>
git bisect run <cmd>      # exit 0 good, 1 bad, 125 skip
git bisect reset
```

A dirty tree makes bisect results meaningless: commit or stash first.

## Worktrees

```sh
git worktree list
git worktree prune
git worktree remove <path>   # refuses on a dirty tree; --force only after inspection
```

## Lost file content

```sh
git restore --source=<sha> -- <path>
git show <sha>:<path> > <path>
```

## Last resort, in order

1. `git reflog` for the commit.
2. `git fsck --lost-found` for the object.
3. `git stash list` for the edits.
4. Ask the user before any reconstruction that discards something else.