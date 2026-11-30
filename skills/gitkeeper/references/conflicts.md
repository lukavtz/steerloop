# Conflicts

## Detect the operation

```sh
git status                    # "Unmerged paths", "rebase in progress", "cherry-pick"
git diff --name-only --diff-filter=U
git log --oneline --merge -5
```

A rebase replays commits one at a time, so the same conflict may return for every commit that touched the file.

## Understand both sides before editing

```sh
git log --oneline -5 HEAD -- <file>
git log --oneline -5 MERGE_HEAD -- <file>
git show :1:<file>    # common base
git show :2:<file>    # ours
git show :3:<file>    # theirs
```

Read the commit messages, the PR and the issue behind each side. Resolve from intent, not from the markers.

## Resolve

- Preserve both intents where they compose.
- Where they cannot compose, keep the side that serves the operation's stated goal and record the trade-off in the merge commit message.
- Never invent behavior that neither side wrote.
- Never take `-X ours` or `-X theirs` as a file-level shortcut.
- Keep both sides' tests, then run them.

## Finish

```sh
git add <resolved files>
git merge --continue        # merge
git rebase --continue       # rebase
git cherry-pick --continue  # cherry-pick
```

Then run the project's checks: typecheck, tests, formatter. Fix what the merge broke. Never edit a test to match a broken merge.

## Abort policy

Resolve by default. `--abort` only when the user explicitly asks, or the operation cannot complete without discarding their work; state what will be discarded.

## Verify the result

```sh
git diff <target>...HEAD --stat    # what actually differs after the merge or rebase
git log --oneline --graph -10
```

If `rerere` is enabled, confirm its automated resolution rather than trusting it: re-read the touched hunks.