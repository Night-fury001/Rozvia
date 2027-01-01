// Rule-based, AI-assisted resume scoring. Honest heuristics only —
// no guarantee of interviews or ATS passage.
const ROLE_SKILLS = {
  'frontend developer': ['javascript', 'react', 'html', 'css', 'typescript', 'git'],
  'backend developer': ['node.js', 'express', 'postgresql', 'rest api', 'sql', 'git'],
  'full stack developer': ['javascript', 'react', 'node.js', 'postgresql', 'html', 'css', 'git'],
  'data analyst': ['python', 'sql', 'excel', 'pandas', 'data visualization'],
  'data scientist': ['python', 'machine learning', 'sql', 'pandas', 'statistics'],
  'ai engineer': ['python', 'machine learning', 'deep learning', 'pytorch', 'nlp'],
  'android developer': ['kotlin', 'android', 'java', 'git'],
  'ui designer': ['figma', 'ui design', 'prototyping', 'html', 'css'],
};
const ACTION_VERBS = ['built', 'developed', 'designed', 'implemented', 'improved', 'led', 'created', 'optimized', 'automated', 'deployed', 'achieved', 'reduced', 'increased'];

function scoreResume({ text = '', profile = {}, skills = [], targetRole = '', jobSkills = [] }) {
  const t = ` ${String(text).toLowerCase()} `;
  const words = t.trim() ? t.trim().split(/\s+/).length : 0;
  const skillNames = skills.map((s) => String(s).toLowerCase());
  const has = (kw) => t.includes(kw.toLowerCase()) || skillNames.includes(kw.toLowerCase());

  const wanted = jobSkills.length ? jobSkills.map((s) => String(s).toLowerCase())
    : ROLE_SKILLS[String(targetRole).toLowerCase()] || [];
  const matched = wanted.filter(has);
  const missingSkills = wanted.filter((s) => !has(s));

  const skillsScore = Math.min(100, Math.round(
    (wanted.length ? (matched.length / wanted.length) * 70 : Math.min(skillNames.length, 10) * 7)
    + Math.min(skillNames.length, 10) * 3));
  const expScore = Math.min(100,
    (profile.experiences?.length ? 40 : 0) + (profile.projects?.length ? Math.min(profile.projects.length, 3) * 15 : 0)
    + (ACTION_VERBS.some((v) => t.includes(v)) ? 15 : 0));
  const eduScore = Math.min(100,
    (profile.educations?.length ? 60 : /b\.?tech|bachelor|degree|university|college/.test(t) ? 50 : 0)
    + (profile.certifications?.length ? 40 : /certif/.test(t) ? 25 : 0));
  const sections = ['summary', 'experience', 'project', 'education', 'skill'].filter((s) => t.includes(s)).length;
  const numbers = (t.match(/\d+%|\d+x|\d+\+|₹|\$|users|requests/g) || []).length;
  const formatScore = Math.min(100,
    sections * 12 + (words >= 250 && words <= 900 ? 25 : words > 80 ? 12 : 0) + Math.min(numbers, 4) * 4);
  const contactScore = Math.min(100,
    (/@/.test(t) || profile.email ? 30 : 0) + (profile.phone || /\b\d{10}\b/.test(t) ? 25 : 0)
    + (profile.linkedinUrl || t.includes('linkedin') ? 20 : 0)
    + (profile.githubUrl || profile.portfolioUrl || t.includes('github') ? 25 : 0));

  const breakdown = {
    skills: skillsScore, experienceProjects: expScore, education: eduScore,
    formattingAts: formatScore, contactLinks: contactScore,
  };
  const overall = Math.round(
    skillsScore * 0.3 + expScore * 0.25 + eduScore * 0.15 + formatScore * 0.15 + contactScore * 0.15);

  const strengths = [];
  if (skillsScore >= 70) strengths.push('Strong skill coverage for the target role.');
  if (profile.projects?.length >= 2) strengths.push(`${profile.projects.length} projects show practical work.`);
  if (numbers >= 2) strengths.push('Uses measurable results (numbers/percentages).');
  if (contactScore >= 75) strengths.push('Contact details and profile links are complete.');
  if (eduScore >= 80) strengths.push('Education and certifications are well covered.');
  if (!strengths.length) strengths.push('Resume is started — add projects, skills and links to raise the score.');

  const tips = [];
  if (missingSkills.length) tips.push(`Add or learn these target-role skills: ${missingSkills.slice(0, 6).join(', ')}.`);
  if (words < 250) tips.push('Resume text is short — expand project descriptions with what you built, tools used, and result.');
  if (numbers < 2) tips.push('Add measurable impact, e.g. "reduced load time by 30%" or "used by 100+ users".');
  if (!ACTION_VERBS.some((v) => t.includes(v))) tips.push('Start bullet points with action verbs: built, developed, improved, deployed.');
  if (contactScore < 75) tips.push('Add phone, LinkedIn and GitHub/portfolio links.');
  if (!profile.certifications?.length) tips.push('Add relevant certifications if you have any.');
  if (sections < 4) tips.push('Use clear section headings: Summary, Skills, Projects, Experience, Education.');

  return { overall, breakdown, strengths, tips, missingSkills, matchedSkills: matched, wordCount: words };
}
module.exports = { scoreResume, ROLE_SKILLS };
