// One place that sends every website form (contact, newsletter, employer vacancy, job report)
// to the Pathway Forum inbox through Web3Forms. The access key below is public by design:
// it only lets a form deliver mail to info@pathwayforum.com and cannot read anything.
export const FORM_ENDPOINT = 'https://api.web3forms.com/submit';
export const FORM_ACCESS_KEY = '7fd076dc-817c-4b82-90f8-c86c85894a29';

const KEY_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const formsReady = (key = FORM_ACCESS_KEY) => KEY_SHAPE.test(String(key || ''));

// fields: plain object of label -> text. replyTo: the visitor's email, so a reply goes to them.
// honeypot: value of the hidden trap field; bots fill it, people never see it.
export async function sendForm({ subject, fields, replyTo, honeypot = '', key = FORM_ACCESS_KEY, fetchImpl = globalThis.fetch }) {
  if (honeypot) return { ok: true, trapped: true };
  if (!formsReady(key)) return { ok: false, reason: 'not-configured' };
  const payload = { access_key: key, subject, from_name: 'Pathway Forum website' };
  for (const [label, value] of Object.entries(fields || {})) payload[label] = String(value ?? '').slice(0, 5000);
  if (replyTo) payload.email = String(replyTo).slice(0, 200);
  try {
    const res = await fetchImpl(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) return { ok: true };
    return { ok: false, reason: 'rejected', message: data.message || '' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
