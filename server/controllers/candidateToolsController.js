const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { scoreResume } = require('../utils/resumeScore');
const { buildQuestions, scoreSession } = require('../utils/mockInterview');

async function getProfile(userId) {
  const profile = await prisma.jobSeekerProfile.findUnique({
    where: { userId },
    include: {
      skills: { include: { skill: true } },
      educations: true, experiences: true, projects: true, certifications: true,
      resumes: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
      user: { select: { email: true } },
    },
  });
  if (!profile) throw ApiError.notFound('Candidate profile not found. Complete onboarding first.');
  return profile;
}
const skillNames = (p) => p.skills.map((s) => s.skill.name);

const getResumeScore = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const targetRole = req.query.targetRole || profile.preferredRoles?.split(',')[0]?.trim() || '';
  let jobSkills = [];
  if (req.query.jobId) {
    const job = await prisma.job.findUnique({
      where: { id: req.query.jobId },
      include: { requiredSkills: { include: { skill: true } } },
    });
    if (job) jobSkills = job.requiredSkills.map((s) => s.skill.name);
  }
  const text = profile.resumes[0]?.fileText || profile.resumeText || '';
  const result = scoreResume({
    text,
    profile: { ...profile, email: profile.user.email },
    skills: skillNames(profile), targetRole, jobSkills,
  });
  const saved = await prisma.resumeScoreHistory.create({
    data: {
      profileId: profile.id, overall: result.overall, breakdown: result.breakdown,
      strengths: result.strengths, tips: result.tips, missingSkills: result.missingSkills,
      targetRole: targetRole || null,
    },
  });
  const history = await prisma.resumeScoreHistory.findMany({
    where: { profileId: profile.id }, orderBy: { createdAt: 'desc' }, take: 10,
    select: { id: true, overall: true, targetRole: true, createdAt: true },
  });
  return new ApiResponse(200, { score: { ...result, id: saved.id, targetRole }, history },
    'Resume score calculated (AI-assisted, rule-based).').send(res);
});

const listDrafts = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const drafts = await prisma.resumeDraft.findMany({
    where: { profileId: profile.id }, orderBy: { updatedAt: 'desc' },
  });
  return new ApiResponse(200, {
    drafts,
    importData: {
      fullName: profile.fullName, headline: profile.headline || '', summary: profile.bio || '',
      email: profile.user.email, phone: profile.phone || '',
      linkedinUrl: profile.linkedinUrl || '', githubUrl: profile.githubUrl || '',
      portfolioUrl: profile.portfolioUrl || '', skills: skillNames(profile),
      experiences: profile.experiences, projects: profile.projects,
      educations: profile.educations, certifications: profile.certifications,
    },
  }, 'Resume drafts retrieved.').send(res);
});

const saveDraft = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const { id, title, template, data } = req.body;
  if (!data || typeof data !== 'object') throw ApiError.badRequest('Resume data is required.');
  const draft = id
    ? await prisma.resumeDraft.updateMany({
        where: { id, profileId: profile.id },
        data: { title: title || 'My Resume', template: template || 'classic', data },
      }).then(async (r) => {
        if (!r.count) throw ApiError.notFound('Draft not found.');
        return prisma.resumeDraft.findUnique({ where: { id } });
      })
    : await prisma.resumeDraft.create({
        data: { profileId: profile.id, title: title || 'My Resume', template: template || 'classic', data },
      });
  return new ApiResponse(200, { draft }, 'Resume draft saved.').send(res);
});

function draftToText(d) {
  const lines = [d.fullName, d.headline, d.email, d.phone, d.linkedinUrl, d.githubUrl, '', d.summary, '',
    `Skills: ${(d.skills || []).join(', ')}`, ''];
  for (const e of d.experiences || []) lines.push(`${e.title || ''} ${e.company || ''} ${e.description || ''}`);
  for (const p of d.projects || []) lines.push(`Project: ${p.name || p.title || ''} ${p.description || ''} ${(p.technologies || []).join?.(', ') || p.technologies || ''}`);
  for (const e of d.educations || []) lines.push(`Education: ${e.degree || ''} ${e.institution || e.school || ''}`);
  for (const c of d.certifications || []) lines.push(`Certification: ${c.name || c.title || ''}`);
  return lines.filter(Boolean).join('\n');
}

