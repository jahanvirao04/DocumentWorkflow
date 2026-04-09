export type DocumentRecord = {
  id: number;
  filename: string;
  file_type: string;
  file_size: number;
  status: string;
  progress: number;
  title: string | null;
  category: string | null;
  summary: string | null;
  extracted_keywords: string | null;
  extracted_output: string | null;
  reviewed_output: string | null;
  finalized_output: string | null;
  error_message: string | null;
  celery_task_id: string | null;
  created_at: string;
  updated_at: string;
};

export type DocumentEvent = {
  id: number;
  event_type: string;
  message: string;
  progress: number;
  created_at: string;
};

export type DocumentDetail = DocumentRecord & {
  events: DocumentEvent[];
};
