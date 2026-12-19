// Adds the Google Analytics (GA4) tag to a page's <head>. build-site.mjs runs it on every published page,
// so pages the job workflows write later get it too without touching their templates.
// Ads storage stays off everywhere. Visitors from the EEA, the UK and Switzerland get no analytics cookies
// (Google consent mode), matching how Cloudflare Web Analytics is switched off for them.
export const GA_MEASUREMENT_ID = 'G-KQV26F6XQG';

const NO_COOKIE_REGIONS = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'];

export function googleTag(id = GA_MEASUREMENT_ID) {
  const ads = "ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'";
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>`
    + `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}`
    + `gtag('consent','default',{${ads},analytics_storage:'denied',region:${JSON.stringify(NO_COOKIE_REGIONS).replace(/"/g, "'")}});`
    + `gtag('consent','default',{${ads},analytics_storage:'granted'});`
    + `gtag('js',new Date());gtag('config','${id}');</script>`;
}

export function addGoogleTag(html, id = GA_MEASUREMENT_ID) {
  if (html.includes(`googletagmanager.com/gtag/js?id=${id}`)) return html;
  const head = html.search(/<\/head>/i);
  if (head < 0) return html;
  return html.slice(0, head) + googleTag(id) + html.slice(head);
}
