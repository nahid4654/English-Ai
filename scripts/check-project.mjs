import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const walk = dir => fs.readdirSync(dir,{withFileTypes:true}).flatMap(item=>item.isDirectory()?walk(path.join(dir,item.name)):[path.join(dir,item.name)]);
const files = walk(root);
const jsFiles = files.filter(file=>/\.(m?js)$/.test(file) && !file.includes(`${path.sep}node_modules${path.sep}`));
for (const file of jsFiles) {
  const result = spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
  if (result.status !== 0) failures.push(`${path.relative(root,file)}: ${result.stderr || result.stdout}`);
}
for (const file of jsFiles) {
  const source=fs.readFileSync(file,'utf8');
  for (const match of source.matchAll(/(?:from\s*|import\s*\()(['\"])(\.{1,2}\/[^'\"]+)\1/g)) {
    const target=path.resolve(path.dirname(file),match[2]);
    if (!fs.existsSync(target)) failures.push(`${path.relative(root,file)}: missing local import ${match[2]}`);
  }
}
for (const name of ['package.json','vercel.json','manifest.json','firebase.json']) {
  try { JSON.parse(fs.readFileSync(path.join(root,name),'utf8')); }
  catch (error) { failures.push(`${name}: ${error.message}`); }
}
try {
  const manifest = JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
  for (const icon of manifest.icons || []) if (!fs.existsSync(path.join(root,icon.src))) failures.push(`manifest.json: missing app icon ${icon.src}`);
  if (!manifest.icons?.some(icon => icon.sizes === '192x192') || !manifest.icons?.some(icon => icon.sizes === '512x512')) failures.push('manifest.json: 192x192 and 512x512 PWA icons are required');
} catch { /* JSON parsing error is already reported above. */ }
const htmlFiles = files.filter(file=>file.endsWith('.html'));
for (const file of htmlFiles) {
  const html=fs.readFileSync(file,'utf8');
  const relativeHtml=path.relative(root,file);
  if (!/<html\b/i.test(html) || !/<\/html>/i.test(html)) failures.push(`${relativeHtml}: missing html root`);
  if (!['login.html','register.html'].includes(relativeHtml) && !/src=\"js\/app\.js\"/.test(html)) failures.push(`${relativeHtml}: missing main feature initializer js/app.js`);
  for (const match of html.matchAll(/(?:src|href)="(\.\/)?((?:js|css)\/[^"#?]+)"/g)) {
    const target=path.join(root,match[2]);
    if (!fs.existsSync(target)) failures.push(`${path.relative(root,file)}: missing asset ${match[2]}`);
  }
}
const app=fs.readFileSync(path.join(root,'js/app.js'),'utf8');
for (const mod of ['notifications.js','progress-tracker.js','reports.js','study-plan.js','courses.js','lesson-player.js','quiz.js','certificate.js','practice-rooms.js','reading-grammar.js','pronunciation-coach.js','profile-settings.js','tutor.js','writing-coach.js','vocabulary.js','live-conversation.js','session-history.js']) {
  if (!app.includes(mod)) failures.push(`js/app.js: feature not initialized: ${mod}`);
}
if (!app.includes('mountDashboard')) failures.push('js/app.js: home dashboard is not initialized');
const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const shellMatch=worker.match(/const APP_SHELL\s*=\s*\[([\s\S]*?)\];/);
if (!shellMatch) failures.push('sw.js: APP_SHELL array not found');
else {
  for (const match of shellMatch[1].matchAll(/['\"]([^'\"]+)['\"]/g)) {
    const asset=match[1].replace(/^\.\//,'');
    if (asset && !fs.existsSync(path.join(root,asset))) failures.push(`sw.js: app shell asset does not exist: ${asset}`);
  }
}
const uiSource=fs.readFileSync(path.join(root,'js/ui.js'),'utf8');
for (const match of uiSource.matchAll(/\['([^'\']+\.html)'/g)) {
  const route=match[1];
  if (!fs.existsSync(path.join(root,route))) failures.push(`js/ui.js: navigation route does not exist: ${route}`);
}
for (const file of [...jsFiles.filter(file=>file.startsWith(path.join(root,'js')+path.sep)).map(file=>path.relative(root,file).split(path.sep).join('/')), 'study-plan.html','session-history.html']) {
  if (!worker.includes(file)) failures.push(`sw.js: app shell missing ${file}`);
}
for (const api of ['api/tutor.js','api/realtime-token.js','api/live-search.js','api/delete-account.js','lib/server-shared.js','firestore.rules','storage.rules','firebase-messaging-sw.js','.env.example']) {
  if (!fs.existsSync(path.join(root,api))) failures.push(`Missing required file: ${api}`);
}
const browserFiles = files.filter(file => file.startsWith(path.join(root,'js')+path.sep) || file.endsWith('.html'));
for (const file of browserFiles) {
  const source = fs.readFileSync(file,'utf8');
  if (/sk-[A-Za-z0-9]{24,}/.test(source)) failures.push(`${path.relative(root,file)}: possible server API key in browser source`);
}
const firebaseCli = JSON.parse(fs.readFileSync(path.join(root,'firebase.json'),'utf8'));
if (firebaseCli.firestore?.rules !== 'firestore.rules' || firebaseCli.storage?.rules !== 'storage.rules') failures.push('firebase.json: Firebase CLI must point to the included Firestore and Storage rules');
const realtimeRoute = fs.readFileSync(path.join(root,'api/realtime-token.js'),'utf8');
if (!realtimeRoute.includes("'gpt-live-transcribe'") || !realtimeRoute.includes('OPENAI_REALTIME_TRANSCRIBE_MODEL')) failures.push('api/realtime-token.js: configure the current live transcription model');
const cloudSync = fs.readFileSync(path.join(root,'js/cloud-sync.js'),'utf8');
if (!cloudSync.includes('services.startAfter(cursor)') || !cloudSync.includes('services.documentId()')) failures.push('js/cloud-sync.js: paginated cloud learning-history restoration is required');
const deleteRoute = fs.readFileSync(path.join(root,'api/delete-account.js'),'utf8');
if (!deleteRoute.includes('photoIsFirebaseStorage && !bucket') || !deleteRoute.includes('quotaDocumentKey')) failures.push('api/delete-account.js: safe avatar cleanup and AI quota deletion are required');
const firebaseVersionFiles = ['js/firebase-app.js','js/auth.js','js/cloud-sync.js','js/profile-settings.js','js/notifications.js'];
for (const name of firebaseVersionFiles) if (!fs.readFileSync(path.join(root,name),'utf8').includes('13.4.0')) failures.push(`${name}: Firebase JS SDK version must be 13.4.0`);
const envExample = fs.readFileSync(path.join(root,'.env.example'),'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
if (!String(pkg.engines?.node || '').includes('22') || !String(pkg.dependencies?.['firebase-admin'] || '').startsWith('^14.') || !String(pkg.devDependencies?.vercel || '').startsWith('^68.')) failures.push('package.json: Node 22+, Firebase Admin 14+ and Vercel CLI 68+ are required by the configured deployment workflow');
const notificationSource = fs.readFileSync(path.join(root,'js/notifications.js'),'utf8');
if (!notificationSource.includes('messagingSdk.register(') || !notificationSource.includes('messagingSdk.onRegistered') || notificationSource.includes('messaging.getToken(')) failures.push('js/notifications.js: use the current Firebase Installation ID registration API');
const reminderSource = fs.readFileSync(path.join(root,'api/send-reminders.js'),'utf8');
if (!reminderSource.includes('fids: batch.map') || !reminderSource.includes('CRON_SECRET') || !reminderSource.includes('pushInstallations')) failures.push('api/send-reminders.js: FID-based protected reminder sender is required');
if (/^OPENAI_API_KEY=.+$/m.test(envExample)) failures.push('.env.example: OPENAI_API_KEY must remain blank');
if (!/^OPENAI_REALTIME_TRANSCRIBE_MODEL=gpt-live-transcribe$/m.test(envExample)) failures.push('.env.example: use current gpt-live-transcribe default');
const rules = fs.readFileSync(path.join(root,'firestore.rules'),'utf8');
if (!rules.includes('request.auth.uid == userId') || !rules.includes('match /aiUsage/{usageId}') || !rules.includes('allow read, write: if false') || !rules.includes('match /pushInstallations/{installationId}') || !rules.includes('request.resource.data.fid is string')) failures.push('firestore.rules: expected per-user ownership, validated FID installation access and server-only AI quota rules are missing');
if (!notificationSource.includes('dailyReminderEnabled: Boolean(prefs.enabled || prefs.backgroundPush)')) failures.push('js/notifications.js: closed-app push opt-in must activate the server reminder preference');
const writingSource = fs.readFileSync(path.join(root,'js/writing-coach.js'),'utf8');
if (!writingSource.includes('id=\"clearDraft\"') || !writingSource.includes("$('#clearDraft',root).onclick")) failures.push('js/writing-coach.js: clear-draft control and handler must both exist');
if (failures.length) {
  console.error('FluentAI project checks failed:\n' + failures.map(x=>`- ${x}`).join('\n'));
  process.exit(1);
}
console.log(`FluentAI checks passed: ${jsFiles.length} JavaScript files, ${htmlFiles.length} HTML pages, 4 JSON configs, feature wiring and service-worker assets.`);
console.log('Note: static checks do not verify browser, Firebase, OpenAI, Vercel or Android runtime behavior.');
