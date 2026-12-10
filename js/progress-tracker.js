import { saveProgress, getSavedProgress } from './offline.js';
import { getCurrentUser } from './auth.js';
import { replaceFeature, makeId, escapeHTML, showStatus, getLocalJSON } from './feature-utils.js';

export const SKILLS = ['Speaking','Listening','Reading','Writing','Vocabulary','Grammar'];
const localDateKey = date => { const d=new Date(date); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };

export async function recordActivity(input = {}) {
  const skill = SKILLS.includes(input.skill) ? input.skill : 'Speaking';
  const minutes = Math.max(0, Math.min(600, Number(input.minutes) || 0));
  const score = input.score===null||input.score===undefined ? null : (Number.isFinite(Number(input.score)) ? Math.max(0, Math.min(100, Number(input.score))) : null);
  let ownerUid = input.ownerUid || null;
  if (!ownerUid) { try { ownerUid = (await getCurrentUser())?.uid || null; } catch { /* Guest/offline record remains local. */ } }
  const record = {
    id: makeId('activity'), type: 'learning-activity', skill, minutes, score,
    activityType: String(input.activityType || 'practice').slice(0, 60),
    title: String(input.title || `${skill} practice`).slice(0, 120),
    ownerUid,
    createdAt: new Date().toISOString(), metadata: input.metadata && typeof input.metadata === 'object' ? input.metadata : {}
  };
  await saveProgress(record);
  window.dispatchEvent(new CustomEvent('fluentai:activity-saved', { detail: record }));
  return record;
}

export const isPracticeRecord = row => Number(row?.minutes)>0 || (row?.score!==null && row?.score!==undefined && Number.isFinite(Number(row.score)));

export async function getActivityRecords() {
  const all = await getSavedProgress();
  return all.filter(row => row?.type === 'learning-activity' && row.createdAt).sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt));
}

export function summarizeActivities(records) {
  const practiceRecords = records.filter(isPracticeRecord);
  const days = new Set();
  const perSkill = Object.fromEntries(SKILLS.map(skill => [skill, {minutes:0,sessions:0}]));
  let minutes = 0, scoreSum = 0, scoreCount = 0;
  for (const row of practiceRecords) {
    minutes += Number(row.minutes) || 0;
    if (perSkill[row.skill]) { perSkill[row.skill].minutes += Number(row.minutes)||0; perSkill[row.skill].sessions += 1; }
    const date = new Date(row.createdAt);
    if (!Number.isNaN(date.valueOf())) days.add(localDateKey(date));
    if (row.score !== null && row.score !== undefined && Number.isFinite(Number(row.score))) { scoreSum += Number(row.score); scoreCount++; }
  }
  const sorted = [...days].sort().reverse();
  let streak = 0;
  if (sorted.length) {
    let cursor = new Date(); cursor.setHours(0,0,0,0);
    const today = localDateKey(cursor);
    const yesterdayDate = new Date(cursor); yesterdayDate.setDate(yesterdayDate.getDate()-1);
    const yesterday = localDateKey(yesterdayDate);
    if (sorted[0] !== today && sorted[0] !== yesterday) cursor = null;
    while (cursor && sorted.includes(localDateKey(cursor))) { streak++; cursor.setDate(cursor.getDate()-1); }
  }
  return {sessions:practiceRecords.length,minutes,streak,averageScore:scoreCount?Math.round(scoreSum/scoreCount):null,perSkill,days:sorted};
}

