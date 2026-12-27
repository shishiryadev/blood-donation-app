import { askJson, guard } from '@/lib/server';
export const maxDuration = 60;

export async function POST(req: Request) {
  const g = await guard(req, 'groundswell', 15000);
  if (g.error) return g.error;
  const name = String(g.body.name ?? '').slice(0, 60);
  const quotes: string[] = (Array.isArray(g.body.quotes) ? g.body.quotes : []).slice(0, 30).map((c: any) => String(c).slice(0, 300));
  if (!name || !quotes.length) return Response.json({ error: 'Choose a theme first.' }, { status: 400 });
  const count = Number(g.body.count) || quotes.length;
  const ai = g.ai ? await askJson('You are a product manager. Write a one-page product brief from the feedback. JSON shape: {"problem": string, "goal": string, "measures": [string], "requirements": [string], "questions": [string]}. Be specific to the comments. Never invent figures about current performance.',
    `Theme: ${name}\nComments:\n${quotes.join('\n')}`) : null;
  const d = ai?.data ?? {};
  const list = (v: any, fallback: string[]) => (Array.isArray(v) && v.length ? v.slice(0, 8).map(String) : fallback).map(x => '- ' + x).join('\n');
  const markdown = `# Product brief: ${name}

## Problem
${d.problem ?? `Customers report trouble with ${name.toLowerCase()} (${count} comment${count > 1 ? 's' : ''}).`}

## Evidence
${quotes.slice(0, 8).map(q => '- ' + q).join('\n')}

## Goal
${d.goal ?? `Halve complaints about ${name.toLowerCase()} within one quarter.`}

## Success measures
${list(d.measures, ['Comments on this theme per 100 users', 'Share of affected tasks completed first time'])}

## Requirements
${list(d.requirements, ['To be written after talking to affected users'])}

## Open questions
${list(d.questions, ['Which user group is affected most?', 'What does this cost us today?'])}

Priority: impact ${Number(g.body.impact) || 3} of 5, effort ${Number(g.body.effort) || 3} of 5.
${ai ? `Drafted by ${ai.model}. Check it before sharing.` : 'AI was unavailable, so this is a template to complete.'}`;
  return Response.json({ markdown });
}
