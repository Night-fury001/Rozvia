const { slugify, generateUniqueSlug } = require('./slugify');

/**
 * Resume skill extraction.
 *
 * Deterministic dictionary + taxonomy matching (no AI call, so it works
 * on the free tier and never invents skills): a skill is only added when
 * its name or a known alias literally appears in the resume text as a
 * whole word/phrase. Aliases normalise to one canonical skill
 * (JS -> JavaScript, ML -> Machine Learning, Postgres -> PostgreSQL).
 *
 * Entry format: [canonicalName, category, aliases?, options?]
 * An alias can be a string (case-insensitive), { t, cs: true } for a
 * case-sensitive alias (e.g. "Excel" the app vs "excel" the verb), or
 * { re: '...' } for a custom regex source (used for one-letter /
 * ambiguous names like C, Go, R, React-the-verb).
 */

const PL = 'Programming Languages';
const FE = 'Frontend';
const BE = 'Backend';
const DB = 'Databases';
const DO = 'DevOps';
const CL = 'Cloud';
const DS = 'Data Science';
const DE = 'Design';
const PR = 'Product';
const MK = 'Marketing';
const BZ = 'Business';
const QA = 'Testing';
const SEC = 'Security';
const MOB = 'Mobile';
const TOOL = 'Tools';
const SOFT = 'Soft Skills';

