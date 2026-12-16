import 'dotenv/config';
import express, { Request, Response } from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
});

const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function cleanText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function truncateForFirestore(text: string, maxChars = 115000): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars);
}

function computeStats(text: string) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charCount = text.length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { wordCount: words, charCount, readingMinutes };
}

function safeParseJson<T>(rawText: string | undefined, fallbackErrorMsg: string): T {
  if (!rawText) {
    throw new Error(fallbackErrorMsg);
  }
  const trimmed = rawText.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function handleApiError(res: Response, err: unknown, defaultMsg: string) {
  console.error('[StudyAI API Error]', err);
  const message = err instanceof Error ? err.message : defaultMsg;
  const status =
    message.includes('GEMINI_API_KEY') || message.includes('PERMISSION_DENIED')
      ? 500
      : message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : 400;
  res.status(status).json({ error: message || defaultMsg });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

app.post(
  '/api/materials/extract',
  upload.single('file'),
  async (req: Request, res: Response) => {
    try {
      const uploadedFile = req.file;
      let rawText = '';
      let sourceType: 'PDF' | 'DOCX' | 'TXT' | 'TEXT' = 'TEXT';
      let fileName = 'pasted-notes.txt';
      let title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const subject =
        typeof req.body?.subject === 'string' && req.body.subject.trim()
          ? req.body.subject.trim().slice(0, 120)
          : 'General Studies';

      if (uploadedFile) {
        fileName = uploadedFile.originalname.slice(0, 260);
        const ext = path.extname(uploadedFile.originalname).toLowerCase();
        if (!title) {
          title = path.basename(uploadedFile.originalname, ext).replace(/[-_]+/g, ' ').trim();
        }

        if (ext === '.txt' || ext === '.md') {
          sourceType = 'TXT';
          rawText = uploadedFile.buffer.toString('utf-8');
        } else if (ext === '.docx') {
          sourceType = 'DOCX';
          const result = await mammoth.extractRawText({ buffer: uploadedFile.buffer });
          rawText = result.value || '';
        } else if (ext === '.pdf') {
          sourceType = 'PDF';
          try {
            const pdfData = await extractText(new Uint8Array(uploadedFile.buffer), {
              mergePages: true,
            });
            rawText = typeof pdfData.text === 'string' ? pdfData.text : '';
          } catch {
            rawText = '';
          }

          if (cleanText(rawText).length < 40 && process.env.GEMINI_API_KEY) {
            const ai = getAiClient();
            const interaction = await ai.interactions.create({
              model: MODEL_NAME,
              input: [
                {
                  type: 'document',
                  mime_type: 'application/pdf',
                  data: uploadedFile.buffer.toString('base64'),
                },
                {
                  type: 'text',
                  text: 'Extract and transcribe all readable educational text, headings, formulas, and key bullet points from this PDF document cleanly without adding commentary.',
                },
              ],
              store: false,
            });
            rawText = interaction.output_text || rawText;
          }
        } else {
          return res.status(400).json({
            error: 'Unsupported file format. Please upload a PDF, DOCX, TXT, or Markdown file.',
          });
        }
      } else {
        sourceType = 'TEXT';
        rawText = typeof req.body?.text === 'string' ? req.body.text : '';
        if (!title) {
          title = 'Pasted Study Notes';
        }
      }

      const cleaned = truncateForFirestore(cleanText(rawText));
      if (cleaned.length < 20) {
        return res.status(400).json({
          error: 'Could not extract sufficient readable text (minimum 20 characters required).',
        });
      }

      const stats = computeStats(cleaned);
      const materialId = `mat_${crypto.randomBytes(6).toString('hex')}`;

      res.json({
        id: materialId,
        title: title.slice(0, 200) || 'Untitled Study Material',
        subject,
        sourceType,
        fileName,
        wordCount: stats.wordCount,
        charCount: stats.charCount,
        readingMinutes: stats.readingMinutes,
        extractedText: cleaned,
      });
    } catch (err) {
      handleApiError(res, err, 'Failed to process study material.');
    }
  }
);

app.post('/api/ai/summary', async (req: Request, res: Response) => {
  try {
    const { title, subject, content } = req.body as {
      title?: string;
      subject?: string;
      content?: string;
    };

    if (!content || content.trim().length < 20) {
      return res.status(400).json({ error: 'Study material content is too short to summarize.' });
    }

    const ai = getAiClient();
    const excerpt = content.slice(0, 32000);

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction:
        'You are an academic learning architect. Transform the provided study material into crisp, accurate, exam-ready structured revision notes strictly grounded in the source text.',
      input: `Material Title: ${title || 'Study Material'}\nSubject: ${subject || 'General'}\n\nSource Material:\n${excerpt}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            topicOverview: {
              type: 'string',
              description: 'A clear 2-4 sentence overview synthesizing the material.',
            },
            keyConcepts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  concept: { type: 'string' },
                  explanation: { type: 'string' },
                },
                required: ['concept', 'explanation'],
              },
            },
            definitions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  definition: { type: 'string' },
                },
                required: ['term', 'definition'],
              },
            },
            corePrinciples: {
              type: 'array',
              items: { type: 'string' },
            },
            quickRevisionPoints: {
              type: 'array',
              items: { type: 'string' },
            },
            detectedTopics: {
              type: 'array',
              items: { type: 'string' },
              description: '3 to 8 concise topic labels covered in this material.',
            },
          },
          required: [
            'topicOverview',
            'keyConcepts',
            'definitions',
            'corePrinciples',
            'quickRevisionPoints',
            'detectedTopics',
          ],
        },
      },
    });

    const parsed = safeParseJson<{
      topicOverview: string;
      keyConcepts: Array<{ concept: string; explanation: string }>;
      definitions: Array<{ term: string; definition: string }>;
      corePrinciples: string[];
      quickRevisionPoints: string[];
      detectedTopics: string[];
    }>(interaction.output_text, 'Model returned an empty summary response.');

    res.json({
      ...parsed,
      detectedTopics: (parsed.detectedTopics || []).slice(0, 12),
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleApiError(res, err, 'Failed to generate AI summary.');
  }
});

app.post('/api/ai/flashcards', async (req: Request, res: Response) => {
  try {
    const { title, subject, content, count = 8 } = req.body as {
      title?: string;
      subject?: string;
      content?: string;
      count?: number;
    };

    if (!content || content.trim().length < 20) {
      return res.status(400).json({ error: 'Study material content is required to generate flashcards.' });
    }

    const safeCount = Math.min(20, Math.max(4, Number(count) || 8));
    const ai = getAiClient();
    const excerpt = content.slice(0, 28000);

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction:
        'You are a cognitive science educator specializing in active-recall flashcards. Generate high-yield question-and-answer flashcards spanning Easy, Medium, and Hard difficulty levels with concise topic labels.',
      input: `Generate exactly ${safeCount} flashcards from this study material.\nTitle: ${title || 'Study Material'}\nSubject: ${subject || 'General'}\n\nSource Material:\n${excerpt}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  answer: { type: 'string' },
                  topic: { type: 'string' },
                  difficulty: {
                    type: 'string',
                    enum: ['Easy', 'Medium', 'Hard'],
                  },
                },
                required: ['question', 'answer', 'topic', 'difficulty'],
              },
            },
          },
          required: ['flashcards'],
        },
      },
    });

    const parsed = safeParseJson<{
      flashcards: Array<{
        question: string;
        answer: string;
        topic: string;
        difficulty: 'Easy' | 'Medium' | 'Hard';
      }>;
    }>(interaction.output_text, 'Model returned an empty flashcard set.');

    res.json({
      flashcards: (parsed.flashcards || []).slice(0, safeCount),
    });
  } catch (err) {
    handleApiError(res, err, 'Failed to generate flashcards.');
  }
});

