import { $, featureRoot, escapeHTML } from './feature-utils.js';
import { getActivityRecords, isPracticeRecord, SKILLS } from './progress-tracker.js';

function weekStart(date) {
  const value = new Date(date); value.setHours(0,0,0,0);
  value.setDate(value.getDate() - (value.getDay() + 6) % 7);
  return value;
}
function localDateKey(date) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
function rangeStats(rows,start,end) {
  const data=rows.filter(row=>isPracticeRecord(row)&&new Date(row.createdAt)>=start&&new Date(row.createdAt)<end);
  const scores=data.filter(row=>row.score!==null&&row.score!==undefined&&Number.isFinite(Number(row.score))).map(row=>Number(row.score));
  return {sessions:data.length,minutes:data.reduce((sum,row)=>sum+(Number(row.minutes)||0),0),averageScore:scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null,scoreCount:scores.length};
}
function delta(current,previous) { if(previous===0)return current?'+100%':'0%';const value=Math.round((current-previous)/previous*100);return `${value>0?'+':''}${value}%`; }
function bucketLabel(index) { return `সপ্তাহ ${index+1}`; }

export function buildMonthlyBuckets(rows, monthDate = new Date()) {
  const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1);
  const buckets = [];
  let cursor = weekStart(monthStart);
  while (cursor < monthEnd) {
    const next = new Date(cursor); next.setDate(next.getDate() + 7);
    const visibleStart = cursor < monthStart ? monthStart : cursor;
    const visibleEnd = next > monthEnd ? monthEnd : next;
    const minutes = rows.filter(row => isPracticeRecord(row) && new Date(row.createdAt) >= visibleStart && new Date(row.createdAt) < visibleEnd)
      .reduce((sum, row) => sum + (Number(row.minutes) || 0), 0);
    buckets.push({ label: bucketLabel(buckets.length), minutes, start: localDateKey(visibleStart), end: localDateKey(visibleEnd) });
    cursor = next;
  }
  return buckets;
}

export async function mountLearningReports() {
  if(!location.pathname.endsWith('progress.html'))return;
  const root=featureRoot();if(!root)return;
  const rows=await getActivityRecords();
  const now=new Date();
  const currentWeek=weekStart(now),previousWeek=new Date(currentWeek.getTime()-7*86400000),nextWeek=new Date(currentWeek.getTime()+7*86400000);
  const currentMonth=new Date(now.getFullYear(),now.getMonth(),1),previousMonth=new Date(now.getFullYear(),now.getMonth()-1,1),nextMonth=new Date(now.getFullYear(),now.getMonth()+1,1);
  const w=rangeStats(rows,currentWeek,nextWeek),pw=rangeStats(rows,previousWeek,currentWeek),m=rangeStats(rows,currentMonth,nextMonth),pm=rangeStats(rows,previousMonth,currentMonth);
  const weekRows=rows.filter(row=>isPracticeRecord(row));
  const weeklyDays=Array.from({length:7},(_,index)=>{const date=new Date(currentWeek);date.setDate(date.getDate()+index);const key=localDateKey(date);return {label:date.toLocaleDateString('bn-BD',{weekday:'short'}),minutes:weekRows.filter(row=>localDateKey(new Date(row.createdAt))===key).reduce((sum,row)=>sum+(Number(row.minutes)||0),0)};});
  const monthWeeks=buildMonthlyBuckets(weekRows, now);
  const mostPracticed=SKILLS.map(skill=>({skill,minutes:weekRows.filter(row=>row.skill===skill&&new Date(row.createdAt)>=currentWeek&&new Date(row.createdAt)<nextWeek).reduce((sum,row)=>sum+(Number(row.minutes)||0),0)})).sort((a,b)=>b.minutes-a.minutes)[0];
  const maxWeek=Math.max(1,...weeklyDays.map(day=>day.minutes)),maxMonth=Math.max(1,...monthWeeks.map(day=>day.minutes));
  const card=document.createElement('section');card.className='card';
  card.innerHTML=`<div class="section-title"><h2>সাপ্তাহিক ও মাসিক রিপোর্ট</h2><span class="pill">Learning Analytics</span></div>
    <div class="grid two">
      <div><h3>এই সপ্তাহ</h3><p>${w.sessions} সেশন · ${w.minutes} মিনিট</p><small class="muted">আগের সপ্তাহের তুলনায় অনুশীলনের সময়: ${delta(w.minutes,pw.minutes)} · গড় জমা স্কোর: ${w.averageScore===null?'এখনো নেই':`${w.averageScore}%`} (${w.scoreCount}টি স্কোর)</small>
        <div class="report-bars">${weeklyDays.map(day=>`<div class="report-bar"><div class="report-bar-track"><span style="height:${Math.round(day.minutes/maxWeek*100)}%"></span></div><small>${escapeHTML(day.label)}</small><b>${day.minutes}</b></div>`).join('')}</div>
      </div>
      <div><h3>এই মাস</h3><p>${m.sessions} সেশন · ${m.minutes} মিনিট</p><small class="muted">আগের মাসের তুলনায় সময়: ${delta(m.minutes,pm.minutes)} · গড় জমা স্কোর: ${m.averageScore===null?'এখনো নেই':`${m.averageScore}%`} (${m.scoreCount}টি স্কোর)</small>
        <div class="report-bars">${monthWeeks.map(day=>`<div class="report-bar"><div class="report-bar-track"><span style="height:${Math.round(day.minutes/maxMonth*100)}%"></span></div><small>${escapeHTML(day.label)}</small><b>${day.minutes}</b></div>`).join('')}</div>
      </div>
    </div>
    <div class="report-summary"><div><strong>${w.sessions}</strong><small>এই সপ্তাহের সেশন</small></div><div><strong>${m.sessions}</strong><small>এই মাসের সেশন</small></div><div><strong>${w.minutes}</strong><small>সাপ্তাহিক মিনিট</small></div><div><strong>${m.minutes}</strong><small>মাসিক মিনিট</small></div></div>
    <p class="muted">${mostPracticed?.minutes?`এই সপ্তাহে সবচেয়ে বেশি ${escapeHTML(mostPracticed.skill)} অনুশীলন হয়েছে (${mostPracticed.minutes} মিনিট)।`:'এই সপ্তাহে এখনো কোনো অনুশীলনের সময় সংরক্ষণ করা হয়নি।'} স্কোর কেবল জমা দেওয়া মূল্যায়ন থেকে হিসাব করা হয়; স্কোরবিহীন সেশন গড় স্কোরে ধরা হয় না।`;
  root.append(card);
}
