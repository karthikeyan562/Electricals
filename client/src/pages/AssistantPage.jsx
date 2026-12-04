import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  Bot,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function AssistantPage() {
  const { lang, t } = useLanguage();
  const navigate = useNavigate();

  const [speechLang, setSpeechLang] = useState(lang === 'ta' ? 'ta-IN' : 'en-IN');
  const [queryText, setQueryText] = useState('');
  const [listening, setListening] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [readAloud, setReadAloud] = useState(true);

  const [messages, setMessages] = useState([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);

  const recognitionRef = useRef(null);
  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    setSpeechLang(lang === 'ta' ? 'ta-IN' : 'en-IN');
  }, [lang]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors on unmount.
        }
      }
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [ttsSupported]);

  const speakText = (text, targetLang) => {
    if (!ttsSupported || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang === 'ta' ? 'ta-IN' : 'en-IN';
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) =>
      v.lang.toLowerCase().startsWith(targetLang === 'ta' ? 'ta' : 'en')
    );
    if (matched) utterance.voice = matched;
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
  };

  const startListening = () => {
    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      setSpeechError(t.assistant.unsupportedSpeech);
      return;
    }

    setSpeechError('');
    const recognition = new SpeechRec();
    recognition.lang = speechLang;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === 'language-not-supported') {
        setSpeechError(t.assistant.unsupportedSpeech);
      } else if (event.error !== 'aborted') {
        setSpeechError(`${t.assistant.speechErrorPrefix} ${event.error}`);
      }
    };

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setQueryText(transcript.trim());
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
      setSpeechError(t.assistant.unsupportedSpeech);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore.
      }
    }
    setListening(false);
  };

  const handleAsk = async (e) => {
    if (e) e.preventDefault();
    const trimmed = queryText.trim();
    if (!trimmed) return;

    setError('');
    setAsking(true);
    const activeLang = speechLang.startsWith('ta') ? 'ta' : lang;

    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: 'user', text: trimmed },
    ]);

    try {
      const res = await apiRequest('/assistant/ask', {
        method: 'POST',
        body: { query: trimmed, language: activeLang },
      });

      const assistantMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        text: res.answer,
        aiUsed: res.aiUsed,
        suggestedAction: res.suggestedAction || null,
        actionDone: false,
        lang: activeLang,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setQueryText('');

      if (readAloud) {
        speakText(res.answer, activeLang);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAsking(false);
    }
  };

  const handleConfirmStock = async (msgId, action) => {
    setConfirmBusy(true);
    setError('');
    try {
      await apiRequest('/stock/purchase', {
        method: 'POST',
        body: {
          productId: action.productId,
          quantity: action.addQuantity,
          purchasePrice: action.purchasePrice,
          reason: 'Confirmed via Voice/AI Assistant',
        },
      });

      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, actionDone: true } : m))
      );
      if (readAloud) {
        speakText(t.assistant.actionDoneMsg, lang);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">{t.assistant.pageTitle}</h1>
          <p className="section-subtitle">{t.assistant.pageSubtitle}</p>
        </div>

        <div className="btn-row-wrap">
          {ttsSupported && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${readAloud ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setReadAloud((v) => !v)}
              >
                {readAloud ? <Volume2 size={16} /> : <VolumeX size={16} />}
                <span>{t.assistant.readAloudLabel}</span>
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={stopSpeaking}>
                {t.assistant.stopSpeakingBtn}
              </button>
            </>
          )}
        </div>
      </div>

      {!speechSupported && (
        <div className="alert alert-warning" role="status">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{t.assistant.unsupportedSpeech}</span>
        </div>
      )}

      {speechError && (
        <div className="alert alert-warning" role="status">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{speechError}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Voice + Editable Input Card */}
      <section className="bill-step-card">
        <div className="bill-step-header">
          <div className="form-group" style={{ minWidth: 190 }}>
            <label className="form-label" htmlFor="voice-lang">
              {t.assistant.speechLangLabel}
            </label>
            <select
              id="voice-lang"
              className="form-input"
              value={speechLang}
              onChange={(e) => setSpeechLang(e.target.value)}
            >
              <option value="ta-IN">{t.assistant.speechLangTa}</option>
              <option value="en-IN">{t.assistant.speechLangEn}</option>
            </select>
          </div>

          <button
            type="button"
            className={`btn ${listening ? 'btn-danger' : 'btn-primary'}`}
            onClick={listening ? stopListening : startListening}
            disabled={!speechSupported}
          >
            {listening ? <MicOff size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
            <span>{listening ? t.assistant.stopMicBtn : t.assistant.startMicBtn}</span>
          </button>
        </div>

        {listening && (
          <div className="sync-banner" style={{ marginTop: 12, marginBottom: 0 }}>
            <span>{t.assistant.listeningStatus}</span>
          </div>
        )}

        <form className="form-stack" onSubmit={handleAsk}>
          <div className="form-group">
            <label className="form-label" htmlFor="assistant-query">
              {t.assistant.inputLabel}
            </label>
            <textarea
              id="assistant-query"
              className="form-input form-textarea"
              rows={2}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={t.assistant.inputPlaceholder}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={asking || !queryText.trim()}
          >
            <Send size={18} aria-hidden="true" />
            <span>{asking ? t.assistant.askingBtn : t.assistant.sendBtn}</span>
          </button>
        </form>

        <div style={{ marginTop: 14 }}>
          <p className="stock-stat-label" style={{ marginBottom: 8 }}>
            {t.assistant.samplesTitle}
          </p>
          <div className="chip-list">
            {t.assistant.samples.map((sample) => (
              <button
                key={sample}
                type="button"
                className="suggestion-chip"
                onClick={() => setQueryText(sample)}
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>{sample}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Conversation History */}
      {messages.length > 0 && (
        <section className="chat-list" aria-live="polite">
          {messages.map((msg) => (
            <article
              key={msg.id}
              className={`chat-bubble ${msg.role === 'user' ? 'chat-user' : 'chat-bot'}`}
            >
              {msg.role === 'assistant' && (
                <div className="chat-bot-meta">
                  <Bot size={16} aria-hidden="true" />
                  <span>
                    {msg.aiUsed ? t.assistant.aiSourceOllama : t.assistant.aiSourceDirect}
                  </span>
                </div>
              )}

              <p className="chat-text">{msg.text}</p>

              {msg.role === 'assistant' && ttsSupported && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => speakText(msg.text, msg.lang)}
                >
                  <Volume2 size={15} aria-hidden="true" />
                  <span>{t.assistant.speakThisBtn}</span>
                </button>
              )}

              {msg.suggestedAction?.type === 'confirm_add_stock' && (
                <div className="confirm-action-box">
                  <strong>{t.assistant.confirmStockTitle}</strong>
                  <p style={{ margin: '4px 0 8px' }}>
                    {lang === 'ta' && msg.suggestedAction.tamilName
                      ? msg.suggestedAction.tamilName
                      : msg.suggestedAction.productName}{' '}
                    (+{msg.suggestedAction.addQuantity})
                  </p>
                  {msg.actionDone ? (
                    <span className="status-badge status-badge-success">
                      <CheckCircle2 size={14} style={{ marginRight: 4 }} />
                      {t.assistant.actionDoneMsg}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={confirmBusy}
                      onClick={() => handleConfirmStock(msg.id, msg.suggestedAction)}
                    >
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>{t.assistant.confirmStockBtn}</span>
                    </button>
                  )}
                </div>
              )}

              {msg.suggestedAction?.type === 'confirm_open_bill' && (
                <div className="confirm-action-box">
                  <strong>{t.assistant.confirmBillTitle}</strong>
                  <p style={{ margin: '4px 0 8px' }}>
                    {msg.suggestedAction.customerName} ({msg.suggestedAction.customerPhone})
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      navigate(`/billing/new?customerId=${msg.suggestedAction.customerId}`)
                    }
                  >
                    {t.assistant.confirmBillBtn}
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

