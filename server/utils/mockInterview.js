// Rule-based mock interview: template questions + keyword/structure feedback.
// Honest practice aid, not a real interviewer and no hiring guarantee.
const BANK = {
  technical: [
    { q: 'Explain a project you built. What was your role and which technologies did you use?', keywords: ['project', 'built', 'used', 'role', 'result'] },
    { q: 'How do you debug a problem when your code does not work?', keywords: ['error', 'log', 'test', 'step', 'check'] },
    { q: 'Explain the difference between frontend and backend with an example.', keywords: ['frontend', 'backend', 'api', 'database', 'user'] },
    { q: 'How would you make a slow web page faster?', keywords: ['cache', 'image', 'optimize', 'load', 'measure'] },
    { q: 'What is an API? Give a real example from your work.', keywords: ['api', 'request', 'response', 'json', 'server'] },
  ],
  hr: [
    { q: 'Tell me about yourself in one minute.', keywords: ['student', 'skill', 'project', 'goal'] },
    { q: 'Why do you want this role?', keywords: ['learn', 'grow', 'company', 'skill'] },
    { q: 'What is your biggest strength? Give an example.', keywords: ['example', 'because', 'result'] },
    { q: 'Tell me about a challenge you faced and how you solved it.', keywords: ['problem', 'solved', 'learned', 'result'] },
    { q: 'Where do you see yourself in two years?', keywords: ['learn', 'grow', 'skill', 'goal'] },
  ],
  behavioral: [
    { q: 'Describe a time you worked in a team. What did you contribute?', keywords: ['team', 'contributed', 'helped', 'result'] },
    { q: 'Tell me about a mistake you made. What did you learn?', keywords: ['mistake', 'learned', 'fixed', 'next'] },
    { q: 'How do you handle a deadline with too much work?', keywords: ['priority', 'plan', 'task', 'communicate'] },
    { q: 'Describe a time you learned a new skill quickly.', keywords: ['learned', 'practice', 'project', 'days'] },
  ],
};
const ROLE_Q = {
  react: { q: 'What are React hooks? Name two and explain when you use them.', keywords: ['usestate', 'useeffect', 'state', 'component'] },
  python: { q: 'What is the difference between a list and a tuple in Python?', keywords: ['mutable', 'immutable', 'list', 'tuple'] },
  sql: { q: 'Explain JOIN in SQL with a simple example.', keywords: ['join', 'table', 'rows', 'key'] },
  javascript: { q: 'Explain closures in JavaScript with an example.', keywords: ['function', 'scope', 'variable', 'inner'] },
  'machine learning': { q: 'Explain overfitting and how you prevent it.', keywords: ['overfitting', 'training', 'test', 'regularization'] },
};

function buildQuestions({ role = '', category = 'technical', skills = [], count = 5 }) {
  const pool = [...(BANK[category] || BANK.technical)];
  const lower = `${role} ${skills.join(' ')}`.toLowerCase();
  for (const [k, v] of Object.entries(ROLE_Q)) if (lower.includes(k)) pool.unshift(v);
  if (category !== 'hr') pool.push(BANK.hr[0], BANK.hr[3]);
  const seen = new Set(); const out = [];
  for (const item of pool) {
    if (seen.has(item.q)) continue; seen.add(item.q);
    out.push({ question: item.q, keywords: item.keywords });
    if (out.length >= count) break;
  }
  return out;
}

function scoreAnswer(question, answer = '') {
  const a = ` ${String(answer).toLowerCase()} `;
  const words = a.trim() ? a.trim().split(/\s+/).length : 0;
  const kws = question.keywords || [];
  const hit = kws.filter((k) => a.includes(k));
  const missing = kws.filter((k) => !a.includes(k));
  let score = Math.round((kws.length ? (hit.length / kws.length) * 60 : 30)
    + (words >= 60 ? 25 : words >= 30 ? 18 : words >= 12 ? 10 : words * 0.5)
    + (/because|example|result|learned|first|then|finally/.test(a) ? 15 : 0));
  score = Math.max(0, Math.min(100, score));
  const strengths = [];
  if (hit.length) strengths.push(`Covered key points: ${hit.join(', ')}.`);
  if (words >= 40) strengths.push('Answer length is good — detailed, not one line.');
  if (/example|project/.test(a)) strengths.push('Used a concrete example.');
  if (!strengths.length) strengths.push('You attempted the question — now add detail and examples.');
  return {
    score, strengths, missingPoints: missing,
    betterStructure: 'Use STAR: Situation → Task → Action (your steps + tools) → Result (number/outcome). End with what you learned.',
  };
}

function scoreSession(questions, answers) {
  const perAnswer = questions.map((q, i) => ({ question: q.question, answer: answers[i] || '', ...scoreAnswer(q, answers[i]) }));
  const overall = perAnswer.length ? Math.round(perAnswer.reduce((s, x) => s + x.score, 0) / perAnswer.length) : 0;
  return { overall, perAnswer, breakdown: { answers: perAnswer.map((x) => x.score) } };
}
module.exports = { buildQuestions, scoreAnswer, scoreSession };
