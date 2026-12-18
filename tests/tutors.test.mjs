import test from "node:test";
import assert from "node:assert/strict";
import {tutors,findTutor,checkAnswer,chooseLocalVoice} from "../assets/tutor-content.mjs";
test("four distinct tutors, voice profiles and twelve complete source-backed activities",()=>{
  assert.deepEqual(tutors.map(t=>t.id),["skunky","asterisk","zero","xefinia"]);
  assert.equal(new Set(tutors.map(t=>JSON.stringify(t.voice))).size,4);
  const ids=new Set();
  for(const t of tutors){
    assert.equal(t.lessons.length,3);
    for(const l of t.lessons){
      assert(!ids.has(l.id));ids.add(l.id);
      assert(l.title&&l.explanation&&l.practice&&l.question&&l.feedback);
      assert.equal(l.options.length,3);
      assert(l.correct>=0&&l.correct<l.options.length);
      assert.equal(new URL(l.source[1]).protocol,"https:");
      for(let i=0;i<l.options.length;i++)assert.equal(checkAnswer(t,l,i).correct,i===l.correct);
      assert.throws(()=>checkAnswer(t,l,-1));
    }
  }
  assert.equal(ids.size,12);
  assert.equal(findTutor("zero").name,"Zero");
  assert.equal(findTutor("invalid").name,"Skunky");
});
test("speech chooses only local English voices, with preferred locale then fallback",()=>{
  const remote={lang:"en-ZA",localService:false};
  const localFrench={lang:"fr-FR",localService:true};
  const localEnglish={lang:"en-US",localService:true};
  const localZA={lang:"en-ZA",localService:true};
  assert.equal(chooseLocalVoice([remote,localFrench],tutors[0].voice),null);
  assert.equal(chooseLocalVoice([remote,localEnglish,localZA],tutors[0].voice),localZA);
  assert.equal(chooseLocalVoice([localEnglish],tutors[0].voice),localEnglish);
});
