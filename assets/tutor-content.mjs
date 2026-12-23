const ai = ["Microsoft Learn · Responsible generative AI", "https://learn.microsoft.com/en-us/training/modules/what-generative-ai/"];
const sip = ["Asterisk documentation · Registering phones", "https://docs.asterisk.org/Deployment/Basic-PBX-Functionality/Registering-Phones-to-Asterisk/"];
const voip = ["Asterisk documentation · PJSIP troubleshooting", "https://docs.asterisk.org/Configuration/Channel-Drivers/SIP/Configuring-res_pjsip/Asterisk-PJSIP-Troubleshooting-Guide/"];
const cyber = ["CISA · Secure Our World", "https://www.cisa.gov/secure-our-world"];
const email = ["British Council · Organising your writing", "https://learnenglish.britishcouncil.org/free-resources/business/english-emails/unit-7-organising-your-writing"];
const register = ["British Council · Formal email requests", "https://learnenglish.britishcouncil.org/free-resources/writing/c1/email-request"];
const lesson = (id,title,explanation,practice,question,options,correct,feedback,source) =>
  ({id,title,explanation,practice,question,options,correct,feedback,source});
export const tutors = [
  { id:"skunky", name:"Skunky", art:0, subject:"AI literacy & digital productivity", personality:"Curious, encouraging, practical",
    voice:{rate:1.07,pitch:1.16,preferred:"en-ZA"},
    greeting:"Ready to make technology work for you? Let's break it down into something you can use today.",
    praise:"Nice work! You've got the principle.", retry:"Almost! Let's look at the reason together.",
    lessons:[
      lesson("ai-brief","Write a useful AI brief","Give a model a goal, relevant context, limits and the desired output. Ask for assumptions to be labelled. Review its answer instead of treating it as a verified fact.",
        "Imagine you want a meeting summary. Specify the audience, five action items and a maximum length without sharing confidential details.",
        "Which instruction produces the clearest starting brief?",["Do something good.","Summarise these public notes for managers in five actions; mark uncertain items.","Use every private customer file you can find."],1,
        "An explicit audience, output format and uncertainty instruction make the task easier to review.",ai),
      lesson("ai-check","Check AI-generated claims","A plausible answer can still be wrong. Compare important claims with original evidence, distinguish fact from inference and ask for missing information rather than inventing it.",
        "Suppose a draft cites a date for an exam retirement. Open the official provider announcement before sharing the date.",
        "What should you do before distributing an AI-generated factual claim?",["Trust confident wording.","Verify against the original authoritative source.","Rewrite it in a longer paragraph."],1,
        "Confidence is not evidence. Verification against the original source is the important step.",ai),
      lesson("safe-inputs","Protect information in your AI workflow","Share only information necessary for the task. Do not paste passwords, identity documents or confidential records into unapproved tools. Work with fictional examples when learning.",
        "Replace a real customer name and email address in a practice brief with fictional values.",
        "Which practice input is appropriate for a public tutorial?",["An actual customer's access token.","A fictional company and synthetic example.","A private staff spreadsheet."],1,
        "Synthetic data lets you practise without disclosing real confidential information.",ai)
    ]},
  { id:"asterisk",name:"Asterisk",art:1,subject:"Voice, networking & telephony",personality:"Energetic, methodical, hands-on",
    voice:{rate:1.13,pitch:0.99,preferred:"en-GB"},
    greeting:"Signal check! We'll follow the connection from the handset to the network, one step at a time.",
    praise:"Connection established. Excellent diagnostic thinking.",retry:"Not quite connected yet. Let's trace the signal.",
    lessons:[
      lesson("sip-register","SIP registration","Session Initiation Protocol (SIP) manages signalling in IP telephony. Registration informs a registrar where a phone can be reached. Successful registration does not, by itself, prove audio and dialling work.",
        "In a fictional office, the receptionist's phone shows unregistered. Start with its network connectivity, configured registrar and authorised credentials.",
        "What does a successful SIP registration establish?",["The endpoint is registered with the registrar.","Every possible call has working audio.","All firewall rules can be removed."],0,
        "Registration establishes signalling reachability information, not end-to-end voice quality.",sip),
      lesson("voice-media","Signalling versus media","SIP establishes and manages sessions; audio commonly travels in a separate real-time media stream (RTP). A call can connect while media has problems.",
        "Two test phones can ring, but one cannot hear the other. Separate call-signalling symptoms from audio symptoms.",
        "What is the next sensible diagnostic focus when a test call connects but has one-way audio?",["Replace every phone immediately.","Investigate the authorised media path and network configuration.","Assume registration failed."],1,
        "A successful call setup directs attention to the separate media path, while still checking evidence.",voip),
      lesson("troubleshoot","Troubleshoot a registration fault","Use read-only diagnostics before making changes. On an authorised Asterisk PJSIP lab, endpoint information and logs can help identify registration problems. Compare the configured host and credentials with documented settings.",
        "A synthetic log says authentication failed. Document the symptom and verify the assigned account configuration without exposing its password.",
        "What should you do first?",["Disable authentication.","Check the assigned credentials and the diagnostic log.","Open all network ports."],1,
        "Read-only, scoped checks preserve security and help isolate the cause.",voip)
    ]},
  { id:"zero",name:"Zero",art:2,subject:"Cybersecurity & digital defence",personality:"Calm, precise, analytical",
    voice:{rate:0.91,pitch:0.77,preferred:"en-GB"},
    greeting:"Stay sharp. We assess evidence, minimise exposure and defend systems responsibly.",
    praise:"Correct. That's sound defensive reasoning.",retry:"Pause. Consider the risk before taking action.",
    lessons:[
      lesson("phishing","Spot a phishing attempt","Unexpected urgency, requests for sensitive information and suspicious links are reasons to pause. Verify requests through a separately known channel and report suspected phishing using the approved process.",
        "A fictional email asks you to reset your password using a link. Use the official portal you already trust instead of the link.",
        "Which response is safest?",["Open the message's link to inspect its login form.","Reply with your password.","Verify independently and report the suspicious message."],2,
        "Independent verification avoids trusting the suspicious message itself.",cyber),
      lesson("mfa","Use multi-factor authentication","Multi-factor authentication (MFA) combines different factors, such as something you know and something you possess. It helps protect accounts when a password is compromised. Never approve an unexpected authentication prompt.",
        "A sign-in approval appears when you are not signing in. Deny it and follow your organisation's reporting process.",
        "Which action is appropriate for an unexpected MFA prompt?",["Approve it to clear the notification.","Reject it and report the attempt.","Share the code with the requester."],1,
        "Rejecting unexpected prompts and reporting them reduces the chance of unauthorised access.",cyber),
      lesson("updates","Reduce exposure","Keeping software current, using unique passwords through a password manager and following approved security controls reduce common risks. Plan updates according to the organisation's change process.",
        "A lab application has an available security update. Check its trusted vendor source and follow the approved update procedure.",
        "Which is the better defensive practice?",["Reuse one password on every site.","Ignore security updates indefinitely.","Use unique passwords and approved timely updates."],2,
        "Both practices reduce exposure to common account and software weaknesses.",cyber)
    ]},
  { id:"xefinia",name:"Xefinia",art:3,subject:"Languages & professional communication",personality:"Warm, patient, culturally attentive",
    voice:{rate:0.95,pitch:1.24,preferred:"en-ZA"},
    greeting:"Welcome! Let's find the words that make your meaning clear, respectful and confident.",
    praise:"Beautifully expressed. Your meaning is clear.",retry:"Good attempt. Let's refine the meaning and tone.",
    lessons:[
      lesson("email-structure","Structure a professional email","Start with a greeting and the reason for writing. Separate necessary context from the requested action. Include a clear timeframe when useful, and sign off appropriately.",
        "Imagine you need a colleague to send a public brochure by Friday. Write a subject, reason and one clear request.",
        "Which opening makes the purpose clear?",["I am writing to request the current brochure for Friday's meeting.","Hello, please see everything.","Guess why I am emailing."],0,
        "A direct purpose and relevant timing help the reader understand the request immediately.",email),
      lesson("polite-request","Choose an appropriate tone","Match the level of formality to the recipient and situation. A polite request can be direct without sounding demanding; explain what you need and why.",
        "Rewrite 'Send the document now' for a colleague working on a deadline.",
        "Which option is clear and respectful?",["Send it, immediately.","Could you please send the document by 3 pm so I can prepare the pack?","I assume you already know what to do."],1,
        "This wording states the action, timeframe and reason without an unnecessarily harsh tone.",register),
      lesson("plain-language","Make complex wording clearer","Use familiar words, short sentences and explicit next steps. A translation or rewrite should preserve meaning, not just replace words. Check audience, terminology and context.",
        "Rewrite 'Kindly furnish the requisite documentation prior to commencement' as a clear instruction.",
        "Which rewrite preserves the meaning most clearly?",["Please provide the required documents before we start.","Documents might exist somewhere.","We have already started."],0,
        "The first option preserves the required action and timing in simpler language.",email)
    ]}
];
export function findTutor(id) { return tutors.find(t => t.id === id) ?? tutors[0]; }
export function checkAnswer(tutor, item, choice) {
  if (!tutor.lessons.includes(item) || !Number.isInteger(choice) || choice < 0 || choice >= item.options.length) throw new Error("Invalid lesson or answer");
  const correct = choice === item.correct;
  return {correct, message: (correct ? tutor.praise : tutor.retry) + " " + item.feedback};
}
export function chooseLocalVoice(voices, profile) {
  const local = voices.filter(v=>v.localService === true && /^en(?:-|$)/i.test(v.lang));
  return local.find(v=>v.lang.toLowerCase() === profile.preferred.toLowerCase()) ?? local[0] ?? null;
}
