import Link from 'next/link';

export default function AboutPage() {
  return (
    <div style={{ padding: '0px', width: '100%', minHeight: '100vh', background: 'var(--bg-deep)' }}>
      <header className="masthead">
        <div className="masthead-inner">
          <div className="masthead-brand">
            <Link href="/" style={{ color: 'inherit', textDecoration: 'none' }}>
              <span className="brand-name">VERITAS</span>
              <span className="brand-sub">News from around the world</span>
            </Link>
          </div>
          <div className="masthead-center">
            <Link href="/" style={{ color: 'var(--amber)', textDecoration: 'none', fontWeight: 600, fontSize: 13, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              ← Back to News
            </Link>
          </div>
        </div>
      </header>

      <div style={{ padding: '40px', maxWidth: 1000, margin: '0 auto' }}>
        <div className="about-section">
          <h1>About Veritas AI</h1>
          <p className="about-subtitle">Computer-written news stories, with links to the reports behind them.</p>

          <div className="about-block">
            <h2>How our news is made</h2>
            <p>
              We collect reports from news outlets and public organizations, compare what they say,
              then use a computer program to write a story. Each story links to the reports it uses. The program can make
              mistakes, so check the original reports before relying on an important claim.
            </p>
          </div>

          <div className="about-block">
            <h2>How a story is made</h2>
            <div className="pipeline-steps">
              {[
                ['Find new reports', 'We check news from the BBC, Reuters, The Guardian, NASA, WHO, ScienceDaily, MarketWatch, Yahoo Finance, The Verge, Ars Technica, MIT Technology Review, and MedlinePlus.'],
                ['Compare the facts', 'We look for claims that appear in more than one report and note when reports disagree. This does not prove that a claim is true.'],
                ['Write the story', 'AI writes a story using the reports we found. It can still leave out details or get things wrong.'],
                ['Review the writing', 'AI looks for one-sided wording and unclear sentences. This check can miss problems.'],
                ['Show the reports', 'Every story links to its original reports and shows how many reports support its claims.'],
              ].map(([title, desc], i) => (
                <div key={i} className="pipeline-step">
                  <span className="step-num" style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 28, height: 28, borderRadius: '50%', background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-default)', fontSize: 12, fontWeight: 700,
                    marginRight: 16, flexShrink: 0
                  }}>{i + 1}</span>
                  <span className="step-text"><strong>{title}:</strong> {desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="about-block">
            <h2>What the scores mean</h2>
            <p><strong>Story support</strong> — An estimate of how well reports support the story’s claims. A high score does not prove a claim is true.</p>
            <p><strong>Reports backing a claim</strong> — Shows how many reports support a claim, up to five.</p>
            <p><strong>Fairness score</strong> — An estimate of whether the story uses one-sided wording. It can miss problems.</p>
            <p><strong>Writing score</strong> — An estimate of how clear the story is.</p>
            <p><strong>Reader notes</strong> — Possible problems found, such as strong wording or a missing response.</p>
          </div>

          <div className="about-block">
            <h2>Ask about a story</h2>
            <p>
              You can ask questions about a story. Answers use that story only. They may be wrong,
              and it cannot answer questions the story does not cover.
            </p>
          </div>

          <div className="about-block">
            <h2>Where the reports come from</h2>
            <p>
              We use public reports from NASA, the BBC, The Guardian, Reuters, WHO, ScienceDaily,
              MarketWatch, Yahoo Finance, The Verge, Ars Technica, MIT Technology Review, MedlinePlus,
              and arXiv. We do not use paid reports or social media posts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
