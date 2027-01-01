// Field + eligible-degree classification from job text (honest heuristic).
const FIELDS = [
  ['Forensic Science', /forensic|crime lab|dna analyst|fingerprint/],
  ['Pharmacy', /pharmac|pharma\b|drug safety|clinical research associate/],
  ['Nursing & Healthcare', /nurse|nursing|hospital|patient care|medical officer|doctor|physiotherap|healthcare|clinic/],
  ['Law', /lawyer|legal counsel|advocate|paralegal|litigation|compliance officer/],
  ['Agriculture', /agriculture|agronom|farm|agri|horticulture|dairy|poultry/],
  ['Education & Teaching', /teacher|teaching|professor|tutor|faculty|school|education counsellor|instructor/],
  ['Design', /designer|ui\/ux|ux |graphic|illustrator|fashion|interior design/],
  ['Hospitality', /hotel|hospitality|chef|restaurant|tourism|travel consultant|front office/],
  ['Government & PSU', /government|psu|public sector|ministry|municipal|railway|defence|army|navy|air force/],
  ['Research & Lab', /research scientist|lab technician|laboratory|research associate|r&d|scientist/],
  ['Biotechnology', /biotech|biotechnology|molecular|genomics|bioinformatics|microbiolog/],
  ['Psychology', /psycholog|counsellor|counselor|therapist|mental health/],
  ['Social Work', /social work|ngo|community development|field officer|social worker/],
  ['Finance & Accounting', /accountant|finance|audit|tax|banking|insurance|ca |chartered/],
  ['Sales & Marketing', /sales|marketing|business development|seo|content writer|brand/],
  ['Human Resources', /human resource|hr executive|recruiter|talent acquisition/],
  ['Operations & Logistics', /operations|logistics|supply chain|warehouse|procurement/],
  ['Engineering', /engineer|mechanical|civil|electrical|electronics|manufacturing/],
  ['Data & Analytics', /data analyst|data science|machine learning|analytics|statistic/],
  ['IT & Software', /software|developer|programmer|full.?stack|frontend|backend|devops|web develop/],
  ['Management', /manager|management trainee|business analyst|consultant|mba/],
];
const DEGREES = [
  ['BTech', /\bb\.?tech\b|bachelor of technology|b\.?e\.?\b/],
  ['BCA', /\bbca\b|bachelor of computer applications/],
  ['MCA', /\bmca\b|master of computer applications/],
  ['BSc', /\bb\.?sc\b|bachelor of science/],
  ['MSc', /\bm\.?sc\b|master of science/],
  ['BBA', /\bbba\b|bachelor of business administration/],
  ['MBA', /\bmba\b|master of business administration|pgdm/],
  ['BCom', /\bb\.?com\b|bachelor of commerce/],
  ['MCom', /\bm\.?com\b|master of commerce/],
  ['BA', /\bb\.?a\.?\b|bachelor of arts/],
  ['MA', /\bm\.?a\.?\b|master of arts/],
  ['BPharm', /b\.?pharm|bachelor of pharmacy/],
  ['GNM/BSc Nursing', /gnm|b\.?sc nursing|nursing degree/],
  ['LLB', /\bllb\b|bachelor of laws|law degree/],
  ['BEd', /\bb\.?ed\b|bachelor of education/],
  ['MBBS', /\bmbbs\b/],
  ['Diploma', /\bdiploma\b|polytechnic/],
  ['12th Pass', /12th pass|higher secondary|intermediate pass/],
  ['Any Graduate', /any graduate|any degree|graduate in any|bachelor'?s degree|graduation/],
];
const FIELD_NAMES = FIELDS.map(([n]) => n);
const DEGREE_NAMES = DEGREES.map(([n]) => n);

function classifyJob({ title = '', description = '', requirements = '', categoryName = '' } = {}) {
  const text = `${title} ${categoryName} ${description} ${requirements}`.toLowerCase();
  const titleText = `${title} ${categoryName}`.toLowerCase();
  let field = null;
  for (const [name, re] of FIELDS) { if (re.test(titleText)) { field = name; break; } }
  if (!field) for (const [name, re] of FIELDS) { if (re.test(text)) { field = name; break; } }
  const degrees = DEGREES.filter(([, re]) => re.test(text)).map(([n]) => n);
  return { field: field || 'Other', degrees };
}

module.exports = { classifyJob, FIELD_NAMES, DEGREE_NAMES };
