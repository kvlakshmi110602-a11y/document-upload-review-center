// Zero-dependency Node.js REST API + static demo server.
const http=require("http"); const fs=require("fs"); const path=require("path");
const {CATEGORIES,STATUSES,TRANSITIONS,MAX_SIZE_BYTES,documents,filterDocuments,summarize,addDocument,reviewDocument}=require("../lib/documents");
const PORT=process.env.PORT||3006;
const sendJson=(res,s,b)=>{res.writeHead(s,{"Content-Type":"application/json"});res.end(JSON.stringify(b));};
function readJson(req,res,handler){let body="";req.on("data",c=>{body+=c;if(body.length>10000)req.destroy();});req.on("end",()=>{let d;try{d=JSON.parse(body||"{}");}catch{return sendJson(res,400,{error:"Invalid JSON."});}handler(d);});}
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost");
  if(url.pathname==="/"&&req.method==="GET"){res.writeHead(200,{"Content-Type":"text/html"});return res.end(fs.readFileSync(path.join(__dirname,"..","public","index.html")));}
  if(url.pathname==="/api/health")return sendJson(res,200,{status:"ok",sampleDataOnly:true});
  if(url.pathname==="/api/meta"&&req.method==="GET")return sendJson(res,200,{categories:CATEGORIES,statuses:STATUSES,transitions:TRANSITIONS,maxSizeBytes:MAX_SIZE_BYTES,sampleDataOnly:true});
  if(url.pathname==="/api/documents"&&req.method==="GET"){
    const f={status:url.searchParams.get("status")||undefined,category:url.searchParams.get("category")||undefined,query:url.searchParams.get("q")||undefined};
    return sendJson(res,200,{documents:filterDocuments(documents,f),summary:summarize(documents),sampleDataOnly:true});
  }
  if(url.pathname==="/api/documents"&&req.method==="POST")return readJson(req,res,d=>{const r=addDocument(d);sendJson(res,r.ok?201:422,r);});
  const review=url.pathname.match(/^\/api\/documents\/(DOC-\d+)\/review$/);
  if(review&&req.method==="PATCH")return readJson(req,res,d=>{const r=reviewDocument(review[1],d);sendJson(res,r.ok?200:(r.status||422),r);});
  sendJson(res,404,{error:"Not found."});
});
if(require.main===module)server.listen(PORT,()=>console.log(`Document Upload & Review Center at http://localhost:${PORT}`));
module.exports=server;
