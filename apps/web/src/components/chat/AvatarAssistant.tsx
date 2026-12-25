"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { toast } from "sonner";
import { Drawer } from "vaul";
import { useMediaQuery } from "../../hooks/use-media-query";

// Minimal Web Speech API types — named distinctly to avoid TS DOM lib conflicts
interface SRInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: { results: { [i: number]: { [i: number]: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}
type SpeechRecognitionCtor = new() => SRInstance;

type AvatarState = "idle" | "listening" | "thinking" | "speaking";
type Message = { role: "user" | "bot"; text: string; options?: string[]; optionsUsed?: boolean; ts?: number };

const SUBMIT_QUOTE_RE = /SUBMIT_QUOTE:\{[^}]+\}/s;

function extractOptions(text: string): { clean: string; options: string[] | null } {
  const idx = text.indexOf("OPTIONS:");
  if (idx === -1) return { clean: text, options: null };
  const after = text.slice(idx + 8).trim();
  const end = after.indexOf("]");
  if (end === -1) return { clean: text.slice(0, idx).trim(), options: null };
  try {
    const parsed = JSON.parse(after.slice(0, end + 1));
    const opts = Array.isArray(parsed) ? parsed.filter((o): o is string => typeof o === "string" && o.length > 0) : null;
    return { clean: text.slice(0, idx).trim(), options: opts };
  } catch {
    return { clean: text.slice(0, idx).trim(), options: null };
  }
}
const GREETING = "Namaste! I'm Tara, your personal advisor at Tara Maa Solutions. Whether you're looking for the right industrial product or want to send us your requirement — I'm here to help. What can I do for you today?";

// ── Language detection using Unicode script ranges ────────────────────────────
// Everyday words that appear in Marathi but not in Hindi
const MARATHI = new Set("आहे आहेत आहात आणि तुम्ही तुम्हाला तुमचा तुमची तुमचे तुमच्या आम्ही आम्हाला आमच्या आमचे मला माझे माझी माझा काय नाही हवे हवी हवा पाहिजे कसे कशी किती साठी होय".split(" "));
const HINDI = new Set("है हैं हूँ हूं हो नहीं क्या मुझे मैं आप आपको आपका आपके हमारे हमें और का की के को में से चाहिए".split(" "));
// Same script, so go by the words; a line with no telling word follows the chat so far
function isMarathi(text: string, chatLang: string): boolean {
  const words = text.split(/[^\u0900-\u097F]+/);
  if (words.some(w => MARATHI.has(w))) return true;
  if (words.some(w => HINDI.has(w))) return false;
  return chatLang === "mr-IN" || text.includes("ळ");
}

function detectLang(text: string, chatLang = ""): string {
  if (/[一-鿿㐀-䶿＀-￯　-〿]/.test(text)) return "zh-CN"; // Chinese / Mandarin
  if (/[\u0900-\u097F]/.test(text)) return isMarathi(text, chatLang) ? "mr-IN" : "hi-IN"; // Devanagari
  if (/[\u0B00-\u0B7F]/.test(text)) return "or-IN";  // Odia
  if (/[஀-௿]/.test(text)) return "ta-IN";  // Tamil
  if (/[ఀ-౿]/.test(text)) return "te-IN";  // Telugu
  if (/[ঀ-৿]/.test(text)) return "bn-IN";  // Bengali
  if (/[઀-૿]/.test(text)) return "gu-IN";  // Gujarati
  if (/[ಀ-೿]/.test(text)) return "kn-IN";  // Kannada
  if (/[ഀ-ൿ]/.test(text)) return "ml-IN";  // Malayalam
  if (/[਀-੿]/.test(text)) return "pa-IN";  // Punjabi (Gurmukhi)
  if (/[؀-ۿ]/.test(text)) return "ar-SA";  // Arabic
  // Hinglish — Latin-script Hindi words. Use en-IN: it handles the English
  // portions natively and pronounces romanised Hindi far better than a hi-IN
  // voice trying to read English phonetically.
  if (/\b(kya|hai|nahi|haan|bahut|accha|theek|kitna|kyun|kaise|yeh|woh|mera|aapka|bhai|namaste|dhanyawad|chahiye|jaldi|abhi)\b/i.test(text)) return "en-IN";
  return "en-IN";
}

// ── TTS tuning per language ────────────────────────────────────────────────────
// Only used for the browser's own voice, when the natural voice is unavailable.
// Close to normal speed and pitch: slowing a voice down makes it sound robotic.
const BROWSER_RATE: Record<string, number> = { "en-IN": 0.97, "zh-CN": 0.92, "zh-TW": 0.92, "ar-SA": 0.95 };

// ── Text pre-processing for natural speech ────────────────────────────────────
// Removes markdown syntax, bullet formatting, and patterns that cause robotic
// pauses when read literally by the speech engine.
function cleanForSpeech(text: string, lang: string): string {
  let t = text;

  // Strip UI tokens that must never be read aloud
  t = t.replace(/OPTIONS:\s*\[[^\]]*\]/gs, "");
  t = t.replace(/SUBMIT_QUOTE:\{[^}]+\}/gs, "");

  // Strip markdown bold/italic/code
  t = t.replace(/\*\*([^*]+)\*\*/g, "$1");
  t = t.replace(/\*([^*]+)\*/g, "$1");
  t = t.replace(/_([^_]+)_/g, "$1");
  t = t.replace(/`([^`]+)`/g, "$1");

  // Strip headers (# ## ###)
  t = t.replace(/^#{1,3}\s+/gm, "");

  // Numbered lists: "1. Item" → prepend comma for a natural pause before each item
  t = t.replace(/^\d+\.\s+/gm, ", ");

  // Bullet/dash lists → comma so engine pauses naturally
  t = t.replace(/^[-•*]\s+/gm, ", ");

  // Common abbreviations that engines stumble on
  t = t.replace(/\be\.g\./gi, "for example");
  t = t.replace(/\bi\.e\./gi, "that is");
  t = t.replace(/\betc\./gi, "and so on");
  t = t.replace(/\bvs\./gi, "versus");
  t = t.replace(/\bapprox\./gi, "approximately");

  // ₹ → Rupees for Indian English
  if (lang.endsWith("-IN") || lang === "hi-IN") {
    t = t.replace(/₹\s?(\d[\d,]*)/g, "$1 Rupees");
  }

  // Emoji are read out by name ("smiling face") by some voices
  t = t.replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, "");

  // Emails as a person would say them, and phone numbers digit by digit
  t = t.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, m => m.replace("@", " at ").replace(/\./g, " dot "));
  t = t.replace(/\+?\d[\d\s-]{8,}\d/g, m => m.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "").replace(/(\d{5})(?=\d)/g, "$1, ").replace(/\d(?=\d)/g, "$& "));

  // Collapse multiple blank lines
  t = t.replace(/\n{3,}/g, "\n\n");

  // Trim trailing whitespace per line
  t = t.split("\n").map(l => l.trim()).join(" ").replace(/\s{2,}/g, " ").trim();

  return t;
}

// TTS queue item (carries language so voice stays correct per sentence)
type SpeechItem = { text: string; lang: string };
type ReadySpeech = { text: string; lang: string; audio: Promise<Blob | null> | null };

// Languages the natural voice speaks; the rest use the browser's voice
const NATURAL_LANGS = new Set(["en-IN", "hi-IN", "mr-IN", "ta-IN", "te-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "pa-IN", "or-IN"]);
// A moment of silence, played on the visitor's tap so phones allow Tara to speak after it
const SILENCE = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";
// A full stop here does not end the sentence: "e.g.", "Rs.", "1."
const NOT_AN_END = /(?:\b(?:e\.g|i\.e|etc|vs|approx|no|mr|mrs|ms|dr|rs|pvt|ltd)|(?:^|\s)\d+)\.\s*$/i;

// ── Lead analysis (runs client-side, zero extra API cost) ─────────────────────
function analyzeSession(msgs: Message[]) {
  const userText = msgs.filter(m => m.role === "user").map(m => m.text).join(" ").toLowerCase();
  const allText  = msgs.map(m => m.text).join(" ").toLowerCase();

  const signals: string[] = [];
  let score = 0;

  if (/product|machine|printer|automation|equipment|laminat|sublim|electrical|pump|motor|plc|sensor/i.test(userText)) { signals.push("product_interest"); score += 20; }
  if (/price|cost|rate|budget|how much|kitna|daam|rupee|rs\b|₹|quote|quotation/i.test(userText)) { signals.push("price_inquiry"); score += 20; }
  if (/urgent|asap|immediately|jaldi|abhi|this week|by (tomorrow|monday|tuesday|wednesday|thursday|friday)|quick(ly)?/i.test(userText)) { signals.push("urgency"); score += 15; }
  if (/quote|order|buy|purchase|want to (get|order|buy)|place an order/i.test(userText)) { signals.push("quote_requested"); score += 15; }
  if (msgs.filter(m => m.role === "user").length >= 5) { signals.push("high_engagement"); score += 10; }

  const emailMatch = userText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const emailCaptured = emailMatch ? emailMatch[0] : "";
  if (emailCaptured) { signals.push("email_captured"); score += 10; }

  const phoneMatch = userText.match(/(\+91[\s-]?)?[6-9]\d{9}/);
  const phoneCaptured = phoneMatch ? phoneMatch[0] : "";
  if (phoneCaptured) { signals.push("phone_captured"); score += 5; }

  // Products discussed: extract capitalized nouns from bot responses hinting at products
  const productHints = (allText.match(/\b([A-Z][a-z]+(?: [A-Z][a-z]+)*)\b/g) ?? []).slice(0, 5);

  const qtyMatch = userText.match(/\b(\d+[\s-]*(?:units?|pieces?|pcs?|machines?|sets?|nos?))\b/i);
  const quantityMentioned = qtyMatch ? qtyMatch[0] : "";
  if (quantityMentioned) signals.push("quantity_mentioned");

  const tlMatch = userText.match(/\b(this (?:week|month)|next (?:week|month)|in \d+ (?:days?|weeks?|months?)|by (?:monday|tuesday|wednesday|thursday|friday|end of month))\b/i);
  const timelineMentioned = tlMatch ? tlMatch[0] : "";
  if (timelineMentioned) signals.push("timeline_mentioned");

  const industryMatch = userText.match(/\b(textile|packaging|printing|food(?: processing)?|pharma(?:ceutical)?|automobile|automotive|agriculture|construction|manufacturing|export|garment|leather)\b/i);
  const industryMentioned = industryMatch ? industryMatch[0] : "";
  if (industryMentioned) signals.push("industry_mentioned");

  return {
    leadScore:          Math.min(score, 100),
    leadSignals:        [...new Set(signals)],
    emailCaptured,
    phoneCaptured,
    productsDiscussed:  productHints,
    quantityMentioned,
    timelineMentioned,
    industryMentioned,
    hasQuoteRequest:    signals.includes("quote_requested"),
  };
}

// ── Tara SVG Avatar ───────────────────────────────────────────────────────────
function TaraFace({ state, mouthOpen }: { state: AvatarState; mouthOpen: boolean }) {
  return (
    <svg viewBox="0 0 160 180" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      {state === "listening" && <>
        <circle cx="80" cy="90" r="76" stroke="#3B82F6" strokeWidth="2.5" opacity="0.6" className="tara-listen-ring" />
        <circle cx="80" cy="90" r="70" stroke="#3B82F6" strokeWidth="1.5" opacity="0.3" className="tara-listen-ring-2" />
      </>}
      {state === "speaking" && (
        <circle cx="80" cy="90" r="76" stroke="#F59E0B" strokeWidth="2.5" opacity="0.7" className="tara-speak-ring" />
      )}

      {/* Hair back */}
      <ellipse cx="80" cy="72" rx="42" ry="46" fill="#1A0F08" />
      {/* Bun */}
      <circle cx="80" cy="32" r="15" fill="#1A0F08" />
      <circle cx="80" cy="32" r="11" fill="#2C1810" />
      <ellipse cx="76" cy="29" rx="5" ry="4" fill="#3D2315" opacity="0.7" />
      <circle cx="73" cy="27" r="1.5" fill="#D4AF37" />
      <circle cx="80" cy="23" r="1.5" fill="#D4AF37" />
      <circle cx="87" cy="27" r="1.5" fill="#D4AF37" />

      {/* Face */}
      <ellipse cx="80" cy="84" rx="36" ry="42" fill="#EDAB7C" />
      <ellipse cx="80" cy="84" rx="36" ry="42" fill="url(#faceShade)" opacity="0.3" />

      {/* Ears */}
      <ellipse cx="44" cy="86" rx="6" ry="8" fill="#E0976A" />
      <ellipse cx="116" cy="86" rx="6" ry="8" fill="#E0976A" />
      {/* Earrings */}
      <circle cx="44" cy="92" r="4" fill="#D4AF37" /><circle cx="44" cy="92" r="2" fill="#F4D03F" />
      <circle cx="116" cy="92" r="4" fill="#D4AF37" /><circle cx="116" cy="92" r="2" fill="#F4D03F" />

      {/* Eyebrows */}
      <path d="M55 66 Q63 61 72 63.5" stroke="#1A0F08" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M88 63.5 Q97 61 105 66" stroke="#1A0F08" strokeWidth="2.5" strokeLinecap="round" />

      {/* Eyes */}
      <ellipse cx="64" cy="76" rx="10" ry="7.5" fill="white" />
      <ellipse cx="64" cy="76" rx="6" ry="6" fill="#1A0F08" />
      <circle cx="64" cy="76" r="3.5" fill="#0A0604" />
      <circle cx="66" cy="73.5" r="1.8" fill="white" />
      <path d="M54 73 Q64 68 74 73" stroke="#1A0F08" strokeWidth="1.2" fill="none" strokeLinecap="round" />

      <ellipse cx="96" cy="76" rx="10" ry="7.5" fill="white" />
      <ellipse cx="96" cy="76" rx="6" ry="6" fill="#1A0F08" />
      <circle cx="96" cy="76" r="3.5" fill="#0A0604" />
      <circle cx="98" cy="73.5" r="1.8" fill="white" />
      <path d="M86 73 Q96 68 106 73" stroke="#1A0F08" strokeWidth="1.2" fill="none" strokeLinecap="round" />

      {/* Bindi */}
      <circle cx="80" cy="64" r="3" fill="#9B2335" />
      <circle cx="80" cy="64" r="1.5" fill="#C0392B" />

      {/* Nose */}
      <path d="M80 82 Q77 91 75.5 93 Q80 95 84.5 93 Q83 91 80 82z" fill="#C98B5A" opacity="0.6" />
      <ellipse cx="75.5" cy="93" rx="2.5" ry="1.5" fill="#C98B5A" opacity="0.4" />
      <ellipse cx="84.5" cy="93" rx="2.5" ry="1.5" fill="#C98B5A" opacity="0.4" />

      {/* Cheek blush */}
      <ellipse cx="54" cy="88" rx="10" ry="6" fill="#F08080" opacity="0.15" />
      <ellipse cx="106" cy="88" rx="10" ry="6" fill="#F08080" opacity="0.15" />

      {/* Mouth */}
      {mouthOpen ? (
        <>
          <ellipse cx="80" cy="106" rx="10" ry="7" fill="#A0403A" />
          <ellipse cx="80" cy="104" rx="8" ry="3" fill="white" opacity="0.9" />
          <ellipse cx="80" cy="110" rx="7" ry="2.5" fill="#7B2C28" opacity="0.5" />
        </>
      ) : (
        <>
          <path d="M70 104 Q80 112 90 104" stroke="#B05050" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M70 104 Q80 110 90 104 Q85 107 80 108 Q75 107 70 104z" fill="#B05050" opacity="0.35" />
        </>
      )}

      {/* Neck */}
      <rect x="74" y="124" width="12" height="12" rx="3" fill="#EDAB7C" />

      {/* Mangalsutra */}
      <path d="M62 132 Q80 142 98 132" stroke="#111" strokeWidth="1.5" strokeDasharray="2.5,2" fill="none" />
      <circle cx="80" cy="141" r="2.5" fill="#111" />

      {/* Sari */}
      <path d="M28 180 Q32 148 46 138 Q62 130 80 130 Q98 130 114 138 Q128 148 132 180z" fill="#D97706" />
      <path d="M28 180 Q33 150 48 140 Q64 132 80 132" stroke="#D4AF37" strokeWidth="2" fill="none" />
      <path d="M132 180 Q127 150 112 140 Q96 132 80 132" stroke="#D4AF37" strokeWidth="2" fill="none" />
      <path d="M110 140 Q125 148 132 165 L132 180 L118 170z" fill="#92400E" opacity="0.5" />

      {/* Thinking dots */}
      {state === "thinking" && (
        <g>
          <circle cx="68" cy="152" r="5" fill="#D97706" className="tara-dot-1" />
          <circle cx="80" cy="152" r="5" fill="#D97706" className="tara-dot-2" />
          <circle cx="92" cy="152" r="5" fill="#D97706" className="tara-dot-3" />
        </g>
      )}

      <defs>
        <radialGradient id="faceShade" cx="60%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#F5D5B0" />
          <stop offset="100%" stopColor="#C07840" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function Waveform({ active, color = "#3B82F6" }: { active: boolean; color?: string }) {
  const heights = [0.5, 0.8, 1, 0.7, 0.9, 0.6, 1, 0.75, 0.5];
  return (
    <div className="flex items-center justify-center gap-0.5 h-6">
      {heights.map((h, i) => (
        <div key={i} className="w-1 rounded-full"
          style={{
            background: color,
            height: active ? `${Math.max(4, h * 20)}px` : "3px",
            animationName: active ? "waveBar" : "none",
            animationDuration: `${0.35 + i * 0.07}s`,
            animationIterationCount: "infinite",
            animationDirection: "alternate",
            animationTimingFunction: "ease-in-out",
            animationDelay: `${i * 40}ms`,
          }} />
      ))}
    </div>
  );
}

const STYLES = `
  @keyframes waveBar {
    from { transform: scaleY(0.3); }
    to   { transform: scaleY(1); }
  }
  @keyframes taraListenRing {
    0%,100% { opacity:0.3; r:74; }
    50%      { opacity:0.8; r:78; }
  }
  @keyframes taraListenRing2 {
    0%,100% { opacity:0.15; r:68; }
    50%      { opacity:0.5; r:72; }
  }
  @keyframes taraSpeakRing {
    0%   { opacity:0.4; }
    100% { opacity:0.9; }
  }
  @keyframes taraDot {
    0%,60%,100% { transform:translateY(0); opacity:0.4; }
    30%          { transform:translateY(-8px); opacity:1; }
  }
  @keyframes taraBreath {
    0%,100% { transform:scale(1); }
    50%      { transform:scale(1.012); }
  }
  .tara-listen-ring   { animation: taraListenRing  1.2s ease-in-out infinite; }
  .tara-listen-ring-2 { animation: taraListenRing2 1.2s ease-in-out 0.2s infinite; }
  .tara-speak-ring    { animation: taraSpeakRing   0.4s ease-in-out infinite alternate; }
  .tara-dot-1 { animation: taraDot 1s ease-in-out 0s    infinite; }
  .tara-dot-2 { animation: taraDot 1s ease-in-out 0.18s infinite; }
  .tara-dot-3 { animation: taraDot 1s ease-in-out 0.36s infinite; }
  .tara-idle  { animation: taraBreath 4s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) { .tara-idle { animation: none; } }
