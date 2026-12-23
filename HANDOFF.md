# HANDOFF: continue here on another PC

> For Claude Code on the next PC: read this whole file first and follow it. Delete this file in the last commit
> before the #32 PR is merged; it must not reach `main`.

## Project

সত্যি কিনা · ShottiKina (repo `urmee111/shottikina`), for Bangladeshi migrant workers, entered in **GenHacks Open**.

- Deadline: **27 Dec 2026, 04:00 Bangladesh time**. The owner records the video on **26 Dec** (the whole day).
- Code work stops at the **end of 25 Dec**. Production is frozen from 27 Dec to 7 Jan.
- Live: client https://shottikina.vercel.app (Vercel), API https://probashi-shield.onrender.com (Render), Supabase database.
- The owner writes in Bangla or Banglish. Reply in plain Bangla and explain technical terms.

## Standing rules (from the owner)

- Claude may commit, push, open PRs and merge in the owner's name without asking. CI (server, client, e2e) must be green first. Check the live site after merging.
- **No Claude attribution:** no `Co-Authored-By` line in commits, no "Generated with Claude Code" in PRs.
- **Never commit the local `docs/` folder.** Always use `git add -A -- . ':!docs'`. Use one branch and one PR per piece of work, from `main`.
- Never ask for or accept `DATABASE_URL`, passwords or API keys in chat. The owner runs production migrations from `server/` with `npm run db:init -- --schema-only`. Keys go only into Render → Environment or the local `server/.env`.
- Do not write to the demo accounts (Rahim, Karim, Fatema) on production without asking.
- Never rename the DB schema `probashi_shield`, the role `probashi_app`, `ps_token`/`ps_user`, or the assistant "প্রবাসী সহায়ক · Probashi Sahayak".
- No hotline number unless it is verified on an official government site. RAIMS data: fetch server-side at most daily; store only licence no, name, status and validity.
- Ask before adding any new paid service. Azure Speech uses the **Free F0** tier. The owner has about $80 of Azure credit.
- Benchmark honesty: tune only on dev sets. Measure a held-out set **once**, after the rules are frozen. `final2` is the frozen headline result; never re-tune on it or quote a changed `final2`.

## Setup on the new PC

```
git fetch
git checkout shottikina-compound-wip
cd server && npm install
cd ../client && npm install
```

`server/.env` needs `GEMINI_API_KEY` (the owner adds it). Without a database, server tests skip the DB tests; CI runs them.

## Current task: issue #32 (scam-compound job lures)

Branch `shottikina-compound-wip` (not merged).

**Done:**

- `benchmark/generate-compound.js`: Gemini writes a set. Use `dev` for tuning, or `final` once after freezing. It saves after every batch and resumes.
- `benchmark/compound-dev.jsonl`: 48 messages (24 scam, 24 honest, in bn, banglish and en).
- `benchmark/compound.js`: run `node compound.js dev` to see every dev message, or `node compound.js final` to write `compound.json`.
- `server/services/scamDetector.js`: the `scamCompound` rule is widened with `compoundAware`, `compoundJob` and `compoundPlace` (Thailand, Bangkok, Golden Triangle, Sihanoukville, Myawaddy, Southeast Asia; office, marketing, translation, support and similar jobs). Warnings and questions are excluded.
- On compound_dev, scams marked "High risk" went from 11 to 21 of 24. Honest messages marked "High risk" went from 0 to 1.

**Next:**

1. `node benchmark/compound.js dev`: fix the one honest message that `scamCompound` marks High. Tune on dev only.
2. Check that the `final2` predictions in `benchmark/run.js` are unchanged by the new rule. Compare against `benchmark/predictions.csv` without rewriting `results.json`. If they change, keep the published numbers and say so honestly.
3. Freeze by committing. Then run `node benchmark/generate-compound.js final` and `node benchmark/compound.js final` **once** (this writes `compound.json`). No tuning after that.
4. Show the result:
   - on `/method` (`client/src/pages/MethodPage.jsx` and the en/bn keys in `client/src/i18n/`);
   - in `benchmark/README.md` and `HACKATHON_SUBMISSION.md`.
5. Add a unit test for the rule. Run `npm test` in `server/` and `npx vite build` in `client/`.
6. Delete this file. Open a PR with "Closes #32", wait for CI to go green, merge, and check the live site.

## After #32, in this order (all by 25 Dec)

1. **#34:** with the worker's permission, a few days after a high-risk check, ask in the app "Did you end up paying?". Publish the totals on `/method`. Needs a new table.
2. **#30:** with consent, share a check's message, with names and numbers removed (`maskMessage`), on the website and in the Telegram bot. This helps build a real test set. Needs a new table.
3. **#35:** after-arrival rules for the 6 guide countries: changing employer, wage claims, embassy complaint steps. Use official sources with dates only, and leave out anything that cannot be verified.
4. **#23:** Azure Speech `bn-BD` text-to-speech, server endpoint, key from env, rate limit, with the browser voice as fallback. The owner sets `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` in Render.

#30 and #34 add tables, so tell the owner to run one migration at the end.

Not doable before the deadline:

- **#29:** Azure ML GPU model. Only possible if the owner's GPU quota is above 0; never ship it unless it beats the current checks on an unseen set.
- **#31:** WhatsApp needs Meta business verification.
- **#33:** partner outreach is the owner's work.

## State of `main` (23 Dec evening)

- Merged and live:
  - #24 after arrival (PR #47)
  - #25 repeated-fraud warnings (PR #48)
  - #26 ask an expert at `/ask` (PR #49)
  - updated docs (PR #50)
- The owner ran the migrations. The API has 78 routes in `server/test/authorizationMatrix.test.js`.
- Rahim's demo account on production has after-arrival data: promise 1,500 MYR, contract 1,000, abroad contract 800/12h, wages Oct 800 and Nov 600.
- Issue #28 is the owner's submission checklist: video, GenHacks AI-use rules, the 26 Dec final check with Claude, Devpost submit.
- The owner's own task list and the video script are in the local `docs/AMAR_KAJ.md` and `docs/VIDEO_SCRIPT.md`. These are not in git; they sync through OneDrive.