const SKILL_DICTIONARY = [
  // Programming languages
  ['JavaScript', PL, ['JS', 'ECMAScript']],
  ['TypeScript', PL, ['TS']],
  ['Python', PL],
  ['Java', PL],
  ['C', PL, ['C programming', 'C language', { re: 'c(?=\\s*(?:,|/|&|\\band\\b))' }]],
  ['C++', PL, ['CPP']],
  ['C#', PL, ['C Sharp', 'CSharp']],
  ['PHP', PL],
  ['Ruby', PL],
  ['Go', PL, ['Golang', 'Go programming', 'Go language']],
  ['Rust', PL, ['Rust programming']],
  ['Kotlin', PL],
  ['Swift', MOB, ['Swift programming', 'SwiftUI']],
  ['Scala', PL],
  ['Perl', PL],
  ['R', DS, ['R programming', 'R language', { re: 'r(?=\\s*(?:,|/)\\s*(?:python|sql|java|javascript|matlab|sas|stata))' }]],
  ['MATLAB', DS],
  ['Solidity', PL],
  ['Dart', MOB, ['Dart programming']],
  ['HTML', FE, ['HTML5']],
  ['CSS', FE, ['CSS3']],
  ['SQL', DS],
  ['Bash', DO, ['Bash scripting', 'Shell scripting', 'Shell script']],
  ['PowerShell', DO],

  // Frontend
  ['React', FE, ['React.js', 'ReactJS', { re: 'react(?!\\s+to\\b)' }]],
  ['Next.js', FE, ['NextJS', 'Next js']],
  ['Vue.js', FE, ['VueJS', 'Vue']],
  ['Angular', FE, ['AngularJS']],
  ['Svelte', FE],
  ['Redux', FE],
  ['Tailwind CSS', FE, ['Tailwind']],
  ['Bootstrap', FE],
  ['Sass', FE, ['SCSS']],
  ['jQuery', FE],
  ['Webpack', FE],
  ['Vite', FE],
  ['Material UI', FE, ['MUI', 'Material-UI']],
  ['Framer Motion', FE],
  ['Responsive Design', FE, ['Responsive web design']],
  ['Web Accessibility', FE, ['WCAG', 'a11y']],

  // Backend
  ['Node.js', BE, ['NodeJS', 'Node js', 'Node']],
  ['Express', BE, ['Express.js', 'ExpressJS']],
  ['NestJS', BE, ['Nest.js']],
  ['Django', BE],
  ['Flask', BE],
  ['FastAPI', BE],
  ['Spring Boot', BE],
  ['Laravel', BE],
  ['Ruby on Rails', BE, ['Rails']],
  ['ASP.NET', BE, ['ASP.NET Core']],
  ['.NET', BE, ['Dotnet', '.NET Core']],
  ['GraphQL', 'API'],
  ['REST APIs', 'API', ['REST API', 'RESTful', 'RESTful APIs', 'REST']],
  ['Microservices', BE, ['Microservices architecture']],
  ['WebSockets', BE, ['WebSocket', 'Socket.io']],
  ['Prisma', BE],
  ['Mongoose', BE],
  ['WordPress', BE],
  ['Shopify', BZ],
  ['Firebase', BE],
  ['Supabase', BE],

  // Databases
  ['PostgreSQL', DB, ['Postgres']],
  ['MySQL', DB],
  ['MongoDB', DB, ['Mongo']],
  ['Redis', DB],
  ['SQLite', DB],
  ['SQL Server', DB, ['MS SQL Server', 'Microsoft SQL Server', 'MSSQL']],
  ['Oracle Database', DB, ['Oracle SQL', 'PL/SQL']],
  ['MariaDB', DB],
  ['Cassandra', DB, ['Apache Cassandra']],
  ['DynamoDB', DB],
  ['Elasticsearch', DB],
  ['NoSQL', DB],

  // DevOps / cloud
  ['Docker', DO],
  ['Kubernetes', DO, ['K8s']],
  ['AWS', CL, ['Amazon Web Services']],
  ['GCP', CL, ['Google Cloud Platform', 'Google Cloud']],
  ['Azure', CL, ['Microsoft Azure']],
  ['CI/CD', DO, ['CI CD', 'Continuous Integration', 'Continuous Delivery', 'Continuous Deployment']],
  ['Jenkins', DO],
  ['GitHub Actions', DO],
  ['GitLab CI', DO],
  ['Terraform', DO],
  ['Ansible', DO],
  ['Linux', DO],
  ['Nginx', DO],
  ['Git', TOOL],
  ['GitHub', TOOL],
  ['GitLab', TOOL],
  ['Vercel', CL],
  ['Netlify', CL],
  ['Render', CL, [{ t: 'Render.com', cs: false }]],
  ['Heroku', CL],

  // Data / AI
  ['Machine Learning', DS, ['ML', 'Machine-learning']],
  ['Deep Learning', DS, ['DL']],
  ['Artificial Intelligence', DS, ['Generative AI', 'GenAI', 'Gen AI']],
  ['Natural Language Processing', DS, ['NLP']],
  ['Computer Vision', DS],
  ['Data Science', DS],
  ['Data Analysis', DS, ['Data Analytics', 'Data Analyst']],
  ['Data Visualization', DS, ['Data Visualisation']],
  ['Statistics', DS, ['Statistical Analysis']],
  ['A/B Testing', DS, ['AB Testing']],
  ['Pandas', DS, [{ t: 'Pandas', cs: true }]],
  ['NumPy', DS, ['Numpy']],
  ['TensorFlow', DS],
  ['PyTorch', DS],
  ['scikit-learn', DS, ['sklearn', 'Scikit Learn']],
  ['Keras', DS],
  ['OpenCV', DS],
  ['Hugging Face', DS, ['HuggingFace']],
  ['LangChain', DS],
  ['Prompt Engineering', DS],
  ['Large Language Models', DS, ['LLM', 'LLMs']],
  ['RAG', DS, ['Retrieval-Augmented Generation', 'Retrieval Augmented Generation']],
  ['Power BI', DS, ['PowerBI']],
  ['Tableau', DS],
  ['Excel', BZ, ['Microsoft Excel', 'MS Excel', { t: 'Excel', cs: true }]],
  ['ETL', DS, ['ETL pipelines']],
  ['Apache Spark', DS, ['PySpark']],
  ['Hadoop', DS, ['Apache Hadoop']],
  ['Apache Kafka', BE, ['Kafka']],
  ['Apache Airflow', DS, ['Airflow']],
  ['dbt', DS],
  ['Snowflake', DS],
  ['BigQuery', DS, ['Google BigQuery']],
  ['Google Sheets', BZ],
  ['SPSS', DS],
  ['SAS', DS, [{ t: 'SAS', cs: true }]],

  // Mobile
  ['React Native', MOB],
  ['Flutter', MOB],
  ['Android', MOB, ['Android Development']],
  ['iOS', MOB, ['iOS Development']],

  // Design
  ['Figma', DE],
  ['UI/UX Design', DE, ['UI/UX', 'UX Design', 'UI Design', 'UX/UI']],
  ['Adobe Photoshop', DE, ['Photoshop']],
  ['Adobe Illustrator', DE, ['Illustrator']],
  ['Adobe XD', DE],
  ['Canva', DE],
  ['Wireframing', DE, ['Wireframes']],
  ['Prototyping', DE],
  ['User Research', DE],
  ['Design Systems', DE, ['Design System']],
  ['Graphic Design', DE],
  ['Video Editing', DE, ['Premiere Pro', 'After Effects']],
  ['Blender', DE, ['3D Modeling', '3D Modelling', { t: 'Blender', cs: true }]],

  // Product / business / marketing
  ['Product Strategy', PR],
  ['Product Management', PR],
  ['Project Management', PR],
  ['Agile/Scrum', PR, ['Agile', 'Scrum']],
  ['Kanban', PR],
  ['Business Analysis', BZ, ['Business Analyst']],
  ['Digital Marketing', MK],
  ['SEO', MK, ['Search Engine Optimization', 'Search Engine Optimisation']],
  ['SEM', MK, ['Search Engine Marketing', 'Google Ads']],
  ['Content Writing', MK, ['Content Writer']],
  ['Copywriting', MK],
  ['Social Media Marketing', MK],
  ['Email Marketing', MK],
  ['Google Analytics', MK, ['GA4']],
  ['CRM', BZ],
  ['Salesforce', BZ],
  ['HubSpot', BZ],
  ['Accounting', BZ, ['Tally', 'Tally ERP', 'Bookkeeping']],
  ['Financial Analysis', BZ, ['Financial Modeling', 'Financial Modelling']],
  ['Human Resources', BZ, ['HR', 'Recruitment', 'Talent Acquisition']],
  ['Customer Support', BZ, ['Customer Service']],
  ['Sales', BZ, ['Business Development', { t: 'Sales', cs: true }]],
  ['Operations Management', BZ, [{ t: 'Operations', cs: true }]],
  ['Supply Chain', BZ, ['Supply Chain Management']],
  ['Microsoft Office', TOOL, ['MS Office']],
  ['Microsoft Word', TOOL, ['MS Word']],
  ['PowerPoint', TOOL, ['Microsoft PowerPoint', 'MS PowerPoint']],
  ['Jira', TOOL],
  ['Trello', TOOL],
  ['Asana', TOOL, [{ t: 'Asana', cs: true }]],
  ['Notion', TOOL, [{ t: 'Notion', cs: true }]],
  ['Slack', TOOL, [{ t: 'Slack', cs: true }]],
  ['Microsoft Teams', TOOL],
  ['VS Code', TOOL, ['Visual Studio Code']],
  ['Postman', QA],

  // Testing / security
  ['Manual Testing', QA],
  ['Automation Testing', QA, ['Test Automation']],
  ['Selenium', QA],
  ['Cypress', QA],
  ['Playwright', QA],
  ['Jest', QA],
  ['Pytest', QA],
  ['JUnit', QA],
  ['API Testing', QA],
  ['Cybersecurity', SEC, ['Cyber Security', 'Information Security']],
  ['Penetration Testing', SEC, ['Pen Testing', 'Ethical Hacking']],
  ['Network Security', SEC],

  // Soft skills (explicit phrases only, to avoid noise)
  ['Communication', SOFT, ['Communication Skills', 'Communication Skill']],
  ['Leadership', SOFT, ['Team Leadership']],
  ['Problem Solving', SOFT, ['Problem-solving']],
  ['Teamwork', SOFT, ['Team Work', 'Team Player']],
  ['Time Management', SOFT],
  ['Public Speaking', SOFT],
];

