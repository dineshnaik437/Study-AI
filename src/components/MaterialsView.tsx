import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { extractMaterialFile, extractMaterialText } from '../services/api';
import type { NavSection, StudyMaterial } from '../types/study';

interface MaterialsViewProps {
  materials: StudyMaterial[];
  selectedMaterialId: string;
  onSelectMaterial: (id: string) => void;
  onAddMaterial: (material: Omit<StudyMaterial, 'ownerId' | 'createdAt' | 'updatedAt' | 'detectedTopics' | 'summary'>) => Promise<void>;
  onDeleteMaterial: (id: string) => Promise<void>;
  onNavigateWithMaterial: (materialId: string, section: NavSection) => void;
  onLoadSample: () => void;
}

export function MaterialsView({
  materials,
  selectedMaterialId,
  onSelectMaterial,
  onAddMaterial,
  onDeleteMaterial,
  onNavigateWithMaterial,
  onLoadSample,
}: MaterialsViewProps) {
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilePick = (file: File | null) => {
    setError(null);
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'docx', 'txt', 'md'].includes(ext)) {
      setError('Unsupported file type. Please choose a PDF, DOCX, TXT, or MD file.');
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const extracted =
        mode === 'file'
          ? (() => {
              if (!selectedFile) {
                throw new Error('Please choose a PDF, DOCX, or TXT file to upload.');
              }
              return extractMaterialFile(selectedFile, title.trim(), subject.trim());
            })()
          : (() => {
              if (pastedText.trim().length < 20) {
                throw new Error('Please paste at least 20 characters of study notes.');
              }
              return extractMaterialText(
                pastedText.trim(),
                title.trim() || 'Pasted Study Notes',
                subject.trim() || 'General Studies'
              );
            })();

      const result = await extracted;
      await onAddMaterial(result);

      setTitle('');
      setSubject('');
      setPastedText('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract study material.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Upload / Paste Ingestion Form */}
        <div className="xl:col-span-5 bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Add Study Material
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Upload PDF, DOCX, TXT files or paste lecture notes directly
              </p>
            </div>
            <button
              type="button"
              onClick={onLoadSample}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Sample Notes
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('file');
                setError(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'file'
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Upload Document
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('text');
                setError(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'text'
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Paste Study Text
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300" htmlFor="mat-title">
                  Material Title
                </label>
                <input
                  id="mat-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Thermodynamics Ch. 4"
                  maxLength={200}
                  className="w-full px-3 py-2 text-sm bg-slate-900/90 border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300" htmlFor="mat-subject">
                  Subject / Course
                </label>
                <input
                  id="mat-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Mechanical Eng."
                  maxLength={120}
                  className="w-full px-3 py-2 text-sm bg-slate-900/90 border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {mode === 'file' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFilePick(e.dataTransfer.files?.[0] || null);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`cursor-pointer border border-dashed rounded-xl p-6 text-center transition-colors ${
                  isDragging
                    ? 'border-blue-400 bg-blue-500/10'
                    : 'border-slate-700 bg-slate-900/50 hover:border-slate-600'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                />
                <FileUp className="w-7 h-7 text-blue-400 mx-auto mb-2.5" />
                {selectedFile ? (
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-100 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-400 font-mono-tabular">
                      {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-200">
                      Drop PDF, DOCX, or TXT file here
                    </p>
                    <p className="text-xs text-slate-400">
                      or click to browse (max 12 MB)
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300" htmlFor="mat-text">
                  Study Notes Content
                </label>
                <textarea
                  id="mat-text"
                  rows={8}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste textbook chapters, lecture transcripts, or revision outlines here..."
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-900/90 border border-slate-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-y"
                />
              </div>
            )}

            {error && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Extracting Content...
                </>
              ) : (
                'Extract & Save Material'
              )}
            </button>
          </form>
        </div>

        {/* Uploaded Materials Library */}
        <div className="xl:col-span-7 bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Study Library
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {materials.length} {materials.length === 1 ? 'document' : 'documents'} indexed for AI
                summaries, flashcards, and quizzes
              </p>
            </div>
          </div>

          {materials.length === 0 ? (
            <div className="py-12 text-center border-t border-slate-800/80 space-y-3">
              <p className="text-sm font-medium text-slate-300">No study materials uploaded yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Upload a lecture PDF, Word document, or paste your notes on the left to begin
                generating revision resources.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 border-t border-slate-800/80">
              {materials.map((mat) => {
                const isSelected = mat.id === selectedMaterialId;
                return (
                  <div key={mat.id} className="py-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => onSelectMaterial(mat.id)}
                        className="text-left min-w-0 flex-1 group"
                      >
                        <div className="flex items-center gap-2">
                          <h3
                            className={`text-base font-semibold truncate transition-colors ${
                              isSelected
                                ? 'text-blue-300'
                                : 'text-slate-100 group-hover:text-blue-300'
                            }`}
                          >
                            {mat.title}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                          <span>{mat.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{mat.sourceType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {mat.wordCount.toLocaleString()} words
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{mat.readingMinutes} min read</span>
                          {mat.summary && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400">Summary ready</span>
                            </>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewMaterial(mat)}
                          aria-label={`Preview ${mat.title}`}
                          className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMaterial(mat.id)}
                          aria-label={`Delete ${mat.title}`}
                          className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigateWithMaterial(mat.id, 'summaries')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <FileText className="w-3.5 h-3.5 text-blue-400" />
                        Summary
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateWithMaterial(mat.id, 'flashcards')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <Layers className="w-3.5 h-3.5 text-blue-400" />
                        Flashcards
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateWithMaterial(mat.id, 'quizzes')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                        Take Quiz
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Extracted Text Preview Modal */}
      {previewMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-[#131C31] border border-slate-700 rounded-xl max-w-3xl w-full max-h-[82vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-slate-50 truncate">
                  {previewMaterial.title}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {previewMaterial.fileName} · {previewMaterial.wordCount.toLocaleString()} words
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMaterial(null)}
                aria-label="Close preview"
                className="p-2 text-slate-400 hover:text-slate-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto text-sm text-slate-300 leading-relaxed whitespace-pre-wrap font-sans">
              {previewMaterial.extractedText}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
