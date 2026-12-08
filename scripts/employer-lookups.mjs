// Network lookups used by verify-employer.mjs. Each takes an injectable dependency so tests need no network.
import net from 'node:net';
import dns from 'node:dns/promises';
import {registrableDomain} from '../assets/employer-checks.mjs';

const DAY = 86400000;
export const ageDays = (registered, now = Date.now()) => Number.isFinite(Date.parse(registered)) ? Math.floor((now - Date.parse(registered)) / DAY) : null;

export function parseWhoisRegistered(text) {
  const match = String(text).match(/^\s*(?:Registered On|Creation Date|Created On|Registration Date)\s*:\s*(.+)$/im);
  if (!match) return null;
  const date = new Date(match[1].trim().replace(/\s+UTC$/i, 'Z'));
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

export function whoisQuery(server, domain, {timeoutMs = 10000} = {}) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(43, server); let out = '';
    socket.setTimeout(timeoutMs, () => { socket.destroy(); reject(Error('whois timeout')); });
    socket.on('connect', () => socket.write(domain + '\r\n'));
    socket.on('data', chunk => { out += chunk; });
    socket.on('end', () => resolve(out));
    socket.on('error', reject);
  });
}

// .ug names have no RDAP, but the registry's WHOIS reports "Registered On". Others use the registry's own RDAP
// (found through IANA's bootstrap list; the rdap.org redirector refuses scripts).
export async function registeredOn(domain, {fetchImpl = fetch, whois = whoisQuery} = {}) {
  const name = registrableDomain(domain), tld = name.split('.').pop();
  if (tld === 'ug') return parseWhoisRegistered(await whois('whois.co.ug', name));
  const bootstrap = await (await fetchImpl('https://data.iana.org/rdap/dns.json')).json();
  const base = bootstrap.services.find(([tlds]) => tlds.includes(tld))?.[1]?.[0];
  if (!base) return null;
  const response = await fetchImpl(base.replace(/\/?$/, '/') + 'domain/' + name, {headers: {accept: 'application/rdap+json'}});
  if (response.status === 404) return 'not-registered';
  if (!response.ok) throw Error('RDAP answered ' + response.status);
  const rdap = await response.json();
  const event = (rdap.events || []).find(e => e.eventAction === 'registration');
  return event ? event.eventDate.slice(0, 10) : null;
}

// true / false, or null when it could not be checked. Falls back to DNS-over-HTTPS because some networks block MX lookups.
export async function hasMx(domain, {resolver = dns, fetchImpl = fetch} = {}) {
  try { return (await resolver.resolveMx(domain)).length > 0; } catch (error) {
    if (['ENODATA', 'ENOTFOUND'].includes(error.code)) return false;
  }
  try {
    const answer = await (await fetchImpl('https://cloudflare-dns.com/dns-query?type=MX&name=' + encodeURIComponent(domain), {headers: {accept: 'application/dns-json'}})).json();
    if (answer.Status === 3) return false; // NXDOMAIN
    return answer.Status === 0 ? (answer.Answer || []).some(record => record.type === 15) : null;
  } catch { return null; }
}
