// Which countries the remote board serves, and whether a job accepts one of them.
// To cover more countries later, add their two-letter codes to a region below (or add a
// region); the collector and the country list on jobs.html both read this file.
export const REGIONS = {
 africa: ['DZ','AO','BJ','BW','BF','BI','CV','CM','CF','TD','KM','CD','CG','CI','DJ','EG','GQ','ER','SZ','ET','GA','GM','GH','GN','GW','KE','LS','LR','LY','MG','MW','ML','MR','MU','MA','MZ','NA','NE','NG','RW','ST','SN','SC','SL','SO','ZA','SS','SD','TZ','TG','TN','UG','ZM','ZW'],
 southAmerica: ['AR','BO','BR','CL','CO','EC','GY','PY','PE','SR','UY','VE'],
 asia: ['AF','AM','AZ','BH','BD','BT','BN','KH','CN','CY','GE','IN','ID','IR','IQ','IL','JP','JO','KZ','KW','KG','LA','LB','MY','MV','MN','MM','NP','KP','KR','OM','PK','PS','PH','QA','SA','SG','LK','SY','TW','TJ','TH','TL','TR','TM','AE','UZ','VN','YE']
};
export const REGION_NAMES = {africa: 'Africa', southAmerica: 'South America', asia: 'Asia'};
export const regionOf = code => Object.keys(REGIONS).find(name => REGIONS[name].includes(code)) || null;

const display = new Intl.DisplayNames(['en'], {type: 'region'});
const SHORT = {CD: 'DR Congo', CG: 'Congo', CI: 'Ivory Coast', MM: 'Myanmar', PS: 'Palestine'};
export const countryName = code => SHORT[code] || display.of(code);

const plain = name => String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/\bst\.? /g, 'saint ').replace(/\b(?:the|of)\b/g, ' ').replace(/[^a-z]/g, '');
let codes = null;
// Job services write country names in full; this turns a name back into its code.
export function countryCode(name) {
 if (!codes) {
  codes = new Map();
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const a of letters) for (const b of letters) {
   const code = a + b, label = display.of(code);
   // Retired codes (such as BU for Burma) repeat a current country's name; keep the current one.
   if (label && label !== code && !['BU','DD','FX','NT','SU','TP','YD','YU','ZR','UK','CS','AN','DY','HV','NH','RH','VD'].includes(code)) codes.set(plain(label), code);
  }
  for (const [label, code] of Object.entries({'USA': 'US', 'US': 'US', 'United States of America': 'US', 'UK': 'GB', 'Czech Republic': 'CZ', 'Turkey': 'TR', 'Ivory Coast': 'CI', "Cote d'Ivoire": 'CI',
   'Democratic Republic of the Congo': 'CD', 'Congo, Democratic Republic': 'CD', 'DR Congo': 'CD', 'Republic of the Congo': 'CG', 'Congo': 'CG', 'Cape Verde': 'CV', 'Swaziland': 'SZ', 'Myanmar': 'MM', 'Burma': 'MM', 'Palestine': 'PS', 'Palestinian Territories': 'PS',
   'Vietnam': 'VN', 'Viet Nam': 'VN', 'South Korea': 'KR', 'North Korea': 'KP', 'Macedonia': 'MK', 'Laos': 'LA', 'Russian Federation': 'RU', 'Hong Kong': 'HK', 'Macau': 'MO', 'East Timor': 'TL', 'The Gambia': 'GM', 'Brunei Darussalam': 'BN', 'Syrian Arab Republic': 'SY',
   'United Republic of Tanzania': 'TZ', 'Tanzania, United Republic of': 'TZ', 'Iran, Islamic Republic of': 'IR', 'Bosnia and Herzegovina': 'BA'})) codes.set(plain(label), code);
 }
 return codes.get(plain(name)) || null;
}

// A job's eligibility: open to everyone, to whole regions, or to listed countries.
export function acceptsCountry(job, code) {
 const e = job.eligibility || {}, region = regionOf(code);
 // Feeds saved before countries were recorded only carry regions.
 if (e.worldwide === undefined) return (e.regions || []).includes(region);
 return e.worldwide || String(e.countries || '').split(' ').includes(code) || (e.openRegions || []).includes(region);
}
