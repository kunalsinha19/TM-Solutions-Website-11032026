import { NextRequest } from "next/server";

// Tara's natural voice. Set SARVAM_API_KEY in Railway → web service → Variables.
// Without a key (or if the service fails) the widget uses the browser's own voice.
const KEY = process.env.SARVAM_API_KEY ?? "";
// Spending guard: the most characters voiced per day by this server.
const DAILY_CHARS = Number(process.env.TARA_VOICE_DAILY_CHARS) || 100_000;
const MAX_TEXT = 1000;

const V4 = "bulbul:v4-flash";
type Voice = { model: string; speaker: string; code: string };

// One native voice per language. English, Hinglish and Hindi share the same person.
const VOICES: Record<string, Voice> = {
  "en-IN": { model: V4, speaker: "simran_en_customer", code: "en-IN" },
  hinglish: { model: V4, speaker: "simran_enhi_customer", code: "hi-IN" },
  "hi-IN": { model: V4, speaker: "simran_hi_assistant", code: "hi-IN" },
  "mr-IN": { model: V4, speaker: "ishita_mr_conversational", code: "mr-IN" },
  "ta-IN": { model: V4, speaker: "nila_ta_customer", code: "ta-IN" },
  "te-IN": { model: V4, speaker: "kavitha_te_conversation", code: "te-IN" },
  "bn-IN": { model: V4, speaker: "roopa_bn_conversational", code: "bn-IN" },
  "gu-IN": { model: V4, speaker: "pooja_gu_customer", code: "gu-IN" },
  "kn-IN": { model: V4, speaker: "sahana_kn_customer", code: "kn-IN" },
  "ml-IN": { model: V4, speaker: "nimisha_ml_companion", code: "ml-IN" },
  "or-IN": { model: V4, speaker: "ipsita_or_customer", code: "od-IN" },
  // Sarvam's recommended female Punjabi voice is in the v3 model
  "pa-IN": { model: "bulbul:v3", speaker: "roopa", code: "pa-IN" },
};

const HINGLISH = /\b(kya|hai|hain|nahi|haan|bahut|accha|theek|kitna|kyun|kaise|yeh|woh|mera|aapka|aapko|aap|bhai|dhanyawad|chahiye|jaldi|abhi)\b/i;

const hits = new Map<string, { n: number; reset: number }>();
function allowed(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const e = hits.get(ip);
  if (!e || e.reset < now) { hits.set(ip, { n: 1, reset: now + 60_000 }); return true; }
  return ++e.n <= 40;
}

let day = "";
let used = 0;
function withinBudget(chars: number): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = 0; }
  if (used + chars > DAILY_CHARS) return false;
  used += chars;
  return true;
}

// Lines every visitor hears, such as the greeting, are only paid for once.
const cache = new Map<string, ArrayBuffer>();

const audio = (body: ArrayBuffer) =>
  new Response(body, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ enabled: Boolean(KEY) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  if (!KEY) return new Response(null, { status: 503 });

  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response(null, { status: 403 });

  const ip =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    ((req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "anon");
  if (!allowed(ip)) return new Response(null, { status: 429 });

  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const lang = typeof body?.lang === "string" ? body.lang : "";
  if (!text || text.length > MAX_TEXT || !Object.hasOwn(VOICES, lang)) {
    return new Response(null, { status: 400 });
  }
  const voice = VOICES[lang === "en-IN" && HINGLISH.test(text) ? "hinglish" : lang];

  const key = `${voice.speaker}|${text}`;
  const saved = cache.get(key);
  if (saved) return audio(saved);
  if (!withinBudget(text.length)) return new Response(null, { status: 429 });

  try {
    const res = await fetch("https://api.sarvam.ai/text-to-speech/stream", {
      method: "POST",
      headers: { "api-subscription-key": KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        language_code: voice.code,
        model: voice.model,
        speaker: voice.speaker,
        speech_sample_rate: 24000,
        output_audio_codec: "mp3",
        enable_preprocessing: true,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) throw new Error(`Sarvam ${res.status}`);
    const data = await res.arrayBuffer();
    if (!data.byteLength) throw new Error("Sarvam returned no audio");
    if (cache.size >= 60) cache.delete(cache.keys().next().value as string);
    cache.set(key, data);
    return audio(data);
  } catch (err) {
    console.error("[Voice error]", voice.speaker, err instanceof Error ? err.message : err);
    return new Response(null, { status: 502 });
  }
}
