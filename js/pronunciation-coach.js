import { $, showStatus, escapeHTML, setLocalJSON } from './feature-utils.js';
import { recordActivity } from './progress-tracker.js';
import { SPEAKING } from './practice-rooms.js';

const PHRASES=SPEAKING.map(prompt=>({id:prompt.id,title:prompt.title,text:prompt.phrase}));
const normalize=value=>String(value||'').toLowerCase().replace(/[^a-z\s']/g,' ').split(/\s+/).filter(Boolean);
function orderedMatch(target,spoken){
 const expected=normalize(target),heard=normalize(spoken);if(!expected.length)return 0;
 // Longest common subsequence rewards correct word order and penalises omissions/reordering.
 let previous=Array(heard.length+1).fill(0);
 for(const token of expected){const current=Array(heard.length+1).fill(0);for(let j=1;j<=heard.length;j++)current[j]=token===heard[j-1]?previous[j-1]+1:Math.max(previous[j],current[j-1]);previous=current;}
 return Math.round(previous[heard.length]/expected.length*100);
}
export async function mountPronunciationCoach(){
 if(!location.pathname.endsWith('speaking.html'))return;
 const host=$('#featureRoot');if(!host)return;
 const card=document.createElement('section');card.className='card';card.style.marginTop='16px';
 card.innerHTML=`<div class="section-title"><h2>Guided Pronunciation Practice</h2><span class="pill">Speech Recognition</span></div><p class="muted">বাক্যটি শুনে পড়ুন। ব্রাউজার যে শব্দ চিনবে, তার সঠিক ক্রমের সঙ্গে মিল দেখানো হবে। এটি প্রকৃত উচ্চারণ, accent, stress বা intonation-এর বৈজ্ঞানিক স্কোর নয়।</p><div class="field"><label for="pronunciationPhrase">অনুশীলনের বাক্য</label><select id="pronunciationPhrase">${PHRASES.map((phrase,index)=>`<option value="${index}">${index+1}. ${escapeHTML(phrase.title)}</option>`).join('')}</select></div><button id="speakTargetPhrase" class="btn secondary">🔊 বাক্য শুনুন</button><p id="targetPhrase" style="margin:12px 0;color:var(--ink)"></p><button id="startPronunciation" class="btn">🎙️ মাইক্রোফোন দিয়ে পড়ুন</button><div class="field"><label for="pronunciationResult">চেনা বাক্য (সম্পাদনা করা যাবে)</label><textarea id="pronunciationResult" rows="3"></textarea></div><button id="scorePronunciation" class="btn">শব্দের ক্রম মিল যাচাই ও সংরক্ষণ</button><p id="pronunciationScore" class="stat-value"></p><p id="pronunciationStatus" class="muted" aria-live="polite"></p>`;
 host.append(card);
 const target=()=>PHRASES[Number($('#pronunciationPhrase',card).value)];
 $('#targetPhrase',card).textContent=target().text;
 $('#pronunciationPhrase',card).onchange=()=>{$('#targetPhrase',card).textContent=target().text;$('#pronunciationResult',card).value='';$('#pronunciationScore',card).textContent='';};
 $('#speakTargetPhrase',card).onclick=()=>{if(!('speechSynthesis'in window))return showStatus($('#pronunciationStatus',card),'এই ব্রাউজারে Text-to-Speech নেই।','error');speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(target().text);utterance.lang='en-US';utterance.rate=.8;speechSynthesis.speak(utterance);};
 $('#startPronunciation',card).onclick=()=>{const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Recognition)return showStatus($('#pronunciationStatus',card),'এই ব্রাউজারে Speech Recognition নেই। নিজে লিখে দিতে পারেন।','error');const recognition=new Recognition();recognition.lang='en-US';recognition.interimResults=false;recognition.maxAlternatives=1;recognition.onresult=event=>{$('#pronunciationResult',card).value=event.results[0][0].transcript;};recognition.onerror=event=>showStatus($('#pronunciationStatus',card),`মাইক্রোফোন: ${event.error}`,'error');try{recognition.start();showStatus($('#pronunciationStatus',card),'এখন বাক্যটি পড়ুন…');}catch(error){showStatus($('#pronunciationStatus',card),error.message,'error');}};
 $('#scorePronunciation',card).onclick=async()=>{const spoken=$('#pronunciationResult',card).value.trim();if(!spoken)return showStatus($('#pronunciationStatus',card),'আগে বাক্যটি বলুন অথবা লিখুন।','error');const phrase=target(),score=orderedMatch(phrase.text,spoken);$('#pronunciationScore',card).textContent=`${score}% শব্দের ক্রম মিল`;setLocalJSON('fluentai-last-pronunciation-v1',{promptId:phrase.id,target:phrase.text,recognized:spoken,score,checkedAt:new Date().toISOString()});const guidance=score>=85?'শব্দের ক্রম ভালোভাবে মিলেছে। আবার শুনে স্বাভাবিক গতিতে অনুশীলন করুন।':score>=60?'কিছু শব্দের অবস্থান বা শব্দ বাদ পড়েছে। বাক্যটি ভাগ করে অনুশীলন করুন।':'ধীরে শুনুন, ছোট অংশে ভাগ করুন, তারপর আবার পড়ুন।';showStatus($('#pronunciationStatus',card),`${guidance} শতাংশটি কেবল speech-to-text transcript-এর মিল, acoustic pronunciation score নয়।`);try{await recordActivity({skill:'Speaking',minutes:1,score,activityType:'pronunciation-word-match',title:`Pronunciation practice: ${phrase.title}`,metadata:{promptId:phrase.id,target:phrase.text,recognized:spoken,comparison:'ordered-word-alignment'}});}catch(error){showStatus($('#pronunciationStatus',card),error.message,'error');}};
}
