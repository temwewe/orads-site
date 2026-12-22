const products=['_5CaLNE0tUq6l62t2FXv0Q','X-n6AByLXUeGhUfOyUEu6Q'];
const invite='88WXyQKZn02Ptt2_6LRNNg',day=86400000;
export function activity(items,fields){
 const tools=new Map(),exits={},reasons={},comments=[],times=[];
 for(const a of items){
  const read=k=>a.answers?.find(x=>x.itemId===fields[k])?.stringValue;
  const id=read('account'), event=read('event')||'';
  if(!id)continue;
  const [type,key]=event.split(':');
  if(type==='tool'&&/^(assessment|resume|rec|dyn|cyc|table|term|image|search|invite)$/.test(key)){
    if(!tools.has(key))tools.set(key,{people:new Set(),count:0});
    const row=tools.get(key);row.people.add(id);row.count++;
  }
  if(type==='exit'&&/^([1-9]|[1-4]\d|50)$/.test(key))exits[key]=(exits[key]||0)+1;
  if(type==='finish'&&Number(key)>0&&Number(key)<=3600)times.push(Number(key));
  if(type==='cancel'&&/^(rare|price|features|ux|bug|break|other)$/.test(key)){
   reasons[key]=(reasons[key]||0)+1;
   if(read('sentiment'))comments.push(read('sentiment').slice(0,180));
  }
 }
 times.sort((a,b)=>a-b);
 return {tools:Object.fromEntries([...tools].map(([k,v])=>[k,[v.people.size,v.count]])),exits,reasons,comments,median:times.length?Math.round((times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2):null};
}
async function pages(fetchPage){
 const result=[],seen=new Set();
 for(let skip=0;skip<50000;){
  const {items}=await fetchPage(skip);
  if(!Array.isArray(items))throw Error('Missing items');
  if(!items.length)return result;
  for(const item of items){
   if(!item.id||seen.has(item.id))throw Error('Unstable result');
   seen.add(item.id);result.push(item);
  }
  if(items.length<100)return result;
  skip+=items.length;
 }
 throw Error('Report too large');
}
export async function commerce(api,now){
 const since=new Date(now-31*day).toISOString();
 const [orders,answers,views]=await Promise.all([
  pages(skip=>api('/purchase-order/list',{filter:{productIds:products,createdDateFrom:new Date(now-125*day).toISOString(),take:100,skip},fields:'{id,studentId,partnerId,createdDate,status,paidDate,fullyPaid,paidAmount,subscriptionAction,contents{trial,productId},payments{isFail}}'})).catch(()=>null),
  pages(skip=>api('/quiz/answer?'+new URLSearchParams({quizId:'FUH5TpkwwUOQW7sCn92Dtg',beginDate:since,take:'100',skip:String(skip),fields:'{id,contactId,completionDate,widgetId,siteSessionView{partnerId},student{partnerId,studentCourseAccesses{courseId,beginDate,endDate,createdDate}}}'}))).catch(()=>null),
  pages(skip=>api('/analytics/site-session-view',{filter:{widgetId:invite,dateGreaterOrEqualThen:since,take:100,skip},fields:'{id,widgetId,partnerId}'})).catch(()=>null)
 ]);
 const out={views:views?.filter(x=>x.widgetId===invite).length??null};
 const invited=new Map(),granted=new Set();
 for(const a of answers||[]){
  if(!a.contactId||a.widgetId!==invite||!a.completionDate)continue;
  const at=Date.parse(a.completionDate);
  invited.set(a.contactId,Math.min(invited.get(a.contactId)??Infinity,at));
  for(const row of a.student?.studentCourseAccesses||[]){
   const start=Date.parse(row.beginDate);
   if(row.courseId==='MsUmf5w010u7GnQxUhiGHg'&&Math.abs(start-at)<day&&Math.abs(Date.parse(row.endDate)-start-5*day)<day)granted.add(a.contactId);
  }
 }
 if(answers){out.invited=invited.size;out.granted=granted.size}
 if(!orders)return out;
 const students=new Map();
 for(const o of orders){
  if(!o.studentId||!o.contents?.some(x=>products.includes(x.productId)))continue;
  const paid=Date.parse(o.paidDate);
  const success=!!o.fullyPaid&&Number.isFinite(paid)&&Number(o.paidAmount)>0&&!['refund','canceled'].includes(o.status);
  const trial=o.subscriptionAction==='trial'||(!o.subscriptionAction&&o.contents.some(x=>x.trial));
  if(!students.has(o.studentId))students.set(o.studentId,[]);
  students.get(o.studentId).push({paid,success,trial,created:Date.parse(o.createdDate),fail:o.payments?.some(x=>x.isFail)});
 }
 let trials=0,converted=0,failed=0,paidRef=0,pending=0;
 const months=[1,2,3].map(()=>[0,0]);
 for(const [id,rows] of students){
  const payments=rows.filter(o=>o.success).sort((a,b)=>a.paid-b.paid);
  const test=payments.find(o=>o.trial), full=payments.filter(o=>!o.trial);
  if(test&&test.paid>=now-31*day){
    if(test.paid>now-5*day)pending++;
    else{
     trials++;
     if(full.some(o=>o.paid>test.paid))converted++;
     else if(rows.some(o=>o.fail&&o.created>=test.paid&&!o.trial))failed++;
    }
  }
  if(invited.has(id)&&full.some(o=>o.paid>=invited.get(id)))paidRef++;
  if(full.length)months.forEach((v,i)=>{
    const period=(i+1)*31*day;
    if(full[0].paid<=now-period&&full[0].paid>=now-period-31*day){
      v[1]++;if(full.length>=i+2)v[0]++;
    }
  });
 }
 return {...out,trials,converted,failed,pending,months,paidRef:answers?paidRef:null};
}
