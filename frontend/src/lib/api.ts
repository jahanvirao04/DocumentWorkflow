import { DocumentDetail, DocumentEvent, DocumentRecord } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || "Request failed");
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export async function uploadDocument(file: File): Promise<DocumentDetail> {
  const formData = new FormData();
  formData.append("file", file);

  return request<DocumentDetail>("/api/documents/upload", {
    method: "POST",
    body: formData,
  });
}

export async function listDocuments(params: {
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
}): Promise<DocumentRecord[]> {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.set("search", params.search);
  if (params.status && params.status !== "all") searchParams.set("status", params.status);
  if (params.sortBy) searchParams.set("sort_by", params.sortBy);
  if (params.sortOrder) searchParams.set("sort_order", params.sortOrder);

  const query = searchParams.toString();
  const data = await request<{ items: DocumentRecord[] }>(
    `/api/documents${query ? `?${query}` : ""}`,
  );
  return data.items;
}

export async function getDocument(documentId: string): Promise<DocumentDetail> {
  return request<DocumentDetail>(`/api/documents/${documentId}`);
}

export async function getDocumentEvents(documentId: string): Promise<DocumentEvent[]> {
  const data = await request<{ items: DocumentEvent[] }>(`/api/documents/${documentId}/events`);
  return data.items;
}

export async function retryDocument(documentId: string): Promise<DocumentDetail> {
  return request<DocumentDetail>(`/api/documents/${documentId}/retry`, {
    method: "POST",
  });
}

export async function saveReview(documentId: string, reviewedOutput: string): Promise<DocumentDetail> {
  return request<DocumentDetail>(`/api/documents/${documentId}/review`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ reviewed_output: reviewedOutput }),
  });
}

export async function finalizeDocument(
  documentId: string,
  reviewedOutput: string,
): Promise<DocumentDetail> {
  return request<DocumentDetail>(`/api/documents/${documentId}/finalize`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ reviewed_output: reviewedOutput }),
  });
}

export async function deleteDocument(documentId: string): Promise<void> {
  await request<void>(`/api/documents/${documentId}`, {
    method: "DELETE",
  });
}

export function exportDocumentUrl(documentId: string): string {
  return `${API_BASE_URL}/api/documents/${documentId}/export`;
}
