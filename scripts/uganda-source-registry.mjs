// Official career pages; being in this directory does not imply endorsement or a current vacancy.
const rows = [
 ['dfcu','dfcu Bank','Banking','https://www.dfcugroup.com/careers/','advert-pages'],
 ['nssf-uganda','NSSF Uganda','Public institution','https://www.nssfug.org/opportunities/careers/','nssf-list'],
 ['mtn-uganda','MTN Uganda','Telecom','https://www.mtn.co.ug/careers/','oracle','ehle.fa.em2.oraclecloud.com/CX_1'],
 ['airtel-uganda','Airtel Uganda','Telecom','https://www.airtel.co.ug/ug/about/careers','structured'],
 ['uganda-airlines','Uganda Airlines','Transport','https://careers.ugandairlines.com/jobs','oracle','fa-eptm-saasfaprod1.fa.ocs.oraclecloud.com/CX_4001'],
 ['ura','Uganda Revenue Authority','Public institution','https://ura.go.ug/en/opportunities/careers/','structured'],
 ['ucaa','Uganda Civil Aviation Authority','Public institution','https://caa.go.ug/available-vacancies/','ucaa'],
 ['totalenergies','TotalEnergies Uganda','Energy','https://totalenergies.avature.net/en_US/careers/SearchJobs/Uganda','avature','https://totalenergies.avature.net/en_US/careers/SearchJobs/Uganda'],
 ['makerere','Makerere University','Education','https://ehrms.mak.ac.ug/recruitment/jobs','makerere'],
 ['stanbic','Stanbic Bank Uganda','Banking','https://careers.standardbank.com/sbg/standard-bank-group/careers/apply/jobs/view-all-jobs','smartrecruiters','StandardBankGroup'],
 ['absa','Absa Bank Uganda','Banking','https://absa.wd3.myworkdayjobs.com/en-GB/ABSAcareersite','directory'],
 ['finca','FINCA Uganda','Banking','https://finca.ug/career/','finca'],
 ['brac-bank','BRAC Uganda Bank','Banking','https://www.bracugandabankltd.com/careers/','brac-bank'],
 ['equity','Equity Bank Uganda','Banking','https://equitygroupholdings.com/ug/','structured'],
 ['centenary','Centenary Bank','Banking','https://www.centenarybank.co.ug/','structured'],
 ['world-vision','World Vision','NGO & Humanitarian','https://worldvision.wd1.myworkdayjobs.com/WorldVisionInternational','existing'],
 ['givedirectly','GiveDirectly','NGO & Humanitarian','https://www.givedirectly.org/careers/','greenhouse','givedirectly'],
 ['one-acre-fund','One Acre Fund','NGO & Humanitarian','https://oneacrefund.org/careers/locations/uganda','greenhouse','oneacrefund'],
 ['living-goods','Living Goods','NGO & Humanitarian','https://livinggoods.applytojob.com/apply/','structured'],
 ['brac-international','BRAC International','NGO & Humanitarian','https://bracinternational.hire.trakstar.com/jobs/','trakstar'],
 ['irc','International Rescue Committee','NGO & Humanitarian','https://www.rescue.org/careers','structured'],
 ['mercy-corps','Mercy Corps','NGO & Humanitarian','https://jobs.jobvite.com/prosperglobal/jobs','jobvite'],
 ['save-children','Save the Children International','NGO & Humanitarian','https://www.savethechildren.net/careers/','structured'],
 // drc.ngo has refused automated readers (HTTP 403) since Dec 8, 2026, so it is listed for browsing.
 ['drc','Danish Refugee Council','NGO & Humanitarian','https://drc.ngo/jobs/','directory'],
 ['nrc','Norwegian Refugee Council','NGO & Humanitarian','https://www.nrc.no/careers','oracle','ekum.fa.em2.oraclecloud.com/CX_2019'],
 ['plan','Plan International','NGO & Humanitarian','https://jobs.plan-international.org/search/?q=Uganda','successfactors'],
 ['unicef','UNICEF','NGO & Humanitarian','https://jobs.unicef.org/en-us/Search/?location=uganda','pageup'],
 ['wfp','World Food Programme','NGO & Humanitarian','https://www.wfp.org/careers','workday','wd3.myworkdaysite.com/wfp/job_openings'],
 ['unhcr','UNHCR','NGO & Humanitarian','https://www.unhcr.org/careers-unhcr','workday','unhcr.wd3.myworkdayjobs.com/External'],
 ['diageo','Diageo / Uganda Breweries','Manufacturing','https://diageo.wd3.myworkdayjobs.com/Diageo_Careers','workday','diageo.wd3.myworkdayjobs.com/Diageo_Careers'],
 ['path','PATH','NGO & Humanitarian','https://path.wd1.myworkdayjobs.com/External','workday','path.wd1.myworkdayjobs.com/External'],
 ['educate','Educate!','NGO & Humanitarian','https://job-boards.greenhouse.io/educate','greenhouse','educate'],
 ['jumia','Jumia','Retail','https://job-boards.eu.greenhouse.io/jumia','greenhouse','jumia'],
 ['m-kopa','M-KOPA','Energy','https://jobs.ashbyhq.com/m-kopa','ashby','m-kopa'],
 ['wateraid','WaterAid','NGO & Humanitarian','https://apply.workable.com/wateraid/','workable','wateraid'],
 ['chai','Clinton Health Access Initiative','NGO & Humanitarian','https://careers-chai.icims.com/jobs/search?ss=1&searchKeyword=Uganda&in_iframe=1','icims']
];
const additions = [
 [
  "sunking",
  "Sun King",
  "Energy",
  "https://sunking.pinpointhq.com/",
  "pinpoint",
  "https://sunking.pinpointhq.com/postings.json"
 ],
 [
  "laterite",
  "Laterite",
  "Research & M&E",
  "https://apply.workable.com/laterite/",
  "workable",
  "laterite"
 ],
 [
  "vivo-energy",
  "Vivo Energy",
  "Energy",
  "https://apply.workable.com/vivo-energy/",
  "workable",
  "vivo-energy"
 ],
 [
  "tugende",
  "Tugende",
  "Finance",
  "https://gotugende.com/join/",
  "workable",
  "tugende"
 ],
 [
  "kakira",
  "Kakira Sugar",
  "Manufacturing",
  "https://kakirasugar.com/jobs-listing/",
  "kakira"
 ],
 [
  "eadb",
  "East African Development Bank",
  "Banking",
  "https://eadb.org/vacancies/",
  "eadb"
 ],
 [
  "hsc",
  "Health Service Commission",
  "Health",
  "https://hsc.go.ug/jobs.php",
  "pdf-advert"
 ],
 [
  "esc",
  "Education Service Commission",
  "Education",
  "https://esc.go.ug/feed/",
  "rss-advert"
 ],
 [
  "jsc",
  "Judicial Service Commission",
  "Public institution",
  "https://www.jsc.go.ug/feed/",
  "rss-advert"
 ],
 [
  "iom",
  "International Organization for Migration",
  "NGO & Humanitarian",
  "https://fa-evlj-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/jobs",
  "oracle",
  "fa-evlj-saasfaprod1.fa.ocs.oraclecloud.com/CX_1001"
 ],
 [
  "fhi360",
  "FHI 360",
  "NGO & Humanitarian",
  "https://www.fhi360.org/join-our-team/",
  "workday",
  "fhi.wd1.myworkdayjobs.com/FHI_360_External_Career_Portal"
 ],
 [
  "baylor-uganda",
  "Baylor College of Medicine Children’s Foundation Uganda",
  "Health",
  "https://careers.baylor-uganda.org/",
  "official-list"
 ],
 [
  "kcca",
  "Kampala Capital City Authority",
  "Public institution",
  "https://www.kcca.go.ug/employment-opportunities",
  "kcca"
 ],
 [
  "udb",
  "Uganda Development Bank",
  "Banking",
  "https://www.udbl.co.ug/careers/",
  "official-list",
  "https://www.udbl.co.ug/our-latest-vacancies/"
 ],
 [
  "uetcl",
  "Uganda Electricity Transmission Company",
  "Energy",
  "https://uetcl.go.ug/careers/",
  "dated-list"
 ],
 [
  "ucc",
  "Uganda Communications Commission",
  "Telecom",
  "https://www.ucc.co.ug/jobs/",
  "odoo-jobs",
  "https://erp.ucc.co.ug/jobs"
 ]
];
// Added 17 December 2026.
const more = [
 ['raising-the-village','Raising The Village','NGO & Humanitarian','https://job-boards.greenhouse.io/raisingthevillage','greenhouse','raisingthevillage'],
 ['uwa','Uganda Wildlife Authority','Public institution','https://ugandawildlife.org/career-opportunities/','rss-advert','https://ugandawildlife.org/feed/'],
 ['ursb','Uganda Registration Services Bureau','Public institution','https://ursb.go.ug/careers/','rss-advert','https://ursb.go.ug/feed/'],
 ['ira','Insurance Regulatory Authority','Public institution','https://ira.go.ug/jobs/','rss-advert','https://ira.go.ug/feed/'],
 ['era','Electricity Regulatory Authority','Energy','https://www.era.go.ug/vacancies/','rss-advert','https://www.era.go.ug/feed/'],
 ['eacop','East African Crude Oil Pipeline','Energy','https://www.eacop.com/eacop-careers/','rss-advert','https://www.eacop.com/feed/'],
 ['pearl-bank','Pearl Bank Uganda','Banking','https://www.pearlbank.co.ug/careers/','rss-advert','https://www.pearlbank.co.ug/feed/'],
 ['must','Mbarara University of Science and Technology','Education','https://www.must.ac.ug/about-us/careers/','rss-advert','https://www.must.ac.ug/feed/'],
 ['gulu-university','Gulu University','Education','https://gu.ac.ug/jobs-careers/','rss-advert','https://gu.ac.ug/feed/'],
 ['idi','Infectious Diseases Institute','Health','https://idi.mak.ac.ug/opportunities/','rss-advert','https://idi.mak.ac.ug/feed/'],
 ['taso','TASO Uganda','Health','https://tasouganda.org/jobs-and-internships/','rss-advert','https://tasouganda.org/feed/'],
 ['marie-stopes','Marie Stopes Uganda','Health','https://www.mariestopes.or.ug/careers/','rss-advert','https://www.mariestopes.or.ug/feed/'],
 ['red-cross','Uganda Red Cross Society','NGO & Humanitarian','https://redcrossug.org/jobs/','rss-advert','https://redcrossug.org/feed/'],
 ['nwsc','National Water and Sewerage Corporation','Public institution','https://careers.nwsc.co.ug/careers','directory'],
 ['ucu','Uganda Christian University','Education','https://alpha.ucu.ac.ug/careers','directory'],
 ['busitema','Busitema University','Education','https://www.busitema.ac.ug/human-resource/vacancies','directory'],
 ['rhsp','Rakai Health Sciences Program','Health','https://www.rhsp.org/jobs','directory'],
 ['rhu','Reproductive Health Uganda','Health','https://www.rhu.or.ug/careers/','directory']
];
// Added 17 December 2026 for beginner-level openings.
const entryLevel = [
 ['jcrc','Joint Clinical Research Centre','Health','https://www.jcrc.org.ug/resources/jobs-vacancy-announcements/','jcrc'],
 ['village-enterprise','Village Enterprise','NGO & Humanitarian','https://villageenterprise.careers.flair.hr/','flair'],
 ['finance-trust','Finance Trust Bank','Banking','https://www.financetrust.co.ug/careers/','advert-pages'],
 ['amref','Amref Health Africa','Health','https://amref.org/vacancies/','smartrecruiters','AmrefHealthAfrica4'],
 ['makchs','Makerere University College of Health Sciences','Education','https://chs.mak.ac.ug/careers','advert-pages']
];
// Added 20 December 2026: NGOs, private sector, banks, microfinance, embassies and schools.
const batchDecember20 = [
 ['opportunity-bank','Opportunity Bank Uganda','Banking','https://opportunitybank.co.ug/career/','opportunity-bank'],
 ['crs','Catholic Relief Services','NGO & Humanitarian','https://www.crs.org/about-us/careers','oracle','eipn.fa.us2.oraclecloud.com/CX_1'],
 ['unfpa','UNFPA','NGO & Humanitarian','https://www.unfpa.org/jobs','oracle','estm.fa.em2.oraclecloud.com/CX_2003'],
 ['undp','UNDP','NGO & Humanitarian','https://www.undp.org/careers','oracle','estm.fa.em2.oraclecloud.com/CX_1'],
 ['world-relief','World Relief','NGO & Humanitarian','https://worldrelief.org/careers/','lever','wr'],
 ['unesco','UNESCO','NGO & Humanitarian','https://careers.unesco.org/','directory'],
 ['heifer','Heifer International','NGO & Humanitarian','https://www.heifer.org/about-us/careers','directory'],
 ['egpaf','Elizabeth Glaser Pediatric AIDS Foundation','NGO & Humanitarian','https://pedaids.org/get-involved/careers/','directory'],
 ['psi','Population Services International','NGO & Humanitarian','https://www.psi.org/careers/','directory'],
 ['malaria-consortium','Malaria Consortium','NGO & Humanitarian','https://www.malariaconsortium.org/careers','directory'],
 ['pathfinder','Pathfinder International','NGO & Humanitarian','https://www.pathfinder.org/careers/','directory'],
 ['jhpiego','Jhpiego','NGO & Humanitarian','https://jhpiego.org/careers/','directory'],
 ['mildmay','Mildmay Uganda','Health','https://mildmay.or.ug/careers/','directory'],
 ['mti','Medical Teams International','NGO & Humanitarian','https://www.medicalteams.org/career/','directory'],
 ['avsi','AVSI Foundation','NGO & Humanitarian','https://jobs.avsi.org/en','directory'],
 ['right-to-play','Right To Play','NGO & Humanitarian','https://righttoplay.com/en/landing/careers-rtp/','directory'],
 ['unwomen','UN Women','NGO & Humanitarian','https://www.unwomen.org/en/about-us/employment','directory'],
 ['fao','Food and Agriculture Organization','NGO & Humanitarian','https://jobs.fao.org/','directory'],
 ['who','World Health Organization','NGO & Humanitarian','https://www.who.int/careers','directory'],
 ['aga-khan','Aga Khan Development Network','Health','https://the.akdn/en/get-involved/careers','directory'],
 ['ccba','Coca-Cola Beverages Africa Uganda','Manufacturing','https://www.ccbagroup.com/careers/','directory'],
 ['mukwano','Mukwano Group','Manufacturing','https://www.mukwano.com/careers','directory'],
 ['bidco','Bidco Africa','Manufacturing','https://www.bidcoafrica.com/careers/','directory'],
 ['standard-chartered','Standard Chartered Uganda','Banking','https://www.sc.com/en/global-careers/experienced-hire/','directory'],
 ['citibank','Citibank Uganda','Banking','https://jobs.citi.com/','directory'],
 ['bank-of-africa','Bank of Africa Uganda','Banking','https://boauganda.com/careers','directory'],
 ['orient-bank','Orient Bank','Banking','https://www.orient-bank.com/careers/','directory'],
 ['uedcl','Uganda Electricity Distribution Company (UEDCL)','Energy','https://uedclrecruitment.uedcl.co.ug/','hr-recruit','uedclrecruitment.uedcl.co.ug'],
 ['letshego','Letshego Uganda','Microfinance','https://letshego.seamlesshiring.com/h/advanced#/jobs','seamlesshr','letshego'],
 ['ugafode','UGAFODE Microfinance','Microfinance','https://ugafode.co.ug/careers','directory'],
 ['platinum-credit','Platinum Credit Uganda','Microfinance','https://www.platinumcredit.co.ug/careers','directory'],
 ['liquid','Liquid Intelligent Technologies Uganda','Telecom','https://liquid.tech/careers/','directory'],
 // Savanna Fibre (Savanna Uganda), added Dec 26, 2026 at James's request. Its adverts carry no dates on the page, so the posting date from its feed decides.
 ['savanna','Savanna Fibre (Savanna Uganda)','Telecom','https://savannafibre.com/jobs','wp-job-openings','https://savannafibre.com/wp-json/wp/v2/awsm_job_openings?per_page=50&_fields=id,date,date_gmt,link,title,content'],
 ['serena','Serena Hotels Uganda','Hospitality & Tourism','https://www.serenahotels.com/careers','directory'],
 ['deloitte','Deloitte Uganda','Professional services','https://careers.smartrecruiters.com/Deloitte6/east-africa','smartrecruiters','Deloitte6'],
 ['uk-high-commission','British High Commission Kampala','Embassy & Diplomatic','https://www.gov.uk/world/organisations/british-high-commission-kampala/about/recruitment','directory'],
 ['eu-delegation','European Union Delegation to Uganda','Embassy & Diplomatic','https://www.eeas.europa.eu/delegations/uganda_en','directory'],
 ['belgium-embassy','Embassy of Belgium Kampala','Embassy & Diplomatic','https://uganda.diplomatie.belgium.be/en/embassy-kampala/vacancies-and-internships','directory'],
 ['south-africa-embassy','South African High Commission Kampala','Embassy & Diplomatic','https://dirco.gov.za/uganda/jobs/','directory'],
 ['us-embassy','US Embassy Kampala','Embassy & Diplomatic','https://ug.usembassy.gov/embassy/jobs/','directory'],
 ['ireland-embassy','Embassy of Ireland Kampala','Embassy & Diplomatic','https://www.ireland.ie/en/uganda/kampala/about/job-opportunities/','directory'],
 ['sweden-embassy','Embassy of Sweden Kampala','Embassy & Diplomatic','https://www.swedenabroad.se/en/embassies/uganda-kampala/about-us/vacancies/','directory'],
 ['kisu','Kampala International School Uganda','Schools','https://www.kisu.com/careers/','directory'],
 ['muni','Muni University','Education','https://muni.ac.ug/careers','directory'],
 ['ndejje','Ndejje University','Education','https://ndejjeuniversity.ac.ug/careers/','directory'],
['thinkwell','ThinkWell','Health','https://apply.workable.com/thinkwell/','workable','thinkwell'],
['goal','GOAL','NGO & Humanitarian','https://job-boards.greenhouse.io/goal','greenhouse','goal'],
['cellulant','Cellulant','Finance','https://cellulant.bamboohr.com/careers','bamboohr','cellulant'],
['habitat-for-humanity','Habitat for Humanity International','NGO & Humanitarian','https://www.habitat.org/about/careers','workday','habitat.wd12.myworkdayjobs.com/External'],
['lds-church','The Church of Jesus Christ of Latter-day Saints','NGO & Humanitarian','https://careers.churchofjesuschrist.org/en/sites/ChurchEmployment','oracle','epej.fa.us2.oraclecloud.com/CX_2001'],
['ecobank-uganda','Ecobank Uganda','Banking','https://fa-emqf-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1004','oracle','fa-emqf-saasfaprod1.fa.ocs.oraclecloud.com/CX_1004/all'],
['reach-a-hand-uganda','Reach A Hand Uganda','NGO & Humanitarian','https://reachahandug.org/career-and-opportunities','directory'],
['kcb-bank-uganda','KCB Bank Uganda','Banking','https://ug.kcbgroup.com/careers','directory'],
['actionaid-uganda','ActionAid International Uganda','NGO & Humanitarian','https://uganda.actionaid.org/jobs','directory'],
['mogo-uganda','Mogo Uganda','Finance','https://www.mogo.co.ug/careers','mogo-cards'],
['q-sourcing','Q-Sourcing','Recruitment & outsourcing','https://jobs.qsourcing.com/jobs/Careers','directory'],
['cafe-javas','Cafe Javas','Hospitality','https://cafejavas.co.ug/user/career','directory'],
['java-house-uganda','Java House Uganda','Hospitality','https://javahouseafrica.com/uganda/','directory'],
['msf','Medecins Sans Frontieres (MSF)','NGO & Humanitarian','https://www.msf.org/jobs','directory'],
['exim-bank-uganda','Exim Bank Uganda','Banking','https://eximbank-ug.com/en/careers','directory'],
['abc-capital-bank','ABC Capital Bank','Banking','https://abccapitalbank.co.ug/careers','directory'],
['bank-of-uganda','Bank of Uganda','Public institution','https://www.bou.or.ug/bouwebsite/Careers/','directory'],
['cma-uganda','Capital Markets Authority Uganda','Public institution','https://cmauganda.co.ug/2020/06/10/careers-at-capital-markets-authority/','directory'],
['jubilee-insurance-uganda','Jubilee Insurance Uganda','Insurance','https://jubileeinsurance.com/ug/careers/','directory'],
['umeme','Umeme','Energy','https://www.umeme.co.ug/careers','directory'],
['unoc','Uganda National Oil Company','Energy','https://unoc.co.ug/careers/','directory'],
['nakasero-hospital','Nakasero Hospital','Health','https://nakaserohospital.com/careers/','directory'],
['psc','Public Service Commission (Government jobs)','Public institution','https://vacancies.psc.go.ug/Advert/Adverts','directory'],
['nita-u','National Information Technology Authority (NITA-U)','Public institution','https://hr.nita.go.ug/','directory'],
['ubos','Uganda Bureau of Statistics','Public institution','https://www.ubos.org/career/','directory'],
['naro','National Agricultural Research Organisation (NARO)','Public institution','https://naro.go.ug/about-us/careers/','directory'],
['uvri','Uganda Virus Research Institute','Health','https://uvri.go.ug/careers','directory'],
['uiri','Uganda Industrial Research Institute','Public institution','https://uiri.go.ug/opportunities/careers','directory'],
['uhrc','Uganda Human Rights Commission','Public institution','https://uhrc.ug/page/careers','directory'],
['kyambogo','Kyambogo University','Education','https://kyu.ac.ug/jobs/','directory'],
['ubc','Uganda Broadcasting Corporation','Public institution','https://ubc.go.ug/careers/','directory'],
['utb','Uganda Tourism Board','Public institution','https://utb.go.ug/jobs/','directory'],
['posta-uganda','Posta Uganda','Public institution','https://ugapost.co.ug/careers-jobs-at-posta-uganda/','directory']
];
const singleIds = new Set(['nssf-uganda',...additions.map(r=>r[0]),...more.filter(r=>r[4]==='rss-advert').map(r=>r[0])]);
// Listing page plus one request per advert; the value picks out the advert links.
const advertPages = {
 // dfcu's adverts are posts under /careers/, each with a "Deadline:" line.
 dfcu: '^/careers/(?!page/|category/|feed/)[^/]+/?$',
 idi: '^/opportunities/home/selected_job/\\d+',
 'red-cross': '^/opportunity/[^/]+',
 ursb: '^/jobs/[^/]+',
 uwa: '^/jobs/[^/]+',
 'gulu-university': '^/career_opportunity/[^/]+',
 busitema: '^/human-resource/vacancies/[^/]+/?$',
 'finance-trust': '^/careers/[^/]+/?$',
 makchs: '^/careers/[^/]+/?$',
 uetcl: '^/20\\d\\d/\\d\\d/\\d\\d/[^/]+',
 'nssf-uganda': '^/specials/featured-jobs/[^/]+',
 utb: '^/careers/[^/]+/?$',
 'platinum-credit': '^/careers/[^/]+/?$',
 uiri: '^/opportunities/careers/[^/]+/?$',
 ucaa: '^/(?!available)[^/]*(engineer|officer|manager|trainee|assistant|specialist|director|inspector|technician|accountant|auditor|controller|driver)[^/]*/?$',
 centenary: '^/cente-careers/[^/]+',
 // UNICEF bars automated keyword searches, so its site map is read instead.
 unicef: '^/jobs/[^/]*(uganda|kampala|gulu|moroto|mbarara|arua|entebbe|karamoja)'
};
const sourceSettings = {
 centenary: {url:'https://www.centenarybank.co.ug/cente-careers', slugTitle:true},
 unicef: {url:'https://jobs.unicef.org/jobs/search', listing:'https://jobs.unicef.org/sitemap.xml', pause:5000},
 ucu: {method:'ucu'},
 // Kyambogo's job portal reads a public JSON feed; only external adverts are listed.
 kyambogo: {method:'kyambogo', url:'https://vacancy.kyu.ac.ug/'},
 // Mildmay's own careers site lists each role as a card with its closing date.
 mildmay: {method:'mildmay', url:'https://careers.mildmay.or.ug/'},
 // NITA-U's job site (Kola careers) publishes open jobs as public JSON.
 'nita-u': {method:'kola'},
 // AVSI's job site lists jobs worldwide in a table; only Uganda rows are taken.
 avsi: {method:'avsi', url:'https://jobs.avsi.org/en/jobs'},
 // Heifer International's jobs are on Jobvite, like Mercy Corps'.
 // Q-Sourcing (a recruitment agency) lists openings on Zoho Recruit; the list has no dates.
 'q-sourcing': {method:'zoho-recruit'},
 heifer: {method:'jobvite', url:'https://jobs.jobvite.com/heifer/jobs'},
 // UNESCO's SuccessFactors job site, searched for Uganda (like Plan International's).
 // UN Women recruits on the same Oracle system as UNDP and UNFPA.
 unwomen: {method:'oracle', adapter:'estm.fa.em2.oraclecloud.com/CX_1001', url:'https://estm.fa.em2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001'},
 utb: {listing:'https://utb.go.ug/jobs/'},
 // Careers pages (and, where the site has one, its news feed) watched for new adverts.
 'posta-uganda': {method:'watch', adapter:'https://ugapost.co.ug/feed/'},
 ubc: {method:'watch', adapter:'https://ubc.go.ug/feed/'},
 rhu: {method:'watch', adapter:'https://www.rhu.or.ug/feed/'},
 naro: {method:'watch', adapter:'https://naro.go.ug/feed/'},
 uvri: {method:'watch'},
 uhrc: {method:'watch'},
 'actionaid-uganda': {method:'watch'},
 'orient-bank': {method:'watch', adapter:'https://www.orient-bank.com/feed/'},
 ugafode: {method:'watch'},
 unesco: {method:'successfactors', url:'https://careers.unesco.org/search/?q=&locationsearch=Uganda'},
 // Rakai Health Sciences Program runs an Odoo jobs page; its main base is in Kalisizo, Kyotera.
 rhsp: {method:'odoo-jobs', adapter:'https://www.rhsp.org/jobs', location:'Kalisizo, Kyotera, Uganda'},
 'pearl-bank': {method:'pearl', adapter:undefined},
 // Careers page and news feed are both checked.
 ira: {method:'watch'},
 era: {method:'watch'},
 must: {method:'watch'},
 taso: {method:'watch'},
 'marie-stopes': {method:'watch', url:'https://www.mariestopes.or.ug/careers/vacancies/'},
 esc: {method:'watch', url:'https://esc.go.ug/', adapter:'https://esc.go.ug/feed/'},
 jsc: {method:'watch', url:'https://www.jsc.go.ug/careers/', adapter:'https://www.jsc.go.ug/feed/'},
 // Its Workday job system refuses the updater (HTTP 429), so the public pages are read.
 eacop: {method:'watch'}
};
export const employerSources = [...rows,...additions,...more,...entryLevel,...batchDecember20].map(([id,employer,sector,url,method,adapter])=>({id,name:employer+' Careers',employer,sector,url,method,adapter:adapter||null,trust:'official',...(singleIds.has(id)?{singleFetch:true}:{})})).map(source=>advertPages[source.id]?{...source,method:'advert-pages',adapter:advertPages[source.id],singleFetch:false}:source)
  .map(source=>sourceSettings[source.id]?{...source,singleFetch:false,...sourceSettings[source.id]}:source);
