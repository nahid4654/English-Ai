import { $, replaceFeature, escapeHTML, showStatus } from './feature-utils.js';
import { COURSES } from './courses.js';
import { recordActivity } from './progress-tracker.js';

const q=(id,skill,level,text,options,answer,explanation,courseId=null)=>({id,skill,level,text,options,answer,explanation,courseId});
const GENERAL=[
 q('g-01','Grammar','Beginner','She _____ to school every day.',['go','goes','going'],1,'He/She/It-এর সঙ্গে Present Simple-এ verb-এর শেষে s/es যোগ হয়।'),
 q('g-02','Grammar','Beginner','I _____ a student.',['am','is','are'],0,'I-এর সঙ্গে am ব্যবহার হয়।'),
 q('g-03','Grammar','Intermediate','They have lived here _____ 2020.',['for','since','from'],1,'নির্দিষ্ট শুরুর সময়ের আগে since ব্যবহার হয়।'),
 q('g-04','Grammar','Advanced','Choose the correct inversion.',['Rarely I have seen this.','Rarely have I seen this.','Rarely seen I have this.'],1,'Negative adverb শুরুতে এলে auxiliary subject-এর আগে আসে।'),
 q('v-01','Vocabulary','Beginner','What is the Bengali meaning of “Brave”?',['ভীতু','সাহসী','অলস'],1,'Brave অর্থ সাহসী।'),
 q('v-02','Vocabulary','Intermediate','A person who writes books is an _____.',['author','audience','artist'],0,'Author অর্থ লেখক।'),
 q('v-03','Vocabulary','Advanced','Which word is closest to “accurate”?',['Correct','Careless','Temporary'],0,'Accurate অর্থ সঠিক বা নির্ভুল।'),
 q('r-01','Reading','Beginner','Rina waters her plants every morning. When does she water them?',['At night','Every morning','On Fridays'],1,'বাক্যে every morning বলা হয়েছে।'),
 q('r-02','Reading','Intermediate','A library lends books to visitors. What can visitors do there?',['Borrow books','Buy a car','Cook food'],0,'Lend অর্থ ধার দেওয়া; লাইব্রেরি থেকে বই ধার নেওয়া যায়।'),
 q('r-03','Reading','Advanced','The report was concise but comprehensive. What does comprehensive mean?',['Very short only','Covering all important points','Difficult to read'],1,'Comprehensive অর্থ পূর্ণাঙ্গ বা সব গুরুত্বপূর্ণ বিষয় অন্তর্ভুক্ত।'),
 q('l-01','Listening','Beginner','Which phrase is a polite request?',['Give me water!','Could I have some water, please?','Water now.'],1,'Could I have… please? ভদ্র অনুরোধ।'),
 q('l-02','Listening','Intermediate','“The train leaves at quarter past six.” What time is that?',['6:05','6:15','6:45'],1,'Quarter past six মানে ৬টা ১৫ মিনিট।'),
 q('w-01','Writing','Intermediate','Which is the best opening for a formal email?',['Hey buddy!','Dear Mr. Ahmed,','Yo!'],1,'Formal email-এ Dear ব্যবহার করা যায়।'),
 q('w-02','Writing','Advanced','Which sentence has the clearest formal tone?',['Send it now.','Could you please send the report by Friday?','Gimme the report.'],1,'ভদ্র modal request এবং নির্দিষ্ট সময় formal tone তৈরি করে।'),
 q('s-01','Speaking','Beginner','Which phrase introduces your name?',['My name is Rafi.','I am hungry.','See you later.'],0,'My name is… দিয়ে পরিচয় দেওয়া যায়।'),
 q('s-02','Speaking','Advanced','Which phrase politely invites another opinion?',['You are wrong.','What is your perspective on this?','Stop talking.'],1,'What is your perspective…? সম্মানজনকভাবে মতামত জানতে চায়।')
];
const COURSE_QUESTIONS={
 'english-basics':[
  q('eb-1','Grammar','Beginner','Which greeting is suitable in the morning?',['Good morning.','Good night.','Goodbye yesterday.'],0,'Morning greeting হলো Good morning.','english-basics'),
  q('eb-2','Grammar','Beginner','Choose the complete simple sentence.',['The blue quickly.','Birds can fly.','Because at home.'],1,'একটি পূর্ণ বাক্যে সাধারণত subject ও verb থাকে।','english-basics'),
  q('eb-3','Grammar','Beginner','He _____ tea every morning.',['drink','drinks','drinking'],1,'He-এর সঙ্গে drinks হবে।','english-basics'),
  q('eb-4','Grammar','Beginner','Which reply answers “How are you?”',['I am fine, thank you.','At the station.','It is blue.'],0,'How are you? প্রশ্নে অবস্থার কথা বলা হয়।','english-basics')
 ],
 'daily-speaking':[
  q('ds-1','Speaking','Beginner','Which sentence gives your place of residence?',['I live in Dhaka.','I am twenty.','I like music.'],0,'I live in… দিয়ে কোথায় থাকেন বোঝানো হয়।','daily-speaking'),
  q('ds-2','Speaking','Beginner','Choose the natural routine sentence.',['I usually wake up at seven.','I usually waking seven.','Usually I wake yesterday.'],0,'Usually দিয়ে অভ্যাস বোঝাতে Present Simple ব্যবহার করুন।','daily-speaking'),
  q('ds-3','Speaking','Beginner','Which request is the most polite?',['Give me your pen.','Could I borrow your pen, please?','Pen now.'],1,'Could I… please? ভদ্র অনুরোধ।','daily-speaking'),
  q('ds-4','Speaking','Beginner','Complete the introduction: “I am learning English _____ communicate better.”',['because','to','although'],1,'উদ্দেশ্য বোঝাতে to + verb ব্যবহার হয়।','daily-speaking')
 ],
 'listening-start':[
  q('ls-1','Listening','Beginner','At a café, “Would you like milk?” asks about _____.',['A drink preference','A train ticket','The weather'],0,'কথাটি পানীয়তে দুধ চাই কি না জানতে চায়।','listening-start'),
  q('ls-2','Listening','Beginner','“Turn left at the bank.” Where should you turn?',['Before the bank','At the bank','After the station'],1,'At the bank মানে ব্যাংকের কাছে।','listening-start'),
  q('ls-3','Listening','Beginner','“We will take a train.” How will they travel?',['By train','By plane','On foot'],0,'Take a train মানে ট্রেনে যাওয়া।','listening-start'),
  q('ls-4','Listening','Beginner','Which phrase means you agree to an offer?',['No, never.','Yes, please.','I do not know you.'],1,'Yes, please. দিয়ে প্রস্তাব গ্রহণ করা যায়।','listening-start')
 ],
 'reading-stories':[
  q('rs-1','Reading','Beginner','Rina grows flowers and vegetables. What does she grow?',['Only trees','Flowers and vegetables','Rice only'],1,'গল্পে দুই ধরনের গাছের কথা আছে।','reading-stories'),
  q('rs-2','Reading','Beginner','Mr Karim helped his neighbour carry bags. What does this show?',['Kindness','Anger','Laziness'],0,'প্রতিবেশীকে সাহায্য করা সহানুভূতি বোঝায়।','reading-stories'),
  q('rs-3','Reading','Beginner','Mina stayed home because it rained heavily. Why did she stay home?',['She was travelling.','It was raining heavily.','She lost her bag.'],1,'Because-এর পর কারণটি দেওয়া হয়েছে।','reading-stories'),
  q('rs-4','Reading','Beginner','Which word in a story often introduces a reason?',['Because','Tomorrow','Blue'],0,'Because কারণ প্রকাশ করে।','reading-stories')
 ],
 'writing-foundation':[
  q('wf-1','Writing','Intermediate','What is the main job of a topic sentence?',['Introduce the paragraph’s main idea','List every reference','End the email'],0,'Topic sentence অনুচ্ছেদের মূল ভাব জানায়।','writing-foundation'),
  q('wf-2','Writing','Intermediate','Which greeting suits a friendly email?',['Dear Sir or Madam only','Hi Nila,','To whom it may concern only'],1,'বন্ধুকে লেখা ইমেইলে Hi Nila স্বাভাবিক।','writing-foundation'),
  q('wf-3','Writing','Intermediate','Which phrase introduces a personal opinion?',['In my opinion,','On the ceiling,','At seven yesterday,'],0,'In my opinion মতামত শুরু করে।','writing-foundation'),
  q('wf-4','Writing','Intermediate','Which connector shows a result?',['However','Therefore','Meanwhile'],1,'Therefore ফলাফল বা উপসংহার নির্দেশ করে।','writing-foundation')
 ],
 'vocabulary-growth':[
  q('vg-1','Vocabulary','Intermediate','What does “achieve” mean?',['অর্জন করা','ভুলে যাওয়া','বিক্রি করা'],0,'Achieve অর্থ অর্জন করা।','vocabulary-growth'),
  q('vg-2','Vocabulary','Intermediate','Choose the natural collocation.',['Make a decision','Do a decision','Build a decision'],0,'Make a decision একটি প্রচলিত collocation।','vocabulary-growth'),
  q('vg-3','Vocabulary','Intermediate','Which is the noun form related to “create”?',['Creative','Creation','Creatively'],1,'Creation হলো noun; creative adjective।','vocabulary-growth'),
  q('vg-4','Vocabulary','Intermediate','Which word means dependable?',['Reliable','Ancient','Curious'],0,'Reliable অর্থ নির্ভরযোগ্য।','vocabulary-growth')
 ],
 'grammar-intermediate':[
  q('gi-1','Grammar','Intermediate','Yesterday, she _____ a new book.',['buys','bought','buy'],1,'Yesterday থাকলে Past Simple: bought।','grammar-intermediate'),
  q('gi-2','Grammar','Intermediate','Choose the correct article: “She has _____ umbrella.”',['a','an','the'],1,'Umbrella স্বরধ্বনি দিয়ে শুরু, তাই an।','grammar-intermediate'),
  q('gi-3','Grammar','Intermediate','The keys are _____ the table.',['on','at','between'],0,'On দিয়ে কোনো পৃষ্ঠের ওপর বোঝায়।','grammar-intermediate'),
  q('gi-4','Grammar','Intermediate','We have studied English _____ two years.',['since','for','at'],1,'সময়ের দৈর্ঘ্যের আগে for ব্যবহার হয়।','grammar-intermediate')
 ],
 'advanced-fluency':[
  q('af-1','Speaking','Advanced','Which structure best organises an argument?',['Claim, reasons, evidence, conclusion','Examples with no point','Repeat the claim only'],0,'যুক্তি সাজাতে অবস্থান, কারণ, প্রমাণ ও উপসংহার কাজে লাগে।','advanced-fluency'),
  q('af-2','Speaking','Advanced','Which response shows respectful disagreement?',['That is stupid.','I see your point; however, I interpret it differently.','You must stop.'],1,'এই বাক্যটি ভদ্রভাবে দ্বিমত প্রকাশ করে।','advanced-fluency'),
  q('af-3','Speaking','Advanced','In the STAR method, what does A represent?',['Audience','Action','Answer'],1,'STAR হলো Situation, Task, Action, Result।','advanced-fluency'),
  q('af-4','Speaking','Advanced','Which phrase is best for clarifying an interview question?',['Could you clarify what you mean by…?','I will ignore that.','No question.'],0,'Clarify phrase দিয়ে প্রশ্নের অর্থ পরিষ্কার করা যায়।','advanced-fluency')
 ]
};
export const QUESTION_BANK=[...GENERAL,...Object.values(COURSE_QUESTIONS).flat()];

