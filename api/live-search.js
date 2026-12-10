import { applyCors, methodGuard, verifyUser, consumeQuota, openAI, outputText, jsonError } from '../lib/server-shared.js';
export default async function handler(req,res){
 try{
  if(applyCors(req,res))return;if(!methodGuard(req,res))return;
  const user=await verifyUser(req);await consumeQuota(user.uid,'live-search',8,2);
  const query=String(req.body?.query||'').trim();if(!query||query.length>400)return res.status(400).json({error:'Search query must be between 1 and 400 characters.'});
  const data=await openAI('responses',{model:process.env.OPENAI_SEARCH_MODEL||'gpt-6.2-astra',instructions:'Answer the user query using web search. Be concise, say when evidence is uncertain, and cite sources with URLs where available. Never claim a source says something unless it appears in the results.',input:query,tools:[{type:'web_search'}],store:false,max_output_tokens:700},user.uid);
  const sources=[];
  for(const item of data.output||[])for(const part of item.content||[])for(const annotation of part.annotations||[]){const c=annotation.url_citation||annotation;if(c.url&&/^https?:\/\//i.test(c.url)&&!sources.some(s=>s.url===c.url))sources.push({title:String(c.title||c.url).slice(0,180),url:c.url});}
  res.status(200).json({output:outputText(data),sources:sources.slice(0,8)});
 }catch(error){jsonError(res,error);}
}
