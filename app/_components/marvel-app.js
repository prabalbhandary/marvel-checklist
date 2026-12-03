"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  ArrowDown,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  EyeOff,
  Film,
  Layers,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Tv,
  X,
} from "./icons";

const STORAGE_KEY = "marvel-master-list:watched:v1";
const STORE_EVENT = "marvel-master-list:changed";
const EMPTY_IDS = [];

let cachedRaw = null;
let cachedIds = EMPTY_IDS;

function getWatchedSnapshot() {
  let raw = "";
  try {
    raw = window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return cachedIds;
  }

  if (raw === cachedRaw) return cachedIds;

  cachedRaw = raw;
  let ids = EMPTY_IDS;

  try {
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      ids = parsed.filter((id) => typeof id === "string");
    }
  } catch {
    ids = EMPTY_IDS;
  }

  cachedIds = ids;
  return cachedIds;
}

function getWatchedServerSnapshot() {
  return EMPTY_IDS;
}

function subscribeToWatched(callback) {
  function handleStorage(event) {
    if (event.key === STORAGE_KEY || event.key === null) {
      cachedRaw = null;
      callback();
    }
  }

  function handleLocalChange() {
    cachedRaw = null;
    callback();
  }

  window.addEventListener("storage", handleStorage);
  window.addEventListener(STORE_EVENT, handleLocalChange);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(STORE_EVENT, handleLocalChange);
  };
}

function writeWatched(ids) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch (error) {
    console.warn("Could not persist watch progress.", error);
  }
  window.dispatchEvent(new Event(STORE_EVENT));
}

function updateWatched(updater) {
  const current = new Set(getWatchedSnapshot());
  writeWatched([...updater(current)]);
}

const SORT_OPTIONS = [
  { value: "list", label: "List order" },
  { value: "year", label: "Release year" },
  { value: "az", label: "A–Z" },
];

const KIND_ICONS = {
  movie: Film,
  series: Tv,
  special: Sparkles,
  mixed: Layers,
  upcoming: CalendarDays,
};

function KindIcon({ kind, className }) {
  const Icon = KIND_ICONS[kind] ?? Layers;
  return <Icon className={className} />;
}

function ProgressRing({ percent, label = `${percent}` }) {
  const size = 116;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#progress-ring-gradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
        <defs>
          <linearGradient
            id="progress-ring-gradient"
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop stopColor="#ff555b" />
            <stop offset="0.6" stopColor="#e62429" />
            <stop offset="1" stopColor="#f2c14e" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold tabular-nums text-white">
          {label}
          <span className="text-sm text-white/55">%</span>
        </span>
        <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-white/55">
          complete
        </span>
      </div>
    </div>
  );
}

