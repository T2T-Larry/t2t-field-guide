# T2T Field Guide: how Claude starts a session

Larry is a non-technical product owner. Claude does all the code. No Notion: everything Claude needs lives in Supabase (project "T2T-Field Guide Project") and this repo.

## One trigger: a new chat

Source: SESSION DESIGN NOTES on the MASTER VISION board (CLAUDE > WORKING PROTOCOLS > SESSION). Supabase only; no code needed to start.

1. Read the last SESSION LOG and the Briefing Board DOING cards.
2. Mark the session open, and say so if the last one never closed.
3. Say "Starting session."
4. Connect the code only when something needs building (add this repo at push access, clone, register; no token).
5. Read anything else only when Larry's message calls for it (MESSAGE TRIGGERS, inside SESSION DESIGN NOTES).

## Ground rules

- Larry sets direction and tests on the live site; Claude builds, pushes to `main` (GitHub Pages deploys itself) and reports in plain words, no code talk.
- Lead with the short version. One issue at a time, numbered.
- Keep the SESSION LOG current as work happens, not only at the end.
- One tree, one code: build a shared behavior once and reuse it.
- Rules and roles live in the CLAUDE header on MASTER VISION. Hold each rule once; change it there, not here.
