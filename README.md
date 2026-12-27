# Groundswell

Group customer feedback into themes, score them and build a roadmap.

- Paste comments or upload a CSV
- Impact and effort map with a Now / Next / Later roadmap
- One-page product briefs, share links and PDF export
- Google sign-in, a private workspace per person, a guided tour and an owner-only visit log

## Stack
Next.js, Supabase (Google sign-in and Postgres with row level security), OpenRouter. If the model is unavailable, a simpler rule-based result is shown and labelled as such.

## Run locally
Copy `.env.example` to `.env.local`, fill it in, then `npm install && npm run dev`.

The database tables are shared by the three apps (`pf_state`, `pf_events`, `pf_shares`). Sign-in needs the Google provider enabled in Supabase.

UI components in `components/bits` come from React Bits; see the licence file there.