const setDefaultDraft = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const draft = await prisma.resumeDraft.findFirst({ where: { id: req.params.id, profileId: profile.id } });
  if (!draft) throw ApiError.notFound('Draft not found.');
  await prisma.resumeDraft.updateMany({ where: { profileId: profile.id }, data: { isDefault: false } });
  await prisma.resumeDraft.update({ where: { id: draft.id }, data: { isDefault: true } });
  await prisma.jobSeekerProfile.update({
    where: { id: profile.id },
    data: { resumeText: draftToText(draft.data), resumeUrl: profile.resumeUrl || `built-resume://${draft.id}` },
  });
  return new ApiResponse(200, { draftId: draft.id }, 'Built resume set as default for applications.').send(res);
});

const startMock = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const { role, category, level, jobId } = req.body;
  let jobSkills = []; let jobRole = role;
  if (jobId) {
    const job = await prisma.job.findUnique({
      where: { id: jobId }, include: { requiredSkills: { include: { skill: true } } },
    });
    if (job) { jobRole = job.title; jobSkills = job.requiredSkills.map((s) => s.skill.name); }
  }
  const questions = buildQuestions({
    role: jobRole || profile.headline || 'Software Developer',
    category: category || 'technical', skills: [...skillNames(profile), ...jobSkills], count: 5,
  });
  return new ApiResponse(200, {
    role: jobRole || 'Software Developer', category: category || 'technical',
    level: level || 'fresher',
    questions: questions.map((q) => ({ question: q.question })),
    _keywords: questions.map((q) => q.keywords),
  }, 'Mock interview ready.').send(res);
});

const submitMock = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.id);
  const { role, category, level, questions, answers } = req.body;
  if (!Array.isArray(questions) || !questions.length) throw ApiError.badRequest('Questions are required.');
  // Rebuild keywords server-side so scores cannot be gamed by the client.
  const rebuilt = buildQuestions({ role: role || '', category: category || 'technical', skills: skillNames(profile), count: questions.length });
  const qs = questions.map((q, i) => ({
    question: typeof q === 'string' ? q : q.question,
    keywords: rebuilt.find((r) => r.question === (typeof q === 'string' ? q : q.question))?.keywords
      || rebuilt[i]?.keywords || [],
  }));
  const result = scoreSession(qs, answers || []);
  const saved = await prisma.mockInterview.create({
    data: {
      profileId: profile.id, role: role || 'Software Developer',
      category: category || 'technical', level: level || 'fresher',
      questions: qs.map((q) => q.question), answers: answers || [],
      overall: result.overall, breakdown: result.breakdown,
    },
  });
  const history = await prisma.mockInterview.findMany({
    where: { profileId: profile.id }, orderBy: { createdAt: 'desc' }, take: 10,
    select: { id: true, role: true, category: true, level: true, overall: true, createdAt: true },
  });
  return new ApiResponse(200, { result: { ...result, id: saved.id }, history },
    'Mock interview scored (AI-assisted, rule-based).').send(res);
});

Object.assign(exports, { getResumeScore, listDrafts, saveDraft, setDefaultDraft, startMock, submitMock });