export async function mountProgressTracker() {
  if (!location.pathname.endsWith('progress.html')) return;
  const root = replaceFeature('Progress', `<section class="grid four" id="progressStats"></section>
    <section class="card"><div class="section-title"><h2>দক্ষতা অনুযায়ী অনুশীলনের সময়</h2><span class="pill">৬টি দক্ষতা</span></div><div id="skillProgress"></div></section>
    <section class="grid two"><section class="card"><h2>সাম্প্রতিক অনুশীলন</h2><div id="recentActivities"></div></section><section class="card"><h2>অর্জন</h2><div id="achievements"></div></section></section>
    <section class="card"><div class="section-title"><h2>Speaking Progress Dashboard</h2><a href="tutor.html">Live Conversation →</a></div><div id="speakingStats"></div><p class="muted">এই সারাংশ সংরক্ষিত অনুশীলন ও কথোপকথনের ট্রান্সক্রিপ্ট-ভিত্তিক রিপোর্ট থেকে তৈরি হয়; এটি উচ্চারণের বৈজ্ঞানিক মূল্যায়ন নয়।</p></section>
    <p id="progressStatus" class="muted" aria-live="polite"></p>`);
  if (!root) return;
  const draw = async () => {
    const records = await getActivityRecords();
    const summary = summarizeActivities(records);
    root.querySelector('#progressStats').innerHTML = [
      ['📚',summary.sessions,'অনুশীলন সেশন'],['⏱️',`${summary.minutes} মি.`,'মোট সময়'],['🔥',`${summary.streak} দিন`,'বর্তমান স্ট্রিক'],['⭐',summary.averageScore===null?'—':`${summary.averageScore}%`,'গড় জমা স্কোর']
    ].map(([icon,value,label])=>`<article class="card stat-card"><div class="stat-icon">${icon}</div><div><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div></article>`).join('');
    root.querySelector('#skillProgress').innerHTML = SKILLS.map(skill=>{
      const row=summary.perSkill[skill], pct=summary.minutes?Math.round(row.minutes/summary.minutes*100):0;
      return `<div class="lesson-row"><div class="lesson-thumb">${skill[0]}</div><div style="flex:1"><strong>${skill}</strong><small>${row.sessions} সেশন · ${row.minutes} মিনিট</small><div class="progress-track"><span style="width:${pct}%"></span></div></div><span class="pill">${pct}%</span></div>`;
    }).join('');
    root.querySelector('#recentActivities').innerHTML = records.slice(0,8).map(row=>`<div class="lesson-row"><div class="lesson-thumb">${escapeHTML(row.skill?.[0]||'✓')}</div><div><strong>${escapeHTML(row.title||row.skill)}</strong><small>${new Date(row.createdAt).toLocaleString('bn-BD')} · ${Number(row.minutes)||0} মিনিট${row.score==null?'':` · ${row.score}%`}</small></div></div>`).join('') || '<p class="muted">এখনো কোনো অনুশীলন সংরক্ষণ করা হয়নি।</p>';
    const achievements=[['প্রথম পদক্ষেপ',summary.sessions>=1,'প্রথম অনুশীলন সম্পন্ন করুন'],['সময় দিয়েছেন',summary.minutes>=60,'মোট ৬০ মিনিট অনুশীলন'],['সপ্তাহের ধারাবাহিকতা',summary.streak>=7,'টানা ৭ দিন অনুশীলন'],['দক্ষতা অন্বেষণ',SKILLS.filter(s=>summary.perSkill[s].sessions>0).length>=4,'৪টি দক্ষতায় অনুশীলন'],['মনোযোগী শিক্ষার্থী',summary.sessions>=20,'২০টি সেশন সম্পন্ন করুন'],['উন্নতির পথে',summary.averageScore!==null&&summary.averageScore>=80,'জমা দেওয়া স্কোরের গড় ৮০%']];
    root.querySelector('#achievements').innerHTML=achievements.map(([name,earned,desc])=>`<div class="lesson-row"><span class="lesson-thumb">${earned?'🏅':'🔒'}</span><div><strong>${name}</strong><small>${desc}</small></div><span class="pill">${earned?'অর্জিত':'চলমান'}</span></div>`).join('');
    const speaking=records.filter(row=>row.skill==='Speaking'&&isPracticeRecord(row));
    const speakingMinutes=speaking.reduce((sum,row)=>sum+(Number(row.minutes)||0),0);
    const speakingReports=records.filter(row=>row.skill==='Speaking'&&row.activityType==='speaking-review').length;
    root.querySelector('#speakingStats').innerHTML=`<div class="grid three"><div><div class="stat-value">${speaking.length}</div><div class="stat-label">Speaking Session</div></div><div><div class="stat-value">${speakingMinutes}</div><div class="stat-label">অনুশীলনের মিনিট</div></div><div><div class="stat-value">${speakingReports}</div><div class="stat-label">Speaking Report</div></div></div>`;
    showStatus(root.querySelector('#progressStatus'),`আপনার ${summary.sessions}টি অনুশীলন সেশন এই ডিভাইসে পাওয়া গেছে। দক্ষতার শতাংশ মোট অনুশীলন সময়ের ভাগ, proficiency score নয়।`);
  };
  await draw();
  window.addEventListener('fluentai:activity-saved', draw);
}


/** Render the home dashboard from this device's saved progress and profile goal. */
export async function mountDashboard() {
  const page = location.pathname.split('/').pop() || 'index.html';
  if (page !== 'index.html' && page !== '') return;
  const wrap = document.querySelector('.page-wrap');
  const stat = wrap?.querySelector('.grid.two .card .stat-value');
  const goalCard = stat?.closest('.card');
  if (!stat || !goalCard) return;
  const draw = async () => {
    const records = await getActivityRecords();
    const now = new Date();
    const today = localDateKey(now);
    const todayMinutes = records.reduce((sum, row) => {
      return localDateKey(row.createdAt) === today ? sum + (Number(row.minutes) || 0) : sum;
    }, 0);
    const preferences = getLocalJSON('fluentai-profile-preferences-v1', { level: 'Beginner', goal: 30 });
    const goal = Math.max(10, Math.min(60, Number(preferences.goal) || 30));
    stat.textContent = `${todayMinutes} / ${goal} মিনিট`;
    const progress = goalCard.querySelector('.progress-track span');
    if (progress) progress.style.width = `${Math.min(100, Math.round(todayMinutes / goal * 100))}%`;
    const levelPill = [...goalCard.querySelectorAll('.pill')].at(-1);
    if (levelPill) levelPill.textContent = preferences.level || 'Beginner';
    const levelText = goalCard.querySelectorAll('p');
    if (levelText.length) levelText[levelText.length - 1].textContent = `আপনার ${preferences.level || 'Beginner'} স্তর ও দৈনিক ${goal} মিনিটের লক্ষ্য অনুযায়ী শেখা চালিয়ে যান।`;
  };
  await draw();
  window.addEventListener('fluentai:activity-saved', () => draw().catch(console.error));
  window.addEventListener('fluentai:preferences-saved', () => draw().catch(console.error));
}
