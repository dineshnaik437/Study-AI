import type {
  FlashcardDifficulty,
  QuizFormat,
  QuizQuestion,
  QuizQuestionResult,
  SourceType,
  StructuredSummary,
  StudyScheduleDay,
  TopicAccuracy,
} from '../types/study';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface ExtractedMaterialResponse {
  id: string;
  title: string;
  subject: string;
  sourceType: SourceType;
  fileName: string;
  wordCount: number;
  charCount: number;
  readingMinutes: number;
  extractedText: string;
}

export async function extractMaterialFile(
  file: File,
  title?: string,
  subject?: string
): Promise<ExtractedMaterialResponse> {
  const form = new FormData();
  form.append('file', file);
  if (title) form.append('title', title);
  if (subject) form.append('subject', subject);
  return requestJson<ExtractedMaterialResponse>('/api/materials/extract', {
    method: 'POST',
    body: form,
  });
}

export async function extractMaterialText(
  text: string,
  title: string,
  subject: string
): Promise<ExtractedMaterialResponse> {
  return requestJson<ExtractedMaterialResponse>('/api/materials/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, title, subject }),
  });
}

export async function generateSummary(params: {
  title: string;
  subject: string;
  content: string;
}): Promise<StructuredSummary> {
  return requestJson<StructuredSummary>('/api/ai/summary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export async function generateFlashcards(params: {
  title: string;
  subject: string;
  content: string;
  count: number;
}): Promise<{
  flashcards: Array<{
    question: string;
    answer: string;
    topic: string;
    difficulty: FlashcardDifficulty;
  }>;
}> {
  return requestJson('/api/ai/flashcards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export async function generateQuiz(params: {
  title: string;
  subject: string;
  content: string;
  format: QuizFormat;
  count: number;
  focusTopics?: string[];
}): Promise<{ questions: QuizQuestion[] }> {
  return requestJson('/api/ai/quiz/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export async function evaluateQuiz(params: {
  questions: QuizQuestion[];
  userAnswers: Record<string, string>;
}): Promise<{
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  weakTopics: string[];
  topicBreakdown: TopicAccuracy[];
  results: QuizQuestionResult[];
}> {
  return requestJson('/api/ai/quiz/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export async function generateStudyPlan(params: {
  materials: Array<{ title: string; subject: string; topics: string[] }>;
  weakTopics: Array<{ topic: string; accuracy: number }>;
  examDate: string;
  dailyHours: number;
}): Promise<{
  planTitle: string;
  strategySummary: string;
  days: StudyScheduleDay[];
}> {
  return requestJson('/api/ai/schedule', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}