// ---- Skill verification (adaptive, shuffled, seen-exclusion) ----
const { bankFor } = require('../utils/skillTests');
const DIFFS=['easy','moderate','hard']; const WEIGHT={easy:1,moderate:2,hard:3};
function shuffled(a){const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;}
async function pickQuestion(session, profileId){
  const {questions}=bankFor(session.skillName);
  const used=new Set(session.questionIds||[]);
  const attempts=await prisma.skillTestAttempt.findMany({where:{profileId,skillName:session.skillName},select:{questionIds:true}});
  const seen=new Set(attempts.flatMap(a=>Array.isArray(a.questionIds)?a.questionIds:[]));
  let pool=questions.filter(q=>q.difficulty===session.difficulty&&!used.has(q.id)&&!seen.has(q.id));
  if(!pool.length) pool=questions.filter(q=>q.difficulty===session.difficulty&&!used.has(q.id)); // bank exhausted for difficulty: allow seen
  if(!pool.length) pool=questions.filter(q=>!used.has(q.id)&&!seen.has(q.id));
  if(!pool.length) pool=questions.filter(q=>!used.has(q.id));
  if(!pool.length) return null;
  return shuffled(pool)[0];
}
async function presentQuestion(session,q){
  const order=shuffled(q.options.map((_,i)=>i));
  await prisma.skillTestSession.update({where:{id:session.id},data:{currentQuestionId:q.id,currentOptionOrder:order,questionIds:[...(session.questionIds||[]),q.id]}});
  return {id:q.id,question:q.question,difficulty:q.difficulty,options:order.map(i=>q.options[i])};
}
exports.startSkillTest=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const skillName=String(req.body.skillName||'').trim(); const minutes=[5,10,15].includes(Number(req.body.minutes))?Number(req.body.minutes):5;
  if(!skillName) return sendError(res,400,'skillName is required.');
  const last=await prisma.skillTestAttempt.findFirst({where:{profileId:profile.id,skillName},orderBy:{createdAt:'desc'}});
  if(last && Date.now()-new Date(last.createdAt).getTime()<24*3600*1000) return sendError(res,429,'Retake cooldown: you can retake this skill test after 24 hours.');
  const totalQuestions=minutes; // 5/10/15 questions
  let session=await prisma.skillTestSession.create({data:{profileId:profile.id,skillName,minutes,totalQuestions,expiresAt:new Date(Date.now()+minutes*60*1000+30000)}});
  const q=await pickQuestion(session,profile.id);
  const presented=await presentQuestion(session,q);
  const {generic}=bankFor(skillName);
  return sendSuccess(res,200,'Skill test started.',{sessionId:session.id,skillName,minutes,totalQuestions,generic,questionNumber:1,question:presented,expiresAt:session.expiresAt});
});
exports.answerSkillTest=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const session=await prisma.skillTestSession.findUnique({where:{id:String(req.body.sessionId||'')}});
  if(!session||session.profileId!==profile.id) return sendError(res,404,'Test session not found.');
  if(session.completed) return sendError(res,400,'Test already completed.');
  const {questions}=bankFor(session.skillName);
  const q=questions.find(x=>x.id===session.currentQuestionId);
  if(!q) return sendError(res,400,'No current question.');
  const order=session.currentOptionOrder||q.options.map((_,i)=>i);
  const chosenDisplay=Number(req.body.answerIndex);
  const chosenOriginal=order[chosenDisplay];
  const correct=chosenOriginal===q.answer;
  const answers=[...(session.answers||[]),{questionId:q.id,difficulty:q.difficulty,correct,chosen:chosenOriginal}];
  const tabSwitches=Math.max(session.tabSwitches||0,Number(req.body.tabSwitches)||0);
  // adaptive move
  let di=DIFFS.indexOf(session.difficulty); di=correct?Math.min(2,di+1):Math.max(0,di-1);
  const nextDifficulty=DIFFS[di];
  const done=answers.length>=session.totalQuestions || Date.now()>new Date(session.expiresAt).getTime();
  if(done){
    const earned=answers.reduce((s,a)=>s+(a.correct?WEIGHT[a.difficulty]:0),0);
    const max=answers.reduce((s,a)=>s+WEIGHT[a.difficulty],0)||1;
    const score=Math.round(earned/max*100); const passed=score>=70;
    const hardCorrect=answers.filter(a=>a.difficulty==='hard'&&a.correct).length;
    const modCorrect=answers.filter(a=>a.difficulty!=='easy'&&a.correct).length;
    const level=!passed?'Beginner':(score>=85&&hardCorrect>=2)?'Expert':(score>=75&&modCorrect>=2)?'Advanced':score>=70?'Intermediate':'Beginner';
    const attempt=await prisma.skillTestAttempt.create({data:{profileId:profile.id,skillName:session.skillName,minutes:session.minutes,score,passed,level,tabSwitches,questionIds:session.questionIds,answers}});
    await prisma.skillTestSession.update({where:{id:session.id},data:{completed:true,answers,tabSwitches,difficulty:nextDifficulty}});
    if(passed){
      const us=await prisma.userSkill.findFirst({where:{profileId:profile.id,skill:{name:{equals:session.skillName,mode:'insensitive'}}}});
      if(us) await prisma.userSkill.update({where:{id:us.id},data:{verifiedScore:score,verifiedLevel:level,verifiedAt:new Date()}});
    }
    return sendSuccess(res,200,'Skill test completed.',{done:true,correct,score,passed,level,tabSwitches,attemptId:attempt.id,message:passed?`Verified Skill: ${session.skillName} • ${level} • ${score}%`:'Not passed yet (need 70%). Retake after 24 hours.'});
  }
  const updated=await prisma.skillTestSession.update({where:{id:session.id},data:{answers,tabSwitches,difficulty:nextDifficulty}});
  const nextQ=await pickQuestion(updated,profile.id);
  if(!nextQ) return sendError(res,400,'No more questions.');
  const presented=await presentQuestion(updated,nextQ);
  return sendSuccess(res,200,'Answer recorded.',{done:false,correct,questionNumber:answers.length+1,totalQuestions:session.totalQuestions,question:presented});
});
exports.skillTestHistory=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const attempts=await prisma.skillTestAttempt.findMany({where:{profileId:profile.id},orderBy:{createdAt:'desc'},take:30});
  return sendSuccess(res,200,'Skill test history.',{attempts});
});

