// Rules for verified employer listings: the review checklist, the 60-day life of a listing and
// the 6-month re-check. Used by approve-employer-job.mjs and sync-uganda-jobs.mjs.
export const MAX_LISTING_DAYS = 60;
export const RECHECK_DAYS = 183;
const DAY = 86400000;

// Every item must be ticked by a person before an employer's job can be published.
export const CHECKLIST = {
  senderReplied: 'Sender replied to our confirmation message from an email on the employer\'s own domain',
  domainMatches: 'Email domain matches the employer\'s official website',
  registrationChecked: 'Organisation exists: URSB / NGO Bureau / government or university body confirmed',
  callbackDone: 'Called back on a phone number taken from the employer\'s official website (not from the email)',
  advertOnOfficialSite: 'Advert or application link is on the employer\'s own domain or a known hiring system',
  noFeesOrRedFlags: 'No fees, no WhatsApp/Telegram-only, no ID or bank details requested, no vague "earn per day" pay',
  basedInUganda: 'Job is based in Uganda and is not overseas, labour-export or agency recruitment'
};

export function checklistProblems(checklist) {
  const problems = [];
  if (!checklist || typeof checklist !== 'object') return ['Checklist file is missing or invalid'];
  for (const [key, label] of Object.entries(CHECKLIST)) if (checklist.items?.[key] !== true) problems.push('Not confirmed: ' + label);
  const reviewed = Date.parse(checklist.reviewedOn);
  if (!Number.isFinite(reviewed)) problems.push('reviewedOn must be a date (YYYY-MM-DD)');
  else if (Date.now() - reviewed > 14 * DAY || reviewed > Date.now() + DAY) problems.push('reviewedOn must be within the last 14 days');
  return problems;
}

export function verificationRecord(checklist, now = new Date()) {
  const verifiedAt = new Date(Date.parse(checklist.reviewedOn)).toISOString();
  return {level: 'verified-employer', verifiedAt, recheckBy: new Date(Date.parse(verifiedAt) + RECHECK_DAYS * DAY).toISOString(), checks: Object.keys(CHECKLIST)};
}

// A listing lasts until its closing date or 60 days after approval, whichever is first,
// and only while the employer's verification is still current.
export function listingProblem(entry, now = Date.now()) {
  if (entry.status !== 'approved' || !entry.approvedBy) return 'not approved';
  const approved = Date.parse(entry.approvedAt);
  if (!Number.isFinite(approved)) return 'invalid approval date';
  if (entry.verification?.level !== 'verified-employer' || !Number.isFinite(Date.parse(entry.verification.verifiedAt))) return 'no employer verification recorded';
  if (!(Date.parse(entry.verification.recheckBy) > now)) return 'employer verification is older than 6 months and needs a re-check';
  if (!entry.closesAt || !(Date.parse(entry.closesAt) > now)) return 'closing date passed';
  if (now > approved + MAX_LISTING_DAYS * DAY) return 'listing is older than ' + MAX_LISTING_DAYS + ' days';
  if (!/^https:\/\//.test(entry.sourceUrl || '') || !/^https:\/\//.test(entry.applicationUrl || '')) return 'links must be HTTPS';
  return '';
}
