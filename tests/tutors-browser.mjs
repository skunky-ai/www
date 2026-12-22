import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const profiles=JSON.parse(readFileSync("assets/avatar-profiles.json","utf8"));
const browser=await chromium.launch();
try{
  for(const width of [320,390,768,1363]){
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto("http://127.0.0.1:8765/");
    const sizes=await page.locator(".avatar-card").evaluateAll(cards=>cards.map(card=>{
      const e=card.querySelector(".avatar-art,.avatar-image");
      const r=e.getBoundingClientRect();return [r.width,r.height];
    }));
    assert.equal(sizes.length,profiles.length);
    assert(sizes.every(([w,h])=>Math.abs(w-h)<1&&Math.abs(w-sizes[0][0])<1));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Homepage horizontal overflow at "+width);
    for(const name of ["Dash","Query"]){
      await page.getByRole("link",{name,exact:true}).click();
      await page.waitForURL("**/avatars/"+name.toLowerCase()+"/");
      await page.getByRole("heading",{name,exact:true}).waitFor();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+" overview horizontal overflow at "+width);
      for(const label of ["Capabilities","Integrations","Access"]){
        await page.getByRole("navigation",{name:name+" pages"}).getByRole("link",{name:label,exact:true}).click();
        await page.waitForURL("**/avatars/"+name.toLowerCase()+"/"+label.toLowerCase()+"/");
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+" "+label+" horizontal overflow at "+width);
      }
      await page.getByRole("navigation",{name:"Primary navigation"}).getByRole("link",{name:"All avatars"}).click();
      await page.waitForURL("**/#avatars");
    }
    await page.getByRole("link",{name:"Try tutor lessons"}).first().click();
    await page.waitForURL("**/tutors/#skunky");
    await page.locator("#learning-area").waitFor({state:"visible"});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Tutor horizontal overflow at "+width);
    assert.equal(await page.locator(".tutor-choice").count(),4);
    await page.getByRole("button",{name:/Zero Cybersecurity/}).click();
    await page.getByRole("heading",{name:"Spot a phishing attempt"}).waitFor();
    await page.getByText("Verify independently and report the suspicious message.",{exact:true}).click();
    await page.getByRole("button",{name:"Check answer"}).click();
    assert.match(await page.locator("#feedback").innerText(),/Correct/);
    assert.match(await page.locator("#progress").innerText(),/1 of 3 completed/);
    await page.getByRole("button",{name:"Next lesson"}).click();
    await page.getByRole("heading",{name:"Use multi-factor authentication"}).waitFor();
    await page.getByText("Approve it to clear the notification.",{exact:true}).click();
    await page.getByRole("button",{name:"Check answer"}).click();
    assert.match(await page.locator("#feedback").innerText(),/Pause/);
    assert.match(await page.locator("#progress").innerText(),/1 of 3 completed/);
    await page.getByRole("button",{name:/Xefinia Languages/}).click();
    await page.getByRole("heading",{name:"Structure a professional email"}).waitFor();
    assert.match(await page.locator("#progress").innerText(),/0 of 3 completed · 1 of 12 overall/);
    assert.equal(errors.length,0,errors.join("\n"));
    await page.close();
    console.log(width+"px: avatar sizing, overflow, navigation, selection, feedback and progress passed");
  }
  const page=await browser.newPage();
  await page.addInitScript(()=>{
    const local={name:"Local English",lang:"en-ZA",localService:true};
    const remote={name:"Remote English",lang:"en-GB",localService:false};
    window.testSpeech=[];
    Object.defineProperty(window,"speechSynthesis",{value:{
      getVoices:()=>[remote,local],addEventListener(){},cancel(){window.testSpeech.push("cancel");},
      speak(u){window.testSpeech.push({name:u.voice.name,rate:u.rate,pitch:u.pitch,text:u.text});}
    }});
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  });
  await page.goto("http://127.0.0.1:8765/tutors/#zero");
  await page.getByRole("button",{name:"Listen to lesson"}).click();
  const spoken=await page.evaluate(()=>window.testSpeech.find(e=>e.name));
  assert.equal(spoken.name,"Local English");assert.equal(spoken.pitch,0.77);assert.match(spoken.text,/Spot a phishing attempt/);
  await page.getByRole("button",{name:"Stop audio"}).click();
  assert(await page.getByRole("button",{name:"Stop audio"}).isDisabled());
  console.log("Local-only voice selection, character-specific speech settings and stop passed (mock engine).");
}finally{await browser.close();}