// ---- Achievements with verification ----
const ACH_SELECT={id:true,title:true,organization:true,date:true,description:true,proofUrl:true,credentialId:true,proofFileName:true,status:true,reviewNote:true,reviewedAt:true,autoScore:true,autoNote:true,createdAt:true};
const { scoreProof, extractProofText, checkUrlReachable, proofHash } = require('../utils/achievementVerify');
async function autoVerifyAchievement(profile, data, excludeId) {
  const hash = proofHash(data.proofData, data.proofUrl, data.credentialId);
  let duplicate = false;
  if (hash) { const dup = await prisma.achievement.findFirst({ where: { proofHash: hash, profileId: { not: profile.id }, ...(excludeId ? { id: { not: excludeId } } : {}) } }); duplicate = Boolean(dup); }
  const { text, note } = await extractProofText(data.proofData, data.proofMime);
  const reachable = data.proofUrl ? await checkUrlReachable(data.proofUrl) : false;
  const fullProfile = await prisma.jobSeekerProfile.findUnique({ where: { id: profile.id }, select: { fullName: true } });
  const result = scoreProof({ text, candidateName: fullProfile?.fullName, organization: data.organization, date: data.date, proofUrlReachable: reachable, credentialId: data.credentialId, duplicate });
  const autoNote = `Auto-check ${result.score}% (name ${result.breakdown.name}/35, org ${result.breakdown.organization}/30, certificate words ${result.breakdown.certificateKeywords}/15, date ${result.breakdown.date}/10, proof link ${result.breakdown.proofLink}/10). ${note}${duplicate ? ' Duplicate proof used by another user — flagged.' : ''}${data.proofUrl ? (reachable ? ' Proof URL reachable.' : ' Proof URL not reachable.') : ''}`;
  return { hash, text, ...result, autoNote };
}
function achData(body){
  const proofData=body.proofData?String(body.proofData):null;
  if(proofData && proofData.length>3_000_000) throw new Error('Proof file too large (max ~2 MB).');
  return {title:String(body.title||'').trim(),organization:String(body.organization||'').trim(),
    date:body.date?new Date(body.date):null,description:body.description||null,
    proofUrl:body.proofUrl||null,credentialId:body.credentialId||null,
    proofFileName:body.proofFileName||null,proofMime:body.proofMime||null,proofData};
}
exports.createAchievement=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id); const data=achData(req.body);
  if(!data.title||!data.organization) return sendError(res,400,'Title and event/organization are required.');
  const hasProof=Boolean(data.proofUrl||data.credentialId||data.proofData);
  const auto=hasProof?await autoVerifyAchievement(profile,data):null;
  const achievement=await prisma.achievement.create({data:{...data,profileId:profile.id,status:auto?.autoVerify?'VERIFIED':'PENDING',proofHash:auto?.hash,autoScore:auto?.score,autoNote:auto?.autoNote,extractedText:auto?.text,reviewNote:auto?.autoVerify?'Auto-verified':null,reviewedAt:auto?.autoVerify?new Date():null},select:ACH_SELECT});
  return sendSuccess(res,201,auto?.autoVerify?'Achievement auto-verified ✓':hasProof?'Achievement added — pending verification.':'Achievement added as Unverified (add proof to get verified).',{achievement});
});
exports.updateAchievement=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const existing=await prisma.achievement.findUnique({where:{id:req.params.id}});
  if(!existing||existing.profileId!==profile.id) return sendError(res,404,'Achievement not found.');
  const data=achData(req.body);
  if(!data.proofData){delete data.proofData;delete data.proofFileName;delete data.proofMime;}
  const merged={...existing,...data};
  const hasProof=Boolean(merged.proofUrl||merged.credentialId||merged.proofData);
  const auto=hasProof?await autoVerifyAchievement(profile,merged,existing.id):null;
  const achievement=await prisma.achievement.update({where:{id:existing.id},data:{...data,status:auto?.autoVerify?'VERIFIED':'PENDING',proofHash:auto?.hash,autoScore:auto?.score,autoNote:auto?.autoNote,extractedText:auto?.text,reviewNote:auto?.autoVerify?'Auto-verified':null,reviewedBy:null,reviewedAt:auto?.autoVerify?new Date():null},select:ACH_SELECT});
  return sendSuccess(res,200,auto?.autoVerify?'Achievement auto-verified ✓':'Achievement updated — back to pending verification.',{achievement});
});
exports.deleteAchievement=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const existing=await prisma.achievement.findUnique({where:{id:req.params.id}});
  if(!existing||existing.profileId!==profile.id) return sendError(res,404,'Achievement not found.');
  await prisma.achievement.delete({where:{id:existing.id}});
  return sendSuccess(res,200,'Achievement deleted.',{});
});
exports.downloadAchievementProof=asyncHandler(async(req,res)=>{
  const a=await prisma.achievement.findUnique({where:{id:req.params.id},include:{profile:{select:{userId:true}}}});
  if(!a||!a.proofData) return sendError(res,404,'Proof file not found.');
  const {hasPermission}=require('../utils/adminPermissions');
  const isOwner=a.profile.userId===req.user.id;
  const isVerifier=req.user.role==='ADMIN'&&hasPermission(req.user,'ACHIEVEMENT_VERIFY');
  if(!isOwner&&!isVerifier) return sendError(res,403,'Proof files are private.');
  const buf=Buffer.from(a.proofData,'base64');
  res.setHeader('Content-Type',a.proofMime||'application/octet-stream');
  res.setHeader('Content-Disposition',`attachment; filename="${(a.proofFileName||'proof').replace(/"/g,'')}"`);
  return res.send(buf);
});

