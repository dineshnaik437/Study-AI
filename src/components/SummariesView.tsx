import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { generateSummary } from '../services/api';
import type { NavSection, StructuredSummary, StudyMaterial } from '../types/study';

interface SummariesViewProps {
  materials: StudyMaterial[];
  selectedMaterialId: string;
  onSelectMaterial: (id: string) => void;
  onSaveSummary: (materialId: string, summary: StructuredSummary) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export function SummariesView({
  materials,
  selectedMaterialId,
  onSelectMaterial,
  onSaveSummary,
  onNavigate,
}: SummariesViewProps) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const activeMaterial =
    materials.find((m) => m.id === selectedMaterialId) || materials[0] || null;

  const handleGenerate = async () => {
    if (!activeMaterial) return;
    setError(null);
    setGenerating(true);
    try {
      const summary = await generateSummary({
        title: activeMaterial.title,
        subject: activeMaterial.subject,
        content: activeMaterial.extractedText,
      });
      await onSaveSummary(activeMaterial.id, summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate structured summary.');
    } finally {
      setGenerating(false);
    }
  };

  const buildMarkdown = (mat: StudyMaterial, sum: StructuredSummary): string => {
    const lines: string[] = [
      `# ${mat.title} — Revision Summary`,
      `Subject: ${mat.subject}`,
      '',
      '## Topic Overview',
      sum.topicOverview,
      '',
      '## Key Concepts',
      ...sum.keyConcepts.map((c) => `- **${c.concept}**: ${c.explanation}`),
      '',
      '## Key Definitions',
      ...sum.definitions.map((d) => `- **${d.term}**: ${d.definition}`),
      '',
      '## Core Principles',
      ...sum.corePrinciples.map((p, idx) => `${idx + 1}. ${p}`),
      '',
      '## Quick Revision Points',
      ...sum.quickRevisionPoints.map((q) => `- [ ] ${q}`),
    ];
    return lines.join('\n');
  };

  const handleCopyMarkdown = async () => {
    if (!activeMaterial || !activeMaterial.summary) return;
    const md = buildMarkdown(activeMaterial, activeMaterial.summary);
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadMarkdown = () => {
    if (!activeMaterial || !activeMaterial.summary) return;
    const md = buildMarkdown(activeMaterial, activeMaterial.summary);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMaterial.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-summary.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeMaterial) {
    return (
      <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-10 text-center space-y-4">
        <FileText className="w-8 h-8 text-slate-400 mx-auto" />
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            No study materials available
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Upload a document or paste notes first to generate structured revision summaries.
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

  const summary = activeMaterial.summary;

  return (
    <div className="space-y-6">
      {/* Control Toolbar */}
      <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0 flex-1">
          <label htmlFor="sum-mat-select" className="text-xs font-medium text-slate-400 whitespace-nowrap">
            Study Material
          </label>
          <select
            id="sum-mat-select"
            value={activeMaterial.id}
            onChange={(e) => onSelectMaterial(e.target.value)}
            className="bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500 max-w-md truncate"
          >
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.subject})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {summary && (
            <>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Notes'}
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export .MD
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Generating Summary...
              </>
            ) : summary ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate Summary
              </>
            ) : (
              'Generate Structured Summary'
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {!summary ? (
        <div className="bg-[#131C31] border border-slate-800/90 rounded-xl p-10 text-center space-y-3">
          <h3 className="font-display text-lg font-semibold text-slate-100">
            Ready to summarize {activeMaterial.title}
          </h3>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            Click Generate Structured Summary to create an overview, key concepts, definitions
            glossary, core principles, and quick revision checklist.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Topic Overview */}
          <section className="bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-slate-50">Topic Overview</h3>
              <span className="text-xs text-slate-400 font-mono-tabular">
                {summary.detectedTopics.join(' · ')}
              </span>
            </div>
            <p className="text-[15px] text-slate-200 leading-relaxed max-w-4xl">
              {summary.topicOverview}
            </p>
          </section>

          {/* Key Concepts & Core Principles */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-50">
                Key Concepts
              </h3>
              <div className="divide-y divide-slate-800/80 border-t border-slate-800/80">
                {summary.keyConcepts.map((item, idx) => (
                  <div key={idx} className="py-3.5 space-y-1">
                    <h4 className="text-sm font-semibold text-blue-300">{item.concept}</h4>
                    <p className="text-sm text-slate-300 leading-relaxed">{item.explanation}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-50">
                Core Principles
              </h3>
              <ol className="divide-y divide-slate-800/80 border-t border-slate-800/80">
                {summary.corePrinciples.map((principle, idx) => (
                  <li key={idx} className="py-3 flex items-start gap-3 text-sm text-slate-300">
                    <span className="font-mono-tabular text-xs text-slate-400 pt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{principle}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* Definitions Table & Quick Revision Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-50">
                Definitions & Terminology
              </h3>
              <div className="overflow-x-auto border-t border-slate-800/80">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-xs text-slate-400">
                      <th className="py-2.5 pr-4 font-medium w-1/3">Term</th>
                      <th className="py-2.5 font-medium">Definition</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {summary.definitions.map((def, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-4 font-medium text-slate-100 align-top">
                          {def.term}
                        </td>
                        <td className="py-3 text-slate-300 leading-relaxed">{def.definition}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="lg:col-span-5 bg-[#131C31] border border-slate-800/90 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-50">
                Quick Revision Points
              </h3>
              <ul className="divide-y divide-slate-800/80 border-t border-slate-800/80">
                {summary.quickRevisionPoints.map((point, idx) => (
                  <li key={idx} className="py-3 flex items-start gap-2.5 text-sm text-slate-300">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
