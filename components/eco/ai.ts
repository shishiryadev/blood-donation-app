// Rules used for sorting, comparing and as a fallback when the AI is unavailable.
const STOP = new Set('what when where which this that with from have does can the and for are how much many our your about will not any was were its their them they'.split(' '));
export const words = (t: string) => (t.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter(w => !STOP.has(w)).map(w => w.replace(/(ing|ed|s)$/, ''));
export const overlap = (a: string, b: string) => { const A = new Set(words(a)), B = new Set(words(b)); let n = 0; A.forEach(w => B.has(w) && n++); return { n, ratio: n / Math.max(1, Math.min(A.size, B.size)) }; };
export const lines = (t: string) => t.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).map(x => x.trim()).filter(x => x.length > 2);
export const VAGUE = /\b(fast|faster|quick|quickly|easy|easier|better|nice|simple|soon|improve|intuitive|seamless)\b/i;

export const KINDS = [
  ['Important dates', /\b(\d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|by (end of )?(january|february|march|april|may|june|july|august|september|october|november|december)|20\d\d|within \d+ (hour|day|week|month)s?|every (day|week|month|year))\b/i],
  ['Requirements', /\b(must|shall|should|needs? to|required|wants? to)\b/i],
  ['Risks and dependencies', /\b(risk|depend|unless|blocked|delay|only if|subject to|penalty|breach|fails?|cannot)\b/i],
  ['Decisions', /\b(decided|agreed|approved|will not|we will|chosen|rejected)\b/i],
  ['Action items', /\b(action:|to do|follow up|will (send|share|prepare|confirm|review|draft)|owner:)/i],
  ['Stakeholders', /\b(team|manager|finance|support|customers?|vendor|provider|operations|lead|head of \w+)\b/i],
] as const;
export const extract = (ls: string[]) => KINDS.map(([kind, re]) => ({ kind, hits: ls.map((text, i) => ({ text, i })).filter(x => re.test(x.text)) }));
export const docType = (name: string, ls: string[]) => { const t = name + ' ' + ls.join(' '); return /agreement|liability|terminate|party/i.test(t) ? 'Contract' : /meeting|attendees|minutes|workshop/i.test(t) ? 'Meeting notes' : /policy|leave|refund|employees/i.test(t) ? 'Policy' : /requirement|scope|user stor/i.test(t) ? 'Requirements' : 'Document'; };

/** Pair up lines that talk about the same thing, then call each pair the same, changed or conflicting. */
export function compare(a: string[], b: string[]) {
  const used = new Set<number>(); const out: { type: 'Changed figures' | 'Reworded' | 'Only in first' | 'Only in second'; a?: number; b?: number }[] = []; let same = 0;
  a.forEach((x, i) => {
    let best = -1, score = 0;
    b.forEach((y, j) => { if (!used.has(j)) { const o = overlap(x, y); if (o.n >= 2 && o.ratio > score) { score = o.ratio; best = j; } } });
    if (best < 0 || score < 0.45) return out.push({ type: 'Only in first', a: i });
    used.add(best);
    if (x.toLowerCase() === b[best].toLowerCase()) return same++;
    const nums = (t: string) => (t.match(/\d+(\.\d+)?/g) ?? []).join();
    out.push({ type: nums(x) !== nums(b[best]) ? 'Changed figures' : 'Reworded', a: i, b: best });
  });
  b.forEach((_, j) => !used.has(j) && out.push({ type: 'Only in second', b: j }));
  return { out, same };
}

