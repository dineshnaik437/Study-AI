import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  Clock,
  Loader2,
  Square,
  Upload,
} from 'lucide-react';
import { generateStudyPlan } from '../services/api';
import type { NavSection, QuizAttempt, StudyMaterial, StudyPlan } from '../types/study';

interface ScheduleViewProps {
  materials: StudyMaterial[];
  quizAttempts: QuizAttempt[];
  studyPlans: StudyPlan[];
  onSaveStudyPlan: (
    plan: Omit<StudyPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'completedTaskIds'>
  ) => Promise<void>;
  onToggleTask: (planId: string, taskId: string) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export function ScheduleView({
  materials,
  quizAttempts,
  studyPlans,
  onSaveStudyPlan,
  onToggleTask,
  onNavigate,
}: ScheduleViewProps) {
  const [examDate, setExamDate] = useState('');
  const [dailyHours, setDailyHours] = useState(2);
  const [customTopics, setCustomTopics] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectedWeakTopics = useMemo(() => {
    const map = new Map<string, { correct: number; total: number }>();
    for (const attempt of quizAttempts) {
      for (const tb of attempt.topicBreakdown) {
        const entry = map.get(tb.topic) || { correct: 0, total: 0 };
        entry.correct += tb.correct;
        entry.total += tb.total;
        map.set(tb.topic, entry);
      }
    }
    return Array.from(map.entries())
      .map(([topic, d]) => ({
        topic,
        accuracy: d.total > 0 ? Math.round((d.correct / d.total) * 100) : 0,
      }))
      .filter((t) => t.accuracy < 75)
      .sort((a, b) => a.accuracy - b.accuracy);
  }, [quizAttempts]);

  const activePlan = studyPlans[0] || null;

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const extraWeak = customTopics
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .map((topic) => ({ topic, accuracy: 50 }));

      const combinedWeak = [...detectedWeakTopics, ...extraWeak];
      const materialSummaries = materials.map((m) => ({
        title: m.title,
        subject: m.subject,
        topics: m.detectedTopics.length > 0 ? m.detectedTopics : [m.subject],
      }));

      const res = await generateStudyPlan({
        materials: materialSummaries,
        weakTopics: combinedWeak,
        examDate,
        dailyHours,
      });

      await onSaveStudyPlan({
        planTitle: res.planTitle,
        strategySummary: res.strategySummary,
        examDate,
        dailyHours,
        weakTopicsTargeted: combinedWeak.map((w) => w.topic),
        days: res.days,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate adaptive schedule.');
    } finally {
      setGenerating(false);
    }
  };

  if (materials.length === 0) {
    return (
      <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-10 text-center space-y-4">
        <CalendarDays className="w-8 h-8 text-slate-400 mx-auto" />
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            No study materials indexed yet
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Upload your notes or textbook chapters so StudyAI can build an adaptive 7-day
            revision schedule.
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

  const totalTasks = activePlan
    ? activePlan.days.reduce((sum, d) => sum + d.tasks.length, 0)
    : 0;
  const completedCount = activePlan ? activePlan.completedTaskIds.length : 0;
  const completionPct = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Schedule Generator Bar */}
      <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400" htmlFor="exam-date">
                Examination Date (Optional)
              </label>
              <input
                id="exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400" htmlFor="daily-hours">
                Daily Study Commitment
              </label>
              <select
                id="daily-hours"
                value={dailyHours}
                onChange={(e) => setDailyHours(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value={1}>1 hour / day</option>
                <option value={1.5}>1.5 hours / day</option>
                <option value={2}>2 hours / day</option>
                <option value={3}>3 hours / day</option>
                <option value={4}>4 hours / day</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400" htmlFor="custom-topics">
                Additional Priority Topics
              </label>
              <input
                id="custom-topics"
                type="text"
                value={customTopics}
                onChange={(e) => setCustomTopics(e.target.value)}
                placeholder="Comma-separated topics..."
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building 7-Day Plan...
              </>
            ) : (
              'Generate 7-Day Study Plan'
            )}
          </button>
        </div>

        <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 pt-1">
          <span>Materials included: {materials.length}</span>
          <span aria-hidden="true">·</span>
          <span>
            Auto-detected weak topics:{' '}
            {detectedWeakTopics.length > 0
              ? detectedWeakTopics.map((w) => `${w.topic} (${w.accuracy}%)`).join(', ')
              : 'None yet (attempt quizzes to auto-prioritize)'}
          </span>
        </div>
      </div>

      {error && (
        <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {!activePlan ? (
        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-10 text-center space-y-2">
          <h3 className="font-display text-lg font-semibold text-slate-100">
            Generate your adaptive 7-day study schedule
          </h3>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            StudyAI combines your uploaded study materials, quiz performance gaps, and optional exam
            date into a structured daily action plan.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Plan Header & Progress */}
          <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-slate-50">
                  {activePlan.planTitle}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  {activePlan.strategySummary}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="font-mono-tabular text-2xl font-semibold text-blue-400">
                  {completionPct}%
                </span>
                <p className="text-xs text-slate-400 font-mono-tabular">
                  {completedCount}/{totalTasks} tasks done
                </p>
              </div>
            </div>

            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-200"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          {/* 7-Day Schedule Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {activePlan.days.map((day) => (
              <div
                key={day.dayNumber}
                className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                  <div>
                    <p className="text-xs font-mono-tabular text-blue-400">
                      Day {day.dayNumber} · {day.dayLabel}
                    </p>
                    <h3 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                      {day.focusTheme}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-mono-tabular shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    {day.totalMinutes} min
                  </span>
                </div>

                <div className="divide-y divide-slate-800/70">
                  {day.tasks.map((task) => {
                    const checked = activePlan.completedTaskIds.includes(task.id);
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onToggleTask(activePlan.id, task.id)}
                        className="w-full py-3 text-left flex items-start gap-3 group hover:bg-slate-800/25 rounded-lg px-2 -mx-2 transition-colors"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500 group-hover:text-slate-300 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-sm font-medium ${
                                checked ? 'line-through text-slate-500' : 'text-slate-100'
                              }`}
                            >
                              {task.title}
                            </span>
                            <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                              {task.durationMinutes}m
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {task.description}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-0.5">
                            <span>{task.activityType}</span>
                            <span aria-hidden="true">·</span>
                            <span>{task.topic}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                task.priority === 'High'
                                  ? 'text-amber-400'
                                  : 'text-slate-400'
                              }
                            >
                              {task.priority} Priority
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