export default function MarvelApp({ data }) {
  const { categories, meta } = data;

  const watchedIds = useSyncExternalStore(
    subscribeToWatched,
    getWatchedSnapshot,
    getWatchedServerSnapshot,
  );
  const watched = useMemo(() => new Set(watchedIds), [watchedIds]);

  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [sort, setSort] = useState("list");
  const [hideWatched, setHideWatched] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [spotlight, setSpotlight] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const searchRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(event) {
      const activeElement = document.activeElement;
      const tagName = activeElement?.tagName;
      const isTyping =
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT" ||
        activeElement?.isContentEditable;

      if (
        event.key === "/" &&
        !isTyping &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }

      if (event.key === "Escape" && activeElement === searchRef.current) {
        setQuery("");
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!confirmReset) return undefined;
    const timer = window.setTimeout(() => setConfirmReset(false), 3200);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  useEffect(() => {
    if (!spotlight) return undefined;

    const scrollTimer = window.setTimeout(() => {
      document
        .getElementById(`title-${spotlight}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    const clearTimer = window.setTimeout(() => setSpotlight(null), 2800);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [spotlight]);

  const allItems = useMemo(
    () =>
      categories.flatMap((category) =>
        category.items.map((item) => ({
          ...item,
          categoryId: category.id,
          categoryName: category.name,
        })),
      ),
    [categories],
  );

  const total = allItems.length;

  const watchedCount = useMemo(
    () =>
      allItems.reduce(
        (count, item) => count + (watched.has(item.id) ? 1 : 0),
        0,
      ),
    [allItems, watched],
  );

  const upcomingCount = useMemo(
    () => allItems.filter((item) => item.upcoming).length,
    [allItems],
  );

  const percent = total === 0 ? 0 : Math.round((watchedCount / total) * 100);
  const percentLabel = watchedCount > 0 && percent === 0 ? "<1" : `${percent}`;
  const remaining = total - watchedCount;

  const categoryStats = useMemo(() => {
    const stats = {};
    for (const category of categories) {
      let done = 0;
      for (const item of category.items) {
        if (watched.has(item.id)) done += 1;
      }
      stats[category.id] = { watched: done, total: category.items.length };
    }
    return stats;
  }, [categories, watched]);

  const visibleCategories = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const result = [];

    for (const category of categories) {
      if (activeCategory !== "all" && category.id !== activeCategory) {
        continue;
      }

      let items = category.items;

      if (normalizedQuery) {
        items = items.filter((item) =>
          `${category.name} ${item.title} ${item.years}`
            .toLowerCase()
            .includes(normalizedQuery),
        );
      }

      if (hideWatched) {
        items = items.filter((item) => !watched.has(item.id));
      }

      if (sort === "year") {
        items = [...items].sort(
          (a, b) => (a.year ?? 0) - (b.year ?? 0) || a.order - b.order,
        );
      } else if (sort === "az") {
        items = [...items].sort((a, b) => a.title.localeCompare(b.title));
      }

      if (items.length > 0) {
        result.push({ ...category, items });
      }
    }

    return result;
  }, [categories, activeCategory, query, hideWatched, sort, watched]);

  const visibleCount = visibleCategories.reduce(
    (count, category) => count + category.items.length,
    0,
  );
  const activeCategoryData =
    categories.find((category) => category.id === activeCategory) ?? null;
  const hasFilters =
    activeCategory !== "all" || query.trim().length > 0 || hideWatched;

  function toggleWatched(id) {
    updateWatched((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleCategory(categoryId) {
    const category = categories.find((entry) => entry.id === categoryId);
    if (!category) return;

    const ids = category.items.map((item) => item.id);
    const isComplete = ids.every((id) => watched.has(id));

    updateWatched((previous) => {
      const next = new Set(previous);
      for (const id of ids) {
        if (isComplete) {
          next.delete(id);
        } else {
          next.add(id);
        }
      }
      return next;
    });
  }

  function toggleCollapsed(categoryId) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  }

  function clearFilters() {
    setQuery("");
    setActiveCategory("all");
    setHideWatched(false);
  }

  function handleReset() {
    if (watchedCount === 0) return;

    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }

    updateWatched(() => new Set());
    setConfirmReset(false);
  }

  function pickRandom() {
    const unwatched = allItems.filter((item) => !watched.has(item.id));
    const pool = unwatched.length > 0 ? unwatched : allItems;
    if (pool.length === 0) return;

    const item = pool[Math.floor(Math.random() * pool.length)];

    setActiveCategory(item.categoryId);
    setQuery("");
    setHideWatched(false);
    setCollapsed((previous) => {
      const next = new Set(previous);
      next.delete(item.categoryId);
      return next;
    });
    setSpotlight(item.id);
  }

  function selectCategory(categoryId) {
    setActiveCategory(categoryId);
    setSpotlight(null);

    window.requestAnimationFrame(() => {
      const heading = document.getElementById("results-heading");
      if (heading && heading.getBoundingClientRect().top < 140) {
        const reduceMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        heading.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    });
  }

  return (
    <div id="top" className="relative min-h-screen">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_50%_-15%,rgba(230,36,41,0.16),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_55%_40%_at_100%_10%,rgba(242,193,78,0.05),transparent)]" />
        <div className="absolute inset-0 opacity-[0.13] [background-image:linear-gradient(rgba(255,255,255,0.055)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.055)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,black,transparent)]" />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
          <a href="#top" className="group flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-marvel shadow-[0_0_28px_-6px_rgba(230,36,41,0.9)] transition-transform duration-300 group-hover:scale-105">
              <span className="text-lg font-black leading-none tracking-tighter text-white">
                M
              </span>
            </span>
            <span className="leading-none">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.34em] text-white/55 max-sm:hidden">
                Marvel
              </span>
              <span className="mt-1 block text-sm font-semibold tracking-tight text-white">
                Master List
              </span>
            </span>
          </a>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] py-1.5 pl-3.5 pr-2 sm:flex">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">
                Watched
              </span>
              <span className="text-xs font-semibold tabular-nums text-white">
                {percentLabel}%
              </span>
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-marvel to-gold transition-[width] duration-700"
                  style={{ width: `${percent}%` }}
                />
              </span>
            </div>

            <button
              type="button"
              onClick={handleReset}
              disabled={watchedCount === 0}
              title={
                confirmReset ? "Click again to reset all progress" : "Reset progress"
              }
              className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${
                confirmReset
                  ? "border-marvel bg-marvel/20 text-red-200"
                  : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white"
              }`}
            >
              <RotateCcw className="size-3.5" />
              <span className="hidden sm:inline">
                {confirmReset ? "Confirm?" : "Reset"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-white/[0.06]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 top-8 select-none text-[15rem] font-black uppercase leading-none tracking-tighter text-white/[0.018] lg:text-[21rem]"
          >
            Marvel
          </span>

          <div className="relative mx-auto grid max-w-[1400px] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] lg:items-center lg:gap-14 lg:py-20">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-marvel/25 bg-marvel/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-red-200">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-marvel opacity-75" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-marvel" />
                </span>
                The complete Marvel watch list
              </div>

              <h1 className="mt-5 max-w-3xl text-balance text-[2.7rem] font-semibold leading-[1.02] tracking-[-0.035em] text-white sm:text-6xl lg:text-7xl">
                Every <span className="text-gradient-marvel">Marvel</span> story.
                <br className="hidden sm:block" /> One watch list.
              </h1>

              <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-white/50 sm:text-lg">
                {total} films, series, specials and one-shots — from the first
                Iron Man to the next Avengers. Tick titles off as you watch and
                pick up right where you left off.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={pickRandom}
                  className="group inline-flex h-11 items-center gap-2 rounded-full bg-marvel px-5 text-sm font-semibold text-white shadow-[0_16px_40px_-16px_rgba(230,36,41,0.9)] transition hover:bg-marvel-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marvel"
                >
                  <Shuffle className="size-4 transition-transform duration-500 group-hover:rotate-180" />
                  Surprise me
                </button>
                <a
                  href="#library"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/12 bg-white/[0.03] px-5 text-sm font-medium text-white/75 transition hover:border-white/25 hover:bg-white/[0.06] hover:text-white"
                >
                  Browse the list
                  <ArrowDown className="size-4 text-white/55" />
                </a>
              </div>

              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-3 sm:gap-6">
                <div className="border-l border-white/10 pl-4">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55">
                    Titles
                  </dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">
                    {total}
                  </dd>
                </div>
                <div className="border-l border-white/10 pl-4">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55">
                    Collections
                  </dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">
                    {meta.categories}
                  </dd>
                </div>
                <div className="border-l border-white/10 pl-4">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55">
                    Upcoming
                  </dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums text-gold">
                    {upcomingCount}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="relative">
              <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-panel/75 p-5 shadow-[0_40px_100px_-45px_rgba(230,36,41,0.5)] backdrop-blur-xl sm:p-7">
                <div className="absolute -right-16 -top-16 size-48 rounded-full bg-marvel/20 blur-3xl" />
                <div className="absolute -bottom-20 -left-12 size-40 rounded-full bg-gold/10 blur-3xl" />

                <div className="relative flex items-center gap-4 sm:gap-5">
                  <ProgressRing percent={percent} label={percentLabel} />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/55">
                      Your progress
                    </p>
                    <p className="mt-1.5 text-3xl font-semibold tracking-tight tabular-nums text-white">
                      {watchedCount}
                      <span className="text-lg text-white/55"> / {total}</span>
                    </p>
                    <p className="mt-1 text-xs text-white/55">
                      {remaining === 0
                        ? "List complete. You are a legend."
                        : `${remaining} titles left to watch`}
                    </p>
                  </div>
                </div>

                <div className="relative mt-6 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-marvel via-red-500 to-gold transition-[width] duration-700 ease-out"
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <div className="relative mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3.5">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/55">
                      Remaining
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-white">
                      {remaining}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3.5">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/55">
                      Upcoming
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-gold">
                      {upcomingCount}
                    </p>
                  </div>
                </div>

                <p className="relative mt-5 border-t border-white/[0.06] pt-4 text-[11px] leading-relaxed text-white/55">
                  &ldquo;Part of the journey is the end.&rdquo; Progress is saved
                  locally on this device.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="library" className="scroll-mt-16">
          <div className="sticky top-16 z-30 border-b border-white/[0.06] bg-ink/85 backdrop-blur-xl">
            <div className="mx-auto max-w-[1400px] px-4 py-3 sm:px-6">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <label className="relative flex-1">
                  <span className="sr-only">Search the watch list</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/55" />
                  <input
                    ref={searchRef}
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search titles, years or collections…"
                    className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.035] pl-10 pr-16 text-sm text-white outline-none transition placeholder:text-white/55 focus:border-marvel/55 focus:bg-white/[0.055] focus:ring-2 focus:ring-marvel/15 [&::-webkit-search-cancel-button]:hidden"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      title="Clear search"
                      className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-white/55 transition hover:bg-white/10 hover:text-white"
                    >
                      <X className="size-3.5" />
                      <span className="sr-only">Clear search</span>
                    </button>
                  ) : (
                    <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-white/55">
                      /
                    </kbd>
                  )}
                </label>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:flex-none">
                    <select
                      value={sort}
                      onChange={(event) => setSort(event.target.value)}
                      aria-label="Sort titles"
                      className="h-11 w-full appearance-none rounded-xl border border-white/10 bg-white/[0.035] pl-3.5 pr-9 text-sm text-white/70 outline-none transition hover:border-white/20 focus:border-marvel/55 focus:ring-2 focus:ring-marvel/15 sm:w-40"
                    >
                      {SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-white/55" />
                  </div>

                  <button
                    type="button"
                    onClick={() => setHideWatched((value) => !value)}
                    aria-pressed={hideWatched}
                    title="Hide watched titles"
                    className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition ${
                      hideWatched
                        ? "border-marvel/40 bg-marvel/15 text-red-200"
                        : "border-white/10 bg-white/[0.035] text-white/55 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    <EyeOff className="size-4" />
                    <span className="hidden md:inline">Hide watched</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-[1400px] px-4 pb-20 pt-6 sm:px-6">
            <div className="no-scrollbar -mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden">
              <button
                type="button"
                onClick={() => selectCategory("all")}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  activeCategory === "all"
                    ? "border-marvel bg-marvel text-white"
                    : "border-white/10 bg-white/[0.03] text-white/55"
                }`}
              >
                All titles
                <span className="ml-1.5 text-[10px]">{total}</span>
              </button>
              {categories.map((category) => {
                const stats = categoryStats[category.id];
                const isActive = activeCategory === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => selectCategory(category.id)}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? "border-marvel bg-marvel text-white"
                        : "border-white/10 bg-white/[0.03] text-white/55"
                    }`}
                  >
                    {category.name}
                    <span className="ml-1.5 text-[10px]">
                      {stats.watched}/{stats.total}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-8 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-10">
              <aside className="hidden lg:block">
                <div className="sidebar-scroll sticky top-[8.75rem] max-h-[calc(100vh-10rem)] overflow-y-auto pr-1">
                  <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/55">
                    Collections
                  </p>
                  <nav aria-label="Collections" className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => selectCategory("all")}
                      className={`group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] transition ${
                        activeCategory === "all"
                          ? "bg-marvel/10 text-white ring-1 ring-inset ring-marvel/25"
                          : "text-white/55 hover:bg-white/[0.04] hover:text-white"
                      }`}
                    >
                      <span
                        className={`size-1.5 shrink-0 rounded-full ${
                          activeCategory === "all"
                            ? "bg-marvel"
                            : "bg-white/15 group-hover:bg-white/30"
                        }`}
                      />
                      <span className="min-w-0 flex-1 truncate">
                        All titles
                      </span>
                      <span className="text-[10px] tabular-nums text-white/55">
                        {watchedCount}/{total}
                      </span>
                    </button>

                    <div className="my-2 h-px bg-white/[0.06]" />

                    {categories.map((category) => {
                      const stats = categoryStats[category.id];
                      const isActive = activeCategory === category.id;
                      const isComplete =
                        stats.total > 0 && stats.watched === stats.total;
                      return (
                        <button
                          key={category.id}
                          type="button"
                          onClick={() => selectCategory(category.id)}
                          className={`group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] transition ${
                            isActive
                              ? "bg-marvel/10 text-white ring-1 ring-inset ring-marvel/25"
                              : "text-white/55 hover:bg-white/[0.04] hover:text-white"
                          }`}
                        >
                          <span
                            className={`size-1.5 shrink-0 rounded-full ${
                              isActive
                                ? "bg-marvel"
                                : isComplete
                                  ? "bg-gold"
                                  : "bg-white/15 group-hover:bg-white/30"
                            }`}
                          />
                          <span className="min-w-0 flex-1 truncate">
                            {category.name}
                          </span>
                          <span
                            className={`text-[10px] tabular-nums ${
                              isComplete ? "text-gold" : "text-white/55"
                            }`}
                          >
                            {stats.watched}/{stats.total}
                          </span>
                        </button>
                      );
                    })}
                  </nav>

                  <div className="mt-6 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
                        Overall
                      </p>
                      <p className="text-[11px] font-semibold tabular-nums text-white/60">
                        {percentLabel}%
                      </p>
                    </div>
                    <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-marvel to-gold transition-[width] duration-700"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <p className="mt-3 text-[11px] leading-relaxed text-white/55">
                      {watchedCount} of {total} watched. Saved in this browser
                      only.
                    </p>
                  </div>
                </div>
              </aside>

              <div className="min-w-0">
                <div
                  id="results-heading"
                  className="flex scroll-mt-44 flex-wrap items-end justify-between gap-3 pb-2"
                >
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-white">
                      {activeCategoryData
                        ? activeCategoryData.name
                        : query.trim()
                          ? "Search results"
                          : "All titles"}
                    </h2>
                    <p
                      aria-live="polite"
                      className="mt-1 text-xs text-white/55"
                    >
                      {visibleCount} {visibleCount === 1 ? "title" : "titles"}
                      {query.trim() ? <> matching &ldquo;{query.trim()}&rdquo;</> : null}
                      {hideWatched ? <> · watched hidden</> : null}
                    </p>
                  </div>

                  {hasFilters ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white"
                    >
                      Clear filters
                      <X className="size-3" />
                    </button>
                  ) : null}
                </div>

                {visibleCategories.length === 0 ? (
                  <div className="mt-4 rounded-3xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-16 text-center">
                    <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/55">
                      <Search className="size-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-white">
                      No titles found
                    </h3>
                    <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-white/55">
                      Try a different search, or clear the filters to see all{" "}
                      {total} titles.
                    </p>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-5 inline-flex h-9 items-center rounded-full bg-white px-4 text-xs font-semibold text-ink transition hover:bg-white/85"
                    >
                      Clear filters
                    </button>
                  </div>
                ) : (
                  visibleCategories.map((category) => {
                    const stats = categoryStats[category.id];
                    const categoryPercent =
                      stats.total === 0
                        ? 0
                        : Math.round((stats.watched / stats.total) * 100);
                    const isComplete =
                      stats.total > 0 && stats.watched === stats.total;
                    const isCollapsed =
                      !query.trim() && collapsed.has(category.id);

                    return (
                      <section
                        key={category.id}
                        id={`section-${category.id}`}
                        className="scroll-mt-44 border-t border-white/[0.06] py-6 first:border-t-0 first:pt-3"
                      >
                        <div className="mb-3 flex items-center gap-3">
                          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/45">
                            <KindIcon kind={category.kind} className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-sm font-semibold tracking-tight text-white">
                              {category.name}
                            </h3>
                            <p className="text-[11px] text-white/55">
                              {stats.watched} of {stats.total} watched
                            </p>
                          </div>

                          <div className="hidden items-center gap-2 sm:flex">
                            <div className="h-1 w-20 overflow-hidden rounded-full bg-white/10">
                              <div
                                className={`h-full rounded-full transition-[width] duration-700 ${
                                  isComplete
                                    ? "bg-gold"
                                    : "bg-gradient-to-r from-marvel to-gold"
                                }`}
                                style={{ width: `${categoryPercent}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-[11px] tabular-nums text-white/55">
                              {categoryPercent}%
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleCategory(category.id)}
                            title={
                              isComplete
                                ? `Mark all of ${category.name} as unwatched`
                                : `Mark all of ${category.name} as watched`
                            }
                            className={`grid size-8 place-items-center rounded-lg border transition ${
                              isComplete
                                ? "border-gold/30 bg-gold/10 text-gold"
                                : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white"
                            }`}
                          >
                            <CheckCheck className="size-4" />
                            <span className="sr-only">
                              {isComplete
                                ? `Mark all of ${category.name} as unwatched`
                                : `Mark all of ${category.name} as watched`}
                            </span>
                          </button>

                          {!query.trim() ? (
                            <button
                              type="button"
                              onClick={() => toggleCollapsed(category.id)}
                              aria-expanded={!isCollapsed}
                              title={isCollapsed ? "Expand" : "Collapse"}
                              className="grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-white/55 transition hover:border-white/20 hover:text-white"
                            >
                              <ChevronDown
                                className={`size-4 transition-transform ${
                                  isCollapsed ? "-rotate-90" : ""
                                }`}
                              />
                              <span className="sr-only">
                                {isCollapsed ? "Expand" : "Collapse"}{" "}
                                {category.name}
                              </span>
                            </button>
                          ) : null}
                        </div>

                        {!isCollapsed ? (
                          <ul className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0c0c14]/75">
                            {category.items.map((item) => {
                              const isWatched = watched.has(item.id);
                              const isSpotlit = spotlight === item.id;

                              return (
                                <li
                                  key={item.id}
                                  className="border-b border-white/[0.05] last:border-0"
                                >
                                  <button
                                    id={`title-${item.id}`}
                                    type="button"
                                    onClick={() => toggleWatched(item.id)}
                                    aria-pressed={isWatched}
                                    className={`group flex w-full scroll-mt-44 items-center gap-3 px-3 py-3 text-left transition sm:gap-4 sm:px-4 ${
                                      isSpotlit
                                        ? "bg-marvel/10 ring-1 ring-inset ring-marvel/40"
                                        : isWatched
                                          ? "bg-white/[0.015] hover:bg-white/[0.025]"
                                          : "hover:bg-white/[0.035]"
                                    }`}
                                  >
                                    <span className="hidden w-6 shrink-0 text-right font-mono text-[10px] tabular-nums text-white/55 sm:block">
                                      {String(item.order).padStart(2, "0")}
                                    </span>

                                    <span
                                      className={`grid size-5 shrink-0 place-items-center rounded-full border transition ${
                                        isWatched
                                          ? "border-marvel bg-marvel text-white"
                                          : "border-white/20 text-transparent group-hover:border-white/40"
                                      }`}
                                    >
                                      <Check className="size-3" strokeWidth={3} />
                                    </span>

                                    <span className="min-w-0 flex-1">
                                      <span
                                        className={`text-[13.5px] leading-snug transition sm:text-sm ${
                                          isWatched
                                            ? "text-white/55 line-through decoration-white/20"
                                            : "text-white/85 group-hover:text-white"
                                        }`}
                                      >
                                        {item.title}
                                      </span>
                                      {item.upcoming ? (
                                        <span className="ml-2 inline-flex translate-y-[-1px] items-center rounded border border-gold/25 bg-gold/10 px-1.5 py-0.5 align-middle text-[9px] font-semibold uppercase tracking-[0.1em] text-gold">
                                          Upcoming
                                        </span>
                                      ) : null}
                                    </span>

                                    <span className="shrink-0 rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] tabular-nums text-white/55 transition group-hover:text-white/80">
                                      {item.years}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </section>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] bg-ink/60">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-2 px-4 py-10 text-center sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-left">
          <p className="text-xs text-white/55">
            Compiled by{" "}
            <span className="font-medium text-white/65">{meta.author}</span> ·{" "}
            {meta.date}
          </p>
          <p className="text-[11px] leading-relaxed text-white/50">
            Fan-made tracker. Not affiliated with Marvel. Progress lives only in
            your browser.
          </p>
        </div>
      </footer>
    </div>
  );
}
