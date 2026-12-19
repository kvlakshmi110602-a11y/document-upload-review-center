// Shared document-review logic: validation, status state machine, filtering, summary.
// Fictional sample data only. No real files are stored; uploads are metadata records.
const CATEGORIES = ["Proof of Identity","Proof of Address","Policy Form","Claim Evidence","Beneficiary Form","Other"];
const STATUSES = ["Uploaded","In Review","Approved","Needs Info","Rejected"];
const ALLOWED_TYPES = { pdf:"application/pdf", png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg" };
const MAX_SIZE_BYTES = 10 * 1024 * 1024;
// Legal next statuses. Approved/Rejected are terminal; Needs Info can be re-uploaded to Uploaded.
const TRANSITIONS = {
  "Uploaded": ["In Review","Rejected"],
  "In Review": ["Approved","Needs Info","Rejected"],
  "Needs Info": ["Uploaded","In Review"],
  "Approved": [],
  "Rejected": []
};
let nextId = 1007;
const documents = [
  {id:"DOC-1001",fileName:"sample-id-card.pdf",category:"Proof of Identity",policyRef:"POL-SAMPLE-101",sizeBytes:482000,status:"Approved",uploadedBy:"Sample Customer A",uploadedAt:"2026-12-10",reviewerNote:"Readable and current.",history:[{status:"Uploaded",at:"2026-12-10",note:"Received"},{status:"In Review",at:"2026-12-11",note:"Assigned"},{status:"Approved",at:"2026-12-11",note:"Readable and current."}]},
  {id:"DOC-1002",fileName:"utility-bill-sample.png",category:"Proof of Address",policyRef:"POL-SAMPLE-101",sizeBytes:913000,status:"In Review",uploadedBy:"Sample Customer A",uploadedAt:"2026-12-15",reviewerNote:"",history:[{status:"Uploaded",at:"2026-12-15",note:"Received"},{status:"In Review",at:"2026-12-16",note:"Assigned"}]},
  {id:"DOC-1003",fileName:"claim-photo-sample.jpg",category:"Claim Evidence",policyRef:"POL-SAMPLE-204",sizeBytes:2048000,status:"Uploaded",uploadedBy:"Sample Customer B",uploadedAt:"2026-12-17",reviewerNote:"",history:[{status:"Uploaded",at:"2026-12-17",note:"Received"}]},
  {id:"DOC-1004",fileName:"beneficiary-form-sample.pdf",category:"Beneficiary Form",policyRef:"POL-SAMPLE-318",sizeBytes:356000,status:"Needs Info",uploadedBy:"Sample Customer C",uploadedAt:"2026-12-12",reviewerNote:"Signature page is missing.",history:[{status:"Uploaded",at:"2026-12-12",note:"Received"},{status:"In Review",at:"2026-12-13",note:"Assigned"},{status:"Needs Info",at:"2026-12-13",note:"Signature page is missing."}]},
  {id:"DOC-1005",fileName:"policy-form-sample.pdf",category:"Policy Form",policyRef:"POL-SAMPLE-204",sizeBytes:729000,status:"In Review",uploadedBy:"Sample Customer B",uploadedAt:"2026-12-16",reviewerNote:"",history:[{status:"Uploaded",at:"2026-12-16",note:"Received"},{status:"In Review",at:"2026-12-17",note:"Assigned"}]},
  {id:"DOC-1006",fileName:"blurry-scan-sample.png",category:"Proof of Identity",policyRef:"POL-SAMPLE-422",sizeBytes:611000,status:"Rejected",uploadedBy:"Sample Customer D",uploadedAt:"2026-12-09",reviewerNote:"Image is unreadable; please re-upload a clear copy.",history:[{status:"Uploaded",at:"2026-12-09",note:"Received"},{status:"In Review",at:"2026-12-10",note:"Assigned"},{status:"Rejected",at:"2026-12-10",note:"Image is unreadable; please re-upload a clear copy."}]}
];
function extOf(name){ const m=String(name||"").toLowerCase().match(/\.([a-z0-9]+)$/); return m?m[1]:""; }
function validateUpload(input={}){
  const errors={};
  const fileName=String(input.fileName||"").trim();
  if(!fileName) errors.fileName="Choose a file to upload.";
  else if(fileName.length>120) errors.fileName="File name must be 120 characters or fewer.";
  else if(!ALLOWED_TYPES[extOf(fileName)]) errors.fileName="Only PDF, PNG, or JPG files are accepted.";
  if(!CATEGORIES.includes(input.category)) errors.category="Choose a document category.";
  const policyRef=String(input.policyRef||"").trim().toUpperCase();
  if(!/^POL-SAMPLE-\d{3}$/.test(policyRef)) errors.policyRef="Use a sample policy reference like POL-SAMPLE-101.";
  const sizeBytes=Number(input.sizeBytes);
  if(!Number.isFinite(sizeBytes)||sizeBytes<=0) errors.sizeBytes="File size must be greater than zero.";
  else if(sizeBytes>MAX_SIZE_BYTES) errors.sizeBytes="File must be 10 MB or smaller.";
  const uploadedBy=String(input.uploadedBy||"").trim();
  if(uploadedBy.length<2||uploadedBy.length>60) errors.uploadedBy="Enter the sample uploader name (2-60 characters).";
  return {ok:Object.keys(errors).length===0,errors,value:{fileName,category:input.category,policyRef,sizeBytes:Math.round(sizeBytes),uploadedBy}};
}
function addDocument(input, today){
  const v=validateUpload(input);
  if(!v.ok) return {ok:false,errors:v.errors};
  const at=today||new Date().toISOString().slice(0,10);
  const doc={id:`DOC-${nextId++}`,...v.value,status:"Uploaded",uploadedAt:at,reviewerNote:"",history:[{status:"Uploaded",at,note:"Received"}]};
  documents.unshift(doc);
  return {ok:true,document:doc};
}
function canTransition(from,to){ return (TRANSITIONS[from]||[]).includes(to); }
function reviewDocument(id, input={}, today){
  const doc=documents.find(d=>d.id===id);
  if(!doc) return {ok:false,status:404,errors:{id:"Document not found."}};
  const to=input.status; const note=String(input.note||"").trim();
  const errors={};
  if(!STATUSES.includes(to)) errors.status="Choose a valid review status.";
  else if(!canTransition(doc.status,to)) errors.status=`Cannot move from ${doc.status} to ${to}. Allowed: ${(TRANSITIONS[doc.status]||[]).join(", ")||"none (final)"}.`;
  if(["Needs Info","Rejected"].includes(to)&&note.length<5) errors.note="Explain what is needed or why it was rejected (at least 5 characters).";
  if(note.length>300) errors.note="Reviewer note must be 300 characters or fewer.";
  if(Object.keys(errors).length) return {ok:false,status:422,errors};
  const at=today||new Date().toISOString().slice(0,10);
  doc.status=to; doc.reviewerNote=note;
  doc.history.push({status:to,at,note:note||"Status updated"});
  return {ok:true,document:doc};
}
function filterDocuments(list=documents, f={}){
  const q=String(f.query||"").trim().toLowerCase();
  return list.filter(d=>
    (!f.status||d.status===f.status)&&
    (!f.category||d.category===f.category)&&
    (!q||[d.id,d.fileName,d.policyRef,d.uploadedBy].join(" ").toLowerCase().includes(q))
  ).slice().sort((a,b)=>b.uploadedAt.localeCompare(a.uploadedAt)||b.id.localeCompare(a.id));
}
function summarize(list=documents){
  const byStatus={}; STATUSES.forEach(s=>byStatus[s]=0);
  list.forEach(d=>{ if(byStatus[d.status]!==undefined) byStatus[d.status]++; });
  const queue=byStatus["Uploaded"]+byStatus["In Review"];
  return {total:list.length,byStatus,queue,needsAttention:byStatus["Needs Info"],approvedRate:list.length?Math.round(byStatus["Approved"]/list.length*100):0};
}
function formatSize(bytes){
  if(bytes<1024) return `${bytes} B`;
  if(bytes<1024*1024) return `${(bytes/1024).toFixed(1)} KB`;
  return `${(bytes/(1024*1024)).toFixed(2)} MB`;
}
module.exports={CATEGORIES,STATUSES,ALLOWED_TYPES,MAX_SIZE_BYTES,TRANSITIONS,documents,validateUpload,addDocument,canTransition,reviewDocument,filterDocuments,summarize,formatSize};
