# Uganda jobs operations

The employer directory contains 36 organisations. It distinguishes a connected feed, an official page requiring manual review, and an unavailable connection. A directory entry is not a claim that we import every vacancy or that the employer endorses Pathway Forum.

## Sources

Run `node scripts/sync-uganda-jobs.mjs`. The three-hour GitHub workflow uses the same script. Collectors include:

- Existing dfcu, NSSF and World Vision adapters.
- GiveDirectly and One Acre Fund through Greenhouse; Stanbic through SmartRecruiters.
- Absa, UNHCR, WFP, Diageo / Uganda Breweries and PATH through Workday. WFP uses its official myworkdaysite tenant, rather than a guessed recruitment hostname.
- MTN Uganda, Uganda Airlines and NRC through their official Oracle Candidate Experience systems, up to three pages per source. Full requisition details supply qualifications and closing dates.
- BRAC International through Trakstar JobPosting records; raw control characters in JSON strings are repaired without executing page scripts.
- Mercy Corps/Prosper Global through Jobvite, CHAI through iCIMS, Plan through SuccessFactors microdata, and UNICEF through PageUp's exact location and closing metadata.
- DRC through server-rendered vacancy records, BRAC Uganda Bank through separate advert sections, and Makerere through its vacancy list and detail endpoint.
- FINCA through its explicit empty state or readable job adverts.
- Remaining sources use structured JobPosting extraction; they stay marked manual review when no parser can verify the listing.

An unexpected page, access block or changed API is reported as unavailable, not treated as zero jobs. Confirmed empty recruitment lists count as connected even when no suitable vacancy exists. The directory message records how many vacancy records were read and how many passed filters. Generic structured pages inspect at most three same-origin links; named listing adapters inspect up to 30 detail links; Oracle lists use at most 75 records. These bounds avoid unbounded crawling and are not a claim of exhaustive coverage. Five source workers and bounded request retries keep each scheduled run manageable. Run `node --test scripts/uganda-sources.test.mjs scripts/uganda-auto-adapters.test.mjs` after parser changes.

Only Uganda locations are imported by the new adapters. Remote-only and expired roles are excluded. All experience levels are imported; suspicious recruitment language is held for review. Every job receives an inferred level from its title, experience requirements and description. Six or more required years is senior; three to five is mid level; zero to two is entry level, with explicit senior and trainee titles taking precedence. Without experience evidence, clear officer, assistant, consultant, associate, representative, worker, operator, clerk and technician titles are entry level; specialist, coordinator, analyst II and supervisor titles are mid level. Genuinely unclear titles remain Not stated. Non-senior roles appear first, then senior roles, each by closing date (undated last). Homepage examples use only entry and mid-level jobs; its count includes all levels. A source outage retains its previously published jobs for at most 72 hours from their original check, and never beyond a known deadline. Data without a deadline is accepted only from a currently active employer feed and must still be confirmed by applicants. The directory reports failures rather than presenting all 36 sources as connected.

## NGO jobs and ReliefWeb

NGO and humanitarian records carry a separate sector, selectable on the Uganda board. Official NGO feeds work without ReliefWeb. ReliefWeb requires an approved appname: request one at https://apidoc.reliefweb.int/ and, after approval, set the repository Actions variable `RELIEFWEB_APPNAME`. Do not use another application's appname. The script reports `setup-required` until configured. ReliefWeb records link back to ReliefWeb and are labelled separately from official employer adverts.

## Employer submissions

`post-job.html` prepares an email addressed to James. The employer must open and SEND that email; the site does not claim to receive or store it. Copying the summary supports people without a configured email app. There is no public recruiter database, instant posting or fee collection.

Check the sender's work email against the organisation, open the official advert independently, confirm application URL, Uganda duty station, closing date, experience and absence of applicant fees. Private contact information must not be copied into the public repository.

After verification, create a local JSON file with only public fields:

