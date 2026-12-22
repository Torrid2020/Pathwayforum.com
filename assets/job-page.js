import {createDescriptionView} from './job-description-view.mjs';
import {createApplySuggestions} from './job-suggestions.mjs';
import {normalizeDeadline} from './uganda-data.mjs';
import {checkedDate} from './job-trust.mjs';
import {bindShareRow,shareText} from './job-share.mjs';
import {mountNewsletter} from './newsletter.mjs';
const data=JSON.parse(document.querySelector('#job-page-data').textContent),job=data.job,root=new URL('../../../',location.href);
const descriptionBox=document.querySelector('#page-description');
// Indexed pages ship the full description in the HTML; only fetch it when it is not there.
if(!descriptionBox.hasAttribute('data-rendered'))createDescriptionView(descriptionBox,{baseUrl:root}).show(job);
const suggestions=createApplySuggestions(document.querySelector('#page-apply-suggestions'),()=>job,()=>data.similar,id=>{const match=data.similar.find(j=>j.id===id);if(match)location.assign(new URL(match.pagePath,root))});
document.querySelectorAll('[data-apply]').forEach(a=>a.addEventListener('click',()=>suggestions.show(document.querySelector('#page-apply-top'))));
const first=document.querySelector('#page-apply-top'),sticky=document.querySelector('#sticky-apply');let closed=Boolean(job.closedAt);
function countdown(){const value=normalizeDeadline(job.deadline||job.expiresAt),end=value?Date.parse(value):NaN;if(Number.isFinite(end)&&end<=Date.now())closed=true;if(closed){document.querySelector('#closed-banner').hidden=false;document.querySelectorAll('[data-apply]').forEach(a=>a.hidden=true);document.querySelector('#job-share')?.setAttribute('hidden','');if(sticky)sticky.hidden=true;document.querySelector('#similar-jobs h2').textContent='Similar open jobs'}const label=document.querySelector('#page-deadline');if(!value){label.textContent='Check the official deadline';return}const local=v=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Kampala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v)),days=Math.round((Date.parse(local(end))-Date.parse(local(Date.now())))/86400000);label.textContent=(end<=Date.now()?'Closed':days===0?'Closes today':days===1?'Closes tomorrow':'Closes in '+days+' days')+' ('+checkedDate(value)+')'}
countdown();setInterval(countdown,60000);
if(first&&sticky&&'IntersectionObserver'in window)new IntersectionObserver(entries=>{const entry=entries[0];sticky.hidden=closed||entry.isIntersecting||entry.boundingClientRect.bottom>=0},{threshold:0}).observe(first);
const pageUrl=document.querySelector('link[rel=canonical]').href;
bindShareRow({url:pageUrl,title:document.title,text:shareText(job,pageUrl)});
// Email newsletter sign-up beside the WhatsApp invite.
const community=document.querySelector('.job-community');if(community){const box=document.createElement('div');box.className='newsletter';box.innerHTML='<h3>Prefer email?</h3><div data-newsletter="form-only"></div>';community.append(box);mountNewsletter(box.querySelector('[data-newsletter]'))}
