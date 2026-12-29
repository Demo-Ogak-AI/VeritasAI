"use client";
import { useState, useRef, useEffect } from 'react';
import { fetchFeedQA } from '../api';

export default function FeedQAWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<{role: 'user'|'ai', msg: string}[]>([
    { role: 'ai', msg: "I'm the Veritas news assistant. Ask me about today's stories." }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatHistory, loading, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const query = input.trim();
    setInput('');
    setChatHistory(prev => [...prev, { role: 'user', msg: query }]);
    setLoading(true);
    
    try {
      const res = await fetchFeedQA(query);
      setChatHistory(prev => [...prev, { role: 'ai', msg: res.answer }]);
    } catch (err: any) {
      setChatHistory(prev => [...prev, { role: 'ai', msg: `Sorry, I could not reach the news site: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`feed-qa-widget ${isOpen ? 'open' : ''}`}>
      <div className="qa-toggle-btn" onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? '✕ Close chat' : 'Ask about the news 💬'}
      </div>
      
      {isOpen && (
        <div className="qa-chat-window">
          <div className="qa-chat-header">
            <strong>🗞 Veritas News</strong>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Ask a question</span>
          </div>
          
          <div className="qa-chat-history" ref={scrollRef}>
            {chatHistory.map((item, i) => (
              <div key={i} className={`qa-msg-row ${item.role}`}>
                <div className="qa-msg-bubble">{item.msg}</div>
              </div>
            ))}
            {loading && (
              <div className="qa-msg-row ai">
                <div className="qa-msg-bubble typing" style={{ display: 'flex', gap: 4, alignItems:'center', height: 24 }}>
                  <span className="dot"></span>
                  <span className="dot"></span>
                  <span className="dot"></span>
                </div>
              </div>
            )}
          </div>
          
          <form className="qa-chat-input-form" onSubmit={handleSubmit}>
            <input 
              type="text" 
              className="qa-chat-input" 
              placeholder="For example: What happened today?"
              value={input}
              onChange={e => setInput(e.target.value)}
            />
            <button type="submit" className="qa-chat-submit" disabled={!input.trim() || loading}>➔</button>
          </form>
        </div>
      )}
    </div>
  );
}
