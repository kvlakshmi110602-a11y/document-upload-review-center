const test=require("node:test"); const assert=require("node:assert/strict");
const {documents,validateUpload,addDocument,canTransition,reviewDocument,filterDocuments,summarize,formatSize}=require("../lib/documents");
const valid={fileName:"sample-proof.pdf",category:"Proof of Address",policyRef:"POL-SAMPLE-101",sizeBytes:123456,uploadedBy:"Sample Customer Z"};
test("accepts a valid sample upload",()=>{assert.equal(validateUpload(valid).ok,true);});
test("rejects disallowed file types",()=>{const r=validateUpload({...valid,fileName:"notes.docx"});assert.equal(r.ok,false);assert.match(r.errors.fileName,/PDF, PNG, or JPG/);});
test("rejects oversize and zero-size files",()=>{assert.ok(validateUpload({...valid,sizeBytes:11*1024*1024}).errors.sizeBytes);assert.ok(validateUpload({...valid,sizeBytes:0}).errors.sizeBytes);});
test("rejects non-sample policy references and bad categories",()=>{const r=validateUpload({...valid,policyRef:"REAL-123",category:"Secret"});assert.ok(r.errors.policyRef);assert.ok(r.errors.category);});
test("addDocument creates an Uploaded record with history and does not mutate on invalid input",()=>{
  const before=documents.length;
  assert.equal(addDocument({...valid,fileName:"x.exe"}).ok,false); assert.equal(documents.length,before);
  const r=addDocument(valid,"2026-12-18"); assert.equal(r.ok,true); assert.equal(r.document.status,"Uploaded");
  assert.equal(r.document.history.length,1); assert.match(r.document.id,/^DOC-\d+$/);
});
test("state machine allows the review path and blocks illegal jumps",()=>{
  assert.equal(canTransition("Uploaded","In Review"),true);
  assert.equal(canTransition("In Review","Approved"),true);
  assert.equal(canTransition("Uploaded","Approved"),false);
  assert.equal(canTransition("Approved","In Review"),false);
  assert.equal(canTransition("Needs Info","Uploaded"),true);
});
test("review requires a note for Needs Info / Rejected",()=>{
  const doc=documents.find(d=>d.status==="In Review");
  const r=reviewDocument(doc.id,{status:"Needs Info",note:""}, "2026-12-18");
  assert.equal(r.ok,false); assert.ok(r.errors.note);
});
test("review updates status, note, and history; unknown id is 404",()=>{
  const added=addDocument({...valid,fileName:"review-me.pdf"},"2026-12-18").document;
  const r=reviewDocument(added.id,{status:"In Review",note:"Assigned to reviewer"},"2026-12-18");
  assert.equal(r.ok,true); assert.equal(r.document.status,"In Review"); assert.equal(r.document.history.length,2);
  assert.equal(reviewDocument("DOC-9999",{status:"In Review"}).status,404);
});
test("filtering by status, category, and search",()=>{
  assert.ok(filterDocuments(documents,{status:"Approved"}).every(d=>d.status==="Approved"));
  assert.ok(filterDocuments(documents,{category:"Claim Evidence"}).every(d=>d.category==="Claim Evidence"));
  assert.ok(filterDocuments(documents,{query:"POL-SAMPLE-101"}).length>=2);
});
test("summary counts statuses, queue, and approved rate safely",()=>{
  const s=summarize(documents); assert.equal(s.total,documents.length);
  assert.equal(s.queue,s.byStatus["Uploaded"]+s.byStatus["In Review"]);
  assert.deepEqual(summarize([]),{total:0,byStatus:{Uploaded:0,"In Review":0,Approved:0,"Needs Info":0,Rejected:0},queue:0,needsAttention:0,approvedRate:0});
});
test("formatSize renders human-readable sizes",()=>{assert.equal(formatSize(512),"512 B");assert.equal(formatSize(2048),"2.0 KB");assert.equal(formatSize(2*1024*1024),"2.00 MB");});
