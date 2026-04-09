
export interface AnalysisResult {
  id: string;
  patientName: string;
  date: string;
  originalImage: string;
  diagnosis: 'NORMAL' | 'PNEUMONIA' | 'INVALID';
  confidence: number;
  description: string;
  recommendations: string[];
  findings: string;
  affectedRegions?: { x: number; y: number; radius: number; intensity: number }[];
}

export type HistoryItem = AnalysisResult;