`;

// ── Unique session ID ──────────────────────────────────────────────────────────
function getSessionId(): string {
  if (typeof window === "undefined") return "";
  const key = "tara-session-id";
  let id = sessionStorage.getItem(key);
  if (!id) { id = `ts_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; sessionStorage.setItem(key, id); }
  return id;
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function AvatarAssistant() {
  const [isOpen, setIsOpen]       = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [avatarState, setAvatarState] = useState<AvatarState>("idle");
  const [mouthOpen, setMouthOpen] = useState(false);
  const [messages, setMessages]   = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [voiceOn, setVoiceOn]     = useState(true);
  const [hasSR, setHasSR]         = useState(false);
  const [hasTTS, setHasTTS]       = useState(false);
  const [unread, setUnread]       = useState(0);
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [speakingLang, setSpeakingLang] = useState("");
  const [otherInputActive, setOtherInputActive] = useState(false);
  const [otherInputText, setOtherInputText] = useState("");

  const isPhone = useMediaQuery("(max-width: 639px)");

  const synthRef    = useRef<SpeechSynthesis | null>(null);
  const voicesRef   = useRef<SpeechSynthesisVoice[]>([]);
  const recogRef    = useRef<SRInstance | null>(null);
  const speechQueue = useRef<SpeechItem[]>([]);
  const isSpeaking  = useRef(false);
  const streamBuffer = useRef("");
  const currentLang  = useRef("en-IN");
  const scrollRef   = useRef<HTMLDivElement>(null);
  const mouthTimer  = useRef<NodeJS.Timeout | null>(null);
  const sessionSaveTimer = useRef<NodeJS.Timeout | null>(null);
  const sessionId   = useRef<string>("");
  // Generation counter — incremented on every cancel/new-message so stale
  // onend/onerror callbacks from a previous utterance chain become no-ops.
  const speakGenRef  = useRef(0);
  const voiceOnRef   = useRef(true);
  // Natural voice: one reused player, and the next line fetched while this one plays
  const naturalOn    = useRef(false);
  const naturalFails = useRef(0);
  const playerRef    = useRef<HTMLAudioElement | null>(null);
  const audioUrl     = useRef("");
  const readySpeech  = useRef<ReadySpeech | null>(null);
  // Stable ref to speakNext so onend closures always call the latest version
  // regardless of which closure captured it — prevents double-chain on re-render.
  const speakNextRef = useRef<() => void>(() => {});

  // ── Browser API setup ─────────────────────────────────────────────────────
  useEffect(() => {
    sessionId.current = getSessionId();
    synthRef.current  = window.speechSynthesis;
    const tts = "speechSynthesis" in window;
    setHasTTS(tts);
    fetch("/api/voice")
      .then(res => (res.ok ? res.json() : null))
      .then(d => { naturalOn.current = Boolean(d?.enabled); })
      .catch(() => { /* keep the browser voice */ });

    if (tts) {
      const loadVoices = () => {
        const v = window.speechSynthesis.getVoices();
        if (v.length) {
          voicesRef.current = v;
          // Voices sometimes load after the greeting is already queued (Chrome race).
          // Kick the queue now so the greeting actually plays.
          if (speechQueue.current.length > 0 && !isSpeaking.current) {
            isSpeaking.current = true;
            speakNextRef.current();
          }
        }
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    const SR = (window as Window & { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor })
      .SpeechRecognition ?? (window as Window & { webkitSpeechRecognition?: SpeechRecognitionCtor }).webkitSpeechRecognition;
    setHasSR(!!SR);
    if (SR) {
      const r = new SR();
      r.continuous = false;
      r.interimResults = false;
      r.lang = "en-IN";
      recogRef.current = r as unknown as SRInstance;
    }
  }, []);

  // ── Auto-scroll ───────────────────────────────────────────────────────────
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isOpen]);

  // ── Mouth animation + Chrome TTS keepalive ───────────────────────────────
  useEffect(() => {
    if (avatarState !== "speaking") {
      if (mouthTimer.current) clearInterval(mouthTimer.current);
      setMouthOpen(false);
      return;
    }
    mouthTimer.current = setInterval(() => setMouthOpen(o => !o), 220);
    // Chrome silently stops SpeechSynthesis after ~15s. pause+resume every
    // 10s keeps the engine alive without audible interruption.
    const keepAlive = setInterval(() => {
      if (synthRef.current?.speaking) {
        synthRef.current.pause();
        synthRef.current.resume();
      }
    }, 10_000);
    return () => {
      if (mouthTimer.current) clearInterval(mouthTimer.current);
      clearInterval(keepAlive);
      setMouthOpen(false);
    };
  }, [avatarState]);

  // ── Get best voice for a given language ──────────────────────────────────
  const getVoiceForLang = useCallback((lang: string): SpeechSynthesisVoice | null => {
    const allVoices = voicesRef.current.length ? voicesRef.current : (synthRef.current?.getVoices() ?? []);
    const primary = lang.split("-")[0];

    // Filter out clearly non-Indian male voices only; keep all Indian voices regardless of gender
    // so we don't accidentally block "Google हिन्दी", "Google Tamil", etc.
    const knownMaleRe = /\b(david|mark|daniel|jorge|thomas|fred|bruce|arthur|aaron|albert|xander|carlos|enrique|ralph|junior|bad news|hysterical|boing|cellos|deranged|organ|pipe)\b/i;
    const isIndianLang = ["hi","mr","ta","te","bn","gu","kn","ml","pa","or"].includes(primary);
    const voices = allVoices.filter(v =>
      isIndianLang || !(knownMaleRe.test(v.name) && !/female|woman/i.test(v.name))
    );

    const isNeural  = (v: SpeechSynthesisVoice) => /neural|natural|wavenet|premium/i.test(v.name);
    // Expanded Indian female voice name list covering Google, Microsoft, Samsung TTS
    const isFemale  = (v: SpeechSynthesisVoice) => /female|woman|aditi|heera|lekha|aria|zira|neerja|priya|riya|veena|kanya|samantha|victoria|karen|swara|ananya|kavya|tanvi|divya|rashmi|sunita|rekha|pooja|aarti|meera|sita|gita/i.test(v.name);
    const isGoogle  = (v: SpeechSynthesisVoice) => /google/i.test(v.name);
    const exactLang = (v: SpeechSynthesisVoice) => v.lang === lang;
    const famLang   = (v: SpeechSynthesisVoice) => v.lang.startsWith(primary + "-");

    return (
      // Tier 0 — exact lang, the device's most natural voice
      voices.find(v => exactLang(v) && isNeural(v) && isFemale(v)) ||
      // Tier 1 — exact lang, Google neural female (best quality on Android)
      voices.find(v => exactLang(v) && isGoogle(v) && isFemale(v)) ||
      // Tier 2 — exact lang, Google (Google TTS pronounces Indian languages best)
      voices.find(v => exactLang(v) && isGoogle(v)) ||
      // Tier 3 — exact lang, any neural voice
      voices.find(v => exactLang(v) && isNeural(v)) ||
      // Tier 4 — exact lang, female
      voices.find(v => exactLang(v) && isFemale(v)) ||
      // Tier 5 — exact lang, any
      voices.find(v => exactLang(v)) ||
      // Tier 6 — language family, Google
      voices.find(v => famLang(v) && isGoogle(v)) ||
      // Tier 7 — language family, neural female
      voices.find(v => famLang(v) && isNeural(v) && isFemale(v)) ||
      // Tier 8 — language family, female
      voices.find(v => famLang(v) && isFemale(v)) ||
      // Tier 9 — language family, any
      voices.find(v => famLang(v)) ||
      // Tier 10 — named Indian female voices (common on Android/Windows/Samsung)
      (isIndianLang
        ? allVoices.find(v => /aditi|lekha|riya|neerja|veena|heera|priya|swara|ananya|kavya|tanvi/i.test(v.name)) ?? null
        : null) ||
      // Tier 11 — Google Mandarin for Chinese
      (primary === "zh" ? allVoices.find(v => isGoogle(v) && v.lang.startsWith("zh")) ?? null : null) ||
      // Tier 12 — Indian English female fallback (en-IN Neerja/Aditi on most platforms)
      allVoices.find(v => v.lang === "en-IN" && (isGoogle(v) || isNeural(v) || isFemale(v))) ||
      allVoices.find(v => v.lang === "en-IN") ||
      allVoices.find(v => v.lang.startsWith("en-") && (isNeural(v) || isFemale(v))) ||
      allVoices.find(v => v.lang.startsWith("en")) ||
      null
    );
  }, []);

  // ── Natural voice ─────────────────────────────────────────────────────────
  const fetchSpeech = useCallback(async (text: string, lang: string): Promise<Blob | null> => {
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(String(res.status));
      naturalFails.current = 0;
      return await res.blob();
    } catch {
      // Two failures in a row: stay with the browser voice for this visit
      if (++naturalFails.current >= 2) naturalOn.current = false;
      return null;
    }
  }, []);

  // Take the next line to speak. Short sentences are joined so she flows
  // from one to the next like a person instead of stopping after each.
  const takeSpeech = useCallback((): ReadySpeech | null => {
    while (speechQueue.current.length > 0) {
      const { text: first, lang } = speechQueue.current.shift()!;
      let text = cleanForSpeech(first, lang);
      const natural = naturalOn.current && NATURAL_LANGS.has(lang);
      while (natural && speechQueue.current[0]?.lang === lang && text.length + speechQueue.current[0].text.length < 260) {
        text = `${text} ${cleanForSpeech(speechQueue.current.shift()!.text, lang)}`.trim();
      }
      if (/[\p{L}\p{N}]/u.test(text)) return { text, lang, audio: natural ? fetchSpeech(text, lang) : null };
    }
    return null;
  }, [fetchSpeech]);

  const prepareNext = useCallback(() => {
    if (naturalOn.current && !readySpeech.current) readySpeech.current = takeSpeech();
  }, [takeSpeech]);

  // Phones only allow sound that starts from a tap, so open the player on one
  const unlockAudio = useCallback(() => {
    if (playerRef.current || !naturalOn.current) return;
    playerRef.current = new Audio(SILENCE);
    playerRef.current.play().catch(() => { /* the browser voice takes over */ });
  }, []);

  const stopSpeech = useCallback(() => {
    speakGenRef.current++;        // callbacks from the stopped line become no-ops
    synthRef.current?.cancel();
    playerRef.current?.pause();
    speechQueue.current = [];
    readySpeech.current = null;
    isSpeaking.current = false;
    streamBuffer.current = "";
    setSpeakingLang("");
  }, []);

  useEffect(() => () => {
    playerRef.current?.pause();
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
  }, []);

  // ── TTS queue ─────────────────────────────────────────────────────────────
  const speakNext = useCallback(async () => {
    const item = hasTTS && voiceOnRef.current ? readySpeech.current ?? takeSpeech() : null;
    readySpeech.current = null;
    if (!item) {
      isSpeaking.current = false;
      setSpeakingLang("");
      setAvatarState(s => (s === "speaking" ? "idle" : s));
      if (hasSR && voiceOnRef.current && isOpen) {
        const gen = speakGenRef.current;
        setTimeout(() => { if (speakGenRef.current === gen && !isSpeaking.current) startListening(); }, 700);
      }
      return;
    }

    // Snapshot generation so callbacks from a stopped line become no-ops.
    const gen = ++speakGenRef.current;
    const current = () => speakGenRef.current === gen;
    const started = () => {
      if (!current()) return;
      setAvatarState("speaking");
      setSpeakingLang(item.lang !== "en-IN" ? item.lang : "");
      prepareNext();
    };
    const finished = () => {
      if (!current()) return;
      setSpeakingLang("");
      speakNextRef.current();
    };

    const blob = await item.audio;
    if (!current()) return;
    if (blob) {
      const player = (playerRef.current ??= new Audio());
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      audioUrl.current = URL.createObjectURL(blob);
      player.onended = finished;
      player.src = audioUrl.current;
      try {
        await player.play();
        started();
        return;
      } catch {
        if (!current()) return;   // stopped before it began
      }
    }

    // Browser voice. Marathi can be read by a Hindi voice; other scripts are
    // skipped when the device has no voice for them, to avoid garbled reading.
    let lang = item.lang;
    let v = getVoiceForLang(lang);
    const native = () => v != null && v.lang.replace("_", "-").startsWith(lang.split("-")[0] + "-");
    if (lang === "mr-IN" && !native()) { lang = "hi-IN"; v = getVoiceForLang(lang); }
    if (/[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F\u20B9]/.test(item.text) && !native()) { finished(); return; }

    const utt = new SpeechSynthesisUtterance(item.text);
    utt.lang = lang;
    utt.rate = BROWSER_RATE[lang] ?? 0.95;
    if (v) utt.voice = v;
    utt.onstart = started;
    utt.onend   = finished;
    utt.onerror = finished;
    synthRef.current?.speak(utt);
  }, [hasTTS, hasSR, isOpen, getVoiceForLang, takeSpeech, prepareNext]); // eslint-disable-line react-hooks/exhaustive-deps

  // Always keep speakNextRef pointing at the latest version so onend closures
  // never invoke a stale capture after a re-render.
  useEffect(() => { speakNextRef.current = speakNext; }, [speakNext]);

  // ── Voice recognition ──────────────────────────────────────────────────────
  const startListening = useCallback(() => {
    const r = recogRef.current;
    if (!r || !hasSR) return;
    try {
      // Switch recognition language to match the active conversation language
      r.lang = currentLang.current;
      r.onresult = (e) => {
        const text = e.results[0][0].transcript.trim();
        if (text) sendMessage(text);
      };
      r.onerror = () => setAvatarState("idle");
      r.onend   = () => { if (avatarState === "listening") setAvatarState("idle"); };
      setAvatarState("listening");
      r.start();
    } catch { /* already started or permission denied */ }
  }, [hasSR, avatarState]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopListening = useCallback(() => {
    recogRef.current?.stop();
    setAvatarState("idle");
  }, []);

  // ── Save session to backend (debounced) ────────────────────────────────────
  const saveSession = useCallback((msgs: Message[], submitted = false) => {
    if (!sessionId.current || msgs.length < 2) return;
    if (sessionSaveTimer.current) clearTimeout(sessionSaveTimer.current);
    sessionSaveTimer.current = setTimeout(async () => {
      try {
        const analysis = analyzeSession(msgs);
        await fetch("/api/chat-sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: sessionId.current,
            messages: msgs.slice(-40).map(m => ({ role: m.role, text: m.text.slice(0, 800), timestamp: new Date(m.ts ?? Date.now()) })),
            ...analysis,
            quoteSubmitted: submitted,
          }),
        });
      } catch { /* silent — session save is best-effort */ }
    }, 3000);
  }, []);

  // ── Extract sentences from stream for real-time TTS ───────────────────────
  const extractSentences = useCallback((chunk: string) => {
    streamBuffer.current += chunk;
    // Leave the OPTIONS / SUBMIT_QUOTE tokens in the buffer: they are not sentences
    const token = streamBuffer.current.search(/OPTIONS:|SUBMIT_QUOTE:/);
    const ready = token === -1 ? streamBuffer.current : streamBuffer.current.slice(0, token);
    // A sentence ends at .!? followed by a space (so "9.5" and emails stay whole),
    // a danda, a Chinese stop or a new line.
    const re = /[.!?]+["')\]]*\s+|[।॥。！？]+\s*|\n+/g;
    let m: RegExpExecArray | null;
    let last = 0;
    while ((m = re.exec(ready)) !== null) {
      const s = ready.slice(last, re.lastIndex);
      if (NOT_AN_END.test(s)) continue;
      // Detect language per sentence so mixed-language replies use the right voice
      if (s.trim().length > 1) speechQueue.current.push({ text: s.trim(), lang: detectLang(s, currentLang.current) });
      last = re.lastIndex;
    }
    streamBuffer.current = streamBuffer.current.slice(last);
    if (!hasTTS || !voiceOnRef.current) { speechQueue.current = []; return; }
    if (isSpeaking.current) {
      prepareNext();
    } else if (speechQueue.current.length > 0) {
      isSpeaking.current = true;
      speakNextRef.current();
    }
  }, [hasTTS, prepareNext]);

  // ── Send message ───────────────────────────────────────────────────────────
  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;
    stopSpeech();
    unlockAudio();
    recogRef.current?.stop();

    setInputText("");
    setOtherInputActive(false);
    setOtherInputText("");
    // Detect language from what the user typed/said — TTS + recognition follow suit
    currentLang.current = detectLang(text, currentLang.current);
    const now = Date.now();
    const userMsg: Message = { role: "user", text, ts: now };
    setMessages(prev => [...prev, userMsg]);
    setAvatarState("thinking");

    let fullText = "";
    let replyStarted = false;

    try {
      const history = messages.slice(-10);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      if (!res.ok || !res.body) throw new Error("API error");

      const botPlaceholder: Message = { role: "bot", text: "", ts: Date.now() };
      setMessages(prev => [...prev, botPlaceholder]);
      replyStarted = true;

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let pending = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (pending + dec.decode(value, { stream: true })).split("\n");
        pending = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (raw === "[DONE]") break;
          try {
            const parsed = JSON.parse(raw);
            if (parsed.text) {
              fullText += parsed.text;
              setMessages(prev => {
                const next = [...prev];
                next[next.length - 1] = { role: "bot", text: fullText, ts: botPlaceholder.ts };
                return next;
              });
              extractSentences(parsed.text);
            }
          } catch { /* streaming parse error */ }
        }
      }

      if (streamBuffer.current.trim()) {
        const tail = streamBuffer.current.trim();
        speechQueue.current.push({ text: tail, lang: detectLang(tail, currentLang.current) });
        streamBuffer.current = "";
      }
      if (!hasTTS || !voiceOnRef.current) {
        speechQueue.current = [];
        setAvatarState("idle");
      } else if (isSpeaking.current) {
        prepareNext();
      } else if (speechQueue.current.length > 0) {
        isSpeaking.current = true;
        speakNextRef.current();
      } else {
        setAvatarState(s => (s === "thinking" ? "idle" : s));
      }

      // Handle quote submission token
      const match = SUBMIT_QUOTE_RE.exec(fullText);
      if (match) {
        try {
          const payload = JSON.parse(match[0].replace("SUBMIT_QUOTE:", ""));
          const clean = fullText.replace(match[0], "").trim();
          setMessages(prev => {
            const next = [...prev];
            next[next.length - 1] = { role: "bot", text: clean, ts: botPlaceholder.ts };
            return next;
          });
          const finalMsgs = [...messages, userMsg, { role: "bot" as const, text: clean, ts: botPlaceholder.ts }];
          const quoteRes = await fetch("/api/quotes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...payload,
              captchaToken: "demo-captcha-token",
              source: "chat",
              chatTranscript: finalMsgs.slice(-20).map(m => ({ role: m.role, text: m.text.slice(0, 500) })),
            }),
          });
          if (!quoteRes.ok) throw new Error(`Quote rejected: ${quoteRes.status}`);
          setQuoteSubmitted(true);
          saveSession(finalMsgs, true);
          toast.success("Quote request sent", { description: "We'll reply within 24 business hours." });
        } catch {
          toast.error("Your quote request wasn't sent", {
            description: "Send it on WhatsApp and we'll pick it up there.",
            duration: 15000,
            action: {
              label: "WhatsApp",
              onClick: () => window.open(`https://wa.me/917595056476?text=${encodeURIComponent("Hi! I tried to send a quote request on your website but it did not go through. Please assist me.")}`, "_blank", "noopener"),
            },
          });
        }
      } else {
        const { clean: cleanText, options: msgOptions } = extractOptions(fullText);
        setMessages(prev => {
          const next = [...prev];
          next[next.length - 1] = { role: "bot", text: cleanText, options: msgOptions ?? undefined, ts: botPlaceholder.ts };
          return next;
        });
        const finalMsgs = [...messages, userMsg, { role: "bot" as const, text: cleanText, ts: Date.now() }];
        saveSession(finalMsgs, quoteSubmitted);
      }

      if (!isOpen) setUnread(n => n + 1);
    } catch {
      const errorMsg: Message = { role: "bot", text: "Sorry, I had trouble connecting. Please try again or call us directly.", ts: Date.now() };
      // Replace the half-finished reply if there is one, never the customer's own message
      setMessages(prev => [...(replyStarted ? prev.slice(0, -1) : prev), errorMsg]);
      setAvatarState("idle");
    }
  }, [messages, hasTTS, extractSentences, prepareNext, stopSpeech, unlockAudio, isOpen, quoteSubmitted, saveSession]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Open / close ───────────────────────────────────────────────────────────
  const open = useCallback(() => {
    unlockAudio();
    setIsOpen(true);
    setUnread(0);
    if (!hasOpened) {
      setHasOpened(true);
      const greetMsg: Message = { role: "bot", text: GREETING, ts: Date.now() };
      setMessages([greetMsg]);
      if (hasTTS && voiceOn) {
        speechQueue.current = [{ text: GREETING, lang: "en-IN" }];
        isSpeaking.current = true;
        speakNextRef.current();
      }
    }
  }, [hasOpened, hasTTS, voiceOn, unlockAudio]);

  const close = useCallback(() => {
    stopSpeech();
    recogRef.current?.stop();
    setIsOpen(false);
    setAvatarState("idle");
    // Save session on close
    saveSession(messages, quoteSubmitted);
  }, [messages, quoteSubmitted, saveSession, stopSpeech]);

  const stateLabel = { idle: "Type or tap mic", listening: "Listening…", thinking: "Thinking…", speaking: "Tap mic or type to interrupt" }[avatarState];
  const showPortrait = messages.length <= 1;

  const LANG_LABELS: Record<string, string> = {
    "hi-IN": "Hindi", "mr-IN": "Marathi", "ta-IN": "Tamil", "te-IN": "Telugu",
    "bn-IN": "Bengali", "gu-IN": "Gujarati", "kn-IN": "Kannada", "ml-IN": "Malayalam",
    "pa-IN": "Punjabi", "or-IN": "Odia", "zh-CN": "Mandarin", "zh-TW": "Chinese", "ar-SA": "Arabic",
  };

  const lastBotIdx = messages.reduce((acc, m, i) => m.role === "bot" ? i : acc, -1);

  const panel = (
    <>
      {/* Header */}
      <div
        className="relative flex items-center gap-3 px-4 pb-3 pt-5 shrink-0 sm:pt-3"
        style={{ background: "linear-gradient(135deg,#B45309,#7C2D12)" }}
      >
        {isPhone && <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/50" />}
        <div className="h-10 w-10 rounded-full overflow-hidden shrink-0 bg-[#FFFBF0] ring-2 ring-white/40">
          <TaraFace state={avatarState} mouthOpen={mouthOpen} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-base font-bold leading-tight text-white">Tara</div>
          <div className="truncate text-[0.8125rem] text-white/85" aria-live="polite">
            {avatarState === "idle" ? "AI sales advisor" : stateLabel}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasTTS && (
            <button
              onClick={() => {
                voiceOnRef.current = !voiceOn;
                setVoiceOn(!voiceOn);
                stopSpeech();
                if (avatarState === "speaking") setAvatarState("idle");
              }}
              title={voiceOn ? "Mute Tara" : "Unmute Tara"}
              aria-label={voiceOn ? "Mute Tara" : "Unmute Tara"}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition-[transform,background-color] duration-150 hover:bg-white/25 active:scale-95"
            >
              {voiceOn ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              )}
            </button>
          )}
          <button
            onClick={close}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition-[transform,background-color] duration-150 hover:bg-white/25 active:scale-95 text-white text-sm font-bold"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
      </div>

      {/* Portrait greets the visitor, then makes room for the conversation */}
      {showPortrait && <div
        className="shrink-0 flex flex-col items-center gap-2 pt-4 pb-3"
        style={{ background: "#FEF3C7" }}
      >
        {/* Circular frame — white bg + amber ring clips SVG and stands out on dark */}
        <div
          className={`relative h-[7.5rem] w-[7.5rem] rounded-full overflow-hidden ${avatarState === "idle" ? "tara-idle" : ""}`}
          style={{
            background: "#FFFBF0",
            border: "3px solid #D97706",
            boxShadow: avatarState === "listening"
              ? "0 0 0 6px rgba(59,130,246,0.3), 0 4px 20px rgba(0,0,0,0.18)"
              : avatarState === "speaking"
              ? "0 0 0 6px rgba(217,119,6,0.35), 0 4px 20px rgba(0,0,0,0.18)"
              : "0 4px 20px rgba(0,0,0,0.18)",
          }}
        >
          <TaraFace state={avatarState} mouthOpen={mouthOpen} />
        </div>

        <div className="flex flex-col items-center gap-1">
          {avatarState === "listening" && <Waveform active color="#3B82F6" />}
          {avatarState === "speaking"  && <Waveform active color="#D97706" />}
          {(avatarState === "idle" || avatarState === "thinking") && (
            <div className="h-6 flex items-center">
              {avatarState === "thinking" && (
                <span className="flex gap-1">
                  {[0, 1, 2].map(i => (
                    <span key={i} className="h-1.5 w-1.5 rounded-full animate-bounce bg-amber-600"
                      style={{ animationDelay: `${i * 150}ms` }} />
                  ))}
                </span>
              )}
            </div>
          )}
          <span className="text-xs font-semibold text-amber-800">{stateLabel}</span>
          {speakingLang && LANG_LABELS[speakingLang] && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 font-medium">
              Speaking in {LANG_LABELS[speakingLang]}
            </span>
          )}
        </div>
      </div>}

      {/* Transcript */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 flex flex-col gap-3"
        style={{ background: "var(--color-panel)" }}
      >
        {messages.length === 0 && (
          <div className="text-center text-xs text-muted pt-4">Start talking to Tara…</div>
        )}
        {messages.map((m, i) => {
          const displayText = extractOptions(m.text).clean;
          return (
            <React.Fragment key={i}>
              <div className={`flex ${m.role === "user" ? "justify-end" : "justify-start"} gap-2`}>
                {m.role === "bot" && (
                  <div className="h-6 w-6 rounded-full overflow-hidden shrink-0 mt-0.5 bg-white ring-1 ring-amber-300">
                    <TaraFace state="idle" mouthOpen={false} />
                  </div>
                )}
                <div
                  className="max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[0.9375rem] leading-relaxed"
                  style={m.role === "user"
                    ? { background: "linear-gradient(135deg,#B45309,#7C2D12)", color: "#fff", borderBottomRightRadius: "4px" }
                    : { background: "var(--color-surface)", color: "var(--color-text)", border: "1px solid var(--color-border)", borderBottomLeftRadius: "4px" }
                  }
                >
                  {displayText || <span className="opacity-40 animate-pulse">●●●</span>}
                </div>
              </div>
              {m.role === "bot" && m.options && !m.optionsUsed && i === lastBotIdx && avatarState !== "thinking" && (
                <div className="pl-8 flex flex-wrap gap-1.5">
                  {m.options.map((opt) =>
                    opt === "Other" ? (
                      otherInputActive ? (
                        <div key="other-input" className="flex gap-1 w-full">
                          <input
                            autoFocus
                            value={otherInputText}
                            onChange={e => setOtherInputText(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === "Enter" && otherInputText.trim()) {
                                setOtherInputActive(false);
                                setMessages(prev => prev.map((msg, idx) => idx === i ? { ...msg, optionsUsed: true } : msg));
                                sendMessage(otherInputText.trim());
                                setOtherInputText("");
                              }
                              if (e.key === "Escape") { setOtherInputActive(false); setOtherInputText(""); }
                            }}
                            placeholder="Type your answer…"
                            className="flex-1 rounded-xl px-3 py-1.5 text-sm outline-none"
                            style={{ background: "var(--color-panel)", border: "1px solid var(--color-border)", color: "var(--color-text)" }}
                          />
                          <button
                            onClick={() => {
                              if (otherInputText.trim()) {
                                setOtherInputActive(false);
                                setMessages(prev => prev.map((msg, idx) => idx === i ? { ...msg, optionsUsed: true } : msg));
                                sendMessage(otherInputText.trim());
                                setOtherInputText("");
                              }
                            }}
                            disabled={!otherInputText.trim()}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-white disabled:opacity-40"
                            style={{ background: "linear-gradient(135deg,#B45309,#7C2D12)" }}
                          >Send</button>
                        </div>
                      ) : (
                        <button
                          key="other"
                          onClick={() => setOtherInputActive(true)}
                          className="min-h-10 rounded-full px-4 text-sm font-semibold transition-transform duration-150 active:scale-[0.97]"
                          style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-muted)" }}
                        >Other</button>
                      )
                    ) : (
                      <button
                        key={opt}
                        onClick={() => {
                          setOtherInputActive(false);
                          setMessages(prev => prev.map((msg, idx) => idx === i ? { ...msg, optionsUsed: true } : msg));
                          sendMessage(opt);
                        }}
                        className="min-h-10 rounded-full px-4 text-sm font-semibold transition-transform duration-150 active:scale-[0.97]"
                        style={{ background: "color-mix(in srgb, var(--color-accent) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-accent) 35%, transparent)", color: "var(--color-accent)" }}
                      >{opt}</button>
                    )
                  )}
                </div>
              )}
            </React.Fragment>
          );
        })}

        {/* WhatsApp CTA */}
        {quoteSubmitted ? (
          <div className="flex flex-col items-center gap-2 mt-2 px-3 py-3 rounded-2xl" style={{ background: "rgba(37,211,102,0.08)", border: "1px solid rgba(37,211,102,0.2)" }}>
            <p className="text-xs text-center" style={{ color: "var(--color-muted)" }}>Quote sent! Want a faster response?</p>
            <a
              href={`https://wa.me/917595056476?text=${encodeURIComponent("Hi! I just submitted an enquiry on your website. Please assist me.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold text-white hover:opacity-90 transition-opacity"
              style={{ background: "#25D366" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="white" aria-hidden><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              Continue on WhatsApp
            </a>
          </div>
        ) : (
          <div className="flex justify-center mt-1 mb-1">
            <a
              href={`https://wa.me/917595056476?text=${encodeURIComponent("Hi! I want to enquire about your industrial products.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 text-[0.8125rem] font-medium hover:opacity-80 transition-opacity"
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="#25D366" aria-hidden><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              <span style={{ color: "color-mix(in srgb, #25D366 50%, var(--color-text))" }}>Prefer WhatsApp?</span>
            </a>
          </div>
        )}
      </div>

      {/* Input bar */}
      <div
        className="shrink-0 flex items-center gap-2 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        style={{ borderTop: "1px solid var(--color-border)", background: "var(--color-surface)" }}
      >
        {hasSR && (
          <button
            onClick={() => {
              if (avatarState === "listening") {
                stopListening();
              } else {
                // Interrupt Tara mid-speech if needed, then listen
                if (avatarState === "speaking") {
                  stopSpeech();
                  setAvatarState("idle");
                }
                startListening();
              }
            }}
            disabled={avatarState === "thinking"}
            aria-label={avatarState === "listening" ? "Stop" : "Speak"}
            className="h-11 w-11 shrink-0 flex items-center justify-center rounded-full transition-[transform,opacity] duration-150 active:scale-95 disabled:opacity-40"
            style={avatarState === "listening"
              ? { background: "#EF4444", border: "2px solid #EF4444" }
              : { background: "rgba(217,119,6,0.12)", border: "1px solid var(--color-border)" }
            }
          >
            {avatarState === "listening" ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="white" aria-hidden>
                <rect x="6" y="6" width="12" height="12" rx="1" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/>
              </svg>
            )}
          </button>
        )}

        <input
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(inputText); } }}
          placeholder="Type or tap mic…"
          aria-label="Message Tara"
          className="h-11 min-w-0 flex-1 rounded-xl px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-accent/30 sm:text-sm"
          style={{ background: "var(--color-panel)", border: "1px solid var(--color-border)", color: "var(--color-text)" }}
        />

        <button
          onClick={() => sendMessage(inputText)}
          disabled={!inputText.trim() || avatarState === "thinking"}
          aria-label="Send"
          className="h-11 w-11 shrink-0 flex items-center justify-center rounded-full transition-[transform,opacity] duration-150 active:scale-95 disabled:opacity-30"
          style={{ background: inputText.trim() ? "linear-gradient(135deg,#B45309,#7C2D12)" : "var(--color-border)" }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
            stroke={inputText.trim() ? "white" : "var(--color-muted)"}
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M1 7h12M7 1l6 6-6 6" />
          </svg>
        </button>

        <a
          href={`https://wa.me/917595056476?text=${encodeURIComponent("Hi! I want to enquire about your industrial products.")}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          title="Chat on WhatsApp"
          className="h-11 w-11 shrink-0 flex items-center justify-center rounded-full transition-transform duration-150 active:scale-95"
          style={{ background: "#25D366" }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="white" aria-hidden><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
        </a>
      </div>
    </>
  );

  return (
    <>
      <style>{STYLES}</style>

      {/* ── Floating button — high-contrast, visible on dark backgrounds ── */}
      {!isOpen && (
        <button
          onClick={open}
          aria-label="Talk to Tara, our AI assistant"
          className="fixed bottom-6 right-6 z-50 flex flex-col items-center gap-1.5 group"
        >
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-white bg-red-500 shadow-lg">
              {unread}
            </span>
          )}

          {/* Avatar circle — white bg ensures visibility on any background */}
          <div
            className="relative h-16 w-16 rounded-full overflow-hidden transition-transform duration-200 ease-out group-active:scale-95 [@media(hover:hover)]:group-hover:scale-105"
            style={{
              background: "#FFFFFF",
              border: "3px solid #D97706",
              boxShadow: "0 6px 20px rgba(12,17,29,0.22)",
            }}
          >
            <TaraFace state="idle" mouthOpen={false} />
          </div>

          {/* Label */}
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white shadow-lg"
            style={{
              background: "linear-gradient(135deg,#B45309,#7C2D12)",
              border: "1px solid rgba(255,255,255,0.3)",
              textShadow: "0 1px 2px rgba(0,0,0,0.4)",
            }}
          >
            Tara
          </span>
        </button>
      )}

      {/* ── Phone: bottom sheet, swipe down to dismiss ── */}
      {isPhone ? (
        <Drawer.Root open={isOpen} onOpenChange={(next) => { if (!next) close(); }}>
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40" />
            <Drawer.Content
              className="fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] flex-col overflow-hidden rounded-t-3xl bg-panel outline-none"
              // Keep the keyboard down until the customer taps the input
              onOpenAutoFocus={(e) => e.preventDefault()}
            >
              <Drawer.Title className="sr-only">Chat with Tara</Drawer.Title>
              <Drawer.Description className="sr-only">Ask about products or request a quote.</Drawer.Description>
              {panel}
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      ) : (
        /* ── Desktop: panel growing out of Tara's button ── */
        <MotionConfig reducedMotion="user">
          <AnimatePresence>
            {isOpen && (
              <motion.div
                role="dialog"
                aria-label="Chat with Tara"
                onKeyDown={(e) => { if (e.key === "Escape" && !e.defaultPrevented) close(); }}
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0, transition: { type: "spring", duration: 0.4, bounce: 0.12 } }}
                exit={{ opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.15, ease: "easeOut" } }}
                className="fixed bottom-6 right-6 z-50 flex h-[min(640px,calc(100dvh-3rem))] w-[400px] origin-bottom-right flex-col overflow-hidden rounded-3xl border border-border bg-panel shadow-[0_24px_64px_rgba(12,17,29,0.22),0_4px_12px_rgba(12,17,29,0.08)]"
              >
                {panel}
              </motion.div>
            )}
          </AnimatePresence>
        </MotionConfig>
      )}
    </>
  );
}
