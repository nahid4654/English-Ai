import { $, getLocalJSON, setLocalJSON, replaceFeature, showStatus, escapeHTML } from './feature-utils.js';
import { getActivityRecords } from './progress-tracker.js';

const KEY = 'fluentai-study-plan-v1';
const localDateKey = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const SKILLS = ['Speaking','Listening','Reading','Writing','Vocabulary','Grammar'];
const TASKS = {
  Beginner: ['নিজের পরিচয় ৫টি বাক্যে বলুন','৫টি নতুন শব্দ শিখুন','একটি ছোট অনুচ্ছেদ পড়ুন','Present Simple অনুশীলন করুন','একটি ছোট অডিও শুনুন','পরিবার নিয়ে ৫টি বাক্য লিখুন'],
  Intermediate: ['দৈনন্দিন বিষয়ে ২ মিনিট কথা বলুন','একটি সংবাদ অনুচ্ছেদ পড়ুন','১০টি শব্দ বাক্যে ব্যবহার করুন','Past ও Present Tense তুলনা করুন','একটি ইমেইল লিখুন','৫ মিনিটের Listening করুন'],
  Advanced: ['একটি মতামত ৩ মিনিটে উপস্থাপন করুন','একটি মতামতমূলক প্রবন্ধ লিখুন','একটি জটিল আর্টিকেল বিশ্লেষণ করুন','শব্দের collocation অনুশীলন করুন','Debate prompt-এ উত্তর দিন','Grammar error edit করুন']
};
export function recommendSkill(records) {
  const totals = Object.fromEntries(SKILLS.map(skill => [skill, 0]));
  for (const row of records) if (totals[row.skill] !== undefined && Number(row.minutes) > 0) totals[row.skill] += Number(row.minutes);
  return [...SKILLS].sort((a,b) => totals[a] - totals[b] || SKILLS.indexOf(a) - SKILLS.indexOf(b))[0] || 'Speaking';
}
export function makePlan(level, goal, focus, recommendation) {
  const primary = focus === 'Auto' ? recommendation : focus;
  const start = Math.max(0, SKILLS.indexOf(primary));
  return Array.from({length:7}, (_, day) => ({
    day,
    items: [0,1].map((slot) => {
      const skill = slot === 0 ? primary : SKILLS[(start + (day % (SKILLS.length - 1)) + 1) % SKILLS.length];
      return { skill, task: TASKS[level][(day * 2 + slot + start) % TASKS[level].length], minutes: Math.max(5, Math.floor(goal / 2)) };
    })
  }));
}

export async function mountStudyPlan() {
  if (!location.pathname.endsWith('study-plan.html')) return;
  const root = replaceFeature('Study Plan', `<section class="card"><div class="grid three"><div class="field"><label for="planLevel">আপনার লেভেল</label><select id="planLevel"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div><div class="field"><label for="planGoal">দৈনিক লক্ষ্য</label><select id="planGoal"><option value="10">১০ মিনিট</option><option value="20">২০ মিনিট</option><option value="30" selected>৩০ মিনিট</option><option value="45">৪৫ মিনিট</option><option value="60">৬০ মিনিট</option></select></div><div class="field"><label for="planFocus">মূল দক্ষতা</label><select id="planFocus"><option>Auto</option>${SKILLS.map(skill=>`<option>${skill}</option>`).join('')}</select></div></div><button id="generatePlan" class="btn">আমার ৭ দিনের পরিকল্পনা তৈরি করুন</button><p id="planStatus" class="muted" aria-live="polite"></p></section><div id="todayGoal" class="card"></div><div id="weeklyPlan" class="grid two"></div>`);
  if (!root) return;
  const preferences = getLocalJSON('fluentai-profile-preferences-v1', {level:'Beginner',goal:30});
  const saved = getLocalJSON(KEY, {level:preferences.level || 'Beginner',goal:preferences.goal || 30,focus:'Auto'});
  $('#planLevel',root).value = ['Beginner','Intermediate','Advanced'].includes(saved.level) ? saved.level : 'Beginner';
  $('#planGoal',root).value = ['10','20','30','45','60'].includes(String(saved.goal)) ? String(saved.goal) : '30';
  $('#planFocus',root).value = ['Auto',...SKILLS].includes(saved.focus) ? saved.focus : 'Auto';
  const render = async () => {
    const level=$('#planLevel',root).value, goal=Number($('#planGoal',root).value), focus=$('#planFocus',root).value;
    const records=await getActivityRecords();
    const recommended=recommendSkill(records);
    const plan=makePlan(level,goal,focus,recommended);
    const today=localDateKey(new Date());
    const done=records.filter(row=>row.createdAt&&localDateKey(new Date(row.createdAt))===today).reduce((sum,row)=>sum+(Number(row.minutes)||0),0);
    $('#todayGoal',root).innerHTML=`<div class="section-title"><h2>আজকের লক্ষ্য</h2><span class="pill">${done}/${goal} মিনিট</span></div><div class="progress-track"><span style="width:${Math.min(100,done/goal*100)}%"></span></div><p class="muted">আজ ${Math.max(0,goal-done)} মিনিট অনুশীলন করলে লক্ষ্য পূরণ হবে। Auto নির্বাচন করলে আপনার সবচেয়ে কম অনুশীলন করা দক্ষতা—${escapeHTML(recommended)}—প্রাধান্য পাবে।</p>`;
    $('#weeklyPlan',root).innerHTML=plan.map((day,index)=>`<section class="card"><div class="section-title"><h3>${['রবিবার','সোমবার','মঙ্গলবার','বুধবার','বৃহস্পতিবার','শুক্রবার','শনিবার'][(new Date().getDay()+index)%7]}</h3><span class="pill">দিন ${index+1}</span></div>${day.items.map(item=>`<div class="lesson-row"><div class="lesson-thumb">${escapeHTML(item.skill[0])}</div><div><strong>${escapeHTML(item.skill)}</strong><small>${escapeHTML(item.task)} · ${item.minutes} মিনিট</small></div></div>`).join('')}</section>`).join('');
    return plan;
  };
  $('#generatePlan',root).addEventListener('click', async () => {
    const plan={level:$('#planLevel',root).value,goal:Number($('#planGoal',root).value),focus:$('#planFocus',root).value,updatedAt:new Date().toISOString()};
    setLocalJSON(KEY,plan); await render(); window.dispatchEvent(new CustomEvent('fluentai:study-plan-saved'));
    showStatus($('#planStatus',root),'আপনার নতুন ৭ দিনের পরিকল্পনা সংরক্ষণ হয়েছে।','success');
  });
  await render();
}
