# সত্যি কিনা · ShottiKina · Check the offer. Protect the journey. Keep the evidence.

> Not affiliated with probashishield.com. The API address still carries this project's earlier working name.

Submission draft for **GenHacks Open** on Devpost. Each section below matches a Devpost project field and can be pasted as is. Items marked **Check** depend on GenHacks Open's rules, which Devpost does not let tools read; confirm them on the event's Rules page before you submit. Checklist: issue #28.

## Links

| | |
|---|---|
| Live app | https://shottikina.vercel.app/ |
| API health | https://probashi-shield.onrender.com/api/health |
| Source code | https://github.com/urmee111/shottikina |
| How we measure | https://shottikina.vercel.app/method ([data and code](benchmark/README.md)) |
| Kaggle notebook | https://www.kaggle.com/code/nowshinanamikaurmee/shottikina-how-well-does-the-scam-check-work |
| Kaggle dataset | https://www.kaggle.com/datasets/nowshinanamikaurmee/shottikina-scam-benchmark |
| Telegram bot | https://t.me/ShottiKinaBot (send it a recruitment message) |
| Video | Record a walkthrough of the current build (script below) and add the link here. |

## Try it

The live app runs the current build against a migrated, verified production database. The free server sleeps when idle, so the first answer can take up to a minute.

- **One-click demo:** with demo mode on, the login page offers synthetic accounts. Rahim and Karim are workers and Fatema is a family nominee. They share the published password `Password123!` and hold only synthetic data.
- **Your own account:** **Register** always creates a worker account. The role is set on the server.
- **No account:** the scam message check and the licence check on the home page, and the Telegram bot at https://t.me/ShottiKinaBot.
- **Staff views (admin, caseworker, agency):** these are not public. Give judges a private account through Devpost's testing-instructions field if the event provides one. Otherwise show the staff views in the video. **Check** whether judges must be able to sign in as staff.

## Short pitch

ShottiKina helps Bangladeshi migrant workers check a recruitment offer before handing over money: paste a message or send it to our Telegram bot and get the warning signs in Bangla, look up an agency licence in the government registry, and compare the papers they were given. Workers can follow their migration step by step, protect simulated payments when a clearance lapses, let a family member follow along by consent, and file a complaint they can track. After arrival, they can check a switched contract, log unpaid wages and ask a volunteer for advice.

## Inspiration

