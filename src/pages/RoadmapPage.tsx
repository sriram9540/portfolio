import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, Edit3, Plus, Trash2 } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { usePortfolio } from '../context/PortfolioContext';
import { NodeStatus, RoadmapNode } from '../types';
import {
  buildRoadmapSvgPath,
  calculateOverallRoadmapProgress,
  clampProgress,
  countRoadmapByStatus,
} from '../utils/portfolioLogic';

type RoadmapTab = 'overview' | 'path' | 'skills' | 'projects' | 'timeline';

export function RoadmapPage() {
  const {
    profile,
    roadmapNodes,
    roadmapMeta,
    projects,
    isAdmin,
    saveRoadmapNode,
    saveRoadmapMeta,
    deleteRoadmapNode,
    navigate,
  } = usePortfolio();

  const [activeTab, setActiveTab] = useState<RoadmapTab>('overview');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(roadmapMeta.currentNodeId);
  const [editMode, setEditMode] = useState(false);
  const [scrubIndex, setScrubIndex] = useState<number>(() =>
    Math.max(0, roadmapNodes.findIndex((n) => n.id === roadmapMeta.currentNodeId)),
  );
  const [countUp, setCountUp] = useState(0);
  const [draggingMarker, setDraggingMarker] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const sortedNodes = useMemo(
    () => [...roadmapNodes].sort((a, b) => a.order - b.order),
    [roadmapNodes],
  );

  const selectedNode = useMemo(
    () => sortedNodes.find((n) => n.id === selectedNodeId) || sortedNodes[0],
    [selectedNodeId, sortedNodes],
  );

  const overallPct = useMemo(() => calculateOverallRoadmapProgress(sortedNodes), [sortedNodes]);
  const statusCounts = useMemo(() => countRoadmapByStatus(sortedNodes), [sortedNodes]);
  const routePath = useMemo(() => buildRoadmapSvgPath(sortedNodes), [sortedNodes]);

  // Smooth count-up animation for overall progress
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setCountUp(overallPct);
      return;
    }
    const start = performance.now();
    const duration = 900;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setCountUp(Math.round((1 - Math.pow(1 - t, 3)) * overallPct));
      if (t < 1) raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [overallPct]);

  // Edit draft state synced to selectedNode
  const [draft, setDraft] = useState<RoadmapNode | null>(null);
  const [editError, setEditError] = useState('');
  const [metaDraft, setMetaDraft] = useState({
    weeklyHours: roadmapMeta.weeklyHours.join(', '),
    streakWeeks: roadmapMeta.streakWeeks,
    currentlyLearning: roadmapMeta.currentlyLearning.map((item) => ({ ...item })),
    currentlyBuilding: roadmapMeta.currentlyBuilding.map((item) => ({ ...item })),
  });
  const [metaError, setMetaError] = useState('');
  useEffect(() => {
    setMetaDraft({
      weeklyHours: roadmapMeta.weeklyHours.join(', '),
      streakWeeks: roadmapMeta.streakWeeks,
      currentlyLearning: roadmapMeta.currentlyLearning.map((item) => ({ ...item })),
      currentlyBuilding: roadmapMeta.currentlyBuilding.map((item) => ({ ...item })),
    });
  }, [roadmapMeta]);
  useEffect(() => {
    setDraft(selectedNode ? { ...selectedNode, skills: selectedNode.skills.map((s) => ({ ...s })) } : null);
    setEditError('');
  }, [selectedNode]);

  const handleSelectNode = (node: RoadmapNode) => {
    setSelectedNodeId(node.id);
    const idx = sortedNodes.findIndex((n) => n.id === node.id);
    if (idx >= 0) setScrubIndex(idx);
  };

  const handleSetAsCurrent = async (node: RoadmapNode) => {
    await saveRoadmapMeta({
      ...roadmapMeta,
      currentNodeId: node.id,
      markerX: node.x,
      markerY: node.y,
    });
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    const title = draft.title.trim();
    if (title.length < 2 || title.length > 120) {
      setEditError('Title must be 2-120 characters.');
      return;
    }
    if (draft.phase.trim().length > 40) {
      setEditError('Phase must be 40 characters or fewer.');
      return;
    }
    setEditError('');
    try {
      await saveRoadmapNode({
        ...draft,
        title,
        phase: draft.phase.trim(),
        summary: draft.summary.trim(),
        targetDate: draft.targetDate.trim(),
        notes: draft.notes.trim(),
        order: Number.isFinite(Number(draft.order)) ? Number(draft.order) : sortedNodes.length + 1,
        progress: draft.status === 'done' ? 100 : clampProgress(draft.progress),
        skills: draft.skills
          .map((skill) => ({ ...skill, name: skill.name.trim() }))
          .filter((skill) => skill.name.length > 0),
        relatedProjectSlugs: draft.relatedProjectSlugs.map((slug) => slug.trim()).filter(Boolean),
        x: Math.max(0, Math.min(1000, Number.isFinite(Number(draft.x)) ? Number(draft.x) : 0)),
        y: Math.max(0, Math.min(420, Number.isFinite(Number(draft.y)) ? Number(draft.y) : 0)),
      });
    } catch {
      setEditError('Save failed. Check admin permissions and try again.');
    }
  };

  const handleSaveMeta = async () => {
    const hours = metaDraft.weeklyHours
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .map(Number);
    if (hours.length === 0 || hours.some((value) => !Number.isFinite(value) || value < 0 || value > 168)) {
      setMetaError('Weekly hours must be comma-separated numbers between 0 and 168.');
      return;
    }
    const streakWeeks = Number(metaDraft.streakWeeks);
    if (!Number.isFinite(streakWeeks) || streakWeeks < 0) {
      setMetaError('Streak weeks must be zero or greater.');
      return;
    }
    const currentlyLearning = metaDraft.currentlyLearning
      .map((item) => ({
        title: item.title.trim(),
        focus: item.focus.trim(),
        progress: Math.max(0, Math.min(100, Number(item.progress) || 0)),
      }))
      .filter((item) => item.title.length > 0);
    const currentlyBuilding = metaDraft.currentlyBuilding
      .map((item) => ({
        title: item.title.trim(),
        focus: item.focus.trim(),
        ...(item.link?.trim() ? { link: item.link.trim() } : {}),
      }))
      .filter((item) => item.title.length > 0);
    setMetaError('');
    try {
      await saveRoadmapMeta({
        ...roadmapMeta,
        weeklyHours: hours,
        streakWeeks,
        currentlyLearning,
        currentlyBuilding,
      });
    } catch {
      setMetaError('Save failed. Check admin permissions and try again.');
    }
  };

  const handleAddNode = async () => {    const nextOrder = sortedNodes.length + 1;
    const newNode: RoadmapNode = {
      id: `n-${Date.now()}`,
      title: `Milestone ${nextOrder}`,
      phase: 'Phase 05',
      summary: 'Describe this milestone goal and focus topics.',
      targetDate: '2029',
      status: 'upcoming',
      progress: 0,
      order: nextOrder,
      skills: [{ name: 'Core concept', done: false }],
      relatedProjectSlugs: [],
      notes: '',
      x: Math.min(950, 90 + (nextOrder - 1) * 85),
      y: nextOrder % 2 === 0 ? 155 : 275,
    };
    await saveRoadmapNode(newNode);
    setSelectedNodeId(newNode.id);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingMarker || !isAdmin || !editMode || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.max(40, Math.min(960, Math.round(((e.clientX - rect.left) / rect.width) * 1000)));
    const y = Math.max(45, Math.min(375, Math.round(((e.clientY - rect.top) / rect.height) * 420)));
    // Snap preview on release only to keep Firestore quota tidy
    const markerEl = svgRef.current.querySelector('#live-pin-group');
    if (markerEl) markerEl.setAttribute('transform', `translate(${x}, ${y})`);
    svgRef.current.dataset.dragX = String(x);
    svgRef.current.dataset.dragY = String(y);
  };

  const handleSvgPointerUp = async () => {
    if (!draggingMarker || !svgRef.current) return;
    setDraggingMarker(false);
    const x = Number(svgRef.current.dataset.dragX || roadmapMeta.markerX);
    const y = Number(svgRef.current.dataset.dragY || roadmapMeta.markerY);
    await saveRoadmapMeta({ ...roadmapMeta, markerX: x, markerY: y });
  };

  const maxHour = Math.max(1, ...roadmapMeta.weeklyHours);
  const sparkPoints = roadmapMeta.weeklyHours
    .map((h, i) => {
      const x = (i / Math.max(1, roadmapMeta.weeklyHours.length - 1)) * 200;
      const y = 44 - (h / maxHour) * 34;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-[#F7F5F0]">
      <SeoHead
        title={`AI Engineer Roadmap — ${profile.firstName} ${profile.lastName}`}
        description="Interactive AI Engineer learning roadmap from CS foundations to LLMs, MLOps, and industry readiness."
      />

      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 lg:py-12 space-y-8">
        {/* Header Bar with Sub-Nav Pills */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-md bg-[var(--red)] text-white font-display text-xs flex items-center justify-center tracking-tighter">
                {profile.monogram}
              </span>
              <p className="micro-label text-[#8A8A85]">
                Roadmap Overview <span className="text-[var(--red)]">/</span> 2025 → 2029
              </p>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase tracking-[-0.04em] leading-[0.9]">
              Learning Route
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['overview', 'path', 'skills', 'projects', 'timeline'] as RoadmapTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-1.5 rounded-full micro-label border transition-colors ${
                  activeTab === tab
                    ? 'bg-[var(--red)] border-[var(--red)] text-white'
                    : 'border-white/15 text-[#A3A39C] hover:border-[var(--red)] hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setEditMode((e) => !e)}
                className={`ml-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full micro-label border transition-colors ${
                  editMode
                    ? 'bg-[#F7F5F0] text-[#0F0F0F] border-[#F7F5F0]'
                    : 'border-[var(--red)]/60 text-[var(--red)] hover:bg-[var(--red)] hover:text-white'
                }`}
              >
                <Edit3 size={12} />
                <span>{editMode ? 'Done Editing' : 'Edit'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Main Interactive Topographic Route Map */}
        <div className="rounded-[28px] border border-white/10 bg-[#141414] overflow-hidden relative shadow-2xl">
          <div className="absolute top-4 left-5 z-20 flex items-center gap-3 pointer-events-none">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0F0F0F]/80 backdrop-blur-md border border-white/10 micro-label text-[#F7F5F0]">
              <span className="w-2 h-2 rounded-full bg-[var(--red)]" />
              {editMode ? 'Edit Mode: drag pin or click node' : 'Click any milestone station'}
            </span>
          </div>

          <svg
            ref={svgRef}
            viewBox="0 0 1000 420"
            className={`w-full h-auto block select-none ${draggingMarker ? 'cursor-grabbing' : ''}`}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerLeave={handleSvgPointerUp}
            aria-label="Interactive AI Engineer Roadmap Path"
          >
            <defs>
              <filter id="redGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--red)" />
                <stop offset="48%" stopColor="#FF554A" />
                <stop offset="100%" stopColor="rgba(247,245,240,0.22)" />
              </linearGradient>
            </defs>

            {/* Dark Topographic Contour Lines */}
            <g stroke="rgba(247,245,240,0.05)" fill="none" strokeWidth="1.2">
              <path d="M-20 80 Q240 20 500 120 T1020 60" />
              <path d="M-20 140 Q260 90 520 185 T1020 130" />
              <path d="M-20 210 Q280 160 540 245 T1020 215" />
              <path d="M-20 290 Q240 240 500 325 T1020 280" />
              <path d="M-20 355 Q290 315 560 390 T1020 350" />
              <ellipse cx="420" cy="200" rx="180" ry="90" strokeDasharray="3 6" />
              <ellipse cx="810" cy="145" rx="150" ry="75" strokeDasharray="3 6" />
            </g>

            {/* Route Base + Glowing Signal Red Overlay */}
            <path
              d={routePath}
              fill="none"
              stroke="rgba(247,245,240,0.14)"
              strokeWidth="4"
              strokeDasharray="6 8"
            />
            <path
              d={routePath}
              fill="none"
              stroke="url(#routeGrad)"
              strokeWidth="4"
              strokeLinecap="round"
              filter="url(#redGlow)"
            />

            {/* Milestone Nodes */}
            {sortedNodes.map((node, idx) => {
              const isSelected = selectedNode?.id === node.id;
              const isCurrent = node.id === roadmapMeta.currentNodeId;
              const fillColor =
                node.status === 'done'
                  ? 'var(--red)'
                  : node.status === 'in_progress'
                    ? '#F7F5F0'
                    : '#1F1F1D';
              const strokeColor =
                node.status === 'done' || node.status === 'in_progress' || isSelected
                  ? 'var(--red)'
                  : 'rgba(247,245,240,0.35)';
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={() => handleSelectNode(node)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.title} (${node.progress}%)`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleSelectNode(node);
                  }}
                >
                  {isSelected && (
                    <circle r="20" fill="none" stroke="var(--red)" strokeWidth="1.5" opacity="0.6" />
                  )}
                  <circle
                    r={isCurrent ? 11 : 8.5}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth="2.5"
                  />
                  {node.status === 'done' && (
                    <path
                      d="M -3.5 0 L -1 2.8 L 4 -2.8"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  <text
                    y={idx % 2 === 0 ? -18 : 26}
                    textAnchor="middle"
                    fill={isSelected ? '#FFFFFF' : 'rgba(247,245,240,0.72)'}
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={isSelected ? '600' : '400'}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </text>
                </g>
              );
            })}

            {/* Pulsing YOU ARE HERE Marker */}
            <g
              id="live-pin-group"
              transform={`translate(${roadmapMeta.markerX}, ${roadmapMeta.markerY})`}
              onPointerDown={() => {
                if (isAdmin && editMode) setDraggingMarker(true);
              }}
              className={isAdmin && editMode ? 'cursor-grab' : 'pointer-events-none'}
            >
              <circle r="18" fill="var(--red)" opacity="0.28" className="pulse-ring" />
              <g transform="translate(0, -34)">
                <rect
                  x="-46"
                  y="-14"
                  width="92"
                  height="22"
                  rx="11"
                  fill="var(--red)"
                  stroke="#0F0F0F"
                  strokeWidth="2"
                />
                <text
                  x="0"
                  y="0.5"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="8.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                  letterSpacing="0.08em"
                >
                  YOU ARE HERE
                </text>
              </g>
            </g>
          </svg>
        </div>

        {/* Floating Dashboard Panels (Overview / Edit) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Selected Node Detail / Admin Editor */}
          <div className="lg:col-span-7 rounded-2xl bg-[#161616] border border-white/10 p-6 sm:p-7 space-y-5">
            {selectedNode && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="micro-label text-[var(--red)]">
                      {selectedNode.phase} <span className="text-[#8A8A85]">/</span>{' '}
                      Target {selectedNode.targetDate}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-[-0.03em] text-[#F7F5F0] mt-1">
                      {selectedNode.title}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-3xl text-[var(--red)]">
                      {selectedNode.status === 'done' ? 100 : selectedNode.progress}%
                    </p>
                    <p className="micro-label text-[#8A8A85] capitalize">
                      {selectedNode.status.replace('_', ' ')}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[var(--red)] transition-all duration-500"
                    style={{
                      width: `${selectedNode.status === 'done' ? 100 : selectedNode.progress}%`,
                    }}
                  />
                </div>

                {!editMode ? (
                  <>
                    <p className="text-sm text-[#D1D1CA] leading-relaxed">{selectedNode.summary}</p>
                    {selectedNode.notes && (
                      <p className="font-mono-code text-xs text-[#8A8A85] border-l-2 border-[var(--red)] pl-3">
                        {selectedNode.notes}
                      </p>
                    )}

                    {/* Skills Checklist */}
                    <div className="space-y-2 pt-1">
                      <p className="micro-label text-[#8A8A85]">Skills & Checkpoints</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {selectedNode.skills.map((sk) => (
                          <div
                            key={sk.name}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs ${
                              sk.done
                                ? 'border-[var(--red)]/40 bg-[var(--red)]/10 text-[#F7F5F0]'
                                : 'border-white/10 bg-white/[0.02] text-[#A3A39C]'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                                sk.done ? 'bg-[var(--red)] text-white' : 'border border-white/25'
                              }`}
                            >
                              {sk.done && <Check size={10} />}
                            </span>
                            <span>{sk.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Linked Projects */}
                    {selectedNode.relatedProjectSlugs.length > 0 && (
                      <div className="pt-2 space-y-2">
                        <p className="micro-label text-[#8A8A85]">Linked Builds</p>
                        <div className="flex flex-wrap gap-2">
                          {selectedNode.relatedProjectSlugs.map((slug) => {
                            const proj = projects.find((p) => p.slug === slug);
                            return (
                              <button
                                key={slug}
                                type="button"
                                onClick={() => navigate(`/projects/${slug}`)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/15 micro-label text-[#F7F5F0] hover:border-[var(--red)]"
                              >
                                <span>{proj?.title || slug}</span>
                                <ArrowUpRight size={12} className="text-[var(--red)]" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  draft && (
                    <div className="space-y-4 pt-2 border-t border-white/10">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="micro-label text-[#8A8A85]">Title</span>
                          <input
                            value={draft.title}
                            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="micro-label text-[#8A8A85]">Phase</span>
                          <input
                            value={draft.phase}
                            onChange={(e) => setDraft({ ...draft, phase: e.target.value })}
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="micro-label text-[#8A8A85]">Target Date</span>
                          <input
                            value={draft.targetDate}
                            onChange={(e) => setDraft({ ...draft, targetDate: e.target.value })}
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="micro-label text-[#8A8A85]">Status</span>
                          <select
                            value={draft.status}
                            onChange={(e) =>
                              setDraft({ ...draft, status: e.target.value as NodeStatus })
                            }
                            className="w-full rounded-lg bg-[#1E1E1C] border border-white/15 px-3 py-2 text-sm text-white"
                          >
                            <option value="done">Done</option>
                            <option value="in_progress">In progress</option>
                            <option value="upcoming">Upcoming</option>
                            <option value="paused">Paused</option>
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="micro-label text-[#8A8A85]">Order</span>
                          <input
                            type="number"
                            value={draft.order}
                            onChange={(e) =>
                              setDraft({ ...draft, order: Number(e.target.value) })
                            }
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="micro-label text-[#8A8A85]">
                            Progress ({draft.progress}%)
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={draft.progress}
                            onChange={(e) =>
                              setDraft({ ...draft, progress: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--red)] mt-2"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="micro-label text-[#8A8A85]">Map X (0-1000)</span>
                          <input
                            type="number"
                            min={0}
                            max={1000}
                            value={draft.x}
                            onChange={(e) => setDraft({ ...draft, x: Number(e.target.value) })}
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="micro-label text-[#8A8A85]">Map Y (0-420)</span>
                          <input
                            type="number"
                            min={0}
                            max={420}
                            value={draft.y}
                            onChange={(e) => setDraft({ ...draft, y: Number(e.target.value) })}
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="micro-label text-[#8A8A85]">Summary</span>
                          <textarea
                            rows={2}
                            value={draft.summary}
                            onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="micro-label text-[#8A8A85]">Notes</span>
                          <textarea
                            rows={2}
                            value={draft.notes}
                            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="micro-label text-[#8A8A85]">
                            Related Project Slugs (comma-separated)
                          </span>
                          <input
                            value={draft.relatedProjectSlugs.join(', ')}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                relatedProjectSlugs: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            placeholder={projects.map((p) => p.slug).slice(0, 3).join(', ')}
                            className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                          />
                        </label>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="micro-label text-[#8A8A85]">Skills</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                skills: [...draft.skills, { name: 'New skill', done: false }],
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/20 text-[10px] uppercase tracking-wider text-[#A3A39C] hover:text-white"
                          >
                            <Plus size={11} /> Add Skill
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {draft.skills.map((sk, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={sk.done}
                                onChange={(e) => {
                                  const next = [...draft.skills];
                                  next[idx] = { ...sk, done: e.target.checked };
                                  setDraft({ ...draft, skills: next });
                                }}
                                className="accent-[var(--red)]"
                              />
                              <input
                                value={sk.name}
                                onChange={(e) => {
                                  const next = [...draft.skills];
                                  next[idx] = { ...sk, name: e.target.value };
                                  setDraft({ ...draft, skills: next });
                                }}
                                className="flex-1 rounded-lg bg-white/5 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft({
                                    ...draft,
                                    skills: draft.skills.filter((_, i) => i !== idx),
                                  })
                                }
                                className="p-1.5 text-[#8A8A85] hover:text-red-400"
                                aria-label={`Remove skill ${sk.name}`}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {editError && <p role="alert" className="text-xs text-red-400">{editError}</p>}

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={handleSaveDraft}
                          className="px-4 py-2 rounded-full bg-[var(--red)] text-white micro-label font-semibold"
                        >
                          Save Node
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetAsCurrent(selectedNode)}
                          className="px-4 py-2 rounded-full border border-white/25 text-white micro-label hover:border-[var(--red)]"
                        >
                          Set as Current
                        </button>
                        <button
                          type="button"
                          onClick={handleAddNode}
                          className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-white/20 text-[#A3A39C] micro-label hover:text-white"
                        >
                          <Plus size={12} /> Add Node
                        </button>
                        {sortedNodes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteRoadmapNode(selectedNode.id)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-red-500/40 text-red-400 micro-label hover:bg-red-500/15"
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  )
                )}
              </>
            )}
          </div>

          {/* Right Panel: Overall Progress + Weekly Sparkline */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl bg-[#161616] border border-white/10 p-6 sm:p-7 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="micro-label text-[#8A8A85]">Overall Journey</p>
                  <p className="font-display text-6xl text-[var(--red)] leading-none mt-1">
                    {countUp}%
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl text-[#F7F5F0]">
                    {roadmapMeta.streakWeeks}w
                  </p>
                  <p className="micro-label text-[#8A8A85]">Active Streak</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 border-y border-white/10 py-4 text-center">
                <div>
                  <p className="font-display text-2xl text-[var(--red)]">{statusCounts.done}</p>
                  <p className="micro-label text-[#8A8A85]">Done</p>
                </div>
                <div>
                  <p className="font-display text-2xl text-[#F7F5F0]">{statusCounts.in_progress}</p>
                  <p className="micro-label text-[#8A8A85]">Active</p>
                </div>
                <div>
                  <p className="font-display text-2xl text-[#8A8A85]">{statusCounts.upcoming}</p>
                  <p className="micro-label text-[#8A8A85]">Upcoming</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="micro-label text-[#8A8A85]">Weekly Study Rhythm (hrs)</p>
                  <p className="font-mono-code text-[11px] text-[var(--red)]">
                    {roadmapMeta.weeklyHours[roadmapMeta.weeklyHours.length - 1]}h last wk
                  </p>
                </div>
                <svg viewBox="0 0 200 50" className="w-full h-14 overflow-visible">
                  <polyline
                    points={sparkPoints}
                    fill="none"
                    stroke="var(--red)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {roadmapMeta.weeklyHours.map((h, i) => {
                    const x = (i / Math.max(1, roadmapMeta.weeklyHours.length - 1)) * 200;
                    const y = 44 - (h / maxHour) * 34;
                    return <circle key={i} cx={x} cy={y} r="3" fill="#F7F5F0" stroke="var(--red)" strokeWidth="1.5" />;
                  })}
                </svg>
              </div>
            </div>

            {isAdmin && editMode && (
              <div className="rounded-2xl bg-[#161616] border border-[var(--red)]/40 p-5 space-y-4">
                <div>
                  <p className="micro-label text-[var(--red)]">Edit Roadmap Stats</p>
                  <p className="text-[11px] text-[#8A8A85] mt-1">
                    Weekly study hours, streak, currently learning, and currently building.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="micro-label text-[#8A8A85]">Weekly Hours</span>
                    <input
                      value={metaDraft.weeklyHours}
                      onChange={(e) =>
                        setMetaDraft({ ...metaDraft, weeklyHours: e.target.value })
                      }
                      placeholder="6, 8, 7, 10, 9, 11, 12, 10"
                      className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="micro-label text-[#8A8A85]">Streak Weeks</span>
                    <input
                      type="number"
                      min={0}
                      value={metaDraft.streakWeeks}
                      onChange={(e) =>
                        setMetaDraft({ ...metaDraft, streakWeeks: Number(e.target.value) })
                      }
                      className="w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="micro-label text-[#8A8A85]">Currently Learning</span>
                    <button
                      type="button"
                      onClick={() =>
                        setMetaDraft({
                          ...metaDraft,
                          currentlyLearning: [
                            ...metaDraft.currentlyLearning,
                            { title: '', focus: '', progress: 0 },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/20 text-[10px] uppercase tracking-wider text-[#A3A39C] hover:text-white"
                    >
                      <Plus size={11} /> Add
                    </button>
                  </div>
                  {metaDraft.currentlyLearning.map((item, index) => (
                    <div key={index} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        value={item.title}
                        onChange={(e) => {
                          const next = [...metaDraft.currentlyLearning];
                          next[index] = { ...item, title: e.target.value };
                          setMetaDraft({ ...metaDraft, currentlyLearning: next });
                        }}
                        placeholder="Title"
                        className="sm:col-span-4 rounded-lg bg-white/5 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        value={item.focus}
                        onChange={(e) => {
                          const next = [...metaDraft.currentlyLearning];
                          next[index] = { ...item, focus: e.target.value };
                          setMetaDraft({ ...metaDraft, currentlyLearning: next });
                        }}
                        placeholder="Focus"
                        className="sm:col-span-5 rounded-lg bg-white/5 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={item.progress}
                        onChange={(e) => {
                          const next = [...metaDraft.currentlyLearning];
                          next[index] = { ...item, progress: Number(e.target.value) };
                          setMetaDraft({ ...metaDraft, currentlyLearning: next });
                        }}
                        className="sm:col-span-2 rounded-lg bg-white/5 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setMetaDraft({
                            ...metaDraft,
                            currentlyLearning: metaDraft.currentlyLearning.filter(
                              (_, i) => i !== index,
                            ),
                          })
                        }
                        className="sm:col-span-1 p-1.5 text-[#8A8A85] hover:text-red-400"
                        aria-label="Remove learning item"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="micro-label text-[#8A8A85]">Currently Building</span>
                    <button
                      type="button"
                      onClick={() =>
                        setMetaDraft({
                          ...metaDraft,
                          currentlyBuilding: [
                            ...metaDraft.currentlyBuilding,
                            { title: '', focus: '', link: '' },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/20 text-[10px] uppercase tracking-wider text-[#A3A39C] hover:text-white"
                    >
                      <Plus size={11} /> Add
                    </button>
                  </div>
                  {metaDraft.currentlyBuilding.map((item, index) => (
                    <div key={index} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        value={item.title}
                        onChange={(e) => {
                          const next = [...metaDraft.currentlyBuilding];
                          next[index] = { ...item, title: e.target.value };
                          setMetaDraft({ ...metaDraft, currentlyBuilding: next });
                        }}
                        placeholder="Title"
                        className="sm:col-span-4 rounded-lg bg-white/5 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        value={item.focus}
                        onChange={(e) => {
                          const next = [...metaDraft.currentlyBuilding];
                          next[index] = { ...item, focus: e.target.value };
                          setMetaDraft({ ...metaDraft, currentlyBuilding: next });
                        }}
                        placeholder="Focus"
                        className="sm:col-span-5 rounded-lg bg-white/5 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        value={item.link || ''}
                        onChange={(e) => {
                          const next = [...metaDraft.currentlyBuilding];
                          next[index] = { ...item, link: e.target.value };
                          setMetaDraft({ ...metaDraft, currentlyBuilding: next });
                        }}
                        placeholder="Link"
                        className="sm:col-span-2 rounded-lg bg-white/5 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setMetaDraft({
                            ...metaDraft,
                            currentlyBuilding: metaDraft.currentlyBuilding.filter(
                              (_, i) => i !== index,
                            ),
                          })
                        }
                        className="sm:col-span-1 p-1.5 text-[#8A8A85] hover:text-red-400"
                        aria-label="Remove building item"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>

                {metaError && <p role="alert" className="text-xs text-red-400">{metaError}</p>}
                <button
                  type="button"
                  onClick={handleSaveMeta}
                  className="px-4 py-2 rounded-full bg-[var(--red)] text-white micro-label font-semibold"
                >
                  Save Roadmap Stats
                </button>
              </div>
            )}

            {/* Currently Learning / Building */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              <div className="rounded-2xl bg-[#161616] border border-white/10 p-5 space-y-3">
                <p className="micro-label text-[var(--red)]">Currently Learning</p>
                {roadmapMeta.currentlyLearning.map((item) => (
                  <div key={item.title} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span>{item.title}</span>
                      <span className="font-mono-code text-[var(--red)]">{item.progress}%</span>
                    </div>
                    <p className="text-[11px] text-[#8A8A85]">{item.focus}</p>
                    <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-[var(--red)]" style={{ width: `${item.progress}%` }} />
                    </div>
                  </div>
                ))}
                {roadmapMeta.currentlyBuilding.length > 0 && (
                  <div className="pt-3 mt-3 border-t border-white/10 space-y-3">
                    <p className="micro-label text-[var(--red)]">Currently Building</p>
                    {roadmapMeta.currentlyBuilding.map((item) => (
                      <div key={item.title} className="space-y-1">
                        {item.link ? (
                          <a
                            href={item.link}
                            target={item.link.startsWith('http') ? '_blank' : undefined}
                            rel={item.link.startsWith('http') ? 'noopener noreferrer' : undefined}
                            className="flex items-center justify-between gap-2 text-xs font-medium hover:text-[var(--red)] transition-colors"
                          >
                            <span>{item.title}</span>
                            <ArrowUpRight size={12} className="shrink-0" />
                          </a>
                        ) : (
                          <p className="flex items-center justify-between gap-2 text-xs font-medium">
                            <span>{item.title}</span>
                          </p>
                        )}
                        <p className="text-[11px] text-[#8A8A85]">{item.focus}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Scrubbable Milestone Timeline */}
        <div className="rounded-2xl bg-[#161616] border border-white/10 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="micro-label text-[var(--red)]">Milestone Timeline Scrubber</p>
            <p className="font-mono-code text-xs text-[#F7F5F0]">
              {sortedNodes[scrubIndex]?.targetDate} — {sortedNodes[scrubIndex]?.title}
            </p>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, sortedNodes.length - 1)}
            value={scrubIndex}
            aria-label="Scrub roadmap timeline"
            onChange={(e) => {
              const i = Number(e.target.value);
              setScrubIndex(i);
              if (sortedNodes[i]) setSelectedNodeId(sortedNodes[i].id);
            }}
            className="w-full accent-[var(--red)]"
          />
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 pt-1">
            {sortedNodes.map((n, i) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleSelectNode(n)}
                className={`text-left p-2 rounded-lg border transition-colors ${
                  selectedNode?.id === n.id
                    ? 'border-[var(--red)] bg-[var(--red)]/12 text-white'
                    : 'border-white/5 hover:border-white/20 text-[#8A8A85]'
                }`}
              >
                <p className="font-mono-code text-[9px] text-[var(--red)]">
                  {String(i + 1).padStart(2, '0')}
                </p>
                <p className="text-[11px] font-medium truncate">{n.targetDate}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