app.post('/api/ai/quiz/generate', async (req: Request, res: Response) => {
  try {
    const {
      title,
      subject,
      content,
      format = 'MCQ',
      count = 6,
      focusTopics = [],
    } = req.body as {
      title?: string;
      subject?: string;
      content?: string;
      format?: 'MCQ' | 'True/False' | 'Short Answer' | 'Mixed';
      count?: number;
      focusTopics?: string[];
    };

    if (!content || content.trim().length < 20) {
      return res.status(400).json({ error: 'Study material content is required to generate a quiz.' });
    }

    const safeCount = Math.min(15, Math.max(3, Number(count) || 6));
    const ai = getAiClient();
    const excerpt = content.slice(0, 28000);
    const focusClause =
      focusTopics.length > 0
        ? `Prioritize testing these focus/weak topics where relevant: ${focusTopics.join(', ')}.`
        : '';

    const formatInstruction =
      format === 'Mixed'
        ? 'Mix MCQ (4 options), True/False (options: ["True", "False"]), and Short Answer (options: []) questions.'
        : format === 'MCQ'
        ? 'All questions must have type "MCQ" with exactly 4 distinct answer options, and correctAnswer must match one option verbatim.'
        : format === 'True/False'
        ? 'All questions must have type "True/False" with options exactly ["True", "False"], and correctAnswer must be "True" or "False".'
        : 'All questions must have type "Short Answer" with options [] and a concise model correctAnswer.';

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: `You are an exam assessment designer. Create accurate, unambiguous questions strictly grounded in the study material. ${formatInstruction} ${focusClause}`,
      input: `Generate exactly ${safeCount} assessment questions.\nTitle: ${title || 'Study Material'}\nSubject: ${subject || 'General'}\n\nSource Material:\n${excerpt}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['MCQ', 'True/False', 'Short Answer'] },
                  topic: { type: 'string' },
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctAnswer: { type: 'string' },
                  explanation: { type: 'string' },
                },
                required: ['type', 'topic', 'question', 'options', 'correctAnswer', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const parsed = safeParseJson<{
      questions: Array<{
        type: 'MCQ' | 'True/False' | 'Short Answer';
        topic: string;
        question: string;
        options: string[];
        correctAnswer: string;
        explanation: string;
      }>;
    }>(interaction.output_text, 'Model returned an empty quiz.');

    const normalized = (parsed.questions || []).slice(0, safeCount).map((q, idx) => ({
      id: `q_${idx + 1}_${crypto.randomBytes(3).toString('hex')}`,
      type: q.type,
      topic: q.topic || subject || 'Core Concepts',
      question: q.question,
      options:
        q.type === 'True/False'
          ? ['True', 'False']
          : q.type === 'Short Answer'
          ? []
          : q.options || [],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    }));

    res.json({ questions: normalized });
  } catch (err) {
    handleApiError(res, err, 'Failed to generate quiz.');
  }
});

app.post('/api/ai/quiz/evaluate', async (req: Request, res: Response) => {
  try {
    const { questions, userAnswers } = req.body as {
      questions: Array<{
        id: string;
        type: 'MCQ' | 'True/False' | 'Short Answer';
        topic: string;
        question: string;
        options: string[];
        correctAnswer: string;
        explanation: string;
      }>;
      userAnswers: Record<string, string>;
    };

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'No quiz questions provided for evaluation.' });
    }

    const shortAnswerItems = questions.filter((q) => q.type === 'Short Answer');
    const shortAnswerGrades = new Map<string, { isCorrect: boolean; score: number; feedback: string }>();

    if (shortAnswerItems.length > 0) {
      const ai = getAiClient();
      const gradingPrompt = shortAnswerItems.map((q) => ({
        questionId: q.id,
        question: q.question,
        expectedAnswer: q.correctAnswer,
        studentAnswer: (userAnswers?.[q.id] || '').trim() || '(No answer submitted)',
      }));

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'You are an objective academic grader. Grade each short answer fairly for conceptual accuracy. Return isCorrect=true when score >= 0.7, score between 0 and 1, and concise constructive feedback.',
        input: JSON.stringify(gradingPrompt),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              grades: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    questionId: { type: 'string' },
                    isCorrect: { type: 'boolean' },
                    score: { type: 'number' },
                    feedback: { type: 'string' },
                  },
                  required: ['questionId', 'isCorrect', 'score', 'feedback'],
                },
              },
            },
            required: ['grades'],
          },
        },
      });

      const parsed = safeParseJson<{
        grades: Array<{
          questionId: string;
          isCorrect: boolean;
          score: number;
          feedback: string;
        }>;
      }>(interaction.output_text, 'Failed to grade short-answer responses.');

      for (const g of parsed.grades || []) {
        shortAnswerGrades.set(g.questionId, {
          isCorrect: Boolean(g.isCorrect),
          score: Math.min(1, Math.max(0, Number(g.score) || 0)),
          feedback: g.feedback,
        });
      }
    }

    const results = questions.map((q) => {
      const userAnswer = (userAnswers?.[q.id] || '').trim();
      if (q.type === 'Short Answer') {
        const grade = shortAnswerGrades.get(q.id) || {
          isCorrect: false,
          score: 0,
          feedback: 'Unable to grade response automatically.',
        };
        return {
          questionId: q.id,
          type: q.type,
          topic: q.topic,
          question: q.question,
          userAnswer: userAnswer || 'No answer provided',
          correctAnswer: q.correctAnswer,
          isCorrect: grade.isCorrect,
          score: grade.score,
          feedback: grade.feedback,
          explanation: q.explanation,
        };
      }

      const isCorrect =
        userAnswer.toLowerCase() === q.correctAnswer.trim().toLowerCase();
      return {
        questionId: q.id,
        type: q.type,
        topic: q.topic,
        question: q.question,
        userAnswer: userAnswer || 'No answer selected',
        correctAnswer: q.correctAnswer,
        isCorrect,
        score: isCorrect ? 1 : 0,
        feedback: isCorrect ? 'Correct answer.' : `Expected: ${q.correctAnswer}`,
        explanation: q.explanation,
      };
    });

    const totalQuestions = results.length;
    const correctCount = results.filter((r) => r.isCorrect).length;
    const totalPoints = results.reduce((acc, r) => acc + r.score, 0);
    const scorePercent = Math.round((totalPoints / totalQuestions) * 100);

    const topicMap = new Map<string, { correct: number; total: number }>();
    for (const r of results) {
      const key = r.topic || 'General';
      const entry = topicMap.get(key) || { correct: 0, total: 0 };
      entry.total += 1;
      if (r.isCorrect) entry.correct += 1;
      topicMap.set(key, entry);
    }

    const topicBreakdown = Array.from(topicMap.entries()).map(([topic, stats]) => ({
      topic,
      correct: stats.correct,
      total: stats.total,
      accuracy: Math.round((stats.correct / stats.total) * 100),
    }));

    const weakTopics = topicBreakdown
      .filter((t) => t.accuracy < 70)
      .map((t) => t.topic);

    res.json({
      totalQuestions,
      correctCount,
      scorePercent,
      weakTopics,
      topicBreakdown,
      results,
    });
  } catch (err) {
    handleApiError(res, err, 'Failed to evaluate quiz answers.');
  }
});

app.post('/api/ai/schedule', async (req: Request, res: Response) => {
  try {
    const {
      materials = [],
      weakTopics = [],
      examDate = '',
      dailyHours = 2,
    } = req.body as {
      materials?: Array<{ title: string; subject: string; topics: string[] }>;
      weakTopics?: Array<{ topic: string; accuracy: number }>;
      examDate?: string;
      dailyHours?: number;
    };

    if (materials.length === 0 && weakTopics.length === 0) {
      return res.status(400).json({
        error: 'Upload at least one study material or add target topics before generating a schedule.',
      });
    }

    const safeHours = Math.min(8, Math.max(0.5, Number(dailyHours) || 2));
    const targetMinutesPerDay = Math.round(safeHours * 60);
    const ai = getAiClient();

    const contextPayload = {
      todayIso: new Date().toISOString().slice(0, 10),
      examDate: examDate || 'No fixed exam date (7-day mastery sprint)',
      dailyTargetMinutes: targetMinutesPerDay,
      materials,
      weakTopics,
    };

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction:
        'You are an adaptive study planner. Build a practical, high-impact 7-day study schedule prioritizing weak topics in Days 1-3, active recall with flashcards and practice quizzes in Days 4-5, and mixed cumulative review in Days 6-7. Keep daily task minutes balanced near dailyTargetMinutes.',
      input: JSON.stringify(contextPayload),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            planTitle: { type: 'string' },
            strategySummary: { type: 'string' },
            days: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  dayNumber: { type: 'integer' },
                  dayLabel: { type: 'string' },
                  focusTheme: { type: 'string' },
                  totalMinutes: { type: 'integer' },
                  tasks: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        topic: { type: 'string' },
                        activityType: {
                          type: 'string',
                          enum: ['Review', 'Flashcards', 'Practice Quiz', 'Deep Dive'],
                        },
                        title: { type: 'string' },
                        description: { type: 'string' },
                        durationMinutes: { type: 'integer' },
                        priority: { type: 'string', enum: ['High', 'Medium', 'Normal'] },
                      },
                      required: [
                        'topic',
                        'activityType',
                        'title',
                        'description',
                        'durationMinutes',
                        'priority',
                      ],
                    },
                  },
                },
                required: ['dayNumber', 'dayLabel', 'focusTheme', 'totalMinutes', 'tasks'],
              },
            },
          },
          required: ['planTitle', 'strategySummary', 'days'],
        },
      },
    });

    const parsed = safeParseJson<{
      planTitle: string;
      strategySummary: string;
      days: Array<{
        dayNumber: number;
        dayLabel: string;
        focusTheme: string;
        totalMinutes: number;
        tasks: Array<{
          topic: string;
          activityType: 'Review' | 'Flashcards' | 'Practice Quiz' | 'Deep Dive';
          title: string;
          description: string;
          durationMinutes: number;
          priority: 'High' | 'Medium' | 'Normal';
        }>;
      }>;
    }>(interaction.output_text, 'Model returned an empty study plan.');

    const normalizedDays = (parsed.days || []).slice(0, 7).map((day, dIdx) => ({
      ...day,
      dayNumber: day.dayNumber || dIdx + 1,
      tasks: (day.tasks || []).map((task, tIdx) => ({
        ...task,
        id: `d${dIdx + 1}_t${tIdx + 1}_${crypto.randomBytes(2).toString('hex')}`,
      })),
    }));

    res.json({
      planTitle: parsed.planTitle,
      strategySummary: parsed.strategySummary,
      days: normalizedDays,
    });
  } catch (err) {
    handleApiError(res, err, 'Failed to generate adaptive study schedule.');
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`StudyAI server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