```json
{"id":"employer-reference","employer":"Employer name","title":"Graduate Trainee","location":"Kampala, Uganda","sector":"Other","employmentType":"Full-time","closesAt":"2030-01-31T20:59:59Z","summary":"Public duties and requirements from the verified advert.","sourceUrl":"https://employer.example/careers/reference","applicationUrl":"https://employer.example/apply/reference"}
```

Replace all example details with the verified vacancy. Run `node scripts/approve-employer-job.mjs --input PATH_TO_REVIEWED_JSON --approve`, then rerun the collector, inspect the public feed and commit/push only the approved public record and feed changes. `--approve` records James's explicit editorial decision; it is not a verification service. The emailed original remains private. To withdraw a vacancy, remove its approved record and regenerate the feed. Expiry is automatic.

UCAA uses official vacancy heading links and full HTML advert descriptions. Readable application dates are mandatory to prevent archived adverts being presented as undated current jobs. A parser failure leaves UCAA on manual review with its reason.

## Phase 0 retained safeguards

The 120-day deadline cap, location placeholder cleanup, Uganda review-issue lifecycle, and Diageo/PATH Workday sources remain active. Existing regression tests cover deadline boundaries, placeholder cleanup, alert creation/change/closure/reopening and the two Workday registrations. A deadline beyond 120 days is unknown, not an application closing date.

ReliefWeb uses a single C240 (Uganda) RSS poll per scheduled run unless RELIEFWEB_APPNAME is configured, in which case the API replaces RSS using country.iso3 UGA. RSS stores metadata only; no RSS job description is republished. A blocked feed is recorded as unavailable. URL and employer/title similarity checks favour earlier official employer records over aggregator copies.

Additional public sources: Educate! and Jumia via Greenhouse, M-KOPA via Ashby, and WaterAid via Workable. Existing One Acre Fund, GiveDirectly and Standard Bank sources are reused. Lever is available for future named boards; no unnamed board is polled. Duty-station checks use Ugandan place names, never mentions in job descriptions.

Phase 0 local verification: 32 published Uganda jobs, 6 held, zero persisted deadlines beyond 120 days, and zero placeholder locations. Diageo and PATH each supplied one published job. The existing six review-alert lifecycle and deadline/location test groups passed unchanged.

## Individual owner review decisions

`data/uganda-job-review-decisions.json` records James Ocora’s explicit approval of specific held listings. IDs, titles, source and application URLs, and content fingerprints must match; only the explicitly reviewed flags are cleared. Reviewer, review time and original flags remain in the public verification audit. New listings, changed content or new flags return to review; expired listings are not revived. UNICEF’s approved record uses a factual editorial summary instead of captured page styling.

UNICEF’s owner approval is listing-scoped because its full-page HTML changes independently of the vacancy. It still requires the exact vacancy ID, title, source/application URLs and reviewed flags; new vacancies, destinations and additional flags remain held. Other approvals remain content-bound.

## Employer correction and removal requests

Respond promptly to requests sent to info@pathwayforum.com. Add the exact vacancy ID to data/job-removals.json and run the affected sync; both the listing and its separate description file will be removed and future imports will skip it. Use an ID when an employer hosts several adverts on one URL. Correct source data or reviewed editorial text as appropriate, then commit and push. Detail views carry no ads. Uganda job pages carry Google JobPosting markup only under the rules in "Google job details" below; jobs.html and the remote board stay noindex.

## Separate full descriptions

Public list feeds contain summary metadata and an optional descriptionPath, never full description text. Syncs sanitise available feed descriptions into data/jobs/uganda or data/jobs/remote and retain closed-job descriptions for 30 days before pruning. Explicit removal requests delete the page and description immediately. HTML-only/PDF sources and feeds without a description show an official-advert fallback. ReliefWeb remains metadata-only. Files are requested only when a detail view opens; loading times out with a source link rather than blocking Apply. npm ci --ignore-scripts installs the build-time sanitizer; no sanitizer bundle is sent to browsers.

## Static job pages and closed adverts