// ---- Plus features: gov exams, cover letter, roadmap, referral, tracker ----
exports.listGovExams=asyncHandler(async(req,res)=>{
  const exams=await prisma.govExam.findMany({orderBy:[{applicationEnd:'asc'},{examDate:'asc'}],take:200});
  return sendSuccess(res,200,'Government exams.',{exams,note:'Only admin-verified entries are shown. Always confirm dates on the official link.'});
});
exports.toggleExamReminder=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const existing=await prisma.examReminder.findUnique({where:{profileId_examId:{profileId:profile.id,examId:req.params.id}}});
  if(existing){await prisma.examReminder.delete({where:{id:existing.id}});return sendSuccess(res,200,'Reminder removed.',{reminding:false});}
  await prisma.examReminder.create({data:{profileId:profile.id,examId:req.params.id}});
  return sendSuccess(res,201,'Reminder set. We will notify you in-app before deadlines.',{reminding:true});
});
exports.myExamReminders=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const reminders=await prisma.examReminder.findMany({where:{profileId:profile.id},include:{exam:true}});
  return sendSuccess(res,200,'Exam reminders.',{reminders});
});
exports.generateCoverLetter=asyncHandler(async(req,res)=>{
  const profile=await prisma.jobSeekerProfile.findUnique({where:{userId:req.user.id},include:{skills:{include:{skill:true}},educations:true,experiences:true,projects:true}});
  if(!profile) return sendError(res,404,'Profile not found.');
  let job=null;
  if(req.body.jobId) job=await prisma.job.findUnique({where:{id:String(req.body.jobId)},include:{company:{select:{name:true}}}});
  const role=req.body.role||job?.title||'this role';
  const company=req.body.company||job?.company?.name||'your company';
  const skills=(profile.skills||[]).map(s=>s.skill.name).slice(0,6).join(', ')||'relevant skills';
  const edu=(profile.educations||[])[0];
  const project=(profile.projects||[])[0];
  const letter=`Dear Hiring Team at ${company},\n\nI am ${profile.fullName}, and I am excited to apply for the ${role} position.${edu?` I hold a ${edu.degree}${edu.fieldOfStudy?` in ${edu.fieldOfStudy}`:''} from ${edu.institution}.`:''}\n\nMy key skills include ${skills}.${project?` In my project "${project.title}", ${String(project.description||'').slice(0,220)}`:''}\n\nI would welcome the chance to discuss how my skills fit ${company}'s needs. Thank you for your time and consideration.\n\nWarm regards,\n${profile.fullName}${profile.phone?`\n${profile.phone}`:''}`;
  return sendSuccess(res,200,'Cover letter generated (template-assisted from your profile — please edit before sending).',{letter});
});
const ROADMAPS={
 'Frontend Developer':['HTML & CSS basics','JavaScript fundamentals','React + hooks','APIs & Git','Projects + portfolio','Interview practice'],
 'Data Analyst':['Excel','SQL','Python + Pandas','Statistics basics','Power BI / Tableau','Projects + dashboards'],
 'Backend Developer':['One language (Node/Python/Java)','REST APIs','SQL databases','Auth & security','Testing & deployment','System design basics'],
 'Data Scientist':['Python','Statistics','SQL','Machine Learning basics','Deep Learning intro','Projects + Kaggle'],
 'Digital Marketer':['SEO basics','Content writing','Social media','Google Ads / Meta Ads','Analytics','Campaign projects'],
 'Government Exams':['Choose exam + syllabus','NCERT basics','Maths & Reasoning practice','Current affairs daily','Mock tests weekly','Revision + previous papers'],
};
exports.getRoadmap=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const role=String(req.query.role||'Frontend Developer');
  const steps=ROADMAPS[role]||['Learn fundamentals','Practice daily','Build projects','Get skills verified','Apply + interview practice'];
  const progress=await prisma.roadmapProgress.findUnique({where:{profileId_targetRole:{profileId:profile.id,targetRole:role}}});
  return sendSuccess(res,200,'Career roadmap.',{role,roles:Object.keys(ROADMAPS),steps,completedSteps:progress?.completedSteps||[]});
});
exports.saveRoadmap=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const role=String(req.body.role||'Frontend Developer');
  const completedSteps=Array.isArray(req.body.completedSteps)?req.body.completedSteps.map(String).slice(0,30):[];
  const progress=await prisma.roadmapProgress.upsert({where:{profileId_targetRole:{profileId:profile.id,targetRole:role}},create:{profileId:profile.id,targetRole:role,completedSteps},update:{completedSteps}});
  return sendSuccess(res,200,'Roadmap progress saved.',{progress});
});
exports.getReferral=asyncHandler(async(req,res)=>{
  let user=await prisma.user.findUnique({where:{id:req.user.id},select:{id:true,referralCode:true,referralPoints:true}});
  if(!user.referralCode){
    const code='ROZ'+user.id.replace(/-/g,'').slice(0,8).toUpperCase();
    user=await prisma.user.update({where:{id:user.id},data:{referralCode:code},select:{id:true,referralCode:true,referralPoints:true}});
  }
  const invited=await prisma.user.count({where:{referredByCode:user.referralCode}});
  return sendSuccess(res,200,'Your referral.',{code:user.referralCode,points:user.referralPoints,invited,link:`https://rozvia.vercel.app/register?ref=${user.referralCode}`,note:'Points are for recognition only — no cash promise.'});
});
exports.listTracker=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const [items,applications]=await Promise.all([
    prisma.trackerItem.findMany({where:{profileId:profile.id},orderBy:{createdAt:'desc'}}),
    prisma.application.findMany({where:{applicantId:profile.id},include:{job:{select:{title:true,slug:true,company:{select:{name:true}}}}},orderBy:{createdAt:'desc'},take:100}),
  ]);
  return sendSuccess(res,200,'Application tracker.',{items,applications});
});
exports.createTracker=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  if(!req.body.title||!req.body.company) return sendError(res,400,'Job title and company are required.');
  const item=await prisma.trackerItem.create({data:{profileId:profile.id,title:String(req.body.title),company:String(req.body.company),link:req.body.link||null,status:req.body.status||'APPLIED',notes:req.body.notes||null}});
  return sendSuccess(res,201,'Added to tracker.',{item});
});
exports.updateTracker=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const existing=await prisma.trackerItem.findUnique({where:{id:req.params.id}});
  if(!existing||existing.profileId!==profile.id) return sendError(res,404,'Tracker item not found.');
  const allowed=['APPLIED','SHORTLISTED','INTERVIEW','SELECTED','REJECTED'];
  const item=await prisma.trackerItem.update({where:{id:existing.id},data:{status:allowed.includes(req.body.status)?req.body.status:existing.status,notes:req.body.notes??existing.notes}});
  return sendSuccess(res,200,'Tracker updated.',{item});
});
exports.deleteTracker=asyncHandler(async(req,res)=>{
  const profile=await getProfile(req.user.id);
  const existing=await prisma.trackerItem.findUnique({where:{id:req.params.id}});
  if(!existing||existing.profileId!==profile.id) return sendError(res,404,'Tracker item not found.');
  await prisma.trackerItem.delete({where:{id:existing.id}});
  return sendSuccess(res,200,'Removed.',{});
});