Recruitment information can arrive in fragments. An offer letter names one agency, a receipt names another, and the worker has to decide whether to pay before those claims are reconciled. The Labour Force Survey 2024 puts the average cost of migrating above USD 3,500, about ten months of work to recover ([ILO and IOM](https://www.thedailystar.net/opinion/views/news/advancing-safe-fair-and-affordable-labour-migration-4060906)). Investigators accused agencies of charging up to five times the approved Malaysia cost, and in July 2026 the government cancelled 49 licences over it ([TBS](https://www.tbsnews.net/bangladesh/migration/govt-revokes-licences-49-recruiting-agencies-over-malaysia-labour-syndicate)). Many complaints take months to resolve. We wanted the worker to see which claim needs checking, and to keep the evidence without giving up control of who sees it.

## What it does

- **Document forensics.** Reads the employer, agency licence, salary, fee, destination and job title from a photo (Gemini, after the worker agrees) or from manual entry. The worker confirms every extracted field. Versioned rules then compare the documents with each other and with the agency directory: licence holder against agency name, employer, job title, salary range and missing salary clause. Unclear images are never guessed.
- **Cost fairness and pathways.** Rates the fee against the corridor cap as Green, Amber or Red, and shows the rule, its source and its effective date. Finds legal pathways that meet the worker's country, salary and fee constraints. When none exists, it names the conflicting constraints and what to change.
- **Journey orchestrator.** Seven stages, from agency verification to flight, each with a target date and status. A stage starts only with a registry-verified agency. If a clearance lapses after later stages passed, the dependent stages reopen, flight readiness is withdrawn and the next payment milestone is blocked. The worker, the consenting family member and the assigned caseworker are alerted in the app.
- **Agency risk ledger.** Workers report patterns by agency, destination, visa category and concern. Administrators review each report, and every decision is audited. Agencies see only reviewed, aggregate indicators, never the reporters or their narratives. Nobody is labelled a fraud.
- **Scam message check, without an account.** Paste a message in Bangla, Banglish or English. Fixed rules and a small model trained on Bangladeshi SMS explain each warning sign; the model never makes a message high risk on its own. "Be careful" is kept for messages with a real warning sign, so honest adverts mostly come out low. Signed-in workers can also ask Gemini, which sees only a masked copy, or read a screenshot after agreeing to send it to Gemini.
- **Telegram bot.** The same check in a chat, answered in Bangla: the risk level, the reasons, the official status of any RL number in the message, and a screenshot read only after the sender replies "হ্যাঁ". Nothing is stored. (A WhatsApp version is built but needs Meta business verification.)
- **Licence check, without an account.** Look up an RL number in a daily copy of the BMET RAIMS public registry.
- **Spoken promises.** The worker records what the agent promised. The audit shows where the papers are worse, and an evidence pack puts it all in one printable file.
- **After arrival.** A contract handed over abroad is compared with the one signed at home: salary, working hours, job and employer. A monthly wage log sets each month's pay against the signed salary and totals what the papers say is owed. An emergency card for a kept passport or stopped wages opens without internet. For Saudi Arabia, the UAE and Singapore the guide also gives the official rules on changing employer, unpaid pay and complaints, each with its source page and the date it was read; for Malaysia, Qatar and Cambodia it says plainly that no official page could be read for them.
- **Repeated-fraud warnings.** After agreeing, a worker can report the phone, bKash/Nagad and WhatsApp numbers and the links in a scam message. Only a keyed hash and a hidden form (like 01•••••••78) are kept, never the message. When two or more different accounts reported the same contact and an administrator approved it, anyone who checks a message containing it, on the website or in Telegram, is told it was reported by that many people. Administrators also see fees by route, flagged when they suddenly rise.
- **Did the check stop a payment?** After a "High risk" result a worker can choose to be asked three days later whether they paid. Only the fee the message asked for is kept, never the message. The method page shows the live totals of these answers, without names and without demo accounts.
- **Real messages for the next test.** On the site or in the bot, a person can share a message they checked. Numbers, emails, links, licence numbers and the names the rules find are hidden first; the person sees, and on the site can edit, exactly what is kept, with nothing that links it to them. An NGO partner (a caseworker account) labels each message without seeing the app's verdict, and half are held out, by the text's hash, for one measurement once there are enough.
- **Ask an expert.** A worker asks a question and may share a summary of their evidence. A volunteer (a caseworker account) answers. The volunteer's name and organisation are shown only if they allow it.
- **Complaints.** Filed directly or from an audit, with a tracking ID, evidence uploads, caseworker assignment and a timeline.
- **Five roles:** worker, family nominee (read-only, by the worker's invitation), caseworker (who also answers questions as a volunteer), agency representative (admin-approved) and administrator. A worker sees only their own records, and attempts to open someone else's are refused and logged.

## How we built it

React, Vite and Tailwind provide a mobile-first web app in Bangla and English, with light and dark themes. Express and PostgreSQL (Supabase) provide authentication, role and ownership checks on every request, transactional workflows, and an append-only audit log. The Telegram bot is a webhook on the same server, sharing its checks. Gemini only reads documents and screenshots, and gives a second opinion that can never decide alone. The scam model is a logistic regression on hashed words and letter groups, trained in plain Node with no new dependency; the benchmark and its notebook are public on Kaggle. Deterministic, testable rules make every decision. A source-based assistant answers in Bangla, Banglish and English, and can read Bangla answers aloud with an Azure neural voice, since many phones have no Bangla voice; phone numbers and other personal details are masked before the text is sent, and nothing is stored. Hosting is Vercel (client), Render (API) and Supabase (database).

## Challenges we faced

- Making agency concerns visible without exposing who reported them, and without letting one allegation change the directory.
- Keeping consent, payments and flight readiness consistent when a clearance expires or a worker revokes access between two requests.
- Separating a worker's target dates from the validity of a clearance, so a worker cannot extend a clearance by editing a date.
- An independent audit found that our first row-level-security policies gave no real protection. We removed them rather than claim them; isolation is enforced and tested in the API.

## Accomplishments

- One worker can go from a synthetic suspicious offer to a tracked complaint, keeping a chronological record throughout.
- A clearance lapse reopens the right stages and blocks the right payment, even when the worker is offline.
- The same checks work where workers are: on the website and in a Telegram chat.
- Measured, with the weak numbers shown. On 80 invented messages written after we froze the checks, the rules with a small trained model called 20 of 40 scams "High risk" (recall 50%, 95% interval 35–65%) and wrongly flagged 1 of 40 honest ones (precision 95%). With Gemini added, recall was 73% and precision 94%. On the unseen part of a public set of Bangladeshi SMS, job scams caught rose from 3 of 24 to 19 of 24 with no false alarm. "Be careful" used to appear on 28 of 40 honest messages; after a change chosen on other data it appears on 7, at the cost of 3 more scams with no warning. Every number can be recomputed from the repository or the Kaggle notebook.
- Tested end to end: server tests on PostgreSQL, an authorization matrix of all 91 API routes against every role, a browser test of the full 14-step demo on desktop in English and on mobile in Bangla, automated accessibility checks, and CI on every push.
- The production database was migrated with backups, a staging rehearsal and a dry run, and no existing record changed.

## What we learned

Our first benchmark said the scam rules caught 37 of 40 scams. The same author had written both the rules and the test messages. When Gemini wrote the messages instead, the same rules caught 15 of 40. We improved the rules, froze them, had a new set written and published that result. We did it a second time when we added a trained model, because the first new set had been looked at too often. We kept to this for job lures into scam compounds in Myanmar, Cambodia and Laos: tuned on one Gemini-written set, frozen, then measured once on a new one, where the check marks 22 of 24 lures "High risk" (10 before) and 1 of 24 honest messages, as before.

A warning shown on almost everything stops being read. Most honest adverts were marked "Be careful" only because they gave no licence number; fixing that mattered more than catching a few more scams.

The safest thing a system can say may be that the evidence is incomplete. Two documents naming different destinations need the worker to reconcile them before a fee rule can help. Security claims have to be tested: a protection that looks right in code can do nothing in production.

## What's next

- Test the interface with migrant worker organisations, and invite their staff to answer questions as volunteers.
- Test the scam check on real messages that workers agree to share, and on real papers.
- Bring the bot to WhatsApp once a verified business can register with Meta, and send voice replies there too.
- Verify fee caps for other corridors against official sources (Malaysia's is the July 2022 government figure).
- Add email or SMS alerts and a retention policy for evidence.
- Add a reviewed source of agency-to-corridor accreditation.
- Connect to government systems (BMET) once partnerships allow; the API already has seams for this.

## Built with

`react` `vite` `tailwindcss` `node.js` `express` `postgresql` `supabase` `gemini` `telegram` `kaggle` `playwright` `vercel` `render`

## Responsible design and limits

- **Synthetic data only in the demo.** No real passports or documents are used.
- **Fee caps.** Malaysia's 78,990 BDT is the maximum the government set in July 2022; we found no newer official figure. Other caps and salary ranges are sample values, each shown with its source and date.
- **The scam rules do not carry over.** On EMSCAD (17,880 real, mostly US job adverts) they caught 145 of 866 fraudulent ones. They are written for offers made to Bangladeshi migrant workers.
- **The benchmark is synthetic.** No real scam message sent to a Bangladeshi worker and no real document has been tested, and Gemini wrote the final messages, so its own score may be flattering.
- **Agencies with "Demo" names are invented.** Real licence numbers are checked against a daily copy of the BMET RAIMS public registry. That is a public page, not an official API or a partnership.
- **Not a government body.** ShottiKina never declares a paper finally genuine or fake.
- **The risk score is illustrative.** It comes from a model trained on synthetic cases, and the app labels it that way. It is not a probability.
- **Reports and volunteers are new.** No real worker has reported a number yet, and the volunteers in the demo are synthetic caseworker accounts. No organisation has joined.
- **Payments are simulated.** Alerts appear in the app only; there is no email or SMS.
- **Row-level security is not provided.** Access control is server-side and covered by tests.
- **A helper, not a replacement.** ShottiKina supports the worker's own decision and does not replace official verification. The BMET contacts and the helpline are in the [README](README.md#-where-the-facts-come-from).

## Suggested screenshots

1. The scam check on a phone in Bangla, with "High risk" and its reasons, and the Telegram bot's answer to the same message.
2. Bangla mobile document audit with the licence mismatch, the fee comparison and "Start a complaint".
3. Journey screen with Medical expired, dependent stages reopened and a blocked payment.
4. The family nominee's read-only view and the worker's revoke control.
5. Reviewer queue and the agency's aggregate-only view.
6. After arrival: the switched contract and the wage log with what is owed.
7. Complaint timeline with a tracking ID. Hide invitation codes, emails and passwords in every screenshot.

## Three-minute demo script

| Time | Show |
|---|---|
| 0:00–0:20 | The problem in one line, with the home page in Bangla on a phone. |
| 0:20–0:55 | Paste a scam message on the home page: "High risk" with its reasons. Then send the same message to @ShottiKinaBot in Telegram and show the Bangla answer; send an RL number and show the registry status. |
| 0:55–1:35 | Sign in as Rahim. Load the synthetic Malaysia documents and run the audit: the fee is many times the cap, the licence does not match the agency, and the contract has no salary clause. |
| 1:35–2:15 | Start a journey with a verified agency and a payment milestone. Simulate Medical expiring: the stages reopen and the payment is blocked. Show Fatema's alert. |
| 2:15–2:40 | Open After arrival: the contract switched abroad (1,000 to 800 MYR, 8 to 12 hours) and the wage log that adds up 600 MYR owed. File a complaint and keep the tracking ID. |
| 2:40–3:00 | Open /method: the honest numbers, measured once on new messages, and the Kaggle notebook. Close with the limits: synthetic data, simulated payments. |

## Credits and timeline

**AI use (disclosure).** The author designed ShottiKina, chose every feature and decided what shipped. AI coding assistants wrote much of the code under the author's direction: OpenAI Codex with the December follow-up, GitHub Copilot with draft safety changes, and Claude Code (Anthropic) with the independent audit, remediation, tests, production migration, the benchmark and trained model, the Telegram bot, the repeated-fraud warnings, the ask-an-expert queue, the scam-compound check, the payment follow-up and shared real messages. Inside the app, Google Gemini reads documents and screenshots and gives a second opinion on messages; its outputs never decide on their own. Gemini also wrote the synthetic benchmark messages, as the method page says. Open-source credits and data sources are in the [README](README.md).

**Timeline.** Development started on November 23, 2026; the scam benchmark, trained model and Telegram bot were added December 17–19, and the after-arrival tools, repeated-fraud warnings, ask-an-expert queue, scam-compound check and payment follow-up on December 23, and shared real messages on December 24. Both fall within the GenHacks Open submission period (November 1 – December 26, 2026).