Both syncs call scripts/job-pages.mjs and commit their board manifest, generated pages and separate descriptions. Slugs remain stable by job ID even when titles change. Disappeared or expired adverts keep their page and existing description for 30 days, with a closed banner and no Apply buttons, then are deleted. data/job-removals.json bypasses this retention immediately. Never delete a manifest to reset a feed: it records stable URLs and closure dates.

Generated jobs/uganda/categories pages use the same public list order. Job pages contain no ads and load only their own description. Remote job pages are noindex with no JobPosting markup. Legacy board ?job= URLs redirect to the permanent page. Similar-job ranking is shared with the Apply follow-up panel.
## November 2026 directory expansion

The directory contains 75 official sources. New sources and NSSF have a single vacancy-data request budget per run; robots.txt is checked separately and cached per host for that run. Existing collectors keep their existing detail requests by the owner's instruction. Careers pages marked advert-pages in the registry are the exception to the single request: the listing and then up to 15 adverts are opened, with robots.txt checked and a pause between requests. An advert is published only with a future closing date, or, if it has none, when posted in the last 30 days. UNICEF is read from its site map (keyword searches are barred to automated readers); a 202 bot check counts as unread. Uganda Christian University is read from its public vacancy feed, Pearl Bank from the title, deadline and PDF blocks on its careers page, the Joint Clinical Research Centre and FINCA from their vacancy tables, and Village Enterprise from the Uganda positions on its Flair board (scripts/uganda-table-sources.mjs). Sources marked watch have both their careers page and news feed checked: an HTML advert needs a future closing date, and a PDF advert is listed only in the month it was uploaded. After each update scripts/uganda-health.mjs opens or updates the GitHub issue "Uganda job sources need attention" when an employer that used to supply jobs cannot be read for 2 days, or has had none for 30 days. Rosters and talent pools are not listed, and long country lists are shortened (scripts/uganda-tidy.mjs). data/uganda-first-seen.json records when each job first appeared; the board lists newest first. New collectors never retry or follow unchecked vacancy redirects. Unexpected markup becomes manual-review instead of an empty successful feed.

NSSF's careers URL remains reachable, but its list contains no deadlines. It is on manual review under the one-request budget; the old undated listing is not revived. UETCL also needs detail-page deadline review. HSC PDF adverts are grouped by recruitment round and internal/external type; summary and complete versions do not create duplicate jobs. PDF files are linked, not scraped. Commission RSS notices must be recent recruitment adverts, not warnings, interviews or shortlists. New Oracle and Workday sources reuse list adapters without fetching descriptions separately. Explicit empty careers pages remain connected; changed vacancy markup requires review.

See reports/uganda-employer-expansion-2026-11-03.md for the measured counts, official links, reasons and verification. The directory count and sector options are built from the current source-status feed so future registry additions appear automatically.

## Google job details

By James's decision (December 2026), open Uganda job pages are visible to Google and carry schema.org JobPosting markup (`scripts/job-structured-data.mjs`) when all of these hold: the source is an official employer feed or an employer-reviewed submission, the stored full description exists, and the advert has a published date. The full description is then written into the page HTML, as Google requires the marked-up description to be readable on the page. Every other Uganda page (ReliefWeb copies, adverts without a stored description, closed adverts) stays noindex with no markup. Closed adverts lose their markup at the next sync, and `validThrough` carries the deadline in between. `sitemap.xml` lists exactly the pages that are not noindex and is refreshed by the Uganda workflow.


## December 29, 2026: more browse-only employers read automatically

At James's request ("I need collectors to be running to collect job roles"), these employers moved from browse-only to automatic collection. Each checks robots.txt first; none uses a sign-in, a bot check or a blocked address.