// Taxonomy names that are ordinary English words: only match them via
// their dictionary entry above (with safer aliases), never bare.
const AMBIGUOUS_TAXONOMY_NAMES = new Set([
  'express', 'go', 'react', 'spring', 'flask', 'node', 'access', 'word',
  'teams', 'render', 'swift', 'dart', 'rust', 'sales', 'operations', 'rest',
  'c', 'r', '.net', 'excel', 'pandas', 'sas', 'notion', 'slack', 'asana', 'blender',
]);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function aliasPattern(alias) {
  if (alias && typeof alias === 'object' && alias.re) {
    return new RegExp(`(?<![a-z0-9+#.])${alias.re}(?![a-z0-9])`, 'i');
  }
  const text = typeof alias === 'string' ? alias : alias.t;
  const caseSensitive = Boolean(alias && typeof alias === 'object' && alias.cs);
  // Flexible separators: "Node.js" in the dictionary also matches
  // "Node js"/"NodeJS"-style spacing, "CI/CD" matches "CI CD", etc.
  const body = text
    .split(/[\s./-]+/)
    .filter(Boolean)
    .map(escapeRegExp)
    .join('[\\s./-]?');
  return new RegExp(`(?<![a-z0-9+#])${body}(?![a-z0-9+#])`, caseSensitive ? '' : 'i');
}

