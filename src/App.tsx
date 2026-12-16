import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Menu, Upload } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlashcardsView } from './components/FlashcardsView';
import { MaterialsView } from './components/MaterialsView';
import { QuizzesView } from './components/QuizzesView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { SummariesView } from './components/SummariesView';
import { buildSampleMaterial } from './data/sampleMaterial';
import { auth, googleProvider } from './firebase';
import {
  createCloudFlashcards,
  createCloudMaterial,
  createCloudQuizAttempt,
  createCloudStudyPlan,
  deleteCloudFlashcard,
  deleteCloudMaterial,
  ensureUserProfile,
  fetchCloudWorkspace,
  generateId,
  loadLocalWorkspace,
  saveLocalWorkspace,
  updateCloudFlashcardMastery,
  updateCloudMaterialSummary,
  updateCloudStudyPlanTasks,
} from './services/studyStore';
import type {
  FlashcardDifficulty,
  FlashcardItem,
  MasteryStatus,
  NavSection,
  QuizAttempt,
  StructuredSummary,
  StudyMaterial,
  StudyPlan,
} from './types/study';

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Analytics & Overview',
  materials: 'Study Materials',
  summaries: 'AI Summaries',
  flashcards: 'Flashcards',
  quizzes: 'Quizzes & Assessment',
  schedule: 'Adaptive Study Plan',
};

function StudyAIWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);

  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('');
  const [quizFocusTopic, setQuizFocusTopic] = useState<string>('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      setLoadingWorkspace(true);

      try {
        if (currentUser) {
          await ensureUserProfile(currentUser);
          const cloudData = await fetchCloudWorkspace(currentUser.uid);
          setMaterials(cloudData.materials);
          setFlashcards(cloudData.flashcards);
          setQuizAttempts(cloudData.quizAttempts);
          setStudyPlans(cloudData.studyPlans);
          if (cloudData.materials.length > 0) {
            setSelectedMaterialId((prev) => prev || cloudData.materials[0].id);
          }
        } else {
          const localData = loadLocalWorkspace();
          setMaterials(localData.materials);
          setFlashcards(localData.flashcards);
          setQuizAttempts(localData.quizAttempts);
          setStudyPlans(localData.studyPlans);
          if (localData.materials.length > 0) {
            setSelectedMaterialId((prev) => prev || localData.materials[0].id);
          }
        }
      } catch (err) {
        setSyncNotice(
          err instanceof Error ? err.message : 'Unable to sync workspace data.'
        );
      } finally {
        setLoadingWorkspace(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const persistLocalIfGuest = (next: {
    materials?: StudyMaterial[];
    flashcards?: FlashcardItem[];
    quizAttempts?: QuizAttempt[];
    studyPlans?: StudyPlan[];
  }) => {
    if (user) return;
    saveLocalWorkspace({
      materials: next.materials ?? materials,
      flashcards: next.flashcards ?? flashcards,
      quizAttempts: next.quizAttempts ?? quizAttempts,
      studyPlans: next.studyPlans ?? studyPlans,
    });
  };

  const handleSignIn = async () => {
    setSyncNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : 'Google sign-in cancelled.');
    }
  };

  const handleSignOut = async () => {
    setSyncNotice(null);
    await signOut(auth);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      materials,
      flashcards,
      quizAttempts,
      studyPlans,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studyai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddMaterial = async (
    raw: Omit<StudyMaterial, 'ownerId' | 'createdAt' | 'updatedAt' | 'detectedTopics' | 'summary'>
  ) => {
    const now = new Date().toISOString();
    const newMaterial: StudyMaterial = {
      ...raw,
      ownerId: user?.uid || 'local_student',
      detectedTopics: [],
      summary: null,
      createdAt: now,
      updatedAt: now,
    };

    if (user) {
      await createCloudMaterial(user.uid, newMaterial);
    }

    const nextMaterials = [newMaterial, ...materials];
    setMaterials(nextMaterials);
    setSelectedMaterialId(newMaterial.id);
    persistLocalIfGuest({ materials: nextMaterials });
  };

  const handleLoadSample = async () => {
    const sample = buildSampleMaterial(user?.uid || 'local_student');
    if (user) {
      await createCloudMaterial(user.uid, sample);
    }
    const nextMaterials = [sample, ...materials];
    setMaterials(nextMaterials);
    setSelectedMaterialId(sample.id);
    persistLocalIfGuest({ materials: nextMaterials });
    setActiveSection('materials');
  };

  const handleDeleteMaterial = async (id: string) => {
    if (user) {
      await deleteCloudMaterial(id);
    }
    const nextMaterials = materials.filter((m) => m.id !== id);
    const nextCards = flashcards.filter((c) => c.materialId !== id);
    setMaterials(nextMaterials);
    setFlashcards(nextCards);
    if (selectedMaterialId === id) {
      setSelectedMaterialId(nextMaterials[0]?.id || '');
    }
    persistLocalIfGuest({ materials: nextMaterials, flashcards: nextCards });
  };

  const handleSaveSummary = async (materialId: string, summary: StructuredSummary) => {
    const topics = summary.detectedTopics || [];
    if (user) {
      await updateCloudMaterialSummary(materialId, summary, topics);
    }
    const nextMaterials = materials.map((m) =>
      m.id === materialId
        ? {
            ...m,
            summary,
            detectedTopics: topics.length > 0 ? topics : m.detectedTopics,
            updatedAt: new Date().toISOString(),
          }
        : m
    );
    setMaterials(nextMaterials);
    persistLocalIfGuest({ materials: nextMaterials });
  };

  const handleAddFlashcards = async (
    material: StudyMaterial,
    items: Array<{
      question: string;
      answer: string;
      topic: string;
      difficulty: FlashcardDifficulty;
    }>
  ) => {
    const now = new Date().toISOString();
    const ownerId = user?.uid || 'local_student';
    const created: FlashcardItem[] = items.map((item) => ({
      id: generateId('fc'),
      ownerId,
      materialId: material.id,
      materialTitle: material.title,
      question: item.question,
      answer: item.answer,
      topic: item.topic,
      difficulty: item.difficulty,
      masteryStatus: 'new',
      reviewCount: 0,
      createdAt: now,
      updatedAt: now,
    }));

    if (user) {
      await createCloudFlashcards(user.uid, created);
    }
    const nextCards = [...created, ...flashcards];
    setFlashcards(nextCards);
    persistLocalIfGuest({ flashcards: nextCards });
  };

  const handleUpdateFlashcardMastery = async (cardId: string, status: MasteryStatus) => {
    const target = flashcards.find((c) => c.id === cardId);
    if (!target) return;
    const nextCount = target.reviewCount + 1;

    if (user) {
      await updateCloudFlashcardMastery(cardId, status, nextCount);
    }
    const nextCards = flashcards.map((c) =>
      c.id === cardId
        ? { ...c, masteryStatus: status, reviewCount: nextCount, updatedAt: new Date().toISOString() }
        : c
    );
    setFlashcards(nextCards);
    persistLocalIfGuest({ flashcards: nextCards });
  };

  const handleDeleteFlashcard = async (cardId: string) => {
    if (user) {
      await deleteCloudFlashcard(cardId);
    }
    const nextCards = flashcards.filter((c) => c.id !== cardId);
    setFlashcards(nextCards);
    persistLocalIfGuest({ flashcards: nextCards });
  };

  const handleSaveQuizAttempt = async (
    raw: Omit<QuizAttempt, 'id' | 'ownerId' | 'createdAt'>
  ): Promise<QuizAttempt> => {
    const attempt: QuizAttempt = {
      ...raw,
      id: generateId('qa'),
      ownerId: user?.uid || 'local_student',
      createdAt: new Date().toISOString(),
    };

    if (user) {
      await createCloudQuizAttempt(user.uid, attempt);
    }
    const nextAttempts = [attempt, ...quizAttempts];
    setQuizAttempts(nextAttempts);
    persistLocalIfGuest({ quizAttempts: nextAttempts });
    return attempt;
  };

  const handleSaveStudyPlan = async (
    raw: Omit<StudyPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'completedTaskIds'>
  ) => {
    const now = new Date().toISOString();
    const plan: StudyPlan = {
      ...raw,
      id: generateId('sp'),
      ownerId: user?.uid || 'local_student',
      completedTaskIds: [],
      createdAt: now,
      updatedAt: now,
    };

    if (user) {
      await createCloudStudyPlan(user.uid, plan);
    }
    const nextPlans = [plan, ...studyPlans];
    setStudyPlans(nextPlans);
    persistLocalIfGuest({ studyPlans: nextPlans });
  };

  const handleTogglePlanTask = async (planId: string, taskId: string) => {
    const target = studyPlans.find((p) => p.id === planId);
    if (!target) return;
    const exists = target.completedTaskIds.includes(taskId);
    const nextCompleted = exists
      ? target.completedTaskIds.filter((id) => id !== taskId)
      : [...target.completedTaskIds, taskId];

    if (user) {
      await updateCloudStudyPlanTasks(planId, nextCompleted);
    }
    const nextPlans = studyPlans.map((p) =>
      p.id === planId
        ? { ...p, completedTaskIds: nextCompleted, updatedAt: new Date().toISOString() }
        : p
    );
    setStudyPlans(nextPlans);
    persistLocalIfGuest({ studyPlans: nextPlans });
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        user={user}
        authReady={authReady}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onExportJson={handleExportJson}
        counts={{
          materials: materials.length,
          flashcards: flashcards.length,
          quizzes: quizAttempts.length,
          hasPlan: studyPlans.length > 0,
        }}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Header Bar */}
        <header className="h-16 px-4 sm:px-8 border-b border-slate-800/80 bg-[#0B1120]/95 sticky top-0 z-30 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-slate-50 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-base sm:text-lg font-semibold text-slate-50 truncate">
              {SECTION_LABELS[activeSection]}
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => setActiveSection('summaries')}
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Summaries
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('flashcards')}
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Flashcards
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('quizzes')}
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Quizzes
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('schedule')}
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Study Plan
            </button>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('materials')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Material
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto space-y-6">
          {syncNotice && (
            <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 flex items-center justify-between gap-4">
              <span>{syncNotice}</span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                className="text-amber-200 hover:text-white font-medium shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {loadingWorkspace ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-28 bg-[#131C31] border border-slate-800/90 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  materials={materials}
                  flashcards={flashcards}
                  quizAttempts={quizAttempts}
                  studyPlans={studyPlans}
                  onNavigate={setActiveSection}
                  onStartTopicQuiz={(materialId, topic) => {
                    setSelectedMaterialId(materialId);
                    setQuizFocusTopic(topic);
                    setActiveSection('quizzes');
                  }}
                  onLoadSample={handleLoadSample}
                />
              )}

              {activeSection === 'materials' && (
                <MaterialsView
                  materials={materials}
                  selectedMaterialId={selectedMaterialId}
                  onSelectMaterial={setSelectedMaterialId}
                  onAddMaterial={handleAddMaterial}
                  onDeleteMaterial={handleDeleteMaterial}
                  onNavigateWithMaterial={(id, sec) => {
                    setSelectedMaterialId(id);
                    setActiveSection(sec);
                  }}
                  onLoadSample={handleLoadSample}
                />
              )}

              {activeSection === 'summaries' && (
                <SummariesView
                  materials={materials}
                  selectedMaterialId={selectedMaterialId}
                  onSelectMaterial={setSelectedMaterialId}
                  onSaveSummary={handleSaveSummary}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'flashcards' && (
                <FlashcardsView
                  materials={materials}
                  flashcards={flashcards}
                  selectedMaterialId={selectedMaterialId}
                  onSelectMaterial={setSelectedMaterialId}
                  onAddFlashcards={handleAddFlashcards}
                  onUpdateMastery={handleUpdateFlashcardMastery}
                  onDeleteFlashcard={handleDeleteFlashcard}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'quizzes' && (
                <QuizzesView
                  materials={materials}
                  quizAttempts={quizAttempts}
                  selectedMaterialId={selectedMaterialId}
                  initialFocusTopic={quizFocusTopic}
                  onClearFocusTopic={() => setQuizFocusTopic('')}
                  onSelectMaterial={setSelectedMaterialId}
                  onSaveAttempt={handleSaveQuizAttempt}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'schedule' && (
                <ScheduleView
                  materials={materials}
                  quizAttempts={quizAttempts}
                  studyPlans={studyPlans}
                  onSaveStudyPlan={handleSaveStudyPlan}
                  onToggleTask={handleTogglePlanTask}
                  onNavigate={setActiveSection}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudyAIWorkspace />
    </ErrorBoundary>
  );
}