- Kyambogo University: the public JSON feed behind vacancy.kyu.ac.ug. Only EXTERNAL JOB adverts are listed; INTERNAL JOB adverts are for current staff. The portal has no page per advert, so Apply goes to the portal.
- Mildmay Uganda: role cards on careers.mildmay.or.ug (closing date on the card, description from the role page).
- NITA-U: public JSON of its Kola careers site (hr.nita.go.ug/api/jobs?status=open), with a page per job.
- Q-Sourcing: the published-openings list in its Zoho Recruit careers page. The list has no dates, so these jobs are undated and applicants confirm the deadline on the advert. Agency reference codes are removed from titles.
- AVSI (Uganda rows of its jobs table), Heifer (Jobvite, as Mercy Corps), UN Women (Oracle, as UNDP), UNESCO (SuccessFactors search for Uganda, as Plan), RHSP (Odoo jobs page, as UCC).
- Advert pages with a closing date: Uganda Tourism Board, UIRI, Platinum Credit. Adverts saying "submit ... before <date>" are read as closing dates.
- Watched careers pages (and news feed where the site has one): Posta Uganda, UBC, RHU, NARO, UVRI, UHRC, ActionAid Uganda, Orient Bank, UGAFODE.

Left browse-only, with reasons: Workday sites refuse GitHub's runners (Absa, IRC, and the existing UNHCR, World Vision, Diageo, PATH, FHI 360); DRC refuses automated readers; sign-in needed (UNOC portal, FAO); SmartRecruiters' public API is barred by its robots.txt for new sources (PSI, EGPAF); script-only searches or vendor portals without a readable list (Standard Chartered, WHO, Pathfinder, Medical Teams, Malaria Consortium, CCBA, Liquid, FCDO/UK High Commission, NWSC, Umeme, Bank of Uganda); the Public Service Commission portal returned 502 on Dec 29; the rest show no open adverts or only undated PDFs or email instructions.

## December 30, 2026: closed UIRI adverts were shown as open

UIRI's site shows a banner on every page, "Apply by 11 January 2027", for its Kabale incubation call. The advert-page reader took the first "apply by" date on the page, so all 10 UIRI adverts (closed Nov 27, 2026 or earlier, some archived since April 2025) were listed as closing Jan 11, 2027. Two changes for every advert-page source:

- An advert whose page says the deadline has passed, or that the vacancy, position or advert is closed, is never published.
- Named deadlines ("closing date", "application deadline", "deadline", "applications close") are read before looser wording ("apply by", "not later than", "on or before", "submit ... before").

The other December 29 advert-page sources (Uganda Tourism Board, Platinum Credit) and Finance Trust Bank were checked against their own pages on Dec 30 and show the right closing dates.

## December 30, 2026: closing dates written only in the advert text

Some recruitment boards keep an advert up, with no closing date in their feed, long after the closing date written in the advert itself. On Dec 30 that kept 9 closed jobs on the site: BRAC International's 4 Nakaseke jobs (Trakstar, "Application deadline: 15 April 2026"), Deloitte Uganda's Audit Associate and Audit & Assurance Manager (SmartRecruiters, "Closing date" Sep 2 and Sep 17, 2026), Catholic Relief Services' Program Manager I - Emergency Response (Oracle, "apply by October 23, 2026") and One Acre Fund's Program Expansion Associate and Global MEL Manager (Greenhouse, "Application Deadline" Sep 26 and Nov 17, 2026).

For every automatic collector (`normal()` in `scripts/uganda-extra-sources.mjs`):

- When the feed gives no closing date, the date written after application wording in the advert ("closing date", "application deadline", "deadline for applications", "applications close", "apply by", "submit your application by") is used, as the end of that Uganda day. A passed date drops the advert; a future date is shown on the site. Bare "deadline" or "not later than" is not read, because consultancy terms of reference use them for deliverables.
- An advert whose text says it is closed or no longer accepting applications is dropped.
- A Greenhouse `application_deadline`, when a board sets one, is read as the closing date.

Undated adverts with no closing date anywhere in their text are still published, because Greenhouse, Workable, Ashby, Oracle, BambooHR and Avature remove adverts from their feeds when they close.
