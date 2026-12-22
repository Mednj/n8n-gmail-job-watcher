# Gmail to Job Watcher

An [n8n](https://n8n.io) workflow that reads recruiters' replies in Gmail and updates the matching
application in [Job Watcher](https://github.com/Mednj/job-watcher). A clear rejection is marked as
rejected on its own; interviews, offers and doubtful cases arrive as a Telegram message for you to handle.

<p>
  <img src="https://github.com/Mednj/n8n-gmail-job-watcher/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"/>
  <img src="https://img.shields.io/badge/n8n-self--hosted-EA4B71?logo=n8n&logoColor=white" alt="n8n"/>
  <img src="https://img.shields.io/badge/Claude-Haiku_5.5-D97757?logo=anthropic&logoColor=white" alt="Claude Haiku 5.5"/>
  <img src="https://img.shields.io/badge/Runs_on-home_server-E95420?logo=ubuntu&logoColor=white" alt="Home server"/>
</p>

![The workflow after a run: 9 emails in, 7 read by Claude, 3 applications updated, 4 Telegram messages](docs/images/workflow-run.webp)

<sub>All screenshots use invented companies and emails, with local stand-ins for Claude, Telegram and Gmail.</sub>

## Why

Job Watcher tracks every application, but the statuses had to be updated by hand. Interviews get
handled the day they arrive; the other answers are easy to forget, so the list slowly stops telling
the truth. This keeps it accurate without anyone having to think about it.

## What you see

| Trial mode: says what it would do | Live: does it, then tells you |
|---|---|
| <img src="docs/images/telegram-trial.webp" width="380" alt="Trial messages: nothing was changed, would mark as rejected"/> | <img src="docs/images/telegram-live.webp" width="380" alt="Live messages: marked as rejected, and two that need a person"/> |

<sub>The messages of the demo run, drawn as a Telegram chat.</sub>

The result in Job Watcher, where the key this workflow uses is also created:

![Job Watcher: the Automation section and two applications marked as rejected](docs/images/job-watcher.webp)

## How it works

```mermaid
flowchart LR
    gmail["📧 Gmail<br/>new email (IMAP)"] --> filter{"Looks like a reply<br/>to an application?"}
    filter -->|no| stop["Ends here,<br/>never sent to the AI"]
    filter -->|yes| claude["🤖 Claude Haiku<br/>outcome, company, job title"]
    claude --> kind{"Outcome"}
    kind -->|"received / other"| stop2["Ends here"]
    kind -->|"rejected, interview, offer"| match["🔎 Match with the<br/>tracked applications"]
    jw[("Job Watcher<br/>applications")] --> match
    match -->|"clear rejection"| update["✅ Set status to rejected"]
    match -->|"anything else"| ask["💬 Telegram:<br/>please check"]
    update --> jw
    update --> told["💬 Telegram: done"]
```

1. **Filter.** Job alerts, newsletters and anything without a word about an application stop here.
2. **Read.** Claude returns three fields in a fixed form: the outcome, the names of the company and
   the job title. A sentence such as "without an answer within four weeks, consider it a no" counts
   as received, not rejected.
3. **Match.** Plain code, not AI, compares company, title, place and dates
   ([`src/match.js`](src/match.js)). Rare words in a title count more than common ones, the same job
   posted on two boards is treated as one, and an application sent after the email is ruled out.
4. **Act.** Only a rejection with one clear match is updated. If two applications are too close to
   call, you get both names and decide.

![Claude's answer next to the fields the workflow keeps](docs/images/claude-answer.webp)

### Safe by design

- **Trial mode** is on until you turn it off: every message says what would change, nothing is updated.
- **An email cannot give orders.** Its text only ever fills those three fields, whatever is written in it.
- **The key is limited.** Job Watcher's automation key can list one account's applications and change
  their status, nothing else.
- **Failures are said out loud.** If Claude, Job Watcher or an update fails, you get a message; nothing
  is skipped silently.
- **Email contents are not kept:** n8n does not store successful runs of this workflow.

## Set it up

You need n8n, a Job Watcher account, a Telegram bot and a Claude API key.

1. In n8n, create a workflow and choose **Import JSON** with
   [`workflow/gmail-job-watcher.json`](workflow/gmail-job-watcher.json).
2. Add the four keys, on the steps marked in red:

   | Step | Key | Where it comes from |
   |---|---|---|
   | New email in Gmail | IMAP: `imap.gmail.com`, port 993, SSL | A Google [app password](https://myaccount.google.com/apppasswords) |
   | Claude reads the email | Anthropic | [console.anthropic.com](https://console.anthropic.com/) |
   | Get my applications, Set status to rejected | Bearer Auth | Job Watcher > My applications > Automation > Create key |
   | Tell me on Telegram (both) | Telegram | [@BotFather](https://t.me/BotFather) |

3. In the **Settings** step, enter your Telegram chat ID and the address of Job Watcher.
4. Publish. It reads the emails of the day, then each new one as it arrives.
5. When the trial messages look right, set `trial_mode` to `false` and publish again.

## Development

The workflow file is generated: edit `src/`, then build. No dependencies, only Node 22 or later.

```bash
npm run build     # src/ -> workflow/gmail-job-watcher.json
npm test          # unit tests, with n8n's inputs simulated
npm run check     # the file is up to date and holds no key, chat ID or private address
N8N_IMAGE=docker.n8n.io/n8nio/n8n:3.6.8 bash scripts/verify-preprod.sh   # the whole workflow in a real n8n
```

```
src/                 the code of each step, Claude's instructions, the workflow's layout
workflow/            the file n8n imports
tests/               unit tests, demo data, and a run in a real n8n with local stand-ins
scripts/             build, isolated check, release into n8n, runner setup
docs/CI_CD.md        how a change reaches the server
```

## CI/CD

A merge into `dev` is tested in a real n8n on GitHub's runner and, at the same time, in a throwaway
copy of the server's own n8n. When both pass, the commit moves to `test`, `pre-prod` and `main` and is
released into n8n. A release changes the code only: keys, trial mode and chat ID stay as they are on
the server, and the previous version is put back if anything fails. Details: [docs/CI_CD.md](docs/CI_CD.md).

## Related

- [job-watcher](https://github.com/Mednj/job-watcher): finds the offers and tracks the applications.
- [mcp-integration-for-job-application](https://github.com/Mednj/mcp-integration-for-job-application):
  lets Claude answer questions about them.
