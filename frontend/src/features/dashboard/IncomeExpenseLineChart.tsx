import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Scale,
} from 'lucide-react';
import { formatRupiah } from '../../lib/export-utils';
import { QueryErrorAlert } from '../../components/QueryErrorAlert';

export interface MonthlyTrendData {
  bulan: string;
  label: string;
  omzet: number;
  pendapatan: number;
  pendapatanLain: number;
  hpp: number;
  beban: number;
  pengeluaranBeban: number;
  totalPengeluaran: number;
  grossProfit: number;
  netProfit: number;
  kasMasuk: number;
  kasKeluar: number;
}

interface IncomeExpenseLineChartProps {
  data: MonthlyTrendData[];
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
}

type ChartMode = 'OPERASIONAL' | 'KONSOLIDASI' | 'ARUS_KAS' | 'PROFIT';

const formatRupiahCompact = (val: number): string => {
  if (!Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) {
    return `Rp ${(val / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(val / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} Jt`;
  }
  if (abs >= 1_000) {
    return `Rp ${(val / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} Rb`;
  }
  return `Rp ${val.toLocaleString('id-ID')}`;
};

export const IncomeExpenseLineChart: React.FC<IncomeExpenseLineChartProps> = ({
  data = [],
  isLoading = false,
  isError = false,
  error,
  onRetry,
}) => {
  const [mode, setMode] = useState<ChartMode>('OPERASIONAL');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const hasChartData = !isLoading && !isError && data.length > 0;

  const seriesConfig = useMemo(() => {
    switch (mode) {
      case 'OPERASIONAL':
        return {
          title: 'Alur Pendapatan Penjualan vs Beban Operasional',
          desc: 'Perbandingan omzet penjualan usaha dengan beban pengeluaran operasional (Opex).',
          seriesA: {
            key: 'omzet',
            name: 'Pendapatan Penjualan',
            color: '#059669',
            dotBg: 'bg-emerald-600',
          },
          seriesB: {
            key: 'beban',
            name: 'Beban Operasional',
            color: '#E11D48',
            dotBg: 'bg-rose-600',
          },
          diffLabel: 'Laba Operasional Usaha',
          ratioLabel: 'Rasio Beban / Omzet',
        };
      case 'KONSOLIDASI':
        return {
          title: 'Konsolidasi Total Pendapatan vs Total Pengeluaran',
          desc: 'Total penerimaan (omzet dan pendapatan lain) dibandingkan total biaya (HPP dan beban).',
          seriesA: {
            key: 'pendapatan',
            name: 'Total Pendapatan',
            color: '#0D9488',
            dotBg: 'bg-teal-600',
          },
          seriesB: {
            key: 'totalPengeluaran',
            name: 'Total Beban (HPP + Opex)',
            color: '#E11D48',
            dotBg: 'bg-rose-600',
          },
          diffLabel: 'Laba Bersih Konsolidasian',
          ratioLabel: 'Rasio Biaya / Pendapatan',
        };
      case 'ARUS_KAS':
        return {
          title: 'Arus Kas Masuk vs Kas Keluar',
          desc: 'Mutasi penerimaan dan pengeluaran dana pada akun kas dan bank.',
          seriesA: {
            key: 'kasMasuk',
            name: 'Arus Kas Masuk',
            color: '#0284C7',
            dotBg: 'bg-sky-600',
          },
          seriesB: {
            key: 'kasKeluar',
            name: 'Arus Kas Keluar',
            color: '#7C3AED',
            dotBg: 'bg-violet-600',
          },
          diffLabel: 'Arus Kas Bersih',
          ratioLabel: 'Rasio Kas Keluar / Masuk',
        };
      case 'PROFIT':
        return {
          title: 'Tren Laba Bersih & Laba Kotor',
          desc: 'Perbandingan laba bersih setelah beban operasional dengan laba kotor komoditas.',
          seriesA: {
            key: 'netProfit',
            name: 'Laba Bersih (Net Profit)',
            color: '#059669',
            dotBg: 'bg-emerald-600',
          },
          seriesB: {
            key: 'grossProfit',
            name: 'Laba Kotor Komoditas',
            color: '#2563EB',
            dotBg: 'bg-blue-600',
          },
          diffLabel: 'Selisih Laba Bersih vs Kotor',
          ratioLabel: 'Rasio Kotor / Bersih',
        };
    }
  }, [mode]);

  const summaryStats = useMemo(() => {
    if (!data.length) {
      return {
        avgA: 0,
        avgB: 0,
        totalA: 0,
        totalB: 0,
        netTotal: 0,
        ratio: 0,
      };
    }

    const totalA = data.reduce((acc, d: any) => acc + (d[seriesConfig.seriesA.key] || 0), 0);
    const totalB = data.reduce((acc, d: any) => acc + (d[seriesConfig.seriesB.key] || 0), 0);
    const avgA = totalA / data.length;
    const avgB = totalB / data.length;
    const netTotal = totalA - totalB;
    const ratio = totalA > 0 ? (totalB / totalA) * 100 : 0;

    return {
      avgA,
      avgB,
      totalA,
      totalB,
      netTotal,
      ratio,
    };
  }, [data, seriesConfig]);

  const chartLayout = useMemo(() => {
    const width = 860;
    const height = 320;
    const padLeft = 85;
    const padRight = 35;
    const padTop = 25;
    const padBottom = 45;

    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;

    if (!data || data.length === 0) {
      return {
        width,
        height,
        padLeft,
        padRight,
        padTop,
        padBottom,
        plotWidth,
        plotHeight,
        pointsA: [],
        pointsB: [],
        pathA: '',
        areaA: '',
        pathB: '',
        areaB: '',
        yTicks: [],
        xTicks: [],
        maxY: 100,
      };
    }

    let rawMax = 0;
    data.forEach((d: any) => {
      const vA = d[seriesConfig.seriesA.key] || 0;
      const vB = d[seriesConfig.seriesB.key] || 0;
      if (vA > rawMax) rawMax = vA;
      if (vB > rawMax) rawMax = vB;
    });

    const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax || 1)));
    const factor = rawMax / magnitude || 1;
    const roundFactor = Math.ceil(factor * 1.15);
    let maxY = roundFactor * magnitude;
    if (maxY === 0) maxY = 1000000;

    const tickCount = 5;
    const yTicks = Array.from({ length: tickCount + 1 }).map((_, i) => {
      const val = (maxY / tickCount) * i;
      const yPos = padTop + plotHeight - (val / maxY) * plotHeight;
      return {
        value: val,
        y: yPos,
        label: formatRupiahCompact(val),
      };
    });

    const n = data.length;
    const stepX = n > 1 ? plotWidth / (n - 1) : plotWidth;

    const pointsA = data.map((d: any, i) => {
      const v = d[seriesConfig.seriesA.key] || 0;
      const x = padLeft + i * stepX;
      const y = padTop + plotHeight - (Math.max(0, v) / maxY) * plotHeight;
      return { x, y, value: v, label: d.label || d.bulan };
    });

    const pointsB = data.map((d: any, i) => {
      const v = d[seriesConfig.seriesB.key] || 0;
      const x = padLeft + i * stepX;
      const y = padTop + plotHeight - (Math.max(0, v) / maxY) * plotHeight;
      return { x, y, value: v, label: d.label || d.bulan };
    });

    const buildBezierSpline = (pts: { x: number; y: number }[]) => {
      if (pts.length === 0) return '';
      if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;

      let path = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];

        const cp1x = p1.x + (p2.x - p0.x) / 5;
        const cp1y = p1.y + (p2.y - p0.y) / 5;
        const cp2x = p2.x - (p3.x - p1.x) / 5;
        const cp2y = p2.y - (p3.y - p1.y) / 5;

        path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
      }
      return path;
    };

    const pathA = buildBezierSpline(pointsA);
    const pathB = buildBezierSpline(pointsB);

    const baselineY = padTop + plotHeight;
    const areaA =
      pointsA.length > 0
        ? `${pathA} L ${pointsA[pointsA.length - 1].x} ${baselineY} L ${pointsA[0].x} ${baselineY} Z`
        : '';
    const areaB =
      pointsB.length > 0
        ? `${pathB} L ${pointsB[pointsB.length - 1].x} ${baselineY} L ${pointsB[0].x} ${baselineY} Z`
        : '';

    const xTicks = data.map((d: any, i) => ({
      x: padLeft + i * stepX,
      label: d.label || d.bulan,
    }));

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotWidth,
      plotHeight,
      pointsA,
      pointsB,
      pathA,
      areaA,
      pathB,
      areaB,
      yTicks,
      xTicks,
      maxY,
    };
  }, [data, seriesConfig]);

  const activePointA = hoveredIdx !== null ? chartLayout.pointsA[hoveredIdx] : null;
  const activeMonthData = hoveredIdx !== null ? data[hoveredIdx] : null;
  const isTooltipOnRightHalf =
    activePointA !== null && activePointA !== undefined && activePointA.x / chartLayout.width > 0.55;

  const modeButtons: Array<{ id: ChartMode; label: string; activeText: string }> = [
    { id: 'OPERASIONAL', label: 'Penjualan vs Beban', activeText: 'text-emerald-800' },
    { id: 'KONSOLIDASI', label: 'Konsolidasi (Total)', activeText: 'text-teal-800' },
    { id: 'ARUS_KAS', label: 'Arus Kas Masuk/Keluar', activeText: 'text-sky-800' },
    { id: 'PROFIT', label: 'Tren Laba Bersih', activeText: 'text-emerald-800' },
  ];

  const summaryPlaceholder = isLoading ? 'Memuat...' : '—';
  const emptySummaryHint = isError
    ? 'Data gagal dimuat'
    : isLoading
    ? 'Menunggu data'
    : 'Belum ada data';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6 min-w-0">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <TrendingUp aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-slate-900 text-base sm:text-lg tracking-tight">
              Grafik Alur Pendapatan & Pengeluaran
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{seriesConfig.desc}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 self-start md:self-auto">
          {modeButtons.map((btn) => {
            const isActive = mode === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setMode(btn.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 ${
                  isActive
                    ? `bg-white ${btn.activeText} shadow-sm border border-slate-200`
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 font-medium">
            <span className="truncate">Rata-rata {seriesConfig.seriesA.name}</span>
            <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full shrink-0 ${seriesConfig.seriesA.dotBg}`} />
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-900 font-mono tabular-nums">
            {hasChartData ? formatRupiahCompact(summaryStats.avgA) : summaryPlaceholder}
          </div>
          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
            {hasChartData ? `Total: ${formatRupiahCompact(summaryStats.totalA)}` : emptySummaryHint}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 font-medium">
            <span className="truncate">Rata-rata {seriesConfig.seriesB.name}</span>
            <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full shrink-0 ${seriesConfig.seriesB.dotBg}`} />
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-900 font-mono tabular-nums">
            {hasChartData ? formatRupiahCompact(summaryStats.avgB) : summaryPlaceholder}
          </div>
          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
            {hasChartData ? `Total: ${formatRupiahCompact(summaryStats.totalB)}` : emptySummaryHint}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 font-medium">
            <span className="truncate">{seriesConfig.diffLabel}</span>
            {hasChartData && summaryStats.netTotal < 0 ? (
              <ArrowDownRight aria-hidden="true" className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            ) : (
              <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
              !hasChartData
                ? 'text-slate-900'
                : summaryStats.netTotal >= 0
                ? 'text-emerald-700'
                : 'text-rose-700'
            }`}
          >
            {hasChartData ? formatRupiahCompact(summaryStats.netTotal) : summaryPlaceholder}
          </div>
          <p className="text-[11px] text-slate-500">
            {hasChartData
              ? summaryStats.netTotal >= 0
                ? 'Surplus pada periode grafik'
                : 'Defisit pada periode grafik'
              : emptySummaryHint}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 font-medium">
            <span className="truncate">{seriesConfig.ratioLabel}</span>
            <Scale aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-900 font-mono tabular-nums">
            {hasChartData ? `${summaryStats.ratio.toFixed(1)}%` : summaryPlaceholder}
          </div>
          <p className="text-[11px] text-slate-500">
            {hasChartData
              ? summaryStats.ratio <= 100
                ? 'Di bawah 100% dari pembanding'
                : 'Melebihi 100% dari pembanding'
              : emptySummaryHint}
          </p>
        </div>
      </div>

      <div className="relative border border-slate-200 rounded-2xl p-2 sm:p-4 bg-white overflow-x-auto">
        {isLoading ? (
          <div className="h-64 flex items-center justify-center text-slate-500 text-sm">
            Memuat kalkulasi kurva grafik...
          </div>
        ) : isError ? (
          <div className="py-10 px-2">
            <QueryErrorAlert
              title="Gagal memuat data grafik keuangan"
              error={error}
              onRetry={onRetry}
            />
          </div>
        ) : data.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-slate-500 text-sm">
            Data tren belum tersedia untuk periode ini.
          </div>
        ) : (
          <div className="relative w-full min-w-[320px]">
            <svg
              role="img"
              aria-label={seriesConfig.title}
              viewBox={`0 0 ${chartLayout.width} ${chartLayout.height}`}
              className="w-full h-auto overflow-visible select-none"
              style={{ maxHeight: '380px' }}
            >
              <defs>
                <linearGradient id="areaGradientA" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={seriesConfig.seriesA.color} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={seriesConfig.seriesA.color} stopOpacity="0.0" />
                </linearGradient>

                <linearGradient id="areaGradientB" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={seriesConfig.seriesB.color} stopOpacity="0.16" />
                  <stop offset="100%" stopColor={seriesConfig.seriesB.color} stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {chartLayout.yTicks.map((t, idx) => (
                <g key={idx}>
                  <line
                    x1={chartLayout.padLeft}
                    y1={t.y}
                    x2={chartLayout.width - chartLayout.padRight}
                    y2={t.y}
                    stroke="#E2E8F0"
                    strokeDasharray={idx === 0 ? 'none' : '3 4'}
                    strokeWidth="1"
                  />
                  <text
                    x={chartLayout.padLeft - 12}
                    y={t.y + 3.5}
                    textAnchor="end"
                    className="fill-slate-500 font-mono tabular-nums text-[10px]"
                  >
                    {t.label}
                  </text>
                </g>
              ))}

              {chartLayout.xTicks.map((xt, idx) => (
                <text
                  key={idx}
                  x={xt.x}
                  y={chartLayout.height - 12}
                  textAnchor="middle"
                  className={`font-mono tabular-nums text-[11px] transition-colors ${
                    hoveredIdx === idx ? 'fill-slate-900 font-bold' : 'fill-slate-500'
                  }`}
                >
                  {xt.label}
                </text>
              ))}

              {chartLayout.areaA && <path d={chartLayout.areaA} fill="url(#areaGradientA)" />}
              {chartLayout.areaB && <path d={chartLayout.areaB} fill="url(#areaGradientB)" />}

              {chartLayout.pathA && (
                <path
                  d={chartLayout.pathA}
                  fill="none"
                  stroke={seriesConfig.seriesA.color}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {chartLayout.pathB && (
                <path
                  d={chartLayout.pathB}
                  fill="none"
                  stroke={seriesConfig.seriesB.color}
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {hoveredIdx !== null && activePointA && (
                <line
                  x1={activePointA.x}
                  y1={chartLayout.padTop}
                  x2={activePointA.x}
                  y2={chartLayout.padTop + chartLayout.plotHeight}
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              )}

              {chartLayout.pointsA.map((p, idx) => (
                <circle
                  key={`ptA-${idx}`}
                  cx={p.x}
                  cy={p.y}
                  r={hoveredIdx === idx ? 6 : 4}
                  fill="#FFFFFF"
                  stroke={seriesConfig.seriesA.color}
                  strokeWidth={hoveredIdx === idx ? 3 : 2.5}
                  className="cursor-pointer"
                />
              ))}

              {chartLayout.pointsB.map((p, idx) => (
                <circle
                  key={`ptB-${idx}`}
                  cx={p.x}
                  cy={p.y}
                  r={hoveredIdx === idx ? 6 : 4}
                  fill="#FFFFFF"
                  stroke={seriesConfig.seriesB.color}
                  strokeWidth={hoveredIdx === idx ? 3 : 2.5}
                  className="cursor-pointer"
                />
              ))}

              {data.map((_, idx) => {
                const step = chartLayout.plotWidth / Math.max(1, data.length - 1);
                const colWidth = step;
                const colX = chartLayout.padLeft + idx * step - colWidth / 2;
                return (
                  <rect
                    key={`hit-${idx}`}
                    x={colX}
                    y={chartLayout.padTop}
                    width={colWidth}
                    height={chartLayout.plotHeight}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onClick={() => setHoveredIdx(idx)}
                  />
                );
              })}
            </svg>

            {hoveredIdx !== null && activeMonthData && activePointA && (
              <div
                className={`mt-3 sm:mt-0 sm:absolute sm:top-3 z-20 pointer-events-none bg-slate-900 text-white p-3.5 rounded-xl shadow-lg border border-slate-700 text-xs w-full sm:w-64 ${
                  isTooltipOnRightHalf ? 'sm:left-4' : 'sm:right-4'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-700 pb-2 mb-2">
                  <span className="font-bold text-slate-100 flex items-center gap-1.5">
                    <Calendar aria-hidden="true" className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{activeMonthData.label || activeMonthData.bulan}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                    Bulan Ke-{hoveredIdx + 1}
                  </span>
                </div>

                <div className="space-y-1.5 font-mono tabular-nums">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-300 text-[11px] flex items-center gap-1.5 font-sans">
                      <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${seriesConfig.seriesA.dotBg}`} />
                      <span>{seriesConfig.seriesA.name}:</span>
                    </span>
                    <span className="font-bold text-white text-[11px]">
                      {formatRupiah((activeMonthData as any)[seriesConfig.seriesA.key] || 0)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-300 text-[11px] flex items-center gap-1.5 font-sans">
                      <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${seriesConfig.seriesB.dotBg}`} />
                      <span>{seriesConfig.seriesB.name}:</span>
                    </span>
                    <span className="font-bold text-white text-[11px]">
                      {formatRupiah((activeMonthData as any)[seriesConfig.seriesB.key] || 0)}
                    </span>
                  </div>

                  <div className="border-t border-slate-700 pt-1.5 mt-1.5 flex justify-between items-center gap-2 text-[11px]">
                    <span className="text-slate-300 font-sans">Selisih:</span>
                    {(() => {
                      const diff =
                        ((activeMonthData as any)[seriesConfig.seriesA.key] || 0) -
                        ((activeMonthData as any)[seriesConfig.seriesB.key] || 0);
                      return (
                        <span
                          className={`font-bold ${
                            diff >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {diff >= 0 ? '+' : ''}
                          {formatRupiah(diff)}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1 border-t border-slate-100">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: seriesConfig.seriesA.color }}
            />
            <span className="font-semibold text-slate-800">{seriesConfig.seriesA.name}</span>
          </div>

          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: seriesConfig.seriesB.color }}
            />
            <span className="font-semibold text-slate-800">{seriesConfig.seriesB.name}</span>
          </div>

          <span className="text-slate-500 text-[11px]">
            Klik titik kurva atau pilih bulan untuk inspeksi detail.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {data.map((d: any, idx: number) => {
            const monthLabel = d.label || d.bulan;
            const isSelected = hoveredIdx === idx;
            return (
              <button
                key={d.bulan ?? idx}
                type="button"
                aria-pressed={isSelected}
                aria-label={`Tampilkan rincian bulan ${monthLabel}`}
                onClick={() => setHoveredIdx(isSelected ? null : idx)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 ${
                  isSelected
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                }`}
              >
                {monthLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default IncomeExpenseLineChart;
