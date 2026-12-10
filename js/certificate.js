import { $, replaceFeature, getLocalJSON, setLocalJSON, escapeHTML, showStatus, makeId } from './feature-utils.js';
import { COURSES } from './courses.js';
import { getActivityRecords } from './progress-tracker.js';
import { getSavedProgress, saveProgress } from './offline.js';
import { getCurrentUser } from './auth.js';

const LEGACY_KEY='fluentai-certificates-v1';
function escapeDocumentText(value){return escapeHTML(value).replace(/\r?\n/g,'<br>');}
export async function mountCertificates(){
 if(!location.pathname.endsWith('certificate.html'))return;
 const root=replaceFeature('Certificates',`<section class="card"><h2>আপনার অর্জিত সার্টিফিকেট</h2><p class="muted">কোর্সের সব নির্ধারিত পাঠ সম্পন্ন এবং কোর্সে ভর্তি থাকলে স্থানীয়ভাবে অনুশীলন-সমাপ্তির সনদ তৈরি করতে পারবেন। এটি স্বীকৃত পেশাগত বা একাডেমিক যোগ্যতার সনদ নয়।</p><div id="certificateList"></div></section><section class="card"><h2>কোর্স সম্পন্ন করুন</h2><div id="certificateCourses"></div></section><p id="certificateStatus" class="muted" aria-live="polite"></p>`);
 if(!root)return;
 const readCertificates=async()=>{
  const all=await getSavedProgress();
  const local=all.filter(item=>item.type==='course-certificate');
  const legacy=getLocalJSON(LEGACY_KEY,[]);
  const known=new Set(local.map(item=>item.id));
  return [...local,...legacy.filter(item=>!known.has(item.id))].sort((a,b)=>new Date(b.issuedAt)-new Date(a.issuedAt));
 };
 const draw=async()=>{
  const records=await getActivityRecords(),certificates=await readCertificates(),enrolled=getLocalJSON('fluentai-enrolled-courses',[]);
  $('#certificateList',root).innerHTML=certificates.map(cert=>`<div class="lesson-row"><div class="lesson-thumb">🏆</div><div><strong>${escapeHTML(cert.courseTitle)}</strong><small>${new Date(cert.issuedAt).toLocaleDateString('bn-BD')} · ${escapeHTML(cert.learnerName||'শিক্ষার্থী')} · ID ${escapeHTML(cert.id)}</small></div><button class="btn soft" data-print="${escapeHTML(cert.id)}">প্রিন্ট / PDF</button></div>`).join('')||'<p class="muted">এখনো সার্টিফিকেট অর্জন হয়নি।</p>';
  $('#certificateCourses',root).innerHTML=COURSES.map(course=>{
   const completed=new Set(records.filter(row=>row.activityType==='lesson-completed'&&row.metadata?.courseId===course.id).map(row=>row.metadata.lessonId));
   const done=completed.size>=course.lessons.length,enrol=enrolled.includes(course.id),existing=certificates.some(cert=>cert.courseId===course.id);
   const canIssue=done&&enrol&&!existing;
   const note=!enrol?'আগে কোর্সে ভর্তি হতে হবে':!done?`${completed.size}/${course.lessons.length} পাঠ সম্পন্ন`:existing?'সার্টিফিকেট আগে থেকেই তৈরি হয়েছে':'সব পাঠ সম্পন্ন হয়েছে';
   return `<div class="lesson-row"><div class="lesson-thumb">${canIssue?'✓':'📘'}</div><div style="flex:1"><strong>${escapeHTML(course.title)}</strong><small>${note}</small></div><button class="btn ${canIssue?'':'secondary'}" data-issue="${course.id}" ${canIssue?'':'disabled'}>${canIssue?'সার্টিফিকেট তৈরি':existing?'তৈরি হয়েছে':'শর্ত পূরণ করুন'}</button></div>`;
  }).join('');
 };
 root.addEventListener('click',async event=>{
  const issue=event.target.closest('[data-issue]'),print=event.target.closest('[data-print]');
  if(issue){
   const course=COURSES.find(item=>item.id===issue.dataset.issue);if(!course)return;
   try{
    const completed=new Set((await getActivityRecords()).filter(row=>row.activityType==='lesson-completed'&&row.metadata?.courseId===course.id).map(row=>row.metadata.lessonId));
    if(!getLocalJSON('fluentai-enrolled-courses',[]).includes(course.id)||completed.size<course.lessons.length)throw new Error('কোর্সে ভর্তি এবং সব পাঠ সম্পন্ন—দুটি শর্তই পূরণ করতে হবে।');
    if((await readCertificates()).some(cert=>cert.courseId===course.id))throw new Error('এই কোর্সের সার্টিফিকেট আগে থেকেই আছে।');
    let user=null;try{user=await getCurrentUser();}catch{/* Guest certificates remain on this device. */}
    const learnerName=user?.displayName||getLocalJSON('fluentai-profile-name-v1','')||'FluentAI শিক্ষার্থী';
    const cert={id:makeId('FA-CERT').toUpperCase(),type:'course-certificate',courseId:course.id,courseTitle:course.title,learnerName,ownerUid:user?.uid||null,issuedAt:new Date().toISOString()};
    await saveProgress(cert);
    window.dispatchEvent(new CustomEvent('fluentai:activity-saved',{detail:cert}));
    showStatus($('#certificateStatus',root),'সার্টিফিকেট তৈরি এবং এই ডিভাইসে সংরক্ষণ হয়েছে।','success');await draw();
   }catch(error){showStatus($('#certificateStatus',root),error.message,'error');}
  }
  if(print){
   const cert=(await readCertificates()).find(item=>item.id===print.dataset.print);if(!cert)return;
   const printWindow=window.open('','_blank');if(!printWindow)return showStatus($('#certificateStatus',root),'পপ-আপ অনুমতি দিন, তারপর আবার চেষ্টা করুন।','error');
   printWindow.opener=null;
   printWindow.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>FluentAI Certificate</title><style>@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;padding:0;text-align:center;color:#17366b}.sheet{border:8px double #4774c6;padding:42px;min-height:175mm;display:grid;align-content:center;justify-items:center}.brand{font-size:18px;letter-spacing:5px;text-transform:uppercase;color:#4774c6}h1{font-size:44px;margin:18px 0}h2{font-size:28px}p{font-size:19px}.name{font-size:34px;font-weight:bold;border-bottom:1px solid #7d91b9;padding:10px 28px}.meta{font-size:12px;color:#666;margin-top:28px}</style></head><body><div class="sheet"><div class="brand">FluentAI</div><h1>Certificate of Completion</h1><p>This certificate is presented to</p><div class="name">${escapeDocumentText(cert.learnerName||'FluentAI Learner')}</div><p>for completing the learning lessons in</p><h2>${escapeDocumentText(cert.courseTitle)}</h2><p>Issued on ${new Date(cert.issuedAt).toLocaleDateString('en-GB')}</p><div class="meta">Certificate ID: ${escapeDocumentText(cert.id)} · FluentAI Learning Practice Certificate</div></div><script>window.print()<\/script></body></html>`);
   printWindow.document.close();
  }
 });
 await draw();
}
