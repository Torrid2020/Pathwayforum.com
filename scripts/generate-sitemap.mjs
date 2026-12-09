// Builds sitemap.xml from every public HTML page that search engines may index.
// Pages carrying <meta name="robots" content="noindex"> are left out, as are
// redirect stubs, test fixtures and files outside the published site.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SITE_URL} from './job-pages.mjs';

const SKIP_DIRS=new Set(['.git','.github','node_modules','scripts','data','docs','reports','assets']);

async function htmlFiles(dir,root){
  const out=[];
  for(const entry of await fs.readdir(dir,{withFileTypes:true})){
    if(entry.name.startsWith('.'))continue;
    const full=path.join(dir,entry.name);
    if(entry.isDirectory()){if(!SKIP_DIRS.has(entry.name))out.push(...await htmlFiles(full,root));}
    else if(entry.name.endsWith('.html'))out.push(path.relative(root,full).split(path.sep).join('/'));
  }
  return out;
}

export function isIndexable(html){
  if(/<meta[^>]+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html))return false;
  if(/<meta[^>]+http-equiv=["']refresh["']/i.test(html))return false;
  return true;
}

export function pageUrl(file,site=SITE_URL){
  const clean=file==='index.html'?'':file.endsWith('/index.html')?file.slice(0,-'index.html'.length):file;
  return site+clean.split('/').map(encodeURIComponent).join('/');
}

const xmlEscape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));

export async function generateSitemap({root=fileURLToPath(new URL('../',import.meta.url)),site=SITE_URL}={}){
  const files=(await htmlFiles(root,root)).sort();
  const urls=[];
  for(const file of files){if(isIndexable(await fs.readFile(path.join(root,file),'utf8')))urls.push(pageUrl(file,site));}
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>`  <url><loc>${xmlEscape(u)}</loc></url>`).join('\n')+'\n</urlset>\n';
  await fs.writeFile(path.join(root,'sitemap.xml'),xml);
  return urls;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const urls=await generateSitemap();
  console.log(`sitemap.xml lists ${urls.length} pages.`);
}
