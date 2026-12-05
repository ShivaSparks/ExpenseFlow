import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { expenseRepository } from '../../data/repositoryClient';
import { formatINR, formatMonthTitle, getMonthKey } from '../../lib/format';
import {
  CATEGORY_ICON_OPTIONS,
  CategoryIcon,
  suggestIconForCategoryName,
} from '../../lib/icons';
import type { Category, CategoryIconName, Entry, Group } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

const GROUP_COLOR_SWATCHES = [
  '#C6FF3D',
  '#38BDF8',
  '#FB923C',
  '#A78BFA',
  '#94A3B8',
  '#34D399',
  '#F472B6',
  '#FBBF24',
];

interface CategoriesGroupsSectionProps {
  categories: Category[];
  groups: Group[];
  entries: Entry[];
  selectedMonth: string;
  highlightRequestKey?: number;
  onHighlightConsumed?: () => void;
  onNotify: (message: string, tone?: 'lime' | 'neutral' | 'coral') => void;
}

interface DropTarget {
  groupId: string;
  insertIndex: number;
}

interface GuideArrowState {
  runId: number;
  kind: 'category' | 'group';
  targetId: string;
  targetName: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
  c1: { x: number; y: number };
  c2: { x: number; y: number };
  pathD: string;
}

function MagicGuideOverlay({
  guide,
  touched,
  onTouch,
}: {
  guide: GuideArrowState;
  touched: boolean;
  onTouch: () => void;
}) {
  const pathRef = useRef<SVGPathElement | null>(null);
  const glowPathRef = useRef<SVGPathElement | null>(null);
  const tipRef = useRef<SVGGElement | null>(null);
  const spark1Ref = useRef<SVGCircleElement | null>(null);
  const spark2Ref = useRef<SVGCircleElement | null>(null);
  const spark3Ref = useRef<SVGCircleElement | null>(null);
  const onTouchRef = useRef(onTouch);
  onTouchRef.current = onTouch;

  useEffect(() => {
    let rafId = 0;
    let startTime: number | null = null;
    let touchedFired = false;
    const durationMs = 1350;

    const step = (now: number) => {
      const pathEl = pathRef.current;
      if (!pathEl) {
        rafId = requestAnimationFrame(step);
        return;
      }

      const totalLen = pathEl.getTotalLength();
      if (!totalLen || !Number.isFinite(totalLen)) {
        rafId = requestAnimationFrame(step);
        return;
      }

      if (startTime === null) {
        startTime = now;
      }

      const raw = Math.max(0, Math.min(1, (now - startTime) / durationMs));
      // Smooth slow glide with gentle deceleration at the touch point
      const eased = 1 - Math.pow(1 - raw, 3);
      const currentLen = eased * totalLen;

      pathEl.style.strokeDasharray = `${totalLen}`;
      pathEl.style.strokeDashoffset = `${totalLen * (1 - eased)}`;

      if (glowPathRef.current) {
        glowPathRef.current.style.strokeDasharray = `${totalLen}`;
        glowPathRef.current.style.strokeDashoffset = `${totalLen * (1 - eased)}`;
      }

      const pt = pathEl.getPointAtLength(currentLen);
      const prev = pathEl.getPointAtLength(Math.max(0, currentLen - 3));
      const angleDeg = (Math.atan2(pt.y - prev.y, pt.x - prev.x) * 180) / Math.PI;

      if (tipRef.current) {
        tipRef.current.setAttribute(
          'transform',
          `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`
        );
        tipRef.current.style.opacity = raw > 0.02 ? '1' : '0';
      }

      const sparks = [
        { ref: spark1Ref.current, offset: 14 },
        { ref: spark2Ref.current, offset: 30 },
        { ref: spark3Ref.current, offset: 48 },
      ];
      for (const s of sparks) {
        if (!s.ref) continue;
        const slen = currentLen - s.offset;
        if (slen > 0 && raw < 0.99) {
          const sp = pathEl.getPointAtLength(slen);
          s.ref.setAttribute('cx', sp.x.toFixed(2));
          s.ref.setAttribute('cy', sp.y.toFixed(2));
          s.ref.style.opacity = '0.85';
        } else {
          s.ref.style.opacity = '0';
        }
      }

      if (!touchedFired && raw >= 0.94) {
        touchedFired = true;
        onTouchRef.current();
      }

      if (raw < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [guide.runId]);

  const filterId = `magic-arrow-glow-${guide.runId}`;
  const color = guide.kind === 'category' ? 'var(--accent)' : '#A78BFA';
  const sparkLight = guide.kind === 'category' ? '#FFFFFF' : '#DDD6FE';

  return (
    <motion.svg
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      aria-hidden="true"
      className="absolute inset-0 !m-0 w-full h-full pointer-events-none z-40 overflow-visible"
    >
      <defs>
        <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Soft aura trail */}
      <path
        ref={glowPathRef}
        d={guide.pathD}
        fill="none"
        stroke={color}
        strokeWidth={7}
        strokeLinecap="round"
        strokeOpacity={0.26}
        filter={`url(#${filterId})`}
      />

      {/* Crisp luminous curved path */}
      <path
        ref={pathRef}
        d={guide.pathD}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        filter={`url(#${filterId})`}
      />

      {/* Origin ember */}
      <circle cx={guide.start.x} cy={guide.start.y} r={4} fill={color} opacity={0.75} />

      {/* Stardust trailing particles */}
      <circle ref={spark1Ref} r={2.6} fill={sparkLight} opacity={0} />
      <circle ref={spark2Ref} r={2} fill={color} opacity={0} />
      <circle ref={spark3Ref} r={1.4} fill={color} opacity={0} />

      {/* Traveling arrowhead */}
      <g ref={tipRef} opacity={0} filter={`url(#${filterId})`}>
        <path d="M -10 -5.5 L 2 0 L -10 5.5 L -7 0 Z" fill={color} />
      </g>

      {/* Touch ripple at contact point */}
      {touched && (
        <>
          <motion.circle
            cx={guide.end.x}
            cy={guide.end.y}
            initial={{ r: 4, opacity: 0.9 }}
            animate={{ r: 28, opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            fill="none"
            stroke={color}
            strokeWidth={2}
          />
          <motion.circle
            cx={guide.end.x}
            cy={guide.end.y}
            initial={{ r: 2, opacity: 1 }}
            animate={{ r: 5, opacity: 0.9 }}
            transition={{ duration: 0.3 }}
            fill={color}
          />
        </>
      )}
    </motion.svg>
  );
}

function VisualIconGrid({
  selected,
  onSelect,
}: {
  selected: CategoryIconName;
  onSelect: (icon: CategoryIconName) => void;
}) {
  return (
    <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5 pt-1">
      {CATEGORY_ICON_OPTIONS.map((opt) => {
        const active = opt.value === selected;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.label}
            aria-label={opt.label}
            aria-pressed={active}
            onClick={() => onSelect(opt.value)}
            className={`min-h-[38px] rounded-xl flex items-center justify-center border transition-all cursor-pointer ${active
              ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] shadow-[0_0_14px_var(--accent-glow)]'
              : 'bg-[#14141F] text-[#EDE8DF] border-[#EDE8DF]/10 hover:border-[#EDE8DF]/30'
              }`}
          >
            <CategoryIcon name={opt.value} className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
}

interface OutlineMorphBox {
  cardW: number;
  cardH: number;
  btnLeft: number;
  btnTop: number;
  btnW: number;
  btnH: number;
}

function measureOutlineMorphBox(
  cardEl: HTMLDivElement | null,
  btnEl: HTMLButtonElement | null
): OutlineMorphBox | null {
  if (!cardEl || !btnEl) return null;
  const cRect = cardEl.getBoundingClientRect();
  const bRect = btnEl.getBoundingClientRect();
  if (cRect.width <= 0 || cRect.height <= 0 || bRect.width <= 0 || bRect.height <= 0) {
    return null;
  }
  return {
    cardW: cRect.width,
    cardH: cRect.height,
    btnLeft: bRect.left - cRect.left,
    btnTop: bRect.top - cRect.top,
    btnW: bRect.width,
    btnH: bRect.height,
  };
}

export function CategoriesGroupsSection({
  categories,
  groups,
  entries,
  selectedMonth,
  highlightRequestKey = 0,
  onHighlightConsumed,
  onNotify,
}: CategoriesGroupsSectionProps) {
  // New category form
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState<CategoryIconName>('coffee');
  const [iconManuallyPicked, setIconManuallyPicked] = useState(false);
  const [showNewIconPicker, setShowNewIconPicker] = useState(false);
  const [newCatGroupId, setNewCatGroupId] = useState(groups[0]?.id ?? 'group-other');
  const [newCatLumpy, setNewCatLumpy] = useState(false);

  // New group form
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupColor, setNewGroupColor] = useState(GROUP_COLOR_SWATCHES[5]);

  // Inline edit category (name + icon)
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catNameDraft, setCatNameDraft] = useState('');
  const [catIconDraft, setCatIconDraft] = useState<CategoryIconName>('tag');

  // Inline rename & delete confirm group
  const [renamingGroupId, setRenamingGroupId] = useState<string | null>(null);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(null);
  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);

  // Window-based pointer drag & drop (works reliably for both intra-group reorder & cross-group move)
  const [draggingCat, setDraggingCat] = useState<Category | null>(null);
  const [dragPointer, setDragPointer] = useState<{ x: number; y: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const addCategoryCardRef = useRef<HTMLDivElement | null>(null);
  const addGroupCardRef = useRef<HTMLDivElement | null>(null);
  const groupElRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const catRowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const catHelpBtnRef = useRef<HTMLButtonElement | null>(null);
  const groupHelpBtnRef = useRef<HTMLButtonElement | null>(null);
  const guideTimerRef = useRef<number | null>(null);
  const guideScrollTimerRef = useRef<number | null>(null);
  const tourTimersRef = useRef<number[]>([]);
  const completedHighlightKeyRef = useRef(0);
  const guideSeqRef = useRef(0);
  const dropTargetRef = useRef<DropTarget | null>(null);
  const cleanupDragRef = useRef<(() => void) | null>(null);

  const [guide, setGuide] = useState<GuideArrowState | null>(null);
  const [guideTouched, setGuideTouched] = useState(false);
  const [outlineBox, setOutlineBox] = useState<OutlineMorphBox | null>(null);
  const [tourPhase, setTourPhase] = useState<
    | 'idle'
    | 'cat-outline'
    | 'cat-shrink'
    | 'cat-active'
    | 'group-outline'
    | 'group-shrink'
    | 'group-active'
  >('idle');

  const clearTourTimers = () => {
    tourTimersRef.current.forEach((id) => window.clearTimeout(id));
    tourTimersRef.current = [];
  };

  const cancelTour = () => {
    clearTourTimers();
    setOutlineBox(null);
    setTourPhase('idle');
    onHighlightConsumed?.();
  };

  useEffect(() => {
    return () => {
      cleanupDragRef.current?.();
      clearTourTimers();
      if (guideTimerRef.current) window.clearTimeout(guideTimerRef.current);
      if (guideScrollTimerRef.current) window.clearTimeout(guideScrollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!highlightRequestKey || highlightRequestKey === completedHighlightKeyRef.current) return;

    clearTourTimers();
    setGuide(null);
    setGuideTouched(false);

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      tourTimersRef.current.push(id);
    };

    // Wait 1 frame so card & button bounds are painted before measuring box-to-pill morph
    schedule(() => {
      addCategoryCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const catBox = measureOutlineMorphBox(addCategoryCardRef.current, catHelpBtnRef.current);
      if (catBox) setOutlineBox(catBox);
      setTourPhase('cat-outline');
    }, 30);

    // Resize big Add Category outline smoothly straight into the "What's this?" button
    schedule(() => {
      completedHighlightKeyRef.current = highlightRequestKey;
      const freshCatBox = measureOutlineMorphBox(addCategoryCardRef.current, catHelpBtnRef.current);
      if (freshCatBox) setOutlineBox(freshCatBox);
      setTourPhase('cat-shrink');
    }, 680);

    // Auto-click "What's this?" for Category and run category spotlight guide
    schedule(() => {
      setOutlineBox(null);
      setTourPhase('cat-active');
      triggerGuide('category', 2700);
    }, 1080);

    // Stage 2: Highlight Add Group -> resize/shrink into Group's "What's this?" -> auto-trigger group guide
    schedule(() => {
      setGuide(null);
      setGuideTouched(false);
      addGroupCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const grpBox = measureOutlineMorphBox(addGroupCardRef.current, groupHelpBtnRef.current);
      if (grpBox) setOutlineBox(grpBox);
      setTourPhase('group-outline');
    }, 3950);

    schedule(() => {
      const freshGrpBox = measureOutlineMorphBox(addGroupCardRef.current, groupHelpBtnRef.current);
      if (freshGrpBox) setOutlineBox(freshGrpBox);
      setTourPhase('group-shrink');
    }, 4600);

    schedule(() => {
      setOutlineBox(null);
      setTourPhase('group-active');
      triggerGuide('group', 2700);
    }, 5000);

    schedule(() => {
      setOutlineBox(null);
      setTourPhase('idle');
      onHighlightConsumed?.();
    }, 7850);

    return () => {
      clearTourTimers();
    };
  }, [highlightRequestKey]);

  useEffect(() => {
    if (!guide) return;

    const handleDismiss = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setGuide(null);
        setGuideTouched(false);
      }
    };
    let lastWidth = window.innerWidth;
    const handleResize = () => {
      if (Math.abs(window.innerWidth - lastWidth) > 2) {
        lastWidth = window.innerWidth;
        setGuide(null);
        setGuideTouched(false);
      }
    };

    window.addEventListener('keydown', handleDismiss);
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('keydown', handleDismiss);
      window.removeEventListener('resize', handleResize);
    };
  }, [guide]);

  const triggerGuide = (kind: 'category' | 'group', durationMs = 4200) => {
    if (guideTimerRef.current) {
      window.clearTimeout(guideTimerRef.current);
      guideTimerRef.current = null;
    }
    if (guideScrollTimerRef.current) {
      window.clearTimeout(guideScrollTimerRef.current);
      guideScrollTimerRef.current = null;
    }

    const btnEl = kind === 'category' ? catHelpBtnRef.current : groupHelpBtnRef.current;
    const containerEl = containerRef.current;
    if (!btnEl || !containerEl) return;

    let targetId = '';
    let targetName = '';
    let targetEl: HTMLDivElement | undefined;

    const btnRect = btnEl.getBoundingClientRect();
    const preferredCenterX = btnRect.right - 160;

    if (kind === 'category') {
      let bestScore = Infinity;
      for (const cat of categories) {
        if (cat.archived) continue;
        const el = catRowRefs.current.get(cat.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const centerDist = Math.abs(r.left + r.width * 0.5 - preferredCenterX);
        const score = centerDist * 0.4 + Math.max(0, r.top);
        if (score < bestScore) {
          bestScore = score;
          targetId = cat.id;
          targetName = cat.name;
          targetEl = el;
        }
      }
      if (!targetEl) {
        onNotify('Add a category below first to highlight it.', 'neutral');
        return;
      }
    } else {
      let bestScore = Infinity;
      for (const grp of groups) {
        const el = groupElRefs.current.get(grp.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const centerDist = Math.abs(r.left + r.width * 0.5 - preferredCenterX);
        const score = centerDist * 0.4 + Math.max(0, r.top);
        if (score < bestScore) {
          bestScore = score;
          targetId = grp.id;
          targetName = grp.name;
          targetEl = el;
        }
      }
      if (!targetEl) {
        onNotify('Create a group first to highlight it.', 'neutral');
        return;
      }
    }

    const computeAndShow = () => {
      if (!btnEl || !targetEl || !containerRef.current) return;
      const cRect = containerRef.current.getBoundingClientRect();
      const bRect = btnEl.getBoundingClientRect();
      const tRect = targetEl.getBoundingClientRect();

      const start = {
        x: bRect.left - cRect.left + bRect.width * 0.5,
        y: bRect.bottom - cRect.top + 4,
      };
      const end =
        kind === 'category'
          ? {
            x: tRect.left - cRect.left + Math.min(tRect.width * 0.65, tRect.width - 48),
            y: tRect.top - cRect.top + 6,
          }
          : {
            x: tRect.left - cRect.left + Math.min(tRect.width * 0.65, tRect.width - 56),
            y: tRect.top - cRect.top + 10,
          };

      const dy = end.y - start.y;
      const c1 = {
        x: start.x + 12,
        y: start.y + Math.max(70, dy * 0.38),
      };
      const c2 = {
        x: end.x + 28,
        y: end.y - Math.max(72, Math.abs(dy) * 0.3),
      };
      const pathD = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;

      const runId = ++guideSeqRef.current;
      setGuideTouched(false);
      setGuide({ runId, kind, targetId, targetName, start, end, c1, c2, pathD });

      guideTimerRef.current = window.setTimeout(() => {
        setGuide(null);
        setGuideTouched(false);
      }, durationMs);
    };

    const tRect = targetEl.getBoundingClientRect();
    const headerOutOfView = tRect.top < 72 || tRect.top > window.innerHeight - 96;
    if (headerOutOfView) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      guideScrollTimerRef.current = window.setTimeout(computeAndShow, 260);
    } else {
      computeAndShow();
    }
  };

  const lifetimeCountByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) {
      map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  const monthStatsByCat = useMemo(() => {
    const map = new Map<string, { count: number; totalPaise: number }>();
    for (const e of entries) {
      if (getMonthKey(e.date) !== selectedMonth) continue;
      const cur = map.get(e.categoryId) ?? { count: 0, totalPaise: 0 };
      cur.count += 1;
      cur.totalPaise += e.amountPaise;
      map.set(e.categoryId, cur);
    }
    return map;
  }, [entries, selectedMonth]);

  const activeCategories = useMemo(() => categories.filter((c) => !c.archived), [categories]);
  const archivedCategories = useMemo(() => categories.filter((c) => c.archived), [categories]);

  const handleNewCatNameChange = (val: string) => {
    setNewCatName(val);
    if (!iconManuallyPicked) {
      const suggested = suggestIconForCategoryName(val);
      if (suggested) setNewCatIcon(suggested);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    if (!clean) return;
    await expenseRepository.addCategory({
      name: clean,
      icon: newCatIcon,
      lumpy: newCatLumpy,
      groupId: newCatGroupId || 'group-other',
    });
    setNewCatName('');
    setNewCatLumpy(false);
    setIconManuallyPicked(false);
    setShowNewIconPicker(false);
    onNotify(`Added category "${clean}"`, 'lime');
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newGroupName.trim();
    if (!clean) return;
    await expenseRepository.addGroup({ name: clean, color: newGroupColor });
    setNewGroupName('');
    onNotify(`Created group "${clean}"`, 'lime');
  };

  const moveCategoryToGroup = async (catId: string, targetGroupId: string) => {
    const cat = categories.find((c) => c.id === catId);
    if (!cat || cat.groupId === targetGroupId) return;
    const targetMembers = activeCategories.filter((c) => c.groupId === targetGroupId);
    await expenseRepository.updateCategory(catId, {
      groupId: targetGroupId,
      order: targetMembers.length,
    });
    const grp = groups.find((g) => g.id === targetGroupId);
    onNotify(`Moved ${cat.name} to ${grp?.name ?? 'group'} (entries unchanged)`, 'lime');
  };

  const handleArchiveOrDelete = async (cat: Category) => {
    const res = await expenseRepository.archiveOrDeleteCategory(cat.id);
    if (res.archived) {
      onNotify(`Archived "${cat.name}" (past entries preserved)`, 'neutral');
    } else {
      onNotify(`Deleted unused category "${cat.name}"`, 'neutral');
    }
  };

  const handleDeleteGroup = async (group: Group) => {
    if (groups.length <= 1 || deletingGroupId) return;
    setDeletingGroupId(group.id);
    try {
      const res = await expenseRepository.deleteGroup(group.id);
      setConfirmDeleteGroupId(null);
      if (res.movedCategoriesCount > 0 && res.fallbackGroupName) {
        onNotify(
          `Deleted ${group.name} · moved ${res.movedCategoriesCount} ${
            res.movedCategoriesCount === 1 ? 'category' : 'categories'
          } to ${res.fallbackGroupName}`,
          'neutral'
        );
      } else {
        onNotify(`Deleted group ${group.name}`, 'neutral');
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete group.', 'coral');
    } finally {
      setDeletingGroupId(null);
    }
  };

  const computeDropTarget = (clientX: number, clientY: number, draggedCat: Category): DropTarget | null => {
    let matchedGroupId: string | null = null;
    for (const grp of groups) {
      const el = groupElRefs.current.get(grp.id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left - 12 &&
        clientX <= rect.right + 12 &&
        clientY >= rect.top - 12 &&
        clientY <= rect.bottom + 12
      ) {
        matchedGroupId = grp.id;
        break;
      }
    }
    if (!matchedGroupId) return null;

    const groupMembers = activeCategories.filter((c) => c.groupId === matchedGroupId);
    const oldIndexInGroup = groupMembers.findIndex((c) => c.id === draggedCat.id);
    const siblings = groupMembers.filter((c) => c.id !== draggedCat.id);

    let insertIndex = siblings.length;
    for (let i = 0; i < siblings.length; i++) {
      const rowEl = catRowRefs.current.get(siblings[i].id);
      if (!rowEl) continue;
      const r = rowEl.getBoundingClientRect();

      // Directional bias within the same group:
      // Dragging UP onto a row above -> snap BEFORE it as soon as pointer enters its bottom 80%
      // Dragging DOWN onto a row below -> only stay before it if pointer is in its top 20%
      const siblingOrigIdx = groupMembers.findIndex((c) => c.id === siblings[i].id);
      let thresholdY = r.top + r.height / 2;
      if (oldIndexInGroup !== -1) {
        thresholdY =
          oldIndexInGroup > siblingOrigIdx
            ? r.bottom - r.height * 0.18
            : r.top + r.height * 0.18;
      }

      if (clientY < thresholdY) {
        insertIndex = i;
        break;
      }
    }
    return { groupId: matchedGroupId, insertIndex };
  };

  const nudgeCategoryOrder = async (groupId: string, catId: string, delta: -1 | 1) => {
    const members = activeCategories.filter((c) => c.groupId === groupId);
    const idx = members.findIndex((c) => c.id === catId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= members.length) return;

    const reordered = [...members];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(nextIdx, 0, moved);

    await expenseRepository.reorderCategories(
      reordered.map((item, order) => ({
        id: item.id,
        groupId,
        order,
      }))
    );
    const grp = groups.find((g) => g.id === groupId);
    onNotify(`Moved ${moved.name} ${delta < 0 ? 'up' : 'down'} in ${grp?.name ?? 'group'}`, 'lime');
  };

  const startDrag = (e: React.PointerEvent<HTMLButtonElement>, cat: Category) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    cleanupDragRef.current?.();
    setEditingCatId(null);

    const initialDrop = computeDropTarget(e.clientX, e.clientY, cat);
    dropTargetRef.current = initialDrop;
    setDraggingCat(cat);
    setDragPointer({ x: e.clientX, y: e.clientY });
    setDropTarget(initialDrop);

    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      setDragPointer({ x: ev.clientX, y: ev.clientY });
      const nextDrop = computeDropTarget(ev.clientX, ev.clientY, cat);
      dropTargetRef.current = nextDrop;
      setDropTarget(nextDrop);
    };

    const commitAndCleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = prevUserSelect;
      cleanupDragRef.current = null;
    };

    const onUp = () => {
      commitAndCleanup();
      const target = dropTargetRef.current;
      dropTargetRef.current = null;
      setDraggingCat(null);
      setDragPointer(null);
      setDropTarget(null);

      if (!target) return;

      const targetSiblings = activeCategories.filter(
        (c) => c.groupId === target.groupId && c.id !== cat.id
      );
      const nextTargetOrder = [
        ...targetSiblings.slice(0, target.insertIndex),
        cat,
        ...targetSiblings.slice(target.insertIndex),
      ];

      const updates: { id: string; groupId: string; order: number }[] = nextTargetOrder.map(
        (item, idx) => ({
          id: item.id,
          groupId: target.groupId,
          order: idx,
        })
      );

      if (cat.groupId !== target.groupId) {
        const sourceSiblings = activeCategories.filter(
          (c) => c.groupId === cat.groupId && c.id !== cat.id
        );
        sourceSiblings.forEach((item, idx) => {
          updates.push({
            id: item.id,
            groupId: cat.groupId,
            order: idx,
          });
        });
      }

      const oldIndex = activeCategories
        .filter((c) => c.groupId === cat.groupId)
        .findIndex((c) => c.id === cat.id);

      const movedWithinSameGroup = cat.groupId === target.groupId && oldIndex !== target.insertIndex;
      const movedAcrossGroups = cat.groupId !== target.groupId;

      if (movedWithinSameGroup || movedAcrossGroups) {
        void expenseRepository.reorderCategories(updates).then(() => {
          const grp = groups.find((g) => g.id === target.groupId);
          onNotify(
            movedAcrossGroups
              ? `Moved ${cat.name} to ${grp?.name ?? 'group'} (entries unchanged)`
              : `Reordered ${cat.name} inside ${grp?.name ?? 'group'}`,
            'lime'
          );
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    cleanupDragRef.current = commitAndCleanup;
  };

  const selectedIconMeta =
    CATEGORY_ICON_OPTIONS.find((o) => o.value === newCatIcon) ?? CATEGORY_ICON_OPTIONS[0];

  return (
    <div ref={containerRef} className="relative space-y-6">
      {/* Floating Drag Ghost */}
      {draggingCat && dragPointer && (
        <div
          aria-hidden="true"
          className="fixed z-50 pointer-events-none flex items-center gap-2.5 rounded-2xl bg-[#161722]/95 border border-[var(--accent)] px-3.5 py-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.9)] backdrop-blur-xl"
          style={{
            left: dragPointer.x + 14,
            top: dragPointer.y - 22,
          }}
        >
          <span className="w-7 h-7 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center">
            <CategoryIcon name={draggingCat.icon} className="w-4 h-4" />
          </span>
          <span className="text-sm font-semibold text-[#EDE8DF]">{draggingCat.name}</span>
        </div>
      )}

      {/* Add Category & Add Group */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GlassCard
          ref={addCategoryCardRef}
          className="relative p-5 space-y-4 overflow-visible"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-sans text-xl font-semibold tracking-tight text-[#EDE8DF]">
              Add Category
            </h2>
            <motion.button
              ref={catHelpBtnRef}
              type="button"
              onClick={() => {
                cancelTour();
                triggerGuide('category');
              }}
              animate={
                tourPhase === 'cat-active'
                  ? { scale: [1, 0.84, 1.1, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.32, ease: 'easeOut' }}
              aria-label="What is a category? Highlight an example"
              className={`px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${guide?.kind === 'category' || tourPhase === 'cat-active'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                : 'bg-[#14141F] text-[#9A9EB0] border-[#EDE8DF]/15 hover:text-[var(--accent)] hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]'
                }`}
            >
              What's this?
            </motion.button>
          </div>
          <form onSubmit={handleAddCategory} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                id="new-category-name"
                name="newCategoryName"
                type="text"
                placeholder="Category name (e.g. Spotify)"
                value={newCatName}
                onFocus={cancelTour}
                onChange={(e) => handleNewCatNameChange(e.target.value)}
                aria-label="Category name"
                className="min-h-[44px] rounded-xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 px-3.5 text-xs text-[#EDE8DF] placeholder:text-[#7C8096] focus:outline-none focus:border-[var(--accent-border)]"
              />
              <select
                id="new-category-group"
                name="newCategoryGroup"
                value={newCatGroupId}
                onChange={(e) => setNewCatGroupId(e.target.value)}
                aria-label="Assign to group"
                className="min-h-[44px] rounded-xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 px-3.5 text-xs text-[#EDE8DF] focus:outline-none focus:border-[var(--accent-border)]"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id} className="bg-[#12121A]">
                    Group: {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setShowNewIconPicker((v) => !v)}
                aria-expanded={showNewIconPicker}
                className="min-h-[44px] flex-1 inline-flex items-center justify-between gap-2 rounded-xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 hover:border-[#EDE8DF]/25 px-3.5 text-xs text-[#EDE8DF] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <CategoryIcon name={newCatIcon} className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate">{selectedIconMeta.label}</span>
                </span>
                <span className="text-[11px] text-[#8E92A4] shrink-0">
                  {showNewIconPicker ? 'Hide' : 'Pick icon'}
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={newCatLumpy}
                onClick={() => setNewCatLumpy((v) => !v)}
                className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${newCatLumpy
                  ? 'bg-[#A78BFA]/18 border-[#A78BFA]/45 text-[#EDE8DF]'
                  : 'bg-[#0B0B10]/70 border-[#EDE8DF]/12 text-[#8E92A4] hover:text-[#EDE8DF]'
                  }`}
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center border ${newCatLumpy
                    ? 'bg-[#A78BFA] border-[#A78BFA] text-[#0B0B10]'
                    : 'bg-[#14141F] border-[#EDE8DF]/20'
                    }`}
                >
                  {newCatLumpy && <Check className="w-3 h-3" strokeWidth={3} />}
                </span>
                <span>Rare Purchase</span>
              </button>

              <button
                type="submit"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Category</span>
              </button>
            </div>

            {showNewIconPicker && (
              <div className="rounded-2xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 p-3">
                <VisualIconGrid
                  selected={newCatIcon}
                  onSelect={(icon) => {
                    setNewCatIcon(icon);
                    setIconManuallyPicked(true);
                    setShowNewIconPicker(false);
                  }}
                />
              </div>
            )}
          </form>

          {(tourPhase === 'cat-outline' || tourPhase === 'cat-shrink') && outlineBox && (
            <motion.div
              aria-hidden="true"
              initial={{
                left: 0,
                top: 0,
                width: outlineBox.cardW,
                height: outlineBox.cardH,
                borderRadius: 24,
                opacity: 0,
              }}
              animate={
                tourPhase === 'cat-shrink'
                  ? {
                    left: outlineBox.btnLeft,
                    top: outlineBox.btnTop,
                    width: outlineBox.btnW,
                    height: outlineBox.btnH,
                    borderRadius: 999,
                    opacity: 1,
                  }
                  : {
                    left: 0,
                    top: 0,
                    width: outlineBox.cardW,
                    height: outlineBox.cardH,
                    borderRadius: 24,
                    opacity: 1,
                  }
              }
              transition={
                tourPhase === 'cat-shrink'
                  ? { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
                  : { duration: 0.2, ease: 'easeOut' }
              }
              className="pointer-events-none absolute !m-0 z-20 border-2 border-[var(--accent)] box-border"
            />
          )}
        </GlassCard>

        <GlassCard
          ref={addGroupCardRef}
          className="relative p-5 space-y-4 overflow-visible"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-sans text-xl font-semibold tracking-tight text-[#EDE8DF]">
              Add Group
            </h2>
            <motion.button
              ref={groupHelpBtnRef}
              type="button"
              onClick={() => {
                cancelTour();
                triggerGuide('group');
              }}
              animate={
                tourPhase === 'group-active'
                  ? { scale: [1, 0.84, 1.1, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.32, ease: 'easeOut' }}
              aria-label="What is a group? Highlight an example"
              className={`px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${guide?.kind === 'group' || tourPhase === 'group-active'
                ? 'bg-[#A78BFA] text-[#0B0B10] border-[#A78BFA]'
                : 'bg-[#14141F] text-[#9A9EB0] border-[#EDE8DF]/15 hover:text-[#A78BFA] hover:border-[#A78BFA]/60 hover:bg-[#A78BFA]/10'
                }`}
            >
              What's this?
            </motion.button>
          </div>
          <form onSubmit={handleAddGroup} className="space-y-3">
            <input
              id="new-group-name"
              name="newGroupName"
              type="text"
              placeholder="Group name (e.g. Subscriptions)"
              value={newGroupName}
              onFocus={cancelTour}
              onChange={(e) => setNewGroupName(e.target.value)}
              aria-label="Group name"
              className="w-full min-h-[44px] rounded-xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 px-3.5 text-xs text-[#EDE8DF] placeholder:text-[#7C8096] focus:outline-none focus:border-[var(--accent-border)]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {GROUP_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setNewGroupColor(swatch)}
                    aria-label={`Select color ${swatch}`}
                    className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${newGroupColor === swatch ? 'scale-115 ring-2 ring-[#EDE8DF]' : 'opacity-75 hover:opacity-100'
                      }`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#EDE8DF]/10 hover:bg-[#EDE8DF]/18 border border-[#EDE8DF]/14 text-xs font-semibold text-[#EDE8DF] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[var(--accent)]" />
                <span>Create Group</span>
              </button>
            </div>
          </form>

          {(tourPhase === 'group-outline' || tourPhase === 'group-shrink') && outlineBox && (
            <motion.div
              aria-hidden="true"
              initial={{
                left: 0,
                top: 0,
                width: outlineBox.cardW,
                height: outlineBox.cardH,
                borderRadius: 24,
                opacity: 0,
              }}
              animate={
                tourPhase === 'group-shrink'
                  ? {
                    left: outlineBox.btnLeft,
                    top: outlineBox.btnTop,
                    width: outlineBox.btnW,
                    height: outlineBox.btnH,
                    borderRadius: 999,
                    opacity: 1,
                  }
                  : {
                    left: 0,
                    top: 0,
                    width: outlineBox.cardW,
                    height: outlineBox.cardH,
                    borderRadius: 24,
                    opacity: 1,
                  }
              }
              transition={
                tourPhase === 'group-shrink'
                  ? { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
                  : { duration: 0.2, ease: 'easeOut' }
              }
              className="pointer-events-none absolute !m-0 z-20 border-2 border-[#A78BFA] box-border"
            />
          )}
        </GlassCard>
      </div>

      {/* Groups & Drag-and-Drop Category Board */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8E92A4]">
            Drag 6-Dots Handle to Reorder or Move Between Groups
          </h3>
          <span className="text-xs text-[#8E92A4]">Click any icon or pencil to edit</span>
        </div>

        <div className="columns-1 md:columns-2 gap-4">
          {groups.map((group) => {
            const members = activeCategories.filter((c) => c.groupId === group.id);
            const siblingsWithoutDragged = draggingCat
              ? members.filter((c) => c.id !== draggingCat.id)
              : members;
            const isHoveredGroup = Boolean(draggingCat && dropTarget?.groupId === group.id);
            const isCrossGroupTarget = Boolean(
              isHoveredGroup && draggingCat && draggingCat.groupId !== group.id
            );

            const isGuidedGroup =
              guide?.kind === 'group' && guide.targetId === group.id && guideTouched;

            return (
              <div
                key={group.id}
                ref={(el) => {
                  if (el) groupElRefs.current.set(group.id, el);
                  else groupElRefs.current.delete(group.id);
                }}
                className="break-inside-avoid mb-4"
              >
                <GlassCard
                  className={`p-4 sm:p-5 transition-all duration-500 ${isGuidedGroup
                    ? 'bg-[#1D1633]/95 border-[#A78BFA] ring-2 ring-[#A78BFA]/70 shadow-[0_0_34px_rgba(167,139,250,0.4)]'
                    : isCrossGroupTarget
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent-border)] bg-[var(--accent-soft)] shadow-[0_0_32px_var(--accent-glow)]'
                      : isHoveredGroup
                        ? 'border-[var(--accent-border)]'
                        : ''
                    }`}
                >
                  {/* Group Header */}
                  <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#EDE8DF]/8">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: group.color }}
                      />
                      {renamingGroupId === group.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            id={`rename-group-${group.id}`}
                            name="renameGroup"
                            type="text"
                            value={groupNameDraft}
                            onChange={(e) => setGroupNameDraft(e.target.value)}
                            className="min-h-[36px] rounded-lg bg-[#0B0B10] border border-[#EDE8DF]/20 px-2.5 text-sm text-[#EDE8DF]"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (groupNameDraft.trim()) {
                                await expenseRepository.updateGroup(group.id, {
                                  name: groupNameDraft,
                                });
                                onNotify('Group renamed', 'lime');
                              }
                              setRenamingGroupId(null);
                            }}
                            className="min-w-[36px] min-h-[36px] rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <h4 className="font-semibold text-base text-[#EDE8DF] truncate">
                          {group.name}
                        </h4>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {isCrossGroupTarget && (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] mr-1">
                          Drop here
                        </span>
                      )}
                      <span className="font-mono-num text-xs text-[#8E92A4] mr-1">
                        {members.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteGroupId(null);
                          setRenamingGroupId(group.id);
                          setGroupNameDraft(group.name);
                        }}
                        aria-label={`Rename ${group.name}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      {confirmDeleteGroupId === group.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingGroupId === group.id}
                            onClick={() => void handleDeleteGroup(group)}
                            aria-label={`Confirm delete ${group.name}`}
                            className="min-h-[36px] px-2.5 rounded-xl bg-[#FF5A5F]/18 border border-[#FF5A5F]/45 text-[11px] font-semibold text-[#FF5A5F] hover:bg-[#FF5A5F]/28 disabled:opacity-50 cursor-pointer"
                          >
                            {deletingGroupId === group.id ? 'Deleting...' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGroupId(null)}
                            aria-label={`Cancel delete ${group.name}`}
                            className="min-w-[34px] min-h-[36px] rounded-xl flex items-center justify-center text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={groups.length <= 1 || deletingGroupId === group.id}
                          onClick={() => {
                            if (members.length === 0) {
                              void handleDeleteGroup(group);
                            } else {
                              setRenamingGroupId(null);
                              setConfirmDeleteGroupId(group.id);
                            }
                          }}
                          aria-label={`Delete ${group.name}`}
                          title={
                            groups.length <= 1
                              ? 'Keep at least one group'
                              : members.length > 0
                                ? `Delete ${group.name} (categories will move to another group)`
                                : `Delete ${group.name}`
                          }
                          className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#8E92A4] hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Member Categories */}
                  <div className="space-y-2 min-h-[56px]">
                    {members.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#EDE8DF]/14 py-4 text-center text-xs text-[#8E92A4]">
                        {isCrossGroupTarget ? 'Release to move here' : 'Drag a category here'}
                      </div>
                    ) : (
                      members.map((cat, memberIdx) => {
                        const lifetimeCount = lifetimeCountByCat.get(cat.id) ?? 0;
                        const monthStats = monthStatsByCat.get(cat.id) ?? {
                          count: 0,
                          totalPaise: 0,
                        };
                        const isEditing = editingCatId === cat.id;
                        const isBeingDragged = draggingCat?.id === cat.id;
                        const isGuidedCategory =
                          guide?.kind === 'category' && guide.targetId === cat.id && guideTouched;

                        const siblingIdx = siblingsWithoutDragged.findIndex((s) => s.id === cat.id);
                        const showLineBefore =
                          isHoveredGroup &&
                          !isBeingDragged &&
                          dropTarget?.insertIndex === siblingIdx;

                        return (
                          <div key={cat.id} className="space-y-2">
                            {showLineBefore && (
                              <div className="h-[3px] rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent-glow)]" />
                            )}

                            <div
                              ref={(el) => {
                                if (el) catRowRefs.current.set(cat.id, el);
                                else catRowRefs.current.delete(cat.id);
                              }}
                              className={`rounded-2xl px-3 py-2.5 border transition-all duration-500 ${isGuidedCategory
                                ? 'bg-[var(--accent-soft)] border-[var(--accent)] ring-2 ring-[var(--accent-border)] shadow-[0_0_30px_var(--accent-glow)]'
                                : 'bg-[#0B0B10]/70 border-[#EDE8DF]/8 hover:border-[#EDE8DF]/18'
                                } ${isBeingDragged ? 'opacity-30 scale-[0.98]' : ''}`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {/* 6-Dots Pointer Drag Handle */}
                                  <button
                                    type="button"
                                    onPointerDown={(e) => startDrag(e, cat)}
                                    aria-label={`Drag ${cat.name} to reorder or move`}
                                    title="Drag to reorder or move to another group"
                                    className="min-w-[34px] min-h-[40px] -ml-1 flex items-center justify-center text-[#8E92A4] hover:text-[var(--accent)] cursor-grab active:cursor-grabbing touch-none shrink-0"
                                  >
                                    <GripVertical className="w-4 h-4" />
                                  </button>

                                  {/* Clickable Icon Button */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditing) {
                                        setEditingCatId(null);
                                      } else {
                                        setEditingCatId(cat.id);
                                        setCatNameDraft(cat.name);
                                        setCatIconDraft(cat.icon);
                                      }
                                    }}
                                    title="Change icon & name"
                                    aria-label={`Edit icon for ${cat.name}`}
                                    className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${isEditing
                                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                                      : 'bg-[#161622] text-[#EDE8DF] border-[#EDE8DF]/10 hover:border-[var(--accent-border)]'
                                      }`}
                                  >
                                    <CategoryIcon
                                      name={isEditing ? catIconDraft : cat.icon}
                                      className="w-4 h-4"
                                    />
                                  </button>

                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-sm font-medium text-[#EDE8DF] truncate">
                                        {cat.name}
                                      </span>
                                      {cat.lumpy && (
                                        <span className="rounded-full bg-[#A78BFA]/15 px-1.5 py-0.5 text-[10px] text-[#A78BFA]">
                                          Rare
                                        </span>
                                      )}
                                    </div>
                                    <span className="font-mono-num text-[11px] text-[#8E92A4]">
                                      {monthStats.count} {monthStats.count === 1 ? 'entry' : 'entries'}
                                      {monthStats.totalPaise > 0
                                        ? ` · ${formatINR(monthStats.totalPaise)}`
                                        : ''}{' '}
                                      ({formatMonthTitle(selectedMonth).split(' ')[0]})
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 ml-auto">
                                  {members.length > 1 && (
                                    <div className="flex items-center gap-0.5 mr-0.5">
                                      <button
                                        type="button"
                                        disabled={memberIdx === 0}
                                        onClick={() => void nudgeCategoryOrder(group.id, cat.id, -1)}
                                        aria-label={`Move ${cat.name} up`}
                                        title="Move up"
                                        className="min-w-[32px] min-h-[38px] rounded-lg flex items-center justify-center text-[#8E92A4] hover:text-[var(--accent)] hover:bg-[#EDE8DF]/8 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={memberIdx === members.length - 1}
                                        onClick={() => void nudgeCategoryOrder(group.id, cat.id, 1)}
                                        aria-label={`Move ${cat.name} down`}
                                        title="Move down"
                                        className="min-w-[32px] min-h-[38px] rounded-lg flex items-center justify-center text-[#8E92A4] hover:text-[var(--accent)] hover:bg-[#EDE8DF]/8 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}

                                  <select
                                    id={`move-cat-${cat.id}`}
                                    name={`moveCat-${cat.id}`}
                                    value={cat.groupId}
                                    onChange={(e) => void moveCategoryToGroup(cat.id, e.target.value)}
                                    aria-label={`Move ${cat.name} to group`}
                                    className="min-h-[38px] rounded-lg bg-[#14141F] border border-[#EDE8DF]/10 px-2 text-[11px] text-[#8E92A4] focus:outline-none"
                                  >
                                    {groups.map((g) => (
                                      <option key={g.id} value={g.id} className="bg-[#12121A]">
                                        {g.name}
                                      </option>
                                    ))}
                                  </select>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      void expenseRepository.updateCategory(cat.id, {
                                        lumpy: !cat.lumpy,
                                      })
                                    }
                                    title="Toggle Rare Purchase (one-off semester expense)"
                                    className={`min-h-[38px] px-2 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${cat.lumpy
                                      ? 'bg-[#A78BFA]/18 border-[#A78BFA]/40 text-[#A78BFA]'
                                      : 'bg-transparent border-[#EDE8DF]/10 text-[#8E92A4] hover:text-[#EDE8DF]'
                                      }`}
                                  >
                                    Rare
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditing) {
                                        setEditingCatId(null);
                                      } else {
                                        setEditingCatId(cat.id);
                                        setCatNameDraft(cat.name);
                                        setCatIconDraft(cat.icon);
                                      }
                                    }}
                                    aria-label={`Edit ${cat.name}`}
                                    className={`min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${isEditing
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                      : 'text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8'
                                      }`}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => void handleArchiveOrDelete(cat)}
                                    aria-label={
                                      lifetimeCount > 0 ? `Archive ${cat.name}` : `Delete ${cat.name}`
                                    }
                                    title={
                                      lifetimeCount > 0
                                        ? 'Archive category (has entries)'
                                        : 'Delete category'
                                    }
                                    className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[#8E92A4] hover:text-[#FFB020] hover:bg-[#FFB020]/10 cursor-pointer"
                                  >
                                    {lifetimeCount > 0 ? (
                                      <Archive className="w-3.5 h-3.5" />
                                    ) : (
                                      <Trash2 className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>

                              {/* Inline Name + Icon Editor */}
                              {isEditing && (
                                <div className="mt-3 pt-3 border-t border-[#EDE8DF]/8 space-y-2.5">
                                  <div className="flex items-center gap-2">
                                    <input
                                      id={`edit-cat-name-${cat.id}`}
                                      name="editCategoryName"
                                      type="text"
                                      value={catNameDraft}
                                      onChange={(e) => setCatNameDraft(e.target.value)}
                                      placeholder="Category name"
                                      className="min-h-[38px] flex-1 rounded-xl bg-[#14141F] border border-[#EDE8DF]/18 px-3 text-xs text-[#EDE8DF] focus:outline-none focus:border-[var(--accent-border)]"
                                    />
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await expenseRepository.updateCategory(cat.id, {
                                          name: catNameDraft.trim() || cat.name,
                                          icon: catIconDraft,
                                        });
                                        setEditingCatId(null);
                                        onNotify('Category updated', 'lime');
                                      }}
                                      aria-label="Save category changes"
                                      className="min-h-[38px] px-3 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingCatId(null)}
                                      aria-label="Cancel editing"
                                      className="min-w-[38px] min-h-[38px] rounded-xl bg-[#EDE8DF]/8 text-[#8E92A4] flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  <VisualIconGrid
                                    selected={catIconDraft}
                                    onSelect={(icon) => setCatIconDraft(icon)}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {/* Insertion line at end of group list */}
                    {isHoveredGroup &&
                      members.length > 0 &&
                      dropTarget?.insertIndex === siblingsWithoutDragged.length && (
                        <div className="h-[3px] rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent-glow)]" />
                      )}
                  </div>
                </GlassCard>
              </div>
            );
          })}
        </div>
      </div>

      {/* Archived Categories */}
      {archivedCategories.length > 0 && (
        <GlassCard className="p-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8E92A4]">
            Archived Categories ({archivedCategories.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {archivedCategories.map((cat) => (
              <div
                key={cat.id}
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#0B0B10]/70 border border-[#EDE8DF]/10 px-3 py-2"
              >
                <CategoryIcon name={cat.icon} className="w-4 h-4 text-[#8E92A4]" />
                <span className="text-xs text-[#8E92A4]">{cat.name}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await expenseRepository.updateCategory(cat.id, { archived: false });
                    onNotify(`Restored "${cat.name}"`, 'lime');
                  }}
                  className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2 text-[11px] font-medium text-[var(--accent)] hover:brightness-110 cursor-pointer"
                >
                  <ArchiveRestore className="w-3.5 h-3.5" />
                  Restore
                </button>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Magical Spotlight Arrow Overlay */}
      <AnimatePresence>
        {guide && (
          <MagicGuideOverlay
            key={guide.runId}
            guide={guide}
            touched={guideTouched}
            onTouch={() => setGuideTouched(true)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
