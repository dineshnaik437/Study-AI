import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Upload,
  XCircle,
} from 'lucide-react';
import { evaluateQuiz, generateQuiz } from '../services/api';
import type {
  NavSection,
  QuizAttempt,
  QuizFormat,
  QuizQuestion,
  StudyMaterial,
} from '../types/study';

interface QuizzesViewProps {
  materials: StudyMaterial[];
  quizAttempts: QuizAttempt[];
  selectedMaterialId: string;
  initialFocusTopic: string;
  onClearFocusTopic: () => void;
  onSelectMaterial: (id: string) => void;
  onSaveAttempt: (attempt: Omit<QuizAttempt, 'id' | 'ownerId' | 'createdAt'>) => Promise<QuizAttempt>;
  onNavigate: (section: NavSection) => void;
}

export function QuizzesView({
  materials,
  quizAttempts,
  selectedMaterialId,
  initialFocusTopic,
  onClearFocusTopic,
  onSelectMaterial,
  onSaveAttempt,
  onNavigate,
}: QuizzesViewProps) {
  const [format, setFormat] = useState<QuizFormat>('MCQ');
  const [questionCount, setQuestionCount] = useState(5);
  const [focusTopic, setFocusTopic] = useState(initialFocusTopic);
  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>([]);
  const [activeFormat, setActiveFormat] = useState<QuizFormat>('MCQ');
  const [activeMaterialSnap, setActiveMaterialSnap] = useState<StudyMaterial | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [latestResult, setLatestResult] = useState<QuizAttempt | null>(null);
  const [historyInspect, setHistoryInspect] = useState<QuizAttempt | null>(null);

  useEffect(() => {
    if (initialFocusTopic) {
      setFocusTopic(initialFocusTopic);
    }
  }, [initialFocusTopic]);

  const activeMaterial =
    materials.find((m) => m.id === selectedMaterialId) || materials[0] || null;

  const handleGenerateQuiz = async () => {
    if (!activeMaterial) return;
    setError(null);
    setGenerating(true);
    setLatestResult(null);
    setHistoryInspect(null);
    try {
      const res = await generateQuiz({
        title: activeMaterial.title,
        subject: activeMaterial.subject,
        content: activeMaterial.extractedText,
        format,
        count: questionCount,
        focusTopics: focusTopic.trim() ? [focusTopic.trim()] : [],
      });
      setActiveQuestions(res.questions);
      setActiveFormat(format);
      setActiveMaterialSnap(activeMaterial);
      setUserAnswers({});
      onClearFocusTopic();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMaterialSnap || activeQuestions.length === 0) return;
    setError(null);
    setEvaluating(true);
    try {
      const evaluation = await evaluateQuiz({
        questions: activeQuestions,
        userAnswers,
      });

      const saved = await onSaveAttempt({
        materialId: activeMaterialSnap.id,
        materialTitle: activeMaterialSnap.title,
        format: activeFormat,
        ...evaluation,
      });

      setLatestResult(saved);
      setActiveQuestions([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate quiz.');
    } finally {
      setEvaluating(false);
    }
  };

  if (!activeMaterial) {
    return (
      <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-10 text-center space-y-4">
        <CheckCircle2 className="w-8 h-8 text-slate-400 mx-auto" />
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            No study materials available
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Upload a document or paste notes first to generate automated assessments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('materials')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
        >
          <Upload className="w-4 h-4" />
          Go to Materials
        </button>
      </div>
    );
  }

  const displayedAttempt = latestResult || historyInspect;

  return (
    <div className="space-y-6">
      {/* Quiz Configurator */}
      <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400" htmlFor="quiz-mat">
                Study Material
              </label>
              <select
                id="quiz-mat"
                value={activeMaterial.id}
                onChange={(e) => onSelectMaterial(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500 truncate"
              >
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400" htmlFor="quiz-format">
                Question Format
              </label>
              <select
                id="quiz-format"
                value={format}
                onChange={(e) => setFormat(e.target.value as QuizFormat)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="MCQ">Multiple Choice (MCQ)</option>
                <option value="True/False">True / False</option>
                <option value="Short Answer">Short Answer</option>
                <option value="Mixed">Mixed Formats</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400" htmlFor="quiz-count">
                Questions
              </label>
              <select
                id="quiz-count"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value={3}>3 Questions</option>
                <option value={5}>5 Questions</option>
                <option value={8}>8 Questions</option>
                <option value={10}>10 Questions</option>
                <option value={12}>12 Questions</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400" htmlFor="quiz-focus">
                Focus Topic (Optional)
              </label>
              <input
                id="quiz-focus"
                type="text"
                value={focusTopic}
                onChange={(e) => setFocusTopic(e.target.value)}
                placeholder="e.g. Banker's Algorithm"
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateQuiz}
            disabled={generating || evaluating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating Quiz...
              </>
            ) : (
              'Generate Quiz'
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Active Quiz Runner */}
      {activeQuestions.length > 0 && (
        <form onSubmit={handleSubmitQuiz} className="space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>
              Assessment: {activeMaterialSnap?.title} · {activeFormat}
            </span>
            <span className="font-mono-tabular">
              {Object.keys(userAnswers).filter((k) => userAnswers[k]?.trim()).length}/
              {activeQuestions.length} answered
            </span>
          </div>

          {activeQuestions.map((q, idx) => (
            <div
              key={q.id}
              className="bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-mono-tabular">
                  Question {idx + 1} of {activeQuestions.length}
                </span>
                <span>
                  {q.topic} · {q.type}
                </span>
              </div>

              <p className="text-base font-medium text-slate-100 leading-relaxed">{q.question}</p>

              {q.type === 'Short Answer' ? (
                <textarea
                  rows={3}
                  value={userAnswers[q.id] || ''}
                  onChange={(e) =>
                    setUserAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Write a concise explanation in your own words..."
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-900 border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt) => {
                    const selected = userAnswers[q.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setUserAnswers((prev) => ({ ...prev, [q.id]: opt }))
                        }
                        className={`text-left px-4 py-3 rounded-lg border text-sm transition-colors ${
                          selected
                            ? 'bg-blue-600/20 border-blue-500 text-slate-50'
                            : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setActiveQuestions([])}
              className="px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-slate-100 bg-slate-800/80 rounded-lg"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={evaluating}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors"
            >
              {evaluating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Evaluating Answers...
                </>
              ) : (
                'Submit Assessment'
              )}
            </button>
          </div>
        </form>
      )}

      {/* Evaluation Breakdown View */}
      {activeQuestions.length === 0 && displayedAttempt && (
        <section className="space-y-5">
          <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Assessment Results</span>
                <span aria-hidden="true">·</span>
                <span>{displayedAttempt.materialTitle}</span>
                <span aria-hidden="true">·</span>
                <span>{displayedAttempt.format}</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono-tabular text-3xl font-bold text-slate-50">
                  {displayedAttempt.scorePercent}%
                </span>
                <span className="text-sm text-slate-300 font-mono-tabular">
                  {displayedAttempt.correctCount}/{displayedAttempt.totalQuestions} correct
                </span>
              </div>
              {displayedAttempt.weakTopics.length > 0 && (
                <p className="text-xs text-amber-300 flex items-center gap-1.5 pt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Weak topics detected: {displayedAttempt.weakTopics.join(', ')}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleGenerateQuiz}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retake New Quiz
              </button>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                Update 7-Day Plan
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {displayedAttempt.results.map((r, idx) => (
              <div
                key={r.questionId}
                className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-400 font-mono-tabular">
                    Q{idx + 1} · {r.topic} · {r.type}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      r.isCorrect ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {r.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Correct
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4" />
                        Incorrect
                      </>
                    )}
                  </span>
                </div>

                <p className="text-sm font-medium text-slate-100">{r.question}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                  <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 space-y-1">
                    <span className="text-slate-400">Your Answer</span>
                    <p className="text-slate-100">{r.userAnswer}</p>
                  </div>
                  <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 space-y-1">
                    <span className="text-slate-400">Expected Answer</span>
                    <p className="text-emerald-300">{r.correctAnswer}</p>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed pt-1">
                  <span className="text-slate-400 font-medium">Explanation: </span>
                  {r.explanation}
                  {r.feedback && r.type === 'Short Answer' ? ` (${r.feedback})` : ''}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Past Attempts Table */}
      {activeQuestions.length === 0 && quizAttempts.length > 0 && (
        <section className="bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Assessment History
          </h3>
          <div className="overflow-x-auto border-t border-slate-800/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Material</th>
                  <th className="py-2.5 px-3 font-medium">Format</th>
                  <th className="py-2.5 px-3 font-medium">Weak Topics</th>
                  <th className="py-2.5 px-3 font-medium text-right">Score</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {quizAttempts.map((attempt) => (
                  <tr key={attempt.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 pr-4 font-medium text-slate-100 max-w-[240px] truncate">
                      {attempt.materialTitle}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-400 whitespace-nowrap">
                      {attempt.format} · {attempt.totalQuestions}q
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-300 max-w-[220px] truncate">
                      {attempt.weakTopics.length > 0 ? attempt.weakTopics.join(', ') : 'None'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular whitespace-nowrap">
                      <span
                        className={
                          attempt.scorePercent >= 75
                            ? 'text-emerald-400'
                            : attempt.scorePercent >= 50
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }
                      >
                        {attempt.scorePercent}%
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setLatestResult(null);
                          setHistoryInspect(attempt);
                        }}
                        className="text-xs font-medium text-blue-400 hover:text-blue-300"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