export const GROUPS: { name: string; re: RegExp; pain: string; implication: string; opportunity: string; outcome: string }[] = [
  { name: 'Order tracking', re: /track|where is|shipped|status|deliver/i, pain: 'Customers cannot tell where an order is or when it will arrive.', implication: 'Each unanswered status question can become a support contact and lowers trust in the next purchase.', opportunity: 'Live order status with proactive delay messages', outcome: 'Fewer "where is my order" contacts per 100 orders' },
  { name: 'Refunds and payments', re: /refund|pay|charg|invoice|debit|bill/i, pain: 'Money leaves or should return, and the customer cannot see what happens next.', implication: 'Uncertainty about money drives escalations, chargebacks and lost repeat purchases.', opportunity: 'Refund timeline with an expected date', outcome: 'Fewer refund follow-ups and escalations' },
  { name: 'Sign-in and accounts', re: /log ?in|sign ?in|logged|password|otp|account/i, pain: 'Customers are locked out before they can do anything.', implication: 'A failed sign-in blocks every other journey, including buying.', opportunity: 'Reliable one-time-code sign-in with a fallback', outcome: 'Higher share of sign-in attempts that succeed first time' },
  { name: 'Speed and stability', re: /slow|crash|lag|load|freez|error/i, pain: 'The app is too slow or fails during a task.', implication: 'Failures during checkout cost sales directly.', opportunity: 'Stability and load-time work on orders and checkout', outcome: 'Lower crash rate and faster order screen' },
  { name: 'Search and discovery', re: /search|find|filter|navigat|menu/i, pain: 'Customers know what they want and cannot reach it.', implication: 'Products that cannot be found cannot be bought.', opportunity: 'Forgiving search with useful filters', outcome: 'More searches that lead to a product view' },
  { name: 'Notifications', re: /notif|email|sms|remind|alert/i, pain: 'Messages are missing, late or unwanted.', implication: 'Silence pushes customers to contact support.', opportunity: 'Notification preferences and delay alerts', outcome: 'Fewer contacts caused by missing updates' },
];
export const OTHER = { name: 'Everything else', pain: 'Comments that do not yet form a pattern.', implication: 'Read these by hand before acting on them.', opportunity: 'Review and regroup these comments', outcome: 'Each comment is either grouped or set aside' };
export const groupOf = (text: string) => GROUPS.find(g => g.re.test(text))?.name ?? OTHER.name;
export const theme = (name: string) => GROUPS.find(g => g.name === name) ?? (name === OTHER.name ? OTHER
  : { name, pain: `Comments grouped under “${name}”. Read them before naming the problem.`, implication: 'Not assessed yet.', opportunity: `Address: ${name}`, outcome: 'Fewer comments about this' });

const ROLE = /^(customers?|users?|people|finance|managers?|store managers?|support( agents)?|operations|shoppers?|admins?)\b/i;
/** Turn meeting notes into typed, sourced statements. */
export function analyse(notes: string) {
  return lines(notes).map(source => {
    const kind = /\?$/.test(source) || /\b(unclear|to be confirmed|tbc)\b/i.test(source) ? 'Question' : /\b(assume|assuming|assumption)\b/i.test(source) ? 'Assumption' : /\b(depends?|blocked|waiting on|needs? .* from)\b/i.test(source) ? 'Dependency' : /\b(risk|might|may fail|worried|concern)\b/i.test(source) ? 'Risk' : 'Requirement';
    const why = kind === 'Requirement' ? (/\b(must|should|need|want)/i.test(source) ? 'States a need or obligation' : 'Describes something the product has to do') : { Question: 'Asked or left open in the notes', Assumption: 'Stated as assumed, not confirmed', Dependency: 'Relies on someone or something else', Risk: 'Raises what could go wrong' }[kind as 'Question'];
    return { kind: kind as 'Requirement' | 'Assumption' | 'Dependency' | 'Question' | 'Risk', source, why, text: source.replace(/^(assumption|risk|question|dependency):\s*/i, '') };
  });
}
export function toStory(text: string) {
  const who = text.match(ROLE)?.[0]?.toLowerCase() ?? 'user';
  const want = text.replace(/[.!?]+$/, '').replace(ROLE, '').replace(/^\s*(wants?|needs?|should( be able)?|must( be able)?)\s*(to\s+)?/i, '').trim() || text;
  const title = want[0].toUpperCase() + want.slice(1);
  const vague = text.match(VAGUE)?.[0];
  return {
    title: title.slice(0, 90), description: `As a ${who.replace(/s$/, '')}, I want to ${want[0].toLowerCase() + want.slice(1)}, so that I can finish the job without asking for help.`,
    value: vague ? `Value unclear: agree what "${vague}" means as a number.` : 'To confirm with the client.',
    criteria: `Given a ${who.replace(/s$/, '')} on the relevant screen\nWhen they ${want[0].toLowerCase() + want.slice(1)}\nThen ${vague ? 'the agreed target is met (number to be confirmed)' : 'the result is saved and confirmed on screen'}`,
    points: [3, 5, 8, 13][Math.min(3, Math.floor(text.length / 35))],
  };
}
