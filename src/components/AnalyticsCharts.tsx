import React from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import type { QuizAttempt, TopicAccuracy } from '../types/study';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler
);

interface ScoreTrendChartProps {
  attempts: QuizAttempt[];
}

export function ScoreTrendChart({ attempts }: ScoreTrendChartProps) {
  const ordered = [...attempts].slice(0, 12).reverse();

  if (ordered.length === 0) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-center px-6">
        <p className="text-sm font-medium text-slate-300">No quiz attempts recorded yet</p>
        <p className="text-xs text-slate-500 mt-1">
          Complete a quiz to track score trends over time.
        </p>
      </div>
    );
  }

  const data = {
    labels: ordered.map((a, idx) => {
      const dateStr = new Date(a.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      return `#${idx + 1} · ${dateStr}`;
    }),
    datasets: [
      {
        label: 'Score (%)',
        data: ordered.map((a) => a.scorePercent),
        borderColor: '#60A5FA',
        backgroundColor: 'rgba(59, 130, 246, 0.14)',
        borderWidth: 2,
        pointRadius: 4,
        pointBackgroundColor: '#3B82F6',
        pointBorderColor: '#0F172A',
        pointBorderWidth: 1.5,
        tension: 0.25,
        fill: true,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0F172A',
        borderColor: 'rgba(148, 163, 184, 0.25)',
        borderWidth: 1,
        titleColor: '#F8FAFC',
        bodyColor: '#CBD5E1',
        padding: 10,
      },
    },
    scales: {
      y: {
        min: 0,
        max: 100,
        ticks: {
          color: '#94A3B8',
          stepSize: 25,
          callback: (value: string | number) => `${value}%`,
        },
        grid: {
          color: 'rgba(148, 163, 184, 0.08)',
        },
      },
      x: {
        ticks: {
          color: '#94A3B8',
          maxRotation: 0,
          autoSkip: true,
        },
        grid: {
          display: false,
        },
      },
    },
  };

  return (
    <div className="h-64 w-full">
      <Line data={data} options={options} />
    </div>
  );
}

interface TopicAccuracyChartProps {
  topics: TopicAccuracy[];
}

export function TopicAccuracyChart({ topics }: TopicAccuracyChartProps) {
  const displayTopics = topics.slice(0, 8);

  if (displayTopics.length === 0) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-center px-6">
        <p className="text-sm font-medium text-slate-300">No topic breakdown available</p>
        <p className="text-xs text-slate-500 mt-1">
          Topic accuracy metrics appear automatically after your first graded assessment.
        </p>
      </div>
    );
  }

  const data = {
    labels: displayTopics.map((t) =>
      t.topic.length > 26 ? `${t.topic.slice(0, 24)}…` : t.topic
    ),
    datasets: [
      {
        label: 'Accuracy (%)',
        data: displayTopics.map((t) => t.accuracy),
        backgroundColor: displayTopics.map((t) =>
          t.accuracy >= 75
            ? 'rgba(16, 185, 129, 0.72)'
            : t.accuracy >= 50
            ? 'rgba(245, 158, 11, 0.72)'
            : 'rgba(239, 68, 68, 0.72)'
        ),
        borderRadius: 4,
        barThickness: 18,
      },
    ],
  };

  const options = {
    indexAxis: 'y' as const,
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0F172A',
        borderColor: 'rgba(148, 163, 184, 0.25)',
        borderWidth: 1,
        titleColor: '#F8FAFC',
        bodyColor: '#CBD5E1',
        padding: 10,
      },
    },
    scales: {
      x: {
        min: 0,
        max: 100,
        ticks: {
          color: '#94A3B8',
          stepSize: 25,
          callback: (value: string | number) => `${value}%`,
        },
        grid: {
          color: 'rgba(148, 163, 184, 0.08)',
        },
      },
      y: {
        ticks: {
          color: '#CBD5E1',
          font: { size: 11 },
        },
        grid: {
          display: false,
        },
      },
    },
  };

  return (
    <div className="h-64 w-full">
      <Bar data={data} options={options} />
    </div>
  );
}