function normaliseKey(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9+#]/g, '');
}

/**
 * Returns canonical skill entries found in `text`:
 * [{ name, category }] — dictionary entries first (in dictionary order),
 * then any extra taxonomy skills passed in that also appear.
 */
function extractSkillEntriesFromText(text, taxonomySkills = []) {
  if (!text || typeof text !== 'string' || !text.trim()) return [];

  const found = [];
  const foundKeys = new Set();
  const aliasToCanonical = new Map();

  for (const [name, category, aliases = []] of SKILL_DICTIONARY) {
    aliasToCanonical.set(normaliseKey(name), name);
    for (const alias of aliases) {
      const aliasText = typeof alias === 'string' ? alias : alias.t;
      if (aliasText) aliasToCanonical.set(normaliseKey(aliasText), name);
    }
    const patterns = [name, ...aliases].map(aliasPattern);
    // The canonical name itself must not be matched bare when it is an
    // ambiguous English word (Express, Go, React, ...): aliases only.
    const usable = AMBIGUOUS_TAXONOMY_NAMES.has(name.toLowerCase())
      ? patterns.slice(1)
      : patterns;
    if (usable.some((pattern) => pattern.test(text))) {
      found.push({ name, category });
      foundKeys.add(normaliseKey(name));
    }
  }

  for (const skill of taxonomySkills) {
    const name = typeof skill === 'string' ? skill : skill.name;
    if (!name) continue;
    const key = normaliseKey(name);
    if (foundKeys.has(key)) continue;
    // Taxonomy row that is really an alias of a dictionary skill
    // (e.g. "React.js" when React already matched) — skip, the
    // canonical entry covers it and we reuse the existing row later.
    const canonical = aliasToCanonical.get(key);
    if (canonical && foundKeys.has(normaliseKey(canonical))) continue;
    if (AMBIGUOUS_TAXONOMY_NAMES.has(name.toLowerCase())) continue;
    if (aliasPattern(name).test(text)) {
      found.push({ name, category: (skill && skill.category) || null });
      foundKeys.add(key);
    }
  }

  return found;
}

