# Verifying an employer's job (about 15 minutes for a new employer, 3 for a returning one)

**Never save a submission, checklist or log inside this repository.** It is public. Keep a private folder
(for example `Documents\PathwayForum-private\reviews\`). The scripts refuse paths inside the repo.

## Steps
1. Employer emails the summary from the post-a-job page. Save it as `submission.json` in your private folder
   (fields: employer, website, contact, title, location, closesAt, summary, description, sourceUrl,
   applicationUrl, employmentType, experience, sector, id). `id` = short lowercase slug, e.g. `acme-finance-officer-2026-12`.
2. Run the automatic checks and create a blank checklist:
   `node scripts/verify-employer.mjs --input PRIVATE\submission.json --checklist-out PRIVATE\checklist.json`
   Any `[FAIL]` is a reason to reject or ask questions. `[ ?? ]` means look closer.
3. Send **reply-confirm** (below) to the work email. Wait for a reply from the same address.
4. Check the organisation exists (URSB name search, NGO Bureau register, or a government/university site).
5. Phone the number on the employer's official website (not the email). Ask: "Did X send us a vacancy for Y?"
6. Open the advert/application link yourself. It must be on the employer's domain or a known hiring system.
7. Tick each item in `checklist.json` (`true`) and set `reviewedOn` (today, YYYY-MM-DD). Add notes there (private).
8. Publish: `node scripts/approve-employer-job.mjs --input PRIVATE\submission.json --checklist PRIVATE\checklist.json --approve`
   then `node scripts/sync-uganda-jobs.mjs`, review the diff, commit and push.
9. Add a line to your private log (`log-template.csv`). Delete personal details from the log after about 6 months.

Re-check each verified employer every 6 months (the job disappears automatically at 6 months until you re-verify).
A listing lasts at most 60 days. Remove a job at once on any credible report: add it to `data/job-removals.json`.

## Instant rejects (no discussion)
Any fee. Apply by WhatsApp/Telegram only. Personal Gmail/Yahoo contact with no work email. ID, passport or bank details
requested. Overseas, labour-export or agency jobs. Vague "earn per day" pay. Website domain only weeks old.

## Tips from job seekers
A screenshot or forwarded advert is a **lead**, not a listing. Find the employer's own advert. If you cannot, do not publish.

## Reply emails
**reply-confirm**
> Subject: Confirming your vacancy for Pathway Forum
> Hello <name>, thank you for sending <job title>. Before we list any employer's job we confirm the organisation once.
> Please reply to this message from your work email and tell us the phone number on your official website that we can call
> to confirm. Pathway Forum never charges employers or applicants. – James, Pathway Forum

**accept**
> Subject: Your vacancy is live on Pathway Forum
> Hello <name>, your organisation is verified and <job title> is listed (link). It will show until <closing date> or 60 days
> from today, whichever is first. Send us a new message to renew it. We re-check every employer every six months.

**reject**
> Subject: About your vacancy submission
> Hello <name>, thank you. We cannot list this vacancy because <reason: it asks applicants for a fee / applications are by
> messaging app only / the application link is not on your organisation's own site / we could not confirm your organisation>.
> You are welcome to send a corrected version from your organisation's work email.

**ask-more**
> Subject: One more detail for your vacancy
> Hello <name>, to finish verifying <employer> please send <the work email / a link to the advert on your own website /
> your registration number>. We will not publish until we have it.
