# Skunky specialist tutor preview

The static Pages experience introduces Skunky (AI literacy and productivity), Asterisk (networking and voice), Zero (defensive security), and Xefinia (languages and communication). Each has a distinct mentoring style, voice rate/pitch profile and three original introductory activities with feedback and reference links.

The learning content and progress remain in the page session. There is no open-ended chat, model request, microphone capture, stored learning record, or credential handling. The listen action explicitly selects an English voice whose browser metadata marks it as local. Voice availability, actual timbre and locale depend on each device; when no such voice is reported, text remains available. This is a guided preview and not an accredited course or a live AI tutor.

## Model-backed tutor release gate

The existing Skunky API handles authenticated collection and pipeline services, not teaching. The chat repository documents a rule-based preview. A model-backed tutor must use a separately authorised server-side runtime, consistent with ADR-0001 and the pending hosting decision.

Before enabling open-ended chat:
- Approve hosting, AI provider and budget; configure provider credentials server-side only.
- Authenticate through the approved identity provider, scope access to the learner and tutor, rate-limit and bound model token usage.
- Route only allowlisted tutor IDs server-side to versioned subject instructions and reviewed knowledge. Do not grant collection, CRM, code execution or network tools to the tutors.
- Distinguish reviewed teaching resources from model-generated explanation; require source links when claims need verification, admit uncertainty and redirect out-of-domain queries.
- Enforce safety rules, input size limits, POPIA-aligned data minimisation and a reviewed retention/consent policy. Use synthetic fixtures and evaluate prompt injection, incorrect answers, unsafe security instruction, privacy and age-appropriate interaction before production.
- For cloud voice, obtain explicit audio processing consent, approve provider and region, keep credentials server-side and evaluate each character voice for clarity and accessibility.

Retain the guided preview even if the model endpoint is unavailable. It must never present canned responses as model output.
