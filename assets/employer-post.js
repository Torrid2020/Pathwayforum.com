import {CONTACT_EMAIL,formProblems} from './employer-checks.mjs';
import {sendForm} from './forms.mjs';
(() => {
  const form=document.querySelector('#employer-form'),warnings=document.querySelector('#form-warnings'),status=document.querySelector('#submission-status'),summary=document.querySelector('#submission-summary');
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Kampala'});
  form.elements.deadline.min=today;
  document.querySelectorAll('[data-contact-link]').forEach(a=>{a.href='mailto:'+CONTACT_EMAIL;if(a.dataset.contactLink==='text')a.textContent=CONTACT_EMAIL});
  form.addEventListener('input',()=>{document.querySelector('#summary-panel').hidden=true;status.textContent='';warnings.hidden=true;});
  function showProblems(problems){warnings.replaceChildren();for(const p of problems){const li=document.createElement('li');li.className=p.reject?'problem':'caution';li.textContent=(p.reject?'Cannot be listed: ':'Note: ')+p.message;warnings.append(li)}warnings.hidden=!problems.length}
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(!form.reportValidity())return;
    const data=Object.fromEntries(new FormData(form));
    for(const field of ['website','sourceUrl','applicationUrl']){let url;try{url=new URL(data[field])}catch{}if(!url||url.protocol!=='https:'||url.username||url.password){status.textContent='Use a public HTTPS address for the employer website, advert and application link.';return;}}
    if(data.deadline<today){status.textContent='Choose a deadline that has not passed.';return;}
    const problems=formProblems(data);showProblems(problems);
    if(problems.some(p=>p.reject)){document.querySelector('#summary-panel').hidden=true;status.textContent='This vacancy cannot be listed as written. Please fix the points above and try again.';warnings.focus();return;}
    const body=[
      'PATHWAY FORUM — EMPLOYER VACANCY FOR REVIEW',
      'This is a submission for review, not a request to publish without verification.',
      '',
      ...[['employer','Employer'],['website','Employer website'],['title','Job title'],['location','Uganda district / location'],['workplace','Work arrangement'],['employmentType','Employment type'],['sector','Sector'],['experience','Experience required'],['deadline','Closing date'],['salary','Salary'],['sourceUrl','Official employer advert'],['applicationUrl','Application link'],['description','Role and requirements'],['contact','Recruiter work email (private)']].map(([key,label])=>label+': '+(data[key]||'Not provided')),
      '',
      'I am authorised to submit this vacancy. Applicants will not be charged any fees.',
      'Please keep my recruiter contact details private.'
    ].join('\n');
    const button=form.querySelector('button[type=submit]');button.disabled=true;status.textContent='Sending…';
    const labels={employer:'Employer',website:'Employer website',title:'Job title',location:'Location',workplace:'Work arrangement',employmentType:'Employment type',sector:'Sector',experience:'Experience',deadline:'Closing date',salary:'Salary',sourceUrl:'Official advert',applicationUrl:'Application link',description:'Role and requirements'};
    const fields={};for(const [key,label] of Object.entries(labels))fields[label]=data[key]||'Not provided';fields['Recruiter work email (private)']=data.contact;fields['Authorised']='Yes, applicants will not be charged fees';
    const result=await sendForm({subject:'Uganda vacancy review: '+data.title+' — '+data.employer,replyTo:data.contact,honeypot:data.botcheck,fields});
    button.disabled=false;
    if(result.ok){form.reset();document.querySelector('#summary-panel').hidden=true;status.textContent='Thank you. Your vacancy has been sent for review. We will contact you on the work email you gave once it has been checked. Sending it does not guarantee that it will be listed.';return;}
    summary.value=body;document.querySelector('#summary-panel').hidden=false;
    document.querySelector('#email-draft').href='mailto:'+CONTACT_EMAIL+'?subject='+encodeURIComponent('Uganda vacancy review: '+data.title+' — '+data.employer)+'&body='+encodeURIComponent(body);
    status.textContent='We could not send it from this page. Please use the email draft below, or copy the summary into an email to '+CONTACT_EMAIL+'. Nothing has been stored by this website.';
    document.querySelector('#email-draft').focus();
  });
  document.querySelector('#copy-summary').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(summary.value);status.textContent='Summary copied. Paste it into an email to '+CONTACT_EMAIL+' and send it for review.'}catch{summary.focus();summary.select();status.textContent='Select and copy the summary, then email it to '+CONTACT_EMAIL+'.'}});
})();
