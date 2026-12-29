"use client";

// MainClientApp.tsx — Veritas AI Intelligence Wire
import { useState, useEffect, useCallback, useRef } from 'react';
import '../App.css';
import {
  fetchArticles, fetchArticle, fetchDigest, fetchPipelineStatus,
  triggerFullPipeline,
  type ArticleSummary, type ArticleDetail, type DigestItem, type PipelineStatus,
} from '../api';
import { useRouter } from 'next/navigation';
import ArticleCard from './ArticleCard';
import DigestStrip from './DigestStrip';
import VirloFeedIntelligence from './VirloFeedIntelligence';
import FeedQAWidget from './FeedQAWidget';

// ── API Key Block Screen ───────────────────────────────────────────────────
function ApiKeyBlockScreen() {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 9999,
      background: 'var(--bg-deep)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px',
      textAlign: 'center',
    }}>
      {/* Ambient glow */}
      <div style={{
        position: 'absolute',
        width: 600,
        height: 600,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(232,64,64,0.08) 0%, transparent 70%)',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
      }} />

      {/* Lock icon */}
      <div style={{ fontSize: 48, marginBottom: 16 }}>&#128274;</div>

      {/* Brand */}
      <div style={{
        fontFamily: 'var(--font-serif)',
        fontSize: 18,
        fontWeight: 700,
        letterSpacing: '0.18em',
        color: 'var(--gold)',
        textTransform: 'uppercase',
        marginBottom: 24,
      }}>Veritas AI News</div>

      {/* Headline */}
      <h1 style={{
        fontFamily: 'var(--font-serif)',
        fontSize: 28,
        fontWeight: 700,
        color: 'var(--text-primary)',
        maxWidth: 520,
        lineHeight: 1.3,
        marginBottom: 16,
      }}>
        News writing is unavailable
      </h1>

      {/* Description */}
      <p style={{
        fontSize: 15,
        color: 'var(--text-secondary)',
        maxWidth: 480,
        lineHeight: 1.7,
        marginBottom: 32,
      }}>
        A required key is missing. Please ask the site owner to add it and restart the news site.
      </p>

      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 20 }}>
        The site owner can get an access key from Groq.
      </p>
    </div>
  );
}

const CATEGORIES = ['all', 'geopolitics', 'finance', 'environment', 'science', 'technology', 'health'];
const CATEGORY_LABELS: Record<string, string> = {
  all: 'All news',
  geopolitics: 'World',
  finance: 'Money',
  environment: 'Environment',
  science: 'Science',
  technology: 'Technology',
  health: 'Health',
};

// ── Skeleton loader ────────────────────────────────────────────────
function SkeletonCard({ featured = false }: { featured?: boolean }) {
  return (
    <div className="skeleton-card" style={{ gridColumn: featured ? 'span 8' : 'span 4' }}>
      <div className="skeleton" style={{ height: 16, width: '35%' }} />
      <div className="skeleton" style={{ height: 10, width: '55%', marginTop: 2 }} />
      <div className="skeleton" style={{ height: 26, width: '90%', marginTop: 6 }} />
      <div className="skeleton" style={{ height: 26, width: '70%' }} />
      <div className="skeleton" style={{ height: 13, width: '100%', marginTop: 8 }} />
      <div className="skeleton" style={{ height: 13, width: '85%' }} />
      <div className="skeleton" style={{ height: 13, width: '65%' }} />
      <div style={{ marginTop: 'auto', paddingTop: 12, display: 'flex', justifyContent: 'space-between' }}>
        <div className="skeleton" style={{ height: 11, width: '30%' }} />
        <div className="skeleton" style={{ height: 11, width: '22%' }} />
      </div>
    </div>
  );
}
// ── Theme Toggle Component ─────────────────────────────────────────
function ThemeToggle({ theme, toggle }: { theme: string, toggle: () => void }) {
  return (
    <button
      onClick={toggle}
      className="theme-toggle"
      aria-label="Toggle theme"
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      {theme === 'dark' ? (
        <svg fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: 18, height: 18 }}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M3 12h2.25m.386-6.364l1.591-1.591M12 15.75a3.75 3.75 0 100-7.5 3.75 3.75 0 000 7.5z" />
        </svg>
      ) : (
        <svg fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: 18, height: 18 }}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
        </svg>
      )}
    </button>
  );
}

