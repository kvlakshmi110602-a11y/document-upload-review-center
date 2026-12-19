import { useEffect, useState } from "react";
import type { SampleDocument, Summary } from "../types";

// Accessible document upload + review queue. Metadata-only sample uploads:
// the browser reads the chosen file's name/size; no file content is sent or stored.
export default function DocumentCenter() {
  const [docs, setDocs] = useState<SampleDocument[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ fileName: "", sizeBytes: 0, category: "Proof of Address", policyRef: "POL-SAMPLE-101", uploadedBy: "Sample Customer A" });

  async function load() {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (query) params.set("q", query);
    const res = await fetch(`/api/documents?${params}`);
    const data = await res.json();
    setDocs(data.documents); setSummary(data.summary);
  }
  useEffect(() => { load(); }, [status]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/documents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const data = await res.json();
    if (!res.ok) { setErrors(data.errors || {}); return; }
    setErrors({}); load();
  }

  async function review(id: string, next: string) {
    const note = ["Needs Info", "Rejected"].includes(next) ? window.prompt(`Reviewer note for ${next} (required):`) || "" : "";
    const res = await fetch(`/api/documents/${id}/review`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next, note }) });
    const data = await res.json();
    if (!res.ok) { setErrors(data.errors || {}); return; }
    load();
  }

  return (
    <main>
      <h1>Document Upload &amp; Review Center</h1>
      <p>Sample data only — uploads record file metadata, never real documents.</p>
      {summary && <p aria-live="polite">{summary.total} documents · {summary.queue} in queue · {summary.needsAttention} need info · {summary.approvedRate}% approved</p>}
      {Object.keys(errors).length > 0 && (
        <div role="alert" tabIndex={-1}><h2>Please fix:</h2><ul>{Object.values(errors).map(m => <li key={m}>{m}</li>)}</ul></div>
      )}
      <form onSubmit={upload}>
        <label>Choose a sample file (PDF, PNG, or JPG, max 10 MB)
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => { const f = e.target.files?.[0]; if (f) setForm({ ...form, fileName: f.name, sizeBytes: f.size }); }} />
        </label>
        <label>Category
          <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
            {["Proof of Identity", "Proof of Address", "Policy Form", "Claim Evidence", "Beneficiary Form", "Other"].map(c => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Sample policy reference
          <input value={form.policyRef} onChange={e => setForm({ ...form, policyRef: e.target.value })} />
        </label>
        <label>Uploaded by (sample name)
          <input value={form.uploadedBy} onChange={e => setForm({ ...form, uploadedBy: e.target.value })} />
        </label>
        <button type="submit">Upload document</button>
      </form>
      <label>Status filter
        <select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {["Uploaded", "In Review", "Approved", "Needs Info", "Rejected"].map(s => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label>Search <input value={query} onChange={e => setQuery(e.target.value)} /></label>
      <button onClick={load}>Search</button>
      <table>
        <caption>Review queue — status is shown in text, never by color alone</caption>
        <thead><tr><th>ID</th><th>File</th><th>Category</th><th>Policy</th><th>Status</th><th>Reviewer actions</th></tr></thead>
        <tbody>
          {docs.map(d => (
            <tr key={d.id}>
              <td>{d.id}</td><td>{d.fileName}</td><td>{d.category}</td><td>{d.policyRef}</td>
              <td>{d.status}{d.reviewerNote ? ` — ${d.reviewerNote}` : ""}</td>
              <td>
                {d.status === "Uploaded" && <button onClick={() => review(d.id, "In Review")}>Start review</button>}
                {d.status === "In Review" && <>
                  <button onClick={() => review(d.id, "Approved")}>Approve</button>
                  <button onClick={() => review(d.id, "Needs Info")}>Needs info</button>
                  <button onClick={() => review(d.id, "Rejected")}>Reject</button>
                </>}
                {d.status === "Needs Info" && <button onClick={() => review(d.id, "Uploaded")}>Mark re-uploaded</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
