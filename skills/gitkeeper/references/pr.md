# Pull requests

## Create

1. Check what will land: `git status -sb`, `git log --oneline @{u}..` (unpushed), `git diff origin/<default>...HEAD --stat`.
2. Push: `git push -u origin HEAD`.
3. Open the PR with a body file, so quotes and newlines survive:

```sh
gh pr create --base main --head "$(git branch --show-current)" \
  --title "feat(auth): rotate refresh tokens on reuse" --body-file pr.md --draft
```

- Title follows the commit convention. Draft until the branch is ready for review.
- Body: problem, change, verification (commands and their results), risks and rollback, linked issue.
- Report the URL that `gh` prints, not one assembled by hand.

## Update

- New commits: push; the PR follows.
- Title or body: `gh pr edit <n> --title ... --body-file ...`.
- Base branch: `gh pr edit <n> --base <branch>`.

## Checks

```sh
gh pr checks <n>                 # non-zero exit when a check failed
gh pr checks <n> --watch --interval 30
gh run view <run-id> --log-failed
```

Report the failing job and the first real error, not the whole log.

## Review a PR

```sh
gh pr view <n> --json title,body,files,commits,reviews,comments,statusCheckRollup
gh pr diff <n> --patch
```

- Review the diff, not the description. Every finding names a path and line.
- Posting comments or reviews requires the user's request; drafting is the default.
- Two axes, like a maintainer: does the change follow the repository's standards, and does it match the stated requirement.

## Address review feedback

Work item by item. For each thread: quote it verbatim, decide act or reply, and record the reason.

- One commit per feedback item where it reads cleanly; the reply can then point at a SHA.
- Push before replying with a SHA, and prove reachability first: `git fetch origin refs/pull/<n>/head && git merge-base --is-ancestor <sha> FETCH_HEAD`.
- Reply inside the thread, not as a new top-level comment:

```sh
gh api repos/{owner}/{repo}/pulls/<n>/comments/<comment_id>/replies -f body=@reply.md
```

- Resolve a thread only after its reply is posted:

```sh
gh api graphql -f query='mutation($id:ID!){resolveReviewThread(input:{threadId:$id}){thread{isResolved}}}' -f id=<thread-id>
```

- Re-request review from the humans whose feedback was addressed:

```sh
gh api -X POST repos/{owner}/{repo}/pulls/<n>/requested_reviewers -f 'reviewers[]=<login>'
```

## Merge

- Only on explicit request, with required reviews and all checks green.
- Match the repository's history style: `gh pr merge <n> --squash --delete-branch` only when squash is what it uses.
- Never merge past branch protection, with a conflicted base, or by bypassing checks.

## Stacked PRs

`gh extension install github/gh-stack`, then `gh stack submit`: each layer is one PR based on the layer below. Read the stack design before creating one; a two-commit change does not need a stack.

## Other hosts

On GitHub Enterprise Server every `gh api` call needs `--hostname <host>`; `gh pr` and `gh issue` take the host from the remote.