import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Layers,
  Loader2,
  RotateCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { generateFlashcards } from '../services/api';
import type {
  FlashcardDifficulty,
  FlashcardItem,
  MasteryStatus,
  NavSection,
  StudyMaterial,
} from '../types/study';

interface FlashcardsViewProps {
  materials: StudyMaterial[];
  flashcards: FlashcardItem[];
  selectedMaterialId: string;
  onSelectMaterial: (id: string) => void;
  onAddFlashcards: (
    material: StudyMaterial,
    items: Array<{
      question: string;
      answer: string;
      topic: string;
      difficulty: FlashcardDifficulty;
    }>
  ) => Promise<void>;
  onUpdateMastery: (cardId: string, status: MasteryStatus) => Promise<void>;
  onDeleteFlashcard: (cardId: string) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export function FlashcardsView({
  materials,
  flashcards,
  selectedMaterialId,
  onSelectMaterial,
  onAddFlashcards,
  onUpdateMastery,
  onDeleteFlashcard,
  onNavigate,
}: FlashcardsViewProps) {
  const [cardCount, setCardCount] = useState(8);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | FlashcardDifficulty>('All');
  const [materialFilter, setMaterialFilter] = useState<'all' | 'selected'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'deck' | 'grid'>('deck');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const activeMaterial =
    materials.find((m) => m.id === selectedMaterialId) || materials[0] || null;

  const filteredCards = useMemo(() => {
    return flashcards.filter((card) => {
      if (materialFilter === 'selected' && activeMaterial && card.materialId !== activeMaterial.id) {
        return false;
      }
      if (difficultyFilter !== 'All' && card.difficulty !== difficultyFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          card.question.toLowerCase().includes(q) ||
          card.answer.toLowerCase().includes(q) ||
          card.topic.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [flashcards, materialFilter, activeMaterial, difficultyFilter, searchQuery]);

  useEffect(() => {
    if (currentIndex >= filteredCards.length) {
      setCurrentIndex(0);
      setIsFlipped(false);
    }
  }, [filteredCards.length, currentIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== 'deck' || filteredCards.length === 0) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex((prev) => (prev + 1) % filteredCards.length);
        setIsFlipped(false);
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex((prev) => (prev - 1 + filteredCards.length) % filteredCards.length);
        setIsFlipped(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, filteredCards.length]);

  const handleGenerate = async () => {
    if (!activeMaterial) return;
    setError(null);
    setGenerating(true);
    try {
      const res = await generateFlashcards({
        title: activeMaterial.title,
        subject: activeMaterial.subject,
        content: activeMaterial.extractedText,
        count: cardCount,
      });
      await onAddFlashcards(activeMaterial, res.flashcards);
      setCurrentIndex(0);
      setIsFlipped(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  };

  if (!activeMaterial) {
    return (
      <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-10 text-center space-y-4">
        <Layers className="w-8 h-8 text-slate-400 mx-auto" />
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            No study materials available
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Upload a document or paste notes first to generate active-recall flashcards.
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

  const activeCard = filteredCards[currentIndex] || null;

  return (
    <div className="space-y-6">
      {/* Generator Toolbar */}
      <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select study material for flashcard generation"
            value={activeMaterial.id}
            onChange={(e) => onSelectMaterial(e.target.value)}
            className="bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500 max-w-xs truncate"
          >
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Number of flashcards to generate"
            value={cardCount}
            onChange={(e) => setCardCount(Number(e.target.value))}
            className="bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value={6}>6 Cards</option>
            <option value={8}>8 Cards</option>
            <option value={12}>12 Cards</option>
            <option value={16}>16 Cards</option>
          </select>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Generating Deck...
              </>
            ) : (
              'Generate Flashcards'
            )}
          </button>
        </div>

        {/* View & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter cards..."
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-900 border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-40"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
            {(['All', 'Easy', 'Medium', 'Hard'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDifficultyFilter(level)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  difficultyFilter === level
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {level}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setMaterialFilter(materialFilter === 'all' ? 'selected' : 'all')}
              className="px-2.5 py-1 text-xs font-medium rounded-md text-slate-300 hover:text-slate-100 whitespace-nowrap"
            >
              {materialFilter === 'all' ? 'All Materials' : 'Current Only'}
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('deck')}
              aria-label="Deck study mode"
              className={`p-1.5 rounded-md ${
                viewMode === 'deck' ? 'bg-slate-800 text-blue-400' : 'text-slate-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid list mode"
              className={`p-1.5 rounded-md ${
                viewMode === 'grid' ? 'bg-slate-800 text-blue-400' : 'text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {filteredCards.length === 0 ? (
        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">No flashcards match this filter</p>
          <p className="text-xs text-slate-400">
            Generate flashcards from {activeMaterial.title} or adjust your search filter.
          </p>
        </div>
      ) : viewMode === 'deck' && activeCard ? (
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Card Progress Bar */}
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono-tabular">
              Card {currentIndex + 1} of {filteredCards.length}
            </span>
            <span>
              {activeCard.topic} · {activeCard.difficulty} ·{' '}
              <span
                className={
                  activeCard.masteryStatus === 'mastered'
                    ? 'text-emerald-400'
                    : activeCard.masteryStatus === 'learning'
                    ? 'text-amber-400'
                    : 'text-slate-300'
                }
              >
                {activeCard.masteryStatus === 'mastered'
                  ? 'Mastered'
                  : activeCard.masteryStatus === 'learning'
                  ? 'Learning'
                  : 'New'}
              </span>
            </span>
          </div>

          {/* 3D Flip Card */}
          <div className="perspective-1200">
            <div
              onClick={() => setIsFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setIsFlipped((f) => !f);
              }}
              aria-label={isFlipped ? 'Show flashcard question' : 'Reveal flashcard answer'}
              className={`relative min-h-[280px] w-full cursor-pointer preserve-3d transition-transform duration-200 ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front (Question) */}
              <div className="absolute inset-0 backface-hidden bg-[#131C31] border border-slate-700/80 rounded-xl p-8 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Prompt</span>
                  <span>Click or press Space to flip</span>
                </div>
                <p className="font-display text-xl sm:text-2xl font-semibold text-slate-50 text-center leading-snug my-auto py-4">
                  {activeCard.question}
                </p>
                <div className="text-center text-xs text-slate-500 truncate">
                  {activeCard.materialTitle}
                </div>
              </div>

              {/* Back (Answer) */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 bg-[#17233D] border border-blue-500/40 rounded-xl p-8 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-blue-300">
                  <span>Answer</span>
                  <span className="inline-flex items-center gap-1">
                    <RotateCw className="w-3.5 h-3.5" />
                    Flip back
                  </span>
                </div>
                <p className="text-base sm:text-lg text-slate-100 text-center leading-relaxed my-auto py-4">
                  {activeCard.answer}
                </p>
                <div className="text-center text-xs text-slate-400">
                  Reviewed {activeCard.reviewCount} times
                </div>
              </div>
            </div>
          </div>

          {/* Navigation & Mastery Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCurrentIndex(
                    (prev) => (prev - 1 + filteredCards.length) % filteredCards.length
                  );
                  setIsFlipped(false);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentIndex((prev) => (prev + 1) % filteredCards.length);
                  setIsFlipped(false);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateMastery(activeCard.id, 'new')}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  activeCard.masteryStatus === 'new'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-600'
                }`}
              >
                Needs Review
              </button>
              <button
                type="button"
                onClick={() => onUpdateMastery(activeCard.id, 'learning')}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  activeCard.masteryStatus === 'learning'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-600'
                }`}
              >
                Learning
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateMastery(activeCard.id, 'mastered');
                  if (filteredCards.length > 1) {
                    setCurrentIndex((prev) => (prev + 1) % filteredCards.length);
                    setIsFlipped(false);
                  }
                }}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  activeCard.masteryStatus === 'mastered'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-600'
                }`}
              >
                Mastered
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Grid List Mode */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCards.map((card, idx) => (
            <div
              key={card.id}
              className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="truncate">
                    {card.topic} · {card.difficulty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteFlashcard(card.id)}
                    aria-label="Delete flashcard"
                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-sm font-semibold text-slate-100 leading-snug">
                  {card.question}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed border-t border-slate-800/80 pt-2.5">
                  {card.answer}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs pt-1">
                <span
                  className={
                    card.masteryStatus === 'mastered'
                      ? 'text-emerald-400'
                      : card.masteryStatus === 'learning'
                      ? 'text-amber-400'
                      : 'text-slate-400'
                  }
                >
                  {card.masteryStatus === 'mastered'
                    ? 'Mastered'
                    : card.masteryStatus === 'learning'
                    ? 'Learning'
                    : 'New'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setIsFlipped(false);
                    setViewMode('deck');
                  }}
                  className="text-blue-400 hover:text-blue-300 font-medium"
                >
                  Study Card
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