// ── Live Newsroom Desk (Command Center) ────────────────────────────
function LiveNewsroomDesk() {
  const events = [
    'While you view this page, it checks for new stories every minute.',
    'Each story links to the reports it uses.',
    'Computer-written stories can be wrong. Check the linked reports.',
  ];
  
  const items = [...events, ...events]; // double for infinite loop

  return (
    <div className="live-newsroom-desk">
      <div className="desk-label">
        <span style={{ fontSize: 14 }}>&#9889;</span>
        <span>How news updates</span>
      </div>

      <div className="desk-ticker-container">
        <div className="desk-ticker">
          {items.map((ev, i) => (
            <div key={i} className="ticker-item">
              <span className="event-text">{ev}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
interface MainClientAppProps {
  initialArticles?: ArticleSummary[];
  initialDigest?: DigestItem[];
  initialStatus?: PipelineStatus | null;
  serverError?: boolean;
  initialCategory?: string;
}

// ── Main App ───────────────────────────────────────────────────────
export default function MainClientApp({
  initialArticles = [],
  initialDigest = [],
  initialStatus = null,
  serverError = false,
  initialCategory = 'all'
}: MainClientAppProps) {
  const router = useRouter();
  const [articles, setArticles] = useState<ArticleSummary[]>(initialArticles);
  const [digest, setDigest] = useState<DigestItem[]>(initialDigest);
  const [status, setStatus] = useState<PipelineStatus | null>(initialStatus);
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<'newest' | 'confidence' | 'depth'>('newest');
  const [isVirloModalOpen, setIsVirloModalOpen] = useState(false);

  const processedArticles = articles
    .filter(a => a.title.toLowerCase().includes(searchQuery.toLowerCase()) || (a.category || '').toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      if (sortOption === 'confidence') return (b.aggregate_confidence || 0) - (a.aggregate_confidence || 0);
      if (sortOption === 'depth') return (b.depth_meter || 0) - (a.depth_meter || 0);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  // Since we inject data via SSR, we only need to load if changing categories or polling
  const [loading, setLoading] = useState(false);
  
  const [modalLoading, setModalLoading] = useState(false);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [apiKeyMissing, setApiKeyMissing] = useState(serverError);

  // Theme state
  const [theme, setTheme] = useState('dark');

  // Load theme on the client avoiding hydration mismatch
  useEffect(() => {
    const savedTheme = localStorage.getItem('veritas-theme');
    if (savedTheme) {
      setTheme(savedTheme);
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('veritas-theme', next);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 6000);
  };

  const loadAll = useCallback(async (cat = activeCategory, background = false) => {
    try {
      if (!background) setLoading(true);
      const [arts, dig, stat] = await Promise.all([
        fetchArticles(cat),
        fetchDigest().catch(() => [] as DigestItem[]),
        fetchPipelineStatus().catch(() => null),
      ]);
      setArticles(arts);
      if (cat === 'all') setDigest(dig); // keep old digest if viewing specific category to prevent empty strips
      if (stat) setStatus(stat);
    } catch (err: any) {
      // Re-throw missing-key errors so the caller can show the block screen
      if (err?.message && err.message.toLowerCase().includes('groq_api_key')) {
        setApiKeyMissing(true);
      } else {
        showToast('The news service is not responding. Please try again in a moment.');
      }
    } finally {
      if (!background) setLoading(false);
    }
  }, [activeCategory]);

  // Keep the visible feed in sync with scheduled backend publications.
  useEffect(() => {
    void loadAll(activeCategory, true);
    const refreshTimer = setInterval(() => {
      if (!document.hidden) void loadAll(activeCategory, true);
    }, 60_000);
    return () => clearInterval(refreshTimer);
  }, [activeCategory, loadAll]);

  // Autonomous trigger if empty
  useEffect(() => {
    if (!loading && articles.length === 0 && !pipelineRunning && !apiKeyMissing) {
      handleGenerate();
    }
  }, [loading, articles.length, pipelineRunning, apiKeyMissing]);

  // Category filter trigger
  const handleCategorySwitch = (cat: string) => {
    setLoading(true);
    if (cat === 'all') {
      router.push('/');
    } else {
      router.push(`/category/${cat}`);
    }
  };

  // Open article
  const openArticle = async (id: number) => {
    router.push(`/article/${id}`);
  };

  // Stop any running poll
  const stopPoll = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  // Run full pipeline with smart polling
  const handleGenerate = async () => {
    if (pipelineRunning) return;
    setPipelineRunning(true);
    showToast('Checking news sites for new stories…');
    stopPoll();

    try {
      await triggerFullPipeline();
      showToast('New stories are being prepared. They should appear here within a few minutes.');

      let prevCount = articles.length;
      let attempts = 0;

      pollRef.current = setInterval(async () => {
        attempts++;
        try {
          const stat = await fetchPipelineStatus();
          if (stat) setStatus(stat);

          // Stream articles in as they finish:
          if (stat && stat.article_count > prevCount) {
            await loadAll('all');
            prevCount = stat.article_count;
          }

          // Stop ONLY when the backend says it's totally done running, OR it times out heavily
            if ((stat && stat.status === 'ready' && attempts > 2) || attempts >= 40) {
              stopPoll();
              await loadAll('all');
              setPipelineRunning(false);
              showToast('New stories are ready.');
            }
          } catch { /* backend may be processing */ }
        }, 10000);

    } catch (e: any) {
      showToast(e.message || 'We could not prepare new stories. Please try again.');
      setPipelineRunning(false);
      stopPoll();
    }
  };

  // Cleanup on unmount
  useEffect(() => () => stopPoll(), []);

  const now = new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).toUpperCase();

  // Hard block if key is missing
  if (apiKeyMissing) return <ApiKeyBlockScreen />;

  return (
    <>
      <LiveNewsroomDesk />
      {/* ── Masthead ── */}

      {/* ── Status bar ── */}
      {status && (
        <div className="status-bar">
          <div className="status-bar-inner">
            <span className="status-item">
              <strong>{status.article_count}</strong> articles published
            </span>
            <span className="status-item">·</span>
            <span className="status-item">
              <strong>{status.source_count}</strong> news reports reviewed
            </span>
            <span className="status-item">·</span>
            <span className="status-item" style={{ color: 'var(--green)' }}>
              ● News service online
            </span>
            {pipelineRunning && (
              <>
                <span className="status-item">·</span>
                <span className="status-item" style={{ color: 'var(--amber)' }}>
                  ⏳ Checking for new stories
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Digest ticker ── */}
      {digest.length > 0 && (
        <DigestStrip items={digest} onItemClick={openArticle} />
      )}

      {/* ── Main content ── */}
      <main className="main-layout">
        <>
            {/* Category tabs and Filter Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
              <div className="category-bar" style={{ marginBottom: 0 }}>
                {CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    className={`cat-btn ${activeCategory === cat ? 'active' : ''}`}
                    onClick={() => handleCategorySwitch(cat)}
                    id={`cat-${cat}`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
              
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <input 
                  type="text" 
                  placeholder="Search stories..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  style={{
                    background: 'var(--bg-elevated)', border: '1px solid var(--border-default)', 
                    color: 'var(--text-primary)', padding: '8px 14px', borderRadius: 'var(--radius-md)',
                    fontSize: 14, minWidth: 200, outline: 'none'
                  }}
                />
                <select 
                  value={sortOption} 
                  onChange={e => setSortOption(e.target.value as any)}
                  style={{
                    background: 'var(--bg-elevated)', border: '1px solid var(--border-default)', 
                    color: 'var(--text-primary)', padding: '8px 14px', borderRadius: 'var(--radius-md)',
                    fontSize: 14, outline: 'none', cursor: 'pointer'
                  }}
                >
                  <option value="newest">Latest Updates</option>
                  <option value="confidence">Most reports agree</option>
                  <option value="depth">Most reports back claims</option>
                </select>
                <button
                  onClick={() => setIsVirloModalOpen(true)}
                  style={{
                    background: 'var(--bg-elevated)', border: '1px solid var(--gold)', 
                    color: 'var(--gold)', padding: '8px 14px', borderRadius: 'var(--radius-md)',
                    fontSize: 14, outline: 'none', cursor: 'pointer', fontWeight: 600
                  }}
                >
                  ⚙ Settings
                </button>
              </div>
            </div>

            {/* Article grid */}
            <div className="article-grid">
              {loading ? (
                <>
                  <SkeletonCard featured />
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                </>
              ) : articles.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-masthead">VERITAS AI</div>
                  <h3>No stories yet</h3>
                  <p className="empty-mission" style={{ color: 'var(--amber)', fontSize: '1.1rem', marginTop: '1rem' }}>
                    <strong>We are preparing the first stories.</strong>
                  </p>
                  <p className="empty-mission">
                    We are checking reports from news sites and comparing what they say.
                  </p>
                  <p className="empty-hint">
                    New stories should appear here within a few minutes. You can leave this page and come back later.
                  </p>
                  <div style={{ marginTop: '2rem' }}>
                    <div className="pulse-loader" style={{ width: 40, height: 40, border: '3px solid var(--amber)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto' }}></div>
                  </div>
                </div>
              ) : (
                processedArticles.map((a, i) => (
                  <ArticleCard
                    key={a.id}
                    article={a}
                    featured={i === 0}
                    onClick={() => openArticle(a.id)}
                  />
                ))
              )}
            </div>
        </>
      </main>

      {/* ── Footer ── */}
      <footer className="footer">
        <div className="footer-inner">
          <span className="footer-brand">VERITAS AI</span>
          <span className="footer-copy">
            Stories are computer-written and link to their reports · {new Date().getFullYear()}
          </span>
          <span className="footer-copy">
            News sites are checked every 15 minutes by default.
          </span>
          <span className="footer-copy">
            {status ? `${status.source_count} reports checked · ${status.article_count} stories` : 'Loading news…'}
          </span>
        </div>
      </footer>

      {modalLoading && (
        <div className="modal-overlay" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-serif)', fontSize: 18 }}>
            Opening story…
          </div>
        </div>
      )}

      {isVirloModalOpen && (
        <div className="modal-overlay" onClick={() => setIsVirloModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 600, padding: 32, borderRadius: 'var(--radius-lg)', background: 'var(--bg-card)', border: '1px solid var(--border-default)', zIndex: 1000 }}>
            <h2 style={{marginTop: 0, fontFamily: 'var(--font-serif)', color: 'var(--text-primary)'}}>Settings</h2>
            <p style={{color: 'var(--text-muted)', fontSize: 14, marginBottom: 24}}>See popular topics from social media.</p>
            <VirloFeedIntelligence articles={articles} />
            <button
               onClick={() => setIsVirloModalOpen(false)}
               style={{ marginTop: 24, width: '100%', padding: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', cursor: 'pointer'}}
            >
              Close Settings
            </button>
          </div>
        </div>
      )}

      {/* ── Ask about the news ── */}
      <FeedQAWidget />

      {/* ── Toast ── */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
}
