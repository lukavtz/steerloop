# gh

## Rules

- Anything on a GitHub host goes through `gh`: it carries the authenticated token and the API rate limit. Never `curl`, `wget` or a fetch tool against github.com.
- Parse structured output only: `--json` plus `--jq`. The table format is for humans and changes between releases.
- Every list gets `--paginate`, or you read page one of N.
- `gh api` is the escape hatch when no subcommand fits; GraphQL through `gh api graphql`.

## Common shapes

```sh
gh pr view 12 --json number,title,state,isDraft,mergeable,headRefName,baseRefName,url
gh pr list --state open --limit 50 --json number,title,author --jq '.[] | "\(.number)\t\(.title)"'
gh issue list --search "is:open label:bug sort:updated-desc" --json number,title
gh run list --limit 10 --json databaseId,conclusion,workflowName,headBranch
gh run view <id> --log-failed
gh release list --json tagName,isLatest
```

## API

```sh
gh api repos/{owner}/{repo}/pulls/12 --jq '.head.sha'
gh api repos/{owner}/{repo}/issues/12/comments --paginate --jq '.[].body'
gh api graphql -f query='query($o:String!,$r:String!,$n:Int!){
  repository(owner:$o,name:$r){pullRequest(number:$n){
    reviewThreads(first:100){nodes{id isResolved isOutdated}}}}}' -F o=<owner> -F r=<repo> -F n=12
```

- REST paths are relative to the host; `{owner}` and `{repo}` resolve inside a checkout.
- Batch with GraphQL instead of N REST calls: rate limits are per token, not per call type.

## Non-interactive behavior

In a non-TTY session gh skips the pager, strips color and fails instead of prompting (`must provide --title and --body when not running interactively`). Pass every required flag. There is no `--no-pager` flag, and `GH_PAGER` is not needed.

## Auth and hosts

```sh
gh auth status
gh auth switch --user <login>
GH_HOST=github.example.com gh api ...
gh api --hostname github.example.com ...
```

On GitHub Enterprise Server, plain `gh api` still targets github.com even inside an Enterprise checkout. Pass the host explicitly.

## Safety

- Mutating commands (`pr merge`, `release delete`, `repo delete`, `api -X DELETE`, `issue close`, `secret set`) need the user's go-ahead.
- Never print a token: `gh auth token` reveals one.
- A non-zero exit is a failure to report, not a reason to retry blind.