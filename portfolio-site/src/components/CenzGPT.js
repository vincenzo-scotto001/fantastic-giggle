import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import RichText from './RichText';

// CenzGPT: a chatbot that answers questions about Vincenzo from his wiki
// (knowledge/*.md). Answers appear inside the card, right where the question was asked.
export const SUGGESTIONS = ['Where did Vincenzo study?', 'What did he work on at DuPont?', 'What has he built?'];

const MAX_LENGTH = 1000;

async function askOnce(userInput) {
  const response = await fetch('/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userInput }),
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

function CenzGPT() {
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | answered | error
  const [hint, setHint] = useState(false);
  const inputRef = useRef(null);
  const answerRef = useRef(null);

  // On small screens the answer can land below the fold: bring it into view.
  useEffect(() => {
    if (status === 'idle' || !answerRef.current) return;
    const node = answerRef.current;
    if (typeof node.scrollIntoView !== 'function' || typeof node.getBoundingClientRect !== 'function') return;
    const { bottom } = node.getBoundingClientRect();
    if (bottom <= window.innerHeight) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [status, answer]);

  const resize = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  const ask = async (text) => {
    const userInput = text.trim();
    if (status === 'loading') return;
    if (!userInput) {
      setHint(true);
      if (inputRef.current) inputRef.current.focus();
      return;
    }
    setHint(false);

    setAsked(userInput);
    setAnswer('');
    setStatus('loading');

    const maxRetries = 2;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const { response, data } = await askOnce(userInput);

        if (response.ok) {
          setAnswer(data.result || '');
          setStatus('answered');
          setQuestion('');
          if (inputRef.current) inputRef.current.style.height = '';
          return;
        }

        // 400 = the question itself was rejected (empty / too long); 429 = rate
        // limited. Neither gets better by retrying.
        if (response.status === 400 || response.status === 429) {
          setAnswer(data.result || data.message || 'Please type a question.');
          setStatus('error');
          return;
        }

        throw new Error(`Request failed with status ${response.status}`);
      } catch (error) {
        console.error(`Attempt ${attempt} failed:`, error);
        if (attempt === maxRetries) {
          setAnswer('Sorry, something went wrong. Please try again.');
          setStatus('error');
        } else {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    ask(question);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      ask(question);
    }
  };

  const loading = status === 'loading';

  return (
    <section className="cenz" aria-labelledby="cenz-title">
      <h2 id="cenz-title" className="cenz-title">
        Ask CenzGPT
      </h2>
      <p className="cenz-intro">A chatbot that answers questions about my work and background.</p>

      <form className="cenz-form" onSubmit={onSubmit}>
        <label htmlFor="cenz-input" className="visually-hidden">
          Your question for CenzGPT
        </label>
        <textarea
          id="cenz-input"
          ref={inputRef}
          rows={1}
          maxLength={MAX_LENGTH}
          value={question}
          placeholder="Ask me anything about my work"
          onChange={(event) => {
            setQuestion(event.target.value);
            if (hint) setHint(false);
            resize(event.target);
          }}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
          {loading ? 'Thinking…' : 'Ask'}
          {!loading && <Icon name="send" size={16} />}
        </button>
      </form>

      <p className={`cenz-hint${hint ? ' is-visible' : ''}`} aria-live="polite">
        {hint ? 'Type a question first, or pick one of these.' : ''}
      </p>

      <ul className="cenz-suggestions" aria-label="Suggested questions">
        {SUGGESTIONS.map((suggestion) => (
          <li key={suggestion}>
            <button type="button" onClick={() => ask(suggestion)} disabled={loading}>
              {suggestion}
            </button>
          </li>
        ))}
      </ul>

      <div ref={answerRef} className={`cenz-answer${asked ? ' has-content' : ''}`} aria-live="polite">
        {asked && (
          <div className="cenz-answer-inner">
            <p className="cenz-asked">
              <span className="visually-hidden">You asked: </span>
              {asked}
            </p>
            {loading ? (
              <p className="cenz-thinking">
                <span className="dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                CenzGPT is thinking
              </p>
            ) : status === 'error' ? (
              <p className="cenz-reply is-error">
                <Icon name="alert" size={16} />
                {answer}
              </p>
            ) : (
              <RichText className="cenz-reply" text={answer} />
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default CenzGPT;
