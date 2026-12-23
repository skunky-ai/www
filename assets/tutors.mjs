import {tutors,findTutor,checkAnswer,chooseLocalVoice} from "./tutor-content.mjs";
const byId=id=>document.getElementById(id);
const completed=new Set();
let tutor=findTutor(location.hash.slice(1)), item=tutor.lessons[0], speaking=null;
const engine=typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance === "function" ? window.speechSynthesis : null;
const key=()=>tutor.id+"/"+item.id;
const set=(id,text)=>{byId(id).textContent=text;};
function button(text,css){const b=document.createElement("button");b.type="button";b.className=css;b.textContent=text;return b;}
function stopAudio(){
  speaking=null;
  engine?.cancel();
  byId("stop").disabled=true;
}
function updateVoice(){
  const voice=engine ? chooseLocalVoice(engine.getVoices(),tutor.voice) : null;
  byId("speak").disabled=!voice;
  if(!speaking) set("voice-status",voice ? "Device voice: "+voice.name+" · "+tutor.personality : "No local English voice detected. Read the lesson below.");
  return voice;
}
function renderChoice(){
  const root=byId("tutor-list");
  root.replaceChildren();
  for(const t of tutors){
    const b=button("","tutor-choice");
    b.setAttribute("aria-pressed",String(t===tutor));
    b.dataset.tutor=t.id;
    const art=document.createElement("div");art.className="avatar-art avatar-"+t.art;art.setAttribute("aria-hidden","true");
    b.append(art);
    for(const [css,text] of [["tutor-name",t.name],["",t.subject],["tutor-personality",t.personality]]){
      const span=document.createElement("span");span.className=css;span.textContent=text;b.append(span);
    }
    b.addEventListener("click",()=>{
      selectTutor(t);
      history.replaceState(null,"","#"+t.id);
      root.querySelector("[data-tutor='"+t.id+"']").focus();
    });
    root.append(b);
  }
}
function renderLessonList(){
  set("progress",tutor.lessons.filter(l=>completed.has(tutor.id+"/"+l.id)).length+" of "+tutor.lessons.length+" completed · "+completed.size+" of 12 overall");
  const root=byId("lesson-list");root.replaceChildren();
  for(const l of tutor.lessons){
    const b=button((completed.has(tutor.id+"/"+l.id)?"✓ ":"")+l.title,"lesson-select");
    b.dataset.lesson=l.id;
    if(l===item)b.setAttribute("aria-current","true");
    b.addEventListener("click",()=>{item=l;renderLesson();byId("lesson-title").focus();});
    root.append(b);
  }
}
function selectTutor(t){
  stopAudio();tutor=t;item=t.lessons[0];renderChoice();renderLesson();
}
function renderLesson(){
  stopAudio();
  renderLessonList();
  byId("active-art").className="avatar-art avatar-"+tutor.art;
  set("active-name",tutor.name);set("greeting",tutor.greeting);
  set("lesson-title",item.title);set("explanation",item.explanation);set("practice",item.practice);set("question",item.question);
  const options=byId("answers");options.replaceChildren();
  item.options.forEach((text,i)=>{
    const label=document.createElement("label");label.className="answer";
    const radio=document.createElement("input");radio.type="radio";radio.name="choice";radio.value=String(i);radio.required=true;
    const span=document.createElement("span");span.textContent=text;label.append(radio,span);options.append(label);
  });
  set("feedback","");byId("feedback").className="";
  byId("next").disabled=tutor.lessons.indexOf(item)===tutor.lessons.length-1;
  byId("source").href=item.source[1];set("source",item.source[0]+" ↗");
  updateVoice();
}
byId("quiz").addEventListener("submit",event=>{
  event.preventDefault();
  const choice=new FormData(event.currentTarget).get("choice");
  if(choice===null)return;
  const result=checkAnswer(tutor,item,Number(choice));
  if(result.correct)completed.add(key());
  set("feedback",result.message);
  byId("feedback").className=result.correct?"correct":"incorrect";
  renderLessonList();
});
byId("next").addEventListener("click",()=>{
  const next=tutor.lessons[tutor.lessons.indexOf(item)+1];
  if(next){item=next;renderLesson();byId("lesson-title").focus();}
});
byId("speak").addEventListener("click",()=>{
  const voice=updateVoice();if(!voice)return;
  stopAudio();
  const utterance=new SpeechSynthesisUtterance([tutor.greeting,item.title,item.explanation,"Try this.",item.practice].join(" "));
  utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=tutor.voice.rate;utterance.pitch=tutor.voice.pitch;
  speaking=utterance;
  set("voice-status","Reading lesson…");byId("stop").disabled=false;
  const finish=()=>{if(speaking===utterance){speaking=null;byId("stop").disabled=true;updateVoice();}};
  utterance.onend=finish;
  utterance.onerror=()=>{if(speaking===utterance){finish();set("voice-status","Audio unavailable. You can read the lesson instead.");}};
  try {engine.speak(utterance);} catch {finish();set("voice-status","Audio unavailable. You can read the lesson instead.");}
});
byId("stop").addEventListener("click",()=>{stopAudio();updateVoice();});
engine?.addEventListener("voiceschanged",updateVoice);
window.addEventListener("pagehide",stopAudio);
window.addEventListener("hashchange",()=>selectTutor(findTutor(location.hash.slice(1))));
renderChoice();renderLesson();byId("learning-area").hidden=false;
