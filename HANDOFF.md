# HANDOFF: continue here on another PC

> For Claude Code on the next PC: read this whole file first and follow it. This file lives only on the branch
> `shottikina-handoff` and must never reach `main`. Delete the branch when it is no longer needed.

## Project

সত্যি কিনা · ShottiKina (repo `urmee111/shottikina`), for Bangladeshi migrant workers, entered in **GenHacks Open**.

- Submission deadline: **27 Dec 2026, 04:00 Bangladesh time**. 26 Dec is the owner's video day.
- Code work stopped at the end of 25 Dec. **Production is frozen from 27 Dec to 7 Jan**: no merges to `main` and
  no production changes in that time unless the owner asks for them in the conversation.
- Live: client https://shottikina.vercel.app (Vercel), API https://probashi-shield.onrender.com (Render), Supabase database.
- The owner writes in Bangla or Banglish. Reply in plain Bangla/Banglish and explain technical terms.
- When asking the owner a question, use clickable multiple-choice options.

## Standing rules (from the owner)

- Claude may commit, push, open PRs and merge in the owner's name without asking. CI (server, client, e2e) must be green first. Check the live site after merging. In practice the auto-mode check refuses `gh pr merge`, so the owner merges on GitHub and says "merged".
- **No Claude attribution:** no `Co-Authored-By` line in commits, no "Generated with Claude Code" in PRs.
- **Never commit the local `docs/` folder.** Always use `git add -A -- . ':!docs'`. Use one branch and one PR per piece of work, from `main`.
- Never ask for or accept `DATABASE_URL`, passwords or API keys in chat. The owner runs production migrations from `server/` with `npm run db:init -- --schema-only`. Keys go only into Render → Environment or the local `server/.env`.
- Do not write to the demo accounts (Rahim, Karim, Fatema) on production without asking.
- Never rename the DB schema `probashi_shield`, the role `probashi_app`, `ps_token`/`ps_user`, or the assistant "প্রবাসী সহায়ক · Probashi Sahayak".
- No hotline number unless it is verified on an official government site. RAIMS data: fetch server-side at most daily; store only licence no, name, status and validity.
- Ask before adding any new paid service. Azure Speech uses the **Free F0** tier.
- Benchmark honesty: tune only on dev sets. Measure a held-out set **once**, after the rules are frozen. `final2` is the frozen headline result; never re-tune on it or quote a changed `final2`.
- After-arrival rules (#35): official sources with dates only; leave out anything that cannot be verified.

## Setup on the new PC

```
git clone https://github.com/urmee111/shottikina.git   # or: git fetch && git checkout main && git pull
cd shottikina/server && npm install
cd ../client && npm install
```

- `server/.env` is not in git. The owner fills it from `server/.env.example`.
- Without a test database, server tests skip the 2 DB suites locally; CI runs them and requires `# skipped 0`.
- `gh` (GitHub CLI) must be installed and signed in for PRs and CI checks.
- Many files use CRLF line endings. For multi-line edits use the Edit tool or a node script that keeps line endings.

## State of `main` (26 Dec, commit `e8bf43a`)

All work is merged, CI is green, and the live site was checked after each merge.

- **#32 (PR #51):** scam-compound job lures. Rule frozen; on the held-out `compound-final` set 22 of 24 lures are High (10 before), 1 of 24 honest messages High. Shown on `/method`.
- **#34 (PR #52):** "Did you end up paying?" follow-up 3 days after a worker's high-risk check; totals on `/method`. Table `scam_followups`.
- **#30 (PR #53):** share a checked message, anonymised and with consent, on the web and in the Telegram bot; staff label them in `/ask`. Table `shared_messages`.
- **#35 (PR #54):** official after-arrival rules with sources and dates for Saudi Arabia, the UAE and Singapore in `client/src/data/officialGuide.js`. Qatar and Malaysia were left out: their official pages could not be loaded to verify (403 / timeout).
- **#23 (PR #55):** Bangla read aloud. `POST /api/assistant/speech` (signed in, 20 per 10 min) masks personal details and asks Azure Speech for `bn-BD-NabanitaNeural`; with no key or an Azure failure it returns 503 and the chat uses the browser voice. Live route answers 401 without sign-in, as it should.
- The owner ran the migrations for both new tables. The API has **87 routes** in `server/test/authorizationMatrix.test.js`.

## Open items

1. **Azure Speech key (owner, before the 27 Dec freeze if possible).** On the "Azure for Students" subscription, creating the Speech resource in Southeast Asia failed with `RequestDisallowedByAzure`: the subscription only allows some regions. Either find the allowed list (Portal → Policy → Assignments → "Allowed resource deployment regions" → Parameters) or try in order: Central India, East Asia, Japan East, East US, always with **Free F0**. Then put `AZURE_SPEECH_KEY` (KEY 1) and `AZURE_SPEECH_REGION` (region code, e.g. `centralindia`) in Render → Environment and redeploy. No code change is needed for any region. To test: sign in with the owner's own account, ask the chat something in Bangla, press "পড়ে শোনান".
2. **Qatar and Malaysia after-arrival rules (after 7 Jan).** Only if the owner can open the official pages (hukoomi/gco for Qatar, jtksm for Malaysia) and the rules can be verified with dates.
3. **#28** is the owner's submission checklist (video, GenHacks AI-use rules, final check, Devpost submit).
4. Not doable for now: **#29** (Azure ML GPU model; only if GPU quota is above 0 and it beats the current checks on an unseen set), **#31** (WhatsApp needs Meta business verification), **#33** (partner outreach is the owner's work).

The owner's own task list and video script may be in a local `docs/` folder synced outside git; never commit it.
