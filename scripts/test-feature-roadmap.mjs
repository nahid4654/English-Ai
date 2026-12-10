import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COURSES } from '../js/courses.js';
import { QUESTION_BANK } from '../js/quiz.js';
import { LESSON_CONTENT } from '../js/lesson-player.js';
import { LISTENING_EXERCISES, SPEAKING } from '../js/practice-rooms.js';
import { STORIES, GRAMMAR } from '../js/reading-grammar.js';
import { WORDS } from '../js/vocabulary.js';

assert.equal(COURSES.length, 8, 'eight starter courses should exist');
assert.equal(QUESTION_BANK.length, 48, 'question bank should contain 16 general and 32 course-specific questions');
assert.equal(new Set(QUESTION_BANK.map(question => question.id)).size, 48, 'question IDs should be unique');
for (const course of COURSES) {
  const courseQuestions = QUESTION_BANK.filter(question => question.courseId === course.id);
  assert.equal(courseQuestions.length, 4, `${course.id} should have four course-linked questions`);
  assert.equal(courseQuestions.every(question => question.skill === course.skill && question.level === course.level), true, `${course.id} questions should match its skill and level`);
  for (const [lessonId] of course.lessons) assert.ok(LESSON_CONTENT[lessonId], `${lessonId} should have lesson text, translation and comprehension content`);
}
assert.equal(Object.keys(LESSON_CONTENT).length, 24, 'all 24 starter lessons should have individual lesson content');
assert.equal(LISTENING_EXERCISES.length, 10, 'listening room should include ten graded exercises');
assert.equal(SPEAKING.length, 8, 'speaking room should include eight guided prompts');
assert.equal(STORIES.length, 3, 'reading room should include three starter stories');
assert.equal(GRAMMAR.length, 6, 'grammar room should include six core topics');
assert.equal(WORDS.length, 50, 'vocabulary room should include fifty starter words');
assert.equal(new Set(WORDS.map(word => word[0].toLowerCase())).size, 50, 'starter vocabulary words should be unique');
assert.equal(SPEAKING.every(prompt => prompt.phrase && prompt.starter && prompt.tip), true, 'each speaking prompt should include a phrase, starter and tip');
for (const item of LISTENING_EXERCISES) {
  assert.equal(item.options.length, 3, `${item.title} should offer three answer choices`);
  assert.ok(item.options[item.answer], `${item.title} should have a valid correct answer`);
}
const liveConversationSource = fs.readFileSync(new URL('../js/live-conversation.js', import.meta.url), 'utf8');
assert.match(liveConversationSource, /id=\"liveSaveHistory\"(?!\s+checked)/, 'transcript history must be opt-in by default');
assert.match(liveConversationSource, /id=\"liveMemoryConsent\"(?!\s+checked)/, 'conversation memory must be opt-in by default');
assert.match(liveConversationSource, /id=\"liveReportConsent\"(?!\s+checked)/, 'Speaking Report must be opt-in by default');
assert.match(liveConversationSource, /id=\"liveSearchConsent\"(?!\s+checked)/, 'Live Web Search must be opt-in by default');
assert.match(liveConversationSource, /id=\"liveMicConsent\"(?!\s+checked)/, 'microphone consent must not be preselected');
console.log('FluentAI roadmap tests passed: eight courses, 48 questions, 24 lessons, 10 Listening, eight Speaking, three Reading stories, six Grammar topics, 50 Vocabulary words and opt-in privacy controls.');
