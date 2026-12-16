import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Layers,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  FlashcardItem,
  NavSection,
  QuizAttempt,
  StudyMaterial,
  StudyPlan,
  TopicAccuracy,
} from '../types/study';
import { ScoreTrendChart, TopicAccuracyChart } from './AnalyticsCharts';

interface DashboardViewProps {
  materials: StudyMaterial[];
  flashcards: FlashcardItem[];
  quizAttempts: QuizAttempt[];
  studyPlans: StudyPlan[];
  onNavigate: (section: NavSection) => void;
  onStartTopicQuiz: (materialId: string, topic: string) => void;
  onLoadSample: () => void;
}

export function DashboardView({
  materials,
  flashcards,
  quizAttempts,
  studyPlans,
  onNavigate,
  onStartTopicQuiz,
  onLoadSample,
}: DashboardViewProps) {
  const stats = useMemo(() => {
    const masteredCount = flashcards.filter((c) => c.masteryStatus === 'mastered').length;
    const avgScore =
      quizAttempts.length > 0
        ? Math.round(
            quizAttempts.reduce((sum, a) => sum + a.scorePercent, 0) / quizAttempts.length
          )
        : 0;

    const topicTotals = new Map<string, { correct: number; total: number; materialId: string }>();
    for (const attempt of quizAttempts) {
      for (const tb of attempt.topicBreakdown) {
        const prev = topicTotals.get(tb.topic) || {
          correct: 0,
          total: 0,
          materialId: attempt.materialId,
        };
        prev.correct += tb.correct;
        prev.total += tb.total;
        topicTotals.set(tb.topic, prev);
      }
    }

    const aggregatedTopics: Array<TopicAccuracy & { materialId: string }> = Array.from(
      topicTotals.entries()
    )
      .map(([topic, data]) => ({
        topic,
        correct: data.correct,
        total: data.total,
        accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
        materialId: data.materialId,
      }))
      .sort((a, b) => a.accuracy - b.accuracy);

    const weakTopics = aggregatedTopics.filter((t) => t.accuracy < 70);

    return {
      materialsCount: materials.length,
      flashcardsTotal: flashcards.length,
      masteredCount,
      avgScore,
      quizzesCount: quizAttempts.length,
      aggregatedTopics,
      weakTopics,
    };
  }, [materials, flashcards, quizAttempts]);

  const activePlan = studyPlans[0] || null;
  const planTotalTasks = activePlan
    ? activePlan.days.reduce((acc, d) => acc + d.tasks.length, 0)
    : 0;
  const planCompletedCount = activePlan ? activePlan.completedTaskIds.length : 0;

  return (
    <div className="space-y-8">
      {materials.length === 0 && (
        <section className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#131C31]">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-blue-400">Personalized Learning Workspace</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 leading-tight">
                  Turn lecture notes and textbooks into active exam preparation
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                  Upload PDF, DOCX, or text notes to generate structured revision summaries,
                  active-recall flashcards, automated quizzes with weak-topic detection, and an
                  adaptive 7-day study schedule.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('materials')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="w-4 h-4" />
                  Upload Study Material
                </button>
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  Load Sample OS Notes
                </button>
              </div>
            </div>
            <div className="lg:col-span-5 relative min-h-[220px] bg-slate-900">
              <img
                src="/src/assets/images/studyai_library_banner_1797411069121.jpg"
                alt="StudyAI architectural study desk with notebook and compass"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#131C31] via-[#131C31]/30 to-transparent"
                aria-hidden="true"
              />
            </div>
          </div>
        </section>
      )}

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Study Materials</span>
            <BookOpen className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-3xl font-semibold text-slate-50">
              {stats.materialsCount}
            </span>
            <span className="text-xs text-slate-400">
              {materials.reduce((acc, m) => acc + m.wordCount, 0).toLocaleString()} words
            </span>
          </div>
        </div>

        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Flashcard Mastery</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-3xl font-semibold text-slate-50">
              {stats.masteredCount}/{stats.flashcardsTotal}
            </span>
            <span className="text-xs text-slate-400">
              {stats.flashcardsTotal > 0
                ? `${Math.round((stats.masteredCount / stats.flashcardsTotal) * 100)}% mastered`
                : 'No cards yet'}
            </span>
          </div>
        </div>

        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Average Quiz Score</span>
            <CheckCircle2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-3xl font-semibold text-slate-50">
              {stats.quizzesCount > 0 ? `${stats.avgScore}%` : '—'}
            </span>
            <span className="text-xs text-slate-400">
              {stats.quizzesCount} {stats.quizzesCount === 1 ? 'attempt' : 'attempts'}
            </span>
          </div>
        </div>

        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Study Plan Progress</span>
            <CalendarDays className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-3xl font-semibold text-slate-50">
              {activePlan ? `${planCompletedCount}/${planTotalTasks}` : '—'}
            </span>
            <span className="text-xs text-slate-400">
              {stats.weakTopics.length > 0
                ? `${stats.weakTopics.length} weak topics`
                : 'On track'}
            </span>
          </div>
        </div>
      </section>

      {/* Chart.js Analytics Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Quiz Score Progression
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Chronological accuracy across recent assessments
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('quizzes')}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Take Quiz
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <ScoreTrendChart attempts={quizAttempts} />
        </div>

        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Topic Accuracy Breakdown
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Nominal ≥ 75% · Review 50–74% · Weak Gap &lt; 50%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Adaptive Plan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <TopicAccuracyChart topics={stats.aggregatedTopics} />
        </div>
      </section>

      {/* Weak Topics & Quiz History Data Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Weak Topics Requiring Focus
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Topics scoring below 70% accuracy across assessments
              </p>
            </div>
          </div>

          {stats.weakTopics.length === 0 ? (
            <div className="py-8 text-center space-y-2 border-t border-slate-800/70">
              <p className="text-sm text-slate-300">No weak topics flagged</p>
              <p className="text-xs text-slate-500">
                {quizAttempts.length === 0
                  ? 'Attempt a quiz to automatically detect conceptual gaps.'
                  : 'All assessed topics currently exceed the 70% mastery threshold.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 border-t border-slate-800/80">
              {stats.weakTopics.map((item) => (
                <div
                  key={item.topic}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                      <p className="text-sm font-medium text-slate-100 truncate">{item.topic}</p>
                    </div>
                    <p className="text-xs text-slate-400 font-mono-tabular mt-0.5 pl-6">
                      {item.accuracy}% accuracy · {item.correct}/{item.total} correct
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartTopicQuiz(item.materialId, item.topic)}
                    className="px-3 py-1.5 text-xs font-medium text-blue-300 hover:text-white bg-blue-600/15 hover:bg-blue-600 border border-blue-500/30 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Drill Topic
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Recent Assessment History
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Scores, question formats, and flagged revision areas
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('quizzes')}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0"
            >
              View All
            </button>
          </div>

          {quizAttempts.length === 0 ? (
            <div className="py-8 text-center space-y-2 border-t border-slate-800/70">
              <p className="text-sm text-slate-300">No assessments completed yet</p>
              <p className="text-xs text-slate-500">
                Generate an MCQ, True/False, or Short Answer quiz from any uploaded material.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-slate-800/80">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Material</th>
                    <th className="py-2.5 px-3 font-medium">Format</th>
                    <th className="py-2.5 px-3 font-medium text-right">Score</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {quizAttempts.slice(0, 6).map((attempt) => (
                    <tr key={attempt.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 pr-4 text-slate-100 font-medium max-w-[220px] truncate">
                        {attempt.materialTitle}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-400 whitespace-nowrap">
                        {attempt.format} · {attempt.totalQuestions}q
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular whitespace-nowrap">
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
                      <td className="py-2.5 pl-3 text-right text-xs text-slate-400 font-mono-tabular whitespace-nowrap">
                        {new Date(attempt.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
