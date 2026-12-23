# How a change reaches n8n

Same branches as [Job Watcher](https://github.com/Mednj/job-watcher/blob/main/docs/CI_CD.md), which
also carries out the release: its runner is the only one on the home server.

[![Pull request, merge, tests, promotion, check on the home server, release to n8n, with the previous version put back if anything fails](images/release.webp)](images/release.png)

<sub>Made in Lucidchart, animated afterwards. Click for the still picture.</sub>

The server side is the workflow
[Release n8n workflow](https://github.com/Mednj/job-watcher/actions/workflows/n8n-release.yml) in the
Job Watcher repository. It looks at `main` here twice an hour and only releases a commit whose
**Tests in a real n8n** passed. **Run workflow** on that page releases at once.

## What a release changes, and what it leaves alone

`scripts/deploy.sh` finds the workflow by name in the running n8n, and takes:

| From GitHub | From the server |
|---|---|
| the steps and their code | the keys (by reference; they are never read) |
| Claude's instructions | the Settings values: trial mode, chat ID, addresses |
| new settings, with their default value | the last email read, so none is read twice |

If the workflow is not published, the new version is imported but stays off. If nothing changed, n8n is
not restarted. The last ten versions are kept in `~/n8n-gmail-job-watcher-backups` on the server.

Changes made to the steps in n8n's editor are replaced by the next release: make them here.

## First-time setup

Import the workflow by hand and add its keys ([README](../README.md#set-it-up)). Releases find it by its
name from then on. This repository needs no runner and no secret.

## Stopping or doing it by hand

- **Hold a change at `dev`:** put `[no-prod]` in the pull request title, or set `AUTO_PROMOTE` to `false`.
- **Releases that change `.github/workflows`:** GitHub's workflow token cannot push them. Fast-forward
  by hand with `git push origin <sha>:test <sha>:pre-prod <sha>:main`; the server picks it up from `main`.
- **Go back:** revert the commit in a pull request, or import a file from the backup folder in n8n.
