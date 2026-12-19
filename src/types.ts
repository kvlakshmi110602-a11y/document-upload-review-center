export type DocStatus = "Uploaded" | "In Review" | "Approved" | "Needs Info" | "Rejected";
export interface HistoryEntry { status: DocStatus; at: string; note: string; }
export interface SampleDocument {
  id: string; fileName: string; category: string; policyRef: string;
  sizeBytes: number; status: DocStatus; uploadedBy: string; uploadedAt: string;
  reviewerNote: string; history: HistoryEntry[];
}
export interface Summary { total: number; byStatus: Record<DocStatus, number>; queue: number; needsAttention: number; approvedRate: number; }
