import crypto from 'node:crypto';

let adminContext;
export function applyCors(req,res){
  const allowed=(process.env.APP_ORIGIN||'').replace(/\/$/,'');
  const origin=req.headers.origin;
  if(allowed && origin===allowed) res.setHeader('Access-Control-Allow-Origin',allowed);
  res.setHeader('Vary','Origin');
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  res.setHeader('Cache-Control','no-store');
  if(req.method==='OPTIONS'){res.status(204).end();return true;}
  return false;
}
export function methodGuard(req,res){if(req.method!=='POST'){res.setHeader('Allow','POST, OPTIONS');res.status(405).json({error:'Method not allowed.'});return false;}return true;}
export async function getAdmin(){
  if(adminContext)return adminContext;
  const raw=process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if(!raw)throw new Error('Server Firebase configuration is missing.');
  let serviceAccount;
  try{serviceAccount=JSON.parse(raw);}catch{throw new Error('Server Firebase service account JSON is invalid.');}
  const [{cert,getApps,initializeApp},{getAuth},{getFirestore},{getStorage},{getMessaging}]=await Promise.all([
    import('firebase-admin/app'),import('firebase-admin/auth'),import('firebase-admin/firestore'),import('firebase-admin/storage'),import('firebase-admin/messaging')
  ]);
  const bucketName=process.env.FIREBASE_STORAGE_BUCKET||serviceAccount.storageBucket||serviceAccount.storage_bucket||'';
  const app=getApps()[0]||initializeApp({credential:cert(serviceAccount),projectId:serviceAccount.project_id,...(bucketName?{storageBucket:bucketName}:{})});
  adminContext={auth:getAuth(app),db:getFirestore(app),messaging:getMessaging(app),bucket:bucketName?getStorage(app).bucket(bucketName):null};
  return adminContext;
}
export async function verifyUser(req){
  const header=req.headers.authorization||'';
  const match=header.match(/^Bearer\s+(.+)$/i);
  if(!match)throw Object.assign(new Error('Sign-in required.'),{status:401});
  const {auth}=await getAdmin();
  try{return await auth.verifyIdToken(match[1],true);}catch{throw Object.assign(new Error('Authentication token is invalid or expired.'),{status:401});}
}
export function quotaDocumentKey(scope, uid) {
  return crypto.createHash('sha256').update(`${scope}:${uid}`).digest('hex');
}
export async function consumeQuota(uid,scope,dailyLimit,minuteLimit){
  const {db}=await getAdmin();
  const now=new Date();
  const day=now.toISOString().slice(0,10);
  const minute=`${day}-${now.toISOString().slice(11,16)}`;
  const key=quotaDocumentKey(scope,uid);
  const ref=db.collection('aiUsage').doc(key);
  return db.runTransaction(async tx=>{
    const snap=await tx.get(ref);const data=snap.exists?snap.data():{};
    const dayCount=data.day===day?Number(data.dayCount)||0:0;
    const minuteCount=data.minute===minute?Number(data.minuteCount)||0:0;
    if(dayCount>=dailyLimit||minuteCount>=minuteLimit)throw Object.assign(new Error('ব্যবহারের সীমা শেষ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'),{status:429});
    tx.set(ref,{day,dayCount:dayCount+1,minute,minuteCount:minuteCount+1,updatedAt:now.toISOString()},{merge:true});
    return {dailyRemaining:dailyLimit-dayCount-1};
  });
}
export function safetyIdentifier(uid){return crypto.createHash('sha256').update(uid).digest('hex');}
export async function openAI(path,body,uid){
  if(!process.env.OPENAI_API_KEY)throw Object.assign(new Error('AI service is not configured.'),{status:503});
  const response=await fetch(`https://api.openai.com/v1/${path}`,{method:'POST',headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json','OpenAI-Safety-Identifier':safetyIdentifier(uid)},body:JSON.stringify(body)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const message=response.status===429?'AI service limit reached.':response.status>=500?'AI service is temporarily unavailable.':'AI request could not be completed.';throw Object.assign(new Error(message),{status:response.status===429?429:502});}
  return data;
}
export function outputText(data){
  if(typeof data.output_text==='string'&&data.output_text.trim())return data.output_text.trim();
  const chunks=[];
  for(const item of data.output||[])for(const part of item.content||[])if(part.type==='output_text'&&part.text)chunks.push(part.text);
  return chunks.join('\n').trim();
}
export function jsonError(res,error){const status=Number(error?.status)||500;res.status(status).json({error:status>=500?'সার্ভারে সমস্যা হয়েছে। পরে আবার চেষ্টা করুন।':error.message});}
