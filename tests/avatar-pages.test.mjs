import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildAvatarPages } from '../scripts/build-avatar-pages.mjs';

test('all sixteen avatars have four linked static pages and sitemap entries', ()=>{
 const out=mkdtempSync(join(tmpdir(),'avatars-'));
 try{
  const profiles=JSON.parse(readFileSync('assets/avatar-profiles.json','utf8'));
  const pages=buildAvatarPages(out);
  assert.equal(profiles.length,16);
  assert.equal(pages.length,64);
  assert.equal(new Set(pages).size,64);
  const home=readFileSync('index.html','utf8');
  const sitemap=readFileSync(join(out,'sitemap.xml'),'utf8');
  for(const p of profiles){
   assert.ok(home.includes('href="/avatars/'+p.slug+'/"'));
   for(const section of ['', 'capabilities/','integrations/','access/']){
    const route='/avatars/'+p.slug+'/'+section;
    const html=readFileSync(join(out,route.slice(1),'index.html'),'utf8');
    assert.ok(html.includes('https://skunky.net'+route));
    assert.ok(html.includes('href="'+route+'" aria-current="page"'));
    for(const sub of ['', 'capabilities/','integrations/','access/']) assert.ok(html.includes('href="/avatars/'+p.slug+'/'+sub+'"'));
    assert.ok(sitemap.includes('<loc>https://skunky.net'+route+'</loc>'));
    if(p.tutor && !section) assert.ok(html.includes('/tutors/#'+p.tutor));
   }
  }
  assert.ok(!home.includes('<h3>Cargo</h3>'));
  assert.ok(readFileSync(join(out,'avatars/query/capabilities/index.html'),'utf8').includes('tenant-scoped'));
  assert.ok(readFileSync(join(out,'avatars/dash/capabilities/index.html'),'utf8').includes('Track deliveries'));
 }finally{rmSync(out,{recursive:true,force:true})}
});
