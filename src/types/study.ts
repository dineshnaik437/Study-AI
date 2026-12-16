export type SourceType = 'PDF' | 'DOCX' | 'TXT' | 'TEXT';

export interface StructuredSummary {
  topicOverview: string;
  keyConcepts: Array<{
    concept: string;
    explanation: string;
  }>;
  definitions: Array<{
    term: string;
    definition: string;
  }>;
  corePrinciples: string[];
  quickRevisionPoints: string[];
  detectedTopics: string[];
  generatedAt: string;
}

export interface StudyMaterial {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  sourceType: SourceType;
  fileName: string;
  wordCount: number;
  charCount: number;
  readingMinutes: number;
  extractedText: string;
  detectedTopics: string[];
  summary: StructuredSummary | null;
  createdAt: string;
  updatedAt: string;
}

export type FlashcardDifficulty = 'Easy' | 'Medium' | 'Hard';
export type MasteryStatus = 'new' | 'learning' | 'mastered';

export interface FlashcardItem {
  id: string;
  ownerId: string;
  materialId: string;
  materialTitle: string;
  question: string;
  answer: string;
  topic: string;
  difficulty: FlashcardDifficulty;
  masteryStatus: MasteryStatus;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export type QuizFormat = 'MCQ' | 'True/False' | 'Short Answer' | 'Mixed';
export type QuestionType = 'MCQ' | 'True/False' | 'Short Answer';

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  topic: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface QuizQuestionResult {
  questionId: string;
  type: QuestionType;
  topic: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  score: number;
  feedback: string;
  explanation: string;
}

export interface TopicAccuracy {
  topic: string;
  correct: number;
  total: number;
  accuracy: number;
}

export interface QuizAttempt {
  id: string;
  ownerId: string;
  materialId: string;
  materialTitle: string;
  format: QuizFormat;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  weakTopics: string[];
  topicBreakdown: TopicAccuracy[];
  results: QuizQuestionResult[];
  createdAt: string;
}

export type StudyActivityType = 'Review' | 'Flashcards' | 'Practice Quiz' | 'Deep Dive';
export type StudyTaskPriority = 'High' | 'Medium' | 'Normal';

export interface StudyScheduleTask {
  id: string;
  topic: string;
  activityType: StudyActivityType;
  title: string;
  description: string;
  durationMinutes: number;
  priority: StudyTaskPriority;
}

export interface StudyScheduleDay {
  dayNumber: number;
  dayLabel: string;
  focusTheme: string;
  totalMinutes: number;
  tasks: StudyScheduleTask[];
}

export interface StudyPlan {
  id: string;
  ownerId: string;
  planTitle: string;
  strategySummary: string;
  examDate: string;
  dailyHours: number;
  weakTopicsTargeted: string[];
  days: StudyScheduleDay[];
  completedTaskIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type NavSection =
  | 'dashboard'
  | 'materials'
  | 'summaries'
  | 'flashcards'
  | 'quizzes'
  | 'schedule';
