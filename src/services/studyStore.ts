import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  FlashcardItem,
  MasteryStatus,
  QuizAttempt,
  StructuredSummary,
  StudyMaterial,
  StudyPlan,
} from '../types/study';

const LOCAL_STORAGE_KEY = 'studyai_local_workspace_v1';

export interface LocalWorkspaceData {
  materials: StudyMaterial[];
  flashcards: FlashcardItem[];
  quizAttempts: QuizAttempt[];
  studyPlans: StudyPlan[];
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now().toString(36)}_${rand}`);
}

export function loadLocalWorkspace(): LocalWorkspaceData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      return { materials: [], flashcards: [], quizAttempts: [], studyPlans: [] };
    }
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceData>;
    return {
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : [],
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
      studyPlans: Array.isArray(parsed.studyPlans) ? parsed.studyPlans : [],
    };
  } catch {
    return { materials: [], flashcards: [], quizAttempts: [], studyPlans: [] };
  }
}

export function saveLocalWorkspace(data: LocalWorkspaceData): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email || 'Student').slice(0, 120);
    const email = (user.email || '').slice(0, 200);
    const photoURL = (user.photoURL || '').slice(0, 500);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchCloudWorkspace(uid: string): Promise<LocalWorkspaceData> {
  try {
    const materialsQuery = query(
      collection(db, 'materials'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const flashcardsQuery = query(
      collection(db, 'flashcards'),
      where('ownerId', '==', uid),
      limit(120)
    );
    const attemptsQuery = query(
      collection(db, 'quizAttempts'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const plansQuery = query(
      collection(db, 'studyPlans'),
      where('ownerId', '==', uid),
      limit(20)
    );

    const [matSnap, fcSnap, qaSnap, spSnap] = await Promise.all([
      getDocs(materialsQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'materials')),
      getDocs(flashcardsQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'flashcards')),
      getDocs(attemptsQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'quizAttempts')),
      getDocs(plansQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'studyPlans')),
    ]);

    const materials = matSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          ...(data as StudyMaterial),
          id: d.id,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const flashcards = fcSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          ...(data as FlashcardItem),
          id: d.id,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const quizAttempts = qaSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          ...(data as QuizAttempt),
          id: d.id,
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const studyPlans = spSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          ...(data as StudyPlan),
          id: d.id,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return { materials, flashcards, quizAttempts, studyPlans };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('{')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.LIST, 'workspace');
  }
}

export async function createCloudMaterial(uid: string, material: StudyMaterial): Promise<void> {
  const id = sanitizeId(material.id);
  const path = `materials/${id}`;
  try {
    await setDoc(doc(db, 'materials', id), {
      id,
      ownerId: uid,
      title: material.title.slice(0, 200),
      subject: material.subject.slice(0, 120),
      sourceType: material.sourceType,
      fileName: material.fileName.slice(0, 260),
      wordCount: Math.max(1, Math.round(material.wordCount)),
      charCount: Math.max(20, Math.round(material.charCount)),
      readingMinutes: Math.max(1, Math.round(material.readingMinutes)),
      extractedText: material.extractedText.slice(0, 120000),
      detectedTopics: material.detectedTopics.slice(0, 25),
      summary: material.summary,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudMaterialSummary(
  materialId: string,
  summary: StructuredSummary,
  detectedTopics: string[]
): Promise<void> {
  const id = sanitizeId(materialId);
  const path = `materials/${id}`;
  try {
    await updateDoc(doc(db, 'materials', id), {
      summary,
      detectedTopics: detectedTopics.slice(0, 25),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudMaterial(materialId: string): Promise<void> {
  const id = sanitizeId(materialId);
  const path = `materials/${id}`;
  try {
    await deleteDoc(doc(db, 'materials', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCloudFlashcards(
  uid: string,
  cards: FlashcardItem[]
): Promise<void> {
  const path = 'flashcards';
  try {
    const batch = writeBatch(db);
    for (const card of cards) {
      const id = sanitizeId(card.id);
      batch.set(doc(db, 'flashcards', id), {
        id,
        ownerId: uid,
        materialId: sanitizeId(card.materialId),
        materialTitle: card.materialTitle.slice(0, 200),
        question: card.question.slice(0, 1000),
        answer: card.answer.slice(0, 2000),
        topic: card.topic.slice(0, 120),
        difficulty: card.difficulty,
        masteryStatus: card.masteryStatus,
        reviewCount: card.reviewCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateCloudFlashcardMastery(
  cardId: string,
  masteryStatus: MasteryStatus,
  reviewCount: number
): Promise<void> {
  const id = sanitizeId(cardId);
  const path = `flashcards/${id}`;
  try {
    await updateDoc(doc(db, 'flashcards', id), {
      masteryStatus,
      reviewCount,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudFlashcard(cardId: string): Promise<void> {
  const id = sanitizeId(cardId);
  const path = `flashcards/${id}`;
  try {
    await deleteDoc(doc(db, 'flashcards', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCloudQuizAttempt(uid: string, attempt: QuizAttempt): Promise<void> {
  const id = sanitizeId(attempt.id);
  const path = `quizAttempts/${id}`;
  try {
    await setDoc(doc(db, 'quizAttempts', id), {
      id,
      ownerId: uid,
      materialId: sanitizeId(attempt.materialId),
      materialTitle: attempt.materialTitle.slice(0, 200),
      format: attempt.format,
      totalQuestions: attempt.totalQuestions,
      correctCount: attempt.correctCount,
      scorePercent: attempt.scorePercent,
      weakTopics: attempt.weakTopics.slice(0, 30),
      topicBreakdown: attempt.topicBreakdown.slice(0, 30),
      results: attempt.results.slice(0, 50),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createCloudStudyPlan(uid: string, plan: StudyPlan): Promise<void> {
  const id = sanitizeId(plan.id);
  const path = `studyPlans/${id}`;
  try {
    await setDoc(doc(db, 'studyPlans', id), {
      id,
      ownerId: uid,
      planTitle: plan.planTitle.slice(0, 200),
      strategySummary: plan.strategySummary.slice(0, 2000),
      examDate: plan.examDate.slice(0, 32),
      dailyHours: plan.dailyHours,
      weakTopicsTargeted: plan.weakTopicsTargeted.slice(0, 30),
      days: plan.days.slice(0, 7),
      completedTaskIds: plan.completedTaskIds.slice(0, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudStudyPlanTasks(
  planId: string,
  completedTaskIds: string[]
): Promise<void> {
  const id = sanitizeId(planId);
  const path = `studyPlans/${id}`;
  try {
    await updateDoc(doc(db, 'studyPlans', id), {
      completedTaskIds: completedTaskIds.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