/**
 * Extracts skills from resume text and links any new ones to the
 * candidate profile. Existing profile skills are never duplicated.
 * Returns a summary safe to send to the client.
 */
async function addSkillsFromResumeText(prisma, profileId, text) {
  const existingLinks = await prisma.userSkill.findMany({
    where: { profileId },
    include: { skill: true },
  });
  const totalBefore = existingLinks.length;

  if (!text || !String(text).trim()) {
    return {
      textExtracted: false,
      extractedSkills: [],
      addedSkills: [],
      alreadyPresentSkills: [],
      totalSkills: totalBefore,
      message:
        'We could not read text from this resume (it may be a scanned image). ' +
        'No skills were added — upload a text-based PDF/DOCX or add skills manually.',
    };
  }

  const taxonomySkills = await prisma.skill.findMany({
    where: { isActive: true },
    select: { id: true, name: true, slug: true, category: true },
  });

  const entries = extractSkillEntriesFromText(text, taxonomySkills);

  // Map every existing Skill row by normalised name and by slug so an
  // extracted "React" reuses an existing "React.js" row instead of
  // creating a near-duplicate.
  const skillByKey = new Map();
  for (const skill of taxonomySkills) {
    skillByKey.set(normaliseKey(skill.name), skill);
    skillByKey.set(normaliseKey(skill.slug), skill);
  }
  for (const [name, , aliases = []] of SKILL_DICTIONARY) {
    const existing =
      skillByKey.get(normaliseKey(name)) ||
      aliases
        .map((alias) => (typeof alias === 'string' ? alias : alias.t))
        .filter(Boolean)
        .map((aliasText) => skillByKey.get(normaliseKey(aliasText)))
        .find(Boolean);
    if (existing) skillByKey.set(normaliseKey(name), existing);
  }

  const linkedSkillIds = new Set(existingLinks.map((link) => link.skillId));
  const addedSkills = [];
  const alreadyPresentSkills = [];

  for (const entry of entries) {
    let skill = skillByKey.get(normaliseKey(entry.name));
    if (!skill) {
      const slug = await generateUniqueSlug(prisma.skill, entry.name);
      try {
        // eslint-disable-next-line no-await-in-loop
        skill = await prisma.skill.create({
          data: { name: entry.name, slug, category: entry.category || null },
        });
      } catch (err) {
        // Concurrent upload created it first — reuse that row.
        // eslint-disable-next-line no-await-in-loop
        skill =
          (await prisma.skill.findUnique({ where: { name: entry.name } })) ||
          (await prisma.skill.findUnique({ where: { slug: slugify(entry.name) } }));
        if (!skill) throw err;
      }
      skillByKey.set(normaliseKey(entry.name), skill);
    }

    if (linkedSkillIds.has(skill.id)) {
      alreadyPresentSkills.push(skill.name);
    } else {
      // eslint-disable-next-line no-await-in-loop
      await prisma.userSkill.create({ data: { profileId, skillId: skill.id } });
      linkedSkillIds.add(skill.id);
      addedSkills.push(skill.name);
    }
  }

  const extractedSkills = entries.map((entry) => {
    const skill = skillByKey.get(normaliseKey(entry.name));
    return skill ? skill.name : entry.name;
  });

  return {
    textExtracted: true,
    extractedSkills,
    addedSkills,
    alreadyPresentSkills,
    totalSkills: totalBefore + addedSkills.length,
    message:
      addedSkills.length > 0
        ? `Added ${addedSkills.length} skill${addedSkills.length === 1 ? '' : 's'} from your resume.`
        : extractedSkills.length > 0
          ? 'All skills found in your resume are already on your profile.'
          : 'No known skills were found in this resume. You can add skills manually.',
  };
}

module.exports = {
  SKILL_DICTIONARY,
  extractSkillEntriesFromText,
  addSkillsFromResumeText,
};
