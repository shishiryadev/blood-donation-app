# BloodLink

A dispatch console that asks compatible, rested donors in widening waves until the units needed are confirmed.

Demo only. Not for medical use. All donors are made up, replies are simulated and no messages are sent.

## The problem
Broadcasting every request to every donor causes alert fatigue, and matching on exact type and distance misses people who could help.

## What it does
- **Reads a pasted request** into blood type, units and a draft alert. A type is filled in only when the text states it unambiguously.
- **Matches by rules**, not AI: red cell compatibility and rest period.
- **Sends in waves**, nearest first, and stops when the request is covered.
- **Protects privacy.** No phone numbers are stored or shown.

## Stack
Next.js, Supabase Postgres, OpenRouter (server-side only), React Bits components.

## Run it
```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

## Limits
Open demo with no sign-in. Request text is sent to a third-party model, so do not include patient details.
