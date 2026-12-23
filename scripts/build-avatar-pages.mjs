import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const esc = value => String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const sections = [['','Overview'],['capabilities','Capabilities'],['integrations','Integrations'],['access','Access']];
const url = (slug, section='') => '/avatars/'+slug+'/'+(section?section+'/':'');
const list = items => '<ul class="profile-list">'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';

export function buildAvatarPages(destination, source=process.cwd()) {
  const profiles=JSON.parse(readFileSync(join(source,'assets/avatar-profiles.json'),'utf8'));
  const homepage=readFileSync(join(source,'index.html'),'utf8');
  const cards=[...homepage.matchAll(/<article class="avatar-card">([\s\S]*?)<\/article>/g)].map(m=>m[1]);
  if(new Set(profiles.map(p=>p.slug)).size!==profiles.length || cards.length!==profiles.length) throw Error('Avatar metadata/card mismatch');
  const pages=[];
  for(const p of profiles) {
    if(!/^[a-z]+$/.test(p.slug)) throw Error('Invalid avatar slug');
    const card=cards.find(c=>c.includes('href="'+url(p.slug)+'"'));
    if(!card) throw Error('Missing homepage card: '+p.slug);
    const art=card.split('<h3>')[0];
    const intro=card.match(/<\/strong><\/p><p>([^<]+)<\/p>/)?.[1];
    if(!intro) throw Error('Missing avatar description: '+p.slug);
    for(const [section,label] of sections) {
      const href=url(p.slug,section);
      const title=p.name+' | '+(section?label:p.role);
      const nav=sections.map(([key,name])=>'<a href="'+url(p.slug,key)+'"'+(section===key?' aria-current="page"':'')+'>'+name+'</a>').join('');
      const status=p.tutor?'Guided tutor preview available. Live AI and integrations are in development.':'Concept preview. Live AI, integrations, availability and pricing are not yet confirmed.';
      const specific=p.slug==='query'?'<p>Query is designed for tenant-scoped, read-only access to authorised sources. Planned safeguards include identity-based permissions, source citations, audit logs and no cross-tenant retrieval.</p>':'';
      let content;
      if(!section) content='<div class="profile-hero"><div><h1>'+esc(p.name)+'</h1><h2>'+esc(p.role)+'</h2><p>'+intro+'</p><p class="profile-status">'+esc(status)+'</p>'+specific+(p.tutor?'<a class="sk-button" href="/tutors/#'+p.tutor+'">Try guided lessons</a>':'')+'</div>'+art+'</div><div class="profile-links">'+sections.slice(1).map(([key,name])=>'<a href="'+url(p.slug,key)+'"><strong>'+name+'</strong></a>').join('')+'</div>';
      if(section==='capabilities') content='<h1>'+esc(p.name)+' capabilities</h1><p>Planned specialist capabilities</p>'+list(p.capabilities)+specific+'<p class="profile-status">'+esc(status)+'</p>';
      if(section==='integrations') content='<h1>'+esc(p.name)+' integrations</h1><p>Candidate integrations, subject to validation and customer authorisation.</p>'+list(p.integrations)+specific+'<p>Provider choice, credentials and access must be organisation-scoped. No integration is enabled by this page.</p>';
      if(section==='access') content='<h1>Access '+esc(p.name)+'</h1><p class="profile-status">'+esc(status)+'</p><p>Contact Skunkworks to discuss your requirements, deployment model and pricing.</p>'+(p.tutor?'<p><a href="/tutors/#'+p.tutor+'">Try the guided tutor preview</a></p>':'')+'<a class="sk-button" href="mailto:raydo@skunkworks.africa?subject='+encodeURIComponent(p.name+' access enquiry')+'">Enquire about '+esc(p.name)+'</a>';
      const html='<!doctype html><html lang="en-ZA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>'+esc(title)+' | Skunky.net</title><meta name="description" content="'+esc(p.role+' — '+label+' for '+p.name)+'"><link rel="canonical" href="https://skunky.net'+href+'"><link rel="icon" type="image/png" sizes="1024x1024" href="https://brand.skunkworks.africa/assets/product-icons/skunky/skunky-light.png"><link rel="icon" type="image/png" sizes="1024x1024" href="https://brand.skunkworks.africa/assets/product-icons/skunky/skunky-dark.png" media="(prefers-color-scheme: dark)"><link rel="apple-touch-icon" href="https://brand.skunkworks.africa/assets/product-icons/skunky/skunky-light.png"><script src="/skunky/theme-init.js"></script><link rel="stylesheet" href="/skunky/tokens.css"><link rel="stylesheet" href="/skunky/components.css"><link rel="stylesheet" href="/skunky/styles.css"><link rel="stylesheet" href="/assets/home.css"><link rel="stylesheet" href="/assets/avatars.css"><link rel="stylesheet" href="/assets/avatar-profile.css"></head><body><a class="skip-link" href="#main">Skip to main content</a><header class="site-header"><div class="header-inner"><a class="brand" href="/"><span class="brand-avatar"><img src="/skunky/skunkie-motion-still-v3.webp" alt=""></span><span><strong>Skunky</strong><span class="domain">.net</span></span></a><nav aria-label="Primary navigation"><a href="/#avatars">All avatars</a><a href="/tutors/">Tutors</a></nav></div></header><main class="profile-main" id="main"><p><a href="/#avatars">All avatars</a> / '+esc(p.name)+'</p><nav class="profile-nav" aria-label="'+esc(p.name)+' pages">'+nav+'</nav>'+content+'</main><footer class="site-footer"><div class="container footer-content"><div><strong>Skunky.net</strong><p>AI companions by Skunkworks.</p></div><nav aria-label="Footer"><a href="https://www.skunkworks.africa/">Skunkworks Africa</a> · <a href="https://brand.skunkworks.africa/">Brand system</a></nav></div></footer></body></html>';
      const path=join(destination,href.slice(1),'index.html');
      mkdirSync(resolve(path,'..'),{recursive:true});
      writeFileSync(path,html);
      pages.push(href);
    }
  }
  const sitemap=join(destination,'sitemap.xml');
  const base=readFileSync(join(source,'sitemap.xml'),'utf8');
  writeFileSync(sitemap,base.replace('</urlset>',pages.map(h=>'<url><loc>https://skunky.net'+h+'</loc></url>').join('\n')+'\n</urlset>'));
  return pages;
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  if(!process.argv[2]) throw Error('Usage: node scripts/build-avatar-pages.mjs <site-output>');
  console.log('Generated '+buildAvatarPages(resolve(process.argv[2])).length+' avatar pages');
}