export async function mountQuiz() {
  if(!location.pathname.endsWith('quiz.html'))return;
  const queryCourse=new URLSearchParams(location.search).get('course');
  const root=replaceFeature('Practice Quiz',`<section class="card"><div class="grid two"><div class="field"><label for="quizCourse">কোর্সভিত্তিক মূল্যায়ন</label><select id="quizCourse"><option value="all">সাধারণ কুইজ</option>${COURSES.map(course=>`<option value="${course.id}">${escapeHTML(course.title)}</option>`).join('')}</select></div><div class="field"><label for="quizSkill">দক্ষতা</label><select id="quizSkill"><option value="all">সব দক্ষতা</option>${['Grammar','Vocabulary','Reading','Listening','Writing','Speaking'].map(skill=>`<option>${skill}</option>`).join('')}</select></div><div class="field"><label for="quizLevel">লেভেল</label><select id="quizLevel"><option value="all">সব লেভেল</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div><div class="field"><label for="quizCount">প্রশ্ন সংখ্যা</label><select id="quizCount"><option>4</option><option>5</option><option selected>10</option><option>15</option></select></div></div><button id="startQuiz" class="btn">কুইজ শুরু করুন</button><p class="muted">মোট ৪৮টি অনুশীলনী প্রশ্ন রয়েছে: ১৬টি সাধারণ এবং প্রতিটি কোর্সের জন্য ৪টি করে। Speaking ও Writing-এর MCQ প্রশ্ন জ্ঞান যাচাই করে; সরাসরি কথন বা লেখা মূল্যায়ন করে না। এটি আনুষ্ঠানিক CEFR পরীক্ষা নয়।</p></section><div id="quizPanel"></div>`);
  if(!root)return;
  const courseSelect=$('#quizCourse',root),skillSelect=$('#quizSkill',root),levelSelect=$('#quizLevel',root),countSelect=$('#quizCount',root),panel=$('#quizPanel',root);
  if(queryCourse&&COURSES.some(course=>course.id===queryCourse))courseSelect.value=queryCourse;
  let questions=[],index=0,answers=[];
  function applyCourseLock(){const id=courseSelect.value,course=COURSES.find(item=>item.id===id);skillSelect.disabled=Boolean(course);levelSelect.disabled=Boolean(course);countSelect.disabled=Boolean(course);if(course){skillSelect.value=course.skill;levelSelect.value=course.level;countSelect.value='4';}else{skillSelect.value='all';levelSelect.value='all';countSelect.value='10';}}
  courseSelect.addEventListener('change',applyCourseLock);applyCourseLock();
  const showQuestion=()=>{
    const question=questions[index];
    panel.innerHTML=`<section class="card"><div class="section-title"><span class="pill">প্রশ্ন ${index+1}/${questions.length}</span><span class="pill">${escapeHTML(question.skill)} · ${escapeHTML(question.level)}</span></div><div class="progress-track"><span style="width:${(index+1)/questions.length*100}%"></span></div><h2>${escapeHTML(question.text)}</h2>${question.options.map((option,choice)=>`<label class="choice"><input type="radio" name="quizAnswer" value="${choice}" ${answers[index]===choice?'checked':''}> ${escapeHTML(option)}</label>`).join('')}<div class="grid two" style="margin-top:16px"><button id="quizPrevious" class="btn secondary" ${index===0?'disabled':''}>আগের প্রশ্ন</button><button id="quizNext" class="btn">${index===questions.length-1?'ফলাফল দেখুন':'পরের প্রশ্ন'}</button></div><p class="muted">উত্তরগুলো শেষ করার আগে যেকোনো প্রশ্নে ফিরে যেতে পারবেন।</p></section>`;
    $('#quizPrevious',panel).onclick=()=>{const selected=panel.querySelector('input[name="quizAnswer"]:checked');if(selected)answers[index]=Number(selected.value);index--;showQuestion();};
    $('#quizNext',panel).onclick=()=>{const selected=panel.querySelector('input[name="quizAnswer"]:checked');if(selected)answers[index]=Number(selected.value);if(index<questions.length-1){index++;showQuestion();}else finishQuiz();};
  };
  async function finishQuiz(){
    const unanswered=answers.filter(value=>value===undefined).length;
    if(unanswered&&!window.confirm(`${unanswered}টি প্রশ্নের উত্তর দেওয়া হয়নি। তবুও ফলাফল দেখতে চান?`))return;
    const correct=questions.reduce((sum,question,position)=>sum+(answers[position]===question.answer?1:0),0);
    const score=Math.round(correct/questions.length*100),courseId=courseSelect.value==='all'?null:courseSelect.value,course=COURSES.find(item=>item.id===courseId);
    panel.innerHTML=`<section class="card"><span class="pill">কুইজ সম্পন্ন</span><h2>${correct}/${questions.length} সঠিক · ${score}%</h2><div class="progress-track"><span style="width:${score}%"></span></div><h3>উত্তর পর্যালোচনা</h3><div id="answerReview"></div><button id="retryQuiz" class="btn">আবার চেষ্টা করুন</button><p id="quizSaveStatus" class="muted"></p></section>`;
    $('#answerReview',panel).innerHTML=questions.map((question,position)=>{const ok=answers[position]===question.answer;return `<div class="lesson-row"><div class="lesson-thumb">${ok?'✓':'×'}</div><div><strong>${escapeHTML(question.text)}</strong><small>আপনার উত্তর: ${answers[position]===undefined?'উত্তর দেননি':escapeHTML(question.options[answers[position]])}<br>সঠিক উত্তর: ${escapeHTML(question.options[question.answer])}<br>${escapeHTML(question.explanation)}</small></div></div>`;}).join('');
    try{await recordActivity({skill:course?.skill||(skillSelect.value==='all'?'Grammar':skillSelect.value),minutes:Math.max(2,questions.length),score,activityType:courseId?'course-assessment':'quiz-result',title:course?`Course assessment: ${course.title}`:'Practice Quiz',metadata:{assessmentType:courseId?'course-assessment':'general-quiz',courseId,questionIds:questions.map(question=>question.id),answers:answers.map(value=>value===undefined?null:value),correctCount:correct,score}});showStatus($('#quizSaveStatus',panel),'আপনার ফলাফল অগ্রগতিতে সংরক্ষণ হয়েছে।','success');}catch(error){showStatus($('#quizSaveStatus',panel),error.message,'error');}
    $('#retryQuiz',panel).onclick=startQuiz;
  }
  function startQuiz(){
    const courseId=courseSelect.value;
    if(courseId!=='all')questions=COURSE_QUESTIONS[courseId]||[];
    else{const skill=skillSelect.value,level=levelSelect.value,count=Number(countSelect.value);const filtered=GENERAL.filter(question=>(skill==='all'||question.skill===skill)&&(level==='all'||question.level===level));questions=filtered.slice(0,count);if(!questions.length){showStatus(panel,'এই ফিল্টারে প্রশ্ন পাওয়া যায়নি। অন্য লেভেল বা দক্ষতা বেছে নিন।','error');return;}}
    if(courseId!=='all'&&questions.length!==4){showStatus(panel,'এই কোর্সের ৪টি মূল্যায়ন প্রশ্ন পাওয়া যায়নি।','error');return;}
    index=0;answers=Array(questions.length).fill(undefined);showQuestion();
  }
  $('#startQuiz',root).onclick=startQuiz;
  if(queryCourse&&COURSE_QUESTIONS[queryCourse])startQuiz();
}
