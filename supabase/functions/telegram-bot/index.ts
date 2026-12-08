// telegram-bot: the Karvon bot as a webhook (no PC needed)
// secrets: BOT_TOKEN, WEBAPP_URL, TG_WEBHOOK_SECRET, GEMINI_API_KEY and/or ANTHROPIC_API_KEY
// verify JWT = off (telegram can't log in; we check TG_WEBHOOK_SECRET instead)
// setup once: open .../functions/v1/telegram-bot?setup=<TG_WEBHOOK_SECRET>

import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);
const TOKEN = Deno.env.get("BOT_TOKEN") ?? "";
const WEBAPP_URL = Deno.env.get("WEBAPP_URL") ?? "";
const SECRET = Deno.env.get("TG_WEBHOOK_SECRET") ?? "";
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
const MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";
const CLAUDE_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const CLAUDE_MODEL = Deno.env.get("CLAUDE_MODEL") || "claude-haiku-5-5";
const CAP = 60; // = 100% full
const OFFLINE_S = 120;

// ---------- texts (same as texts.py) ----------
const LANGS: Record<string, string> = {
  uz: "🇺🇿 O'zbekcha",
  ru: "🇷🇺 Русский",
  en: "🇬🇧 English",
};
type L = { uz: string; ru: string; en: string };
const T: Record<string, L> = {
  choose_lang: {
    uz: "Tilni tanlang:",
    ru: "Выберите язык:",
    en: "Choose your language:",
  },
  lang_set: {
    uz: "✅ Til: O'zbekcha",
    ru: "✅ Язык: Русский",
    en: "✅ Language: English",
  },
  welcome: {
    uz: "Salom! 🚌 Karvon — Farg'ona avtobuslari jonli rejimda.\n\n🗺 Xaritada avtobus qayerda, qachon keladi va qanchalik to'laligini ko'ring.\n🤖 Menga savol yozing, masalan: \"Hozir 1-yo'nalish to'lami?\"\n📍 Joylashuvingizni yuborsangiz, eng yaqin bekatni aytaman.",
    ru: 'Привет! 🚌 Karvon — автобусы Ферганы в реальном времени.\n\n🗺 На карте видно, где автобус, когда придёт и насколько он заполнен.\n🤖 Задайте мне вопрос, например: "Маршрут 1 сейчас заполнен?"\n📍 Отправьте геолокацию — скажу ближайшую остановку.',
    en: "Hi! 🚌 Karvon shows Fergana's buses live.\n\n🗺 See on the map where the bus is, when it arrives and how full it is.\n🤖 Ask me anything, e.g. \"Is route 1 full now?\"\n📍 Send your location and I'll tell you the nearest stop.",
  },
  open_map: {
    uz: "🗺 Xaritani ochish",
    ru: "🗺 Открыть карту",
    en: "🗺 Open bus map",
  },
  map_hint: {
    uz: "Xaritani oching — avtomatik kirasiz:",
    ru: "Откройте карту — вход автоматический:",
    en: "Open the map, you'll be logged in automatically:",
  },
  btn_loc: {
    uz: "📍 Joylashuvim",
    ru: "📍 Моя геолокация",
    en: "📍 Send my location",
  },
  btn_settings: { uz: "⚙️ Sozlamalar", ru: "⚙️ Настройки", en: "⚙️ Settings" },
  btn_help: { uz: "❓ Yordam", ru: "❓ Помощь", en: "❓ Help" },
  btn_phone: {
    uz: "📱 Raqamni yuborish",
    ru: "📱 Отправить номер",
    en: "📱 Share my phone number",
  },
  share_phone: {
    uz: "📱 Kirish uchun telefon raqamingizni yuboring (pastdagi tugma).",
    ru: "📱 Чтобы войти, отправьте свой номер (кнопка внизу).",
    en: "📱 Share your phone number to log in (button below).",
  },
  menu_below: {
    uz: "Menyu pastda 👇",
    ru: "Меню внизу 👇",
    en: "Menu is below 👇",
  },
  help: {
    uz: '❓ Nima qila olaman:\n• 🗺 Xarita: avtobuslar, kelish vaqti, to\'liqlik, eslatma\n• 🤖 Har qanday savol yozing: "Qaysi avtobus bozorga boradi?", "Qachon kamroq gavjum?"\n• 📍 Joylashuv: eng yaqin bekat va avtobuslar\n• ⚙️ Sozlamalar: til, ism, telefon',
    ru: '❓ Что я умею:\n• 🗺 Карта: автобусы, время прибытия, заполненность, напоминание\n• 🤖 Задайте любой вопрос: "Какой автобус идёт к базару?", "Когда меньше людей?"\n• 📍 Геолокация: ближайшая остановка и автобусы\n• ⚙️ Настройки: язык, имя, телефон',
    en: '❓ What I can do:\n• 🗺 Map: buses, arrival time, how full, arrival alert\n• 🤖 Ask anything: "Which bus goes to the bazaar?", "When is it least crowded?"\n• 📍 Location: nearest stop and buses\n• ⚙️ Settings: language, name, phone',
  },
  settings: {
    uz: "⚙️ Sozlamalar\n\n👤 Ism: {name}\n📱 Telefon: {phone}\n🎭 Rol: {role}\n🌐 Til: {language}",
    ru: "⚙️ Настройки\n\n👤 Имя: {name}\n📱 Телефон: {phone}\n🎭 Роль: {role}\n🌐 Язык: {language}",
    en: "⚙️ Settings\n\n👤 Name: {name}\n📱 Phone: {phone}\n🎭 Role: {role}\n🌐 Language: {language}",
  },
  not_set: { uz: "kiritilmagan", ru: "не указано", en: "not set" },
  no_role: {
    uz: "xaritani bir marta oching",
    ru: "откройте карту один раз",
    en: "open the map once",
  },
  s_lang: {
    uz: "🌐 Tilni o'zgartirish",
    ru: "🌐 Сменить язык",
    en: "🌐 Change language",
  },
  s_name: {
    uz: "✏️ Ismni o'zgartirish",
    ru: "✏️ Изменить имя",
    en: "✏️ Change name",
  },
  s_phone: {
    uz: "📱 Telefonni o'zgartirish",
    ru: "📱 Изменить телефон",
    en: "📱 Change phone",
  },
  s_close: { uz: "✖️ Yopish", ru: "✖️ Закрыть", en: "✖️ Close" },
  ask_name: {
    uz: "Yangi ismingizni yozing (yoki /cancel):",
    ru: "Напишите новое имя (или /cancel):",
    en: "Type your new name (or /cancel):",
  },
  name_saved: {
    uz: "✅ Ism saqlandi: {name}",
    ru: "✅ Имя сохранено: {name}",
    en: "✅ Name saved: {name}",
  },
  name_bad: {
    uz: "Ism 2–60 belgidan iborat bo'lsin.",
    ru: "Имя должно быть от 2 до 60 символов.",
    en: "The name must be 2–60 characters.",
  },
  ask_phone: {
    uz: "Pastdagi tugma bilan yangi raqamni yuboring:",
    ru: "Отправьте новый номер кнопкой внизу:",
    en: "Send your new number with the button below:",
  },
  cancelled: { uz: "Bekor qilindi.", ru: "Отменено.", en: "Cancelled." },
  phone_saved: {
    uz: "✅ Raqam saqlandi: {phone}",
    ru: "✅ Номер сохранён: {phone}",
    en: "✅ Number saved: {phone}",
  },
  phone_not_yours: {
    uz: "Iltimos, o'zingizning raqamingizni tugma orqali yuboring.",
    ru: "Пожалуйста, отправьте СВОЙ номер кнопкой.",
    en: "Please share YOUR number with the button.",
  },
  save_error: {
    uz: "⚠️ Saqlab bo'lmadi ({code}). Keyinroq urinib ko'ring.",
    ru: "⚠️ Не удалось сохранить ({code}). Попробуйте позже.",
    en: "⚠️ Could not save ({code}). Try again later.",
  },
  near_me_q: {
    uz: "Menga eng yaqin bekatlar qaysi va u yerdan qaysi avtobuslar o'tadi?",
    ru: "Какие остановки ближе всего ко мне и какие автобусы там ходят?",
    en: "Which bus stops are nearest to me, and which buses stop there?",
  },
  ask_usage: {
    uz: "Savolni /ask dan keyin yozing, masalan: /ask Qaysi avtobus bozorga boradi?",
    ru: "Напишите вопрос после /ask, например: /ask Какой автобус идёт к базару?",
    en: "Write your question after /ask, e.g. /ask Which bus goes to the bazaar?",
  },
  slow: {
    uz: "Bittadan savol bering 🙂",
    ru: "По одному вопросу, пожалуйста 🙂",
    en: "One question at a time, please 🙂",
  },
  limit: {
    uz: "Bugungi savollar limiti tugadi. Ertaga urinib ko'ring.",
    ru: "Лимит вопросов на сегодня исчерпан. Попробуйте завтра.",
    en: "You've reached today's question limit. Try again tomorrow.",
  },
  no_key: {
    uz: "⚠️ AI hali sozlanmagan.",
    ru: "⚠️ AI ещё не настроен.",
    en: "⚠️ The AI is not set up yet.",
  },
  timeout: {
    uz: "⚠️ AI juda uzoq javob berdi. Qayta urinib ko'ring.",
    ru: "⚠️ AI отвечал слишком долго. Попробуйте ещё раз.",
    en: "⚠️ The AI took too long. Please try again.",
  },
  busy: {
    uz: "⚠️ AI band. Bir daqiqadan keyin urinib ko'ring.",
    ru: "⚠️ AI занят. Попробуйте через минуту.",
    en: "⚠️ The AI is busy. Try again in a minute.",
  },
  problem: {
    uz: "⚠️ AI da muammo. Keyinroq urinib ko'ring.",
    ru: "⚠️ Проблема с AI. Попробуйте позже.",
    en: "⚠️ The AI had a problem. Try again later.",
  },
  empty: {
    uz: "Kechirasiz, javob bera olmadim. Boshqacha so'rab ko'ring.",
    ru: "Извините, не смог ответить. Спросите по-другому.",
    en: "Sorry, I couldn't answer that. Try asking another way.",
  },
  error: {
    uz: "⚠️ Xatolik. Birozdan keyin urinib ko'ring.",
    ru: "⚠️ Ошибка. Попробуйте чуть позже.",
    en: "⚠️ Something went wrong. Try again in a moment.",
  },
};
function t(key: string, lang: string, kw: Record<string, string> = {}) {
  let s = (T[key] as Record<string, string>)[lang] ?? T[key].en;
  for (const [k, v] of Object.entries(kw)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
const labels = (key: string) => Object.values(T[key]);

// ---------- telegram ----------
// deno-lint-ignore no-explicit-any
type Any = any;
async function tg(method: string, body: Record<string, unknown>) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok)
    console.log("telegram", method, r.status, JSON.stringify(j).slice(0, 300));
  return j;
}
const send = (chat: number, text: string, markup?: unknown) =>
  tg("sendMessage", {
    chat_id: chat,
    text,
    ...(markup ? { reply_markup: markup } : {}),
  });

// inline button, not keyboard: keyboard buttons don't send initData, so telegram login fails
const mapButton = (lang: string) => ({
  inline_keyboard: [
    [{ text: t("open_map", lang), web_app: { url: WEBAPP_URL } }],
  ],
});
function keyboard(lang: string, hasPhone: boolean) {
  const rows: Any[] = [
    [{ text: t("btn_loc", lang), request_location: true }],
    [{ text: t("btn_settings", lang) }, { text: t("btn_help", lang) }],
  ];
  if (!hasPhone)
    rows.unshift([{ text: t("btn_phone", lang), request_contact: true }]);
  return { keyboard: rows, resize_keyboard: true };
}
const langPicker = (after: string) => ({
  inline_keyboard: Object.entries(LANGS).map(([code, name]) => [
    { text: name, callback_data: `lang:${code}:${after}` },
  ]),
});

// ---------- database ----------
async function getUser(tgId: number) {
  const { data } = await admin
    .from("telegram_users")
    .select("phone,lang,full_name")
    .eq("tg_id", tgId)
    .maybeSingle();
  return (data ?? {}) as { phone?: string; lang?: string; full_name?: string };
}
async function saveUser(tgId: number, fields: Record<string, unknown>) {
  const { error } = await admin
    .from("telegram_users")
    .upsert({ tg_id: tgId, ...fields }, { onConflict: "tg_id" });
  if (error) console.log("telegram_users error:", error.message);
  return error;
}
// saved language, else telegram's app language, else uzbek
async function langOf(from: Any) {
  const saved = (await getUser(from.id)).lang;
  if (saved) return saved;
  const code = String(from.language_code ?? "").slice(0, 2);
  return code in LANGS ? code : "uz";
}

// ---------- memory (kept while the function is warm) ----------
const lastLoc = new Map<number, { lat: number; lng: number; at: number }>();
const usage = new Map<number, { last: number; day: string; n: number }>();
function limited(userId: number) {
  const now = Date.now(),
    day = new Date(now + 5 * 3600e3).toISOString().slice(0, 10);
  const u = usage.get(userId) ?? { last: 0, day, n: 0 };
  if (u.day !== day) Object.assign(u, { day, n: 0 });
  if (now - u.last < 4000) return "slow";
  if (u.n >= 40) return "limit";
  Object.assign(u, { last: now, n: u.n + 1 });
  usage.set(userId, u);
  return null;
}

// ---------- AI (same rules as ai-chat) ----------
const PROMPT = `You are Karvon, the bus assistant for the city of Fergana, Uzbekistan.

How to answer:
- Bus questions come first. ALWAYS give a direct, useful answer in the first line:
  which route, which stop, roughly how long to wait, how full it is.
  Never answer only "there is not enough data".
- If live GPS data exists, use it. If not, answer from the timetable data
  (routes, stops, buses per route, interval) and say it is an estimate.
  Example: a bus every ~15 min means you wait about 8 min on average, 15 at most.
- Then, if useful, add one short note (e.g. "live GPS is not on for this route yet").
- Only ask a question back if you really can't tell which stop or route they mean,
  and still give your best guess first.
- Stop names in the data are in Russian. Passengers may write in Uzbek (Latin or
  Cyrillic), Russian or English: match names sensibly, write the stop name as in the data.
- From A to B: find a route with both stops. If none, suggest a transfer at a stop
  shared by two routes.
- Never invent routes, stops or numbers that are not in the data.
- Other questions (not about buses): answer briefly and politely, then offer bus help.
- Language: if the question is in Russian, reply in Russian. If it is in Uzbek,
  reply in Uzbek, in the same script the passenger used (Latin or Cyrillic).
  Any other language (English, etc.): reply in Uzbek (Latin script).
  Max 6 lines, plain text, no Markdown, no tables.`;

type Stop = [string, number, number]; // name, lat, lng
type Route = {
  name: string;
  title?: string;
  buses?: number;
  interval?: number;
  stops: Stop[];
};

// routes.json from the website, cached 5 min
let routesCache: { at: number; routes: Route[] } = { at: 0, routes: [] };
async function loadRoutes(): Promise<Route[]> {
  if (Date.now() - routesCache.at < 5 * 60e3 && routesCache.routes.length)
    return routesCache.routes;
  // ".../Karvon" -> ".../Karvon/routes.json" (needs the slash)
  const base = /\/$|\.html?$/.test(WEBAPP_URL) ? WEBAPP_URL : WEBAPP_URL + "/";
  const r = await fetch(new URL("routes.json", base).href, {
    cache: "no-store",
  });
  const raw = await r.json();
  const routes = raw.map((x: Any) => {
    const stops: Stop[] = [];
    for (const s of x.stops ?? []) {
      if (s[2] === 0) continue; // turn point
      stops.push([s[3] || `Stop ${stops.length + 1}`, s[0], s[1]]);
    }
    return {
      name: String(x.name),
      title: x.title,
      buses: x.buses,
      interval: x.interval,
      stops,
    };
  });
  routesCache = { at: Date.now(), routes };
  return routes;
}

function dist(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180,
    dLat = (bLat - aLat) * r,
    dLng = (bLng - aLng) * r;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

async function buildContext(routes: Route[], loc: [number, number] | null) {
  const now = new Date(Date.now() + 5 * 3600e3); // fergana UTC+5
  const hour = now.getUTCHours();
  const day = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ][now.getUTCDay()];
  const lines = [
    `Current time in Fergana: ${day} ${String(hour).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}.`,
    "",
  ];

  lines.push("ROUTES (stops in order, buses go both ways):");
  for (const r of routes) {
    const info = [`${r.buses ?? "?"} buses`];
    if (r.interval) info.push(`a bus every ~${r.interval} min`);
    lines.push(
      `Route ${r.name} (${r.title || "no title"}; ${info.join(", ")}):`,
    );
    lines.push("  " + r.stops.map((s) => s[0]).join(" → "));
  }
  lines.push("");

  // live gps buses
  const byName = new Map(routes.map((r) => [r.name, r]));
  const { data: buses } = await admin
    .from("bus_positions")
    .select("bus_id,route,lat,lng,passengers,updated_at");
  const live: string[] = [];
  for (const b of buses ?? []) {
    const age = (Date.now() - new Date(b.updated_at).getTime()) / 1000;
    const r = byName.get(String(b.route));
    if (age > OFFLINE_S || !r || !r.stops.length) continue;
    let best: [number, string] | null = null;
    for (const s of r.stops) {
      const d = dist(b.lat, b.lng, s[1], s[2]);
      if (!best || d < best[0]) best = [d, s[0]];
    }
    const f = b.passengers / CAP;
    const word =
      f > 0.8 ? "very full" : f > 0.5 ? "some seats" : "plenty of seats";
    live.push(
      `Bus ${b.bus_id} on route ${r.name}: near stop "${best![1]}" (~${Math.round(best![0])} m), ${b.passengers}/${CAP} passengers (${word}), reported ${Math.round(age)} s ago.`,
    );
  }
  lines.push("LIVE BUSES WITH GPS (right now):");
  lines.push(
    ...(live.length
      ? live
      : ["None online right now. Only the timetable data above is available."]),
  );
  lines.push("");

  // forecast, now + 3h
  const { data: fc } = await admin.rpc("crowd_forecast");
  lines.push("USUAL CROWDING (average from the GPS boxes, last 4 weeks):");
  let added = 0;
  for (const r of routes) {
    const parts: string[] = [];
    for (let h = hour; h <= Math.min(23, hour + 3); h++) {
      const row = (fc ?? []).find(
        (x: Any) => String(x.route) === r.name && x.hour === h,
      );
      if (row && row.samples >= 5)
        parts.push(
          `${String(h).padStart(2, "0")}:00 ~${Math.round(Math.min(1, row.avg_passengers / CAP) * 100)}% full`,
        );
    }
    if (parts.length) {
      lines.push(`Route ${r.name}: ${parts.join(", ")}`);
      added++;
    }
  }
  if (!added) lines.push("Not enough data collected yet.");
  lines.push("");

  if (loc) {
    const near = routes
      .flatMap((r) =>
        r.stops.map((s) => ({
          d: dist(loc[0], loc[1], s[1], s[2]),
          route: r.name,
          name: s[0],
        })),
      )
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    lines.push("PASSENGER'S LOCATION: shared. Nearest stops:");
    near.forEach((x) =>
      lines.push(
        `  "${x.name}" on route ${x.route}, ~${Math.round(x.d)} m away`,
      ),
    );
  } else
    lines.push(
      'PASSENGER\'S LOCATION: not shared (they can press "📍 Send my location").',
    );
  return lines.join("\n");
}

// errors carry a text key (see T)
class AiError extends Error {}
async function post(
  name: string,
  url: string,
  headers: Record<string, string>,
  body: unknown,
) {
  const t0 = Date.now();
  let r: Response;
  try {
    r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });
  } catch (e) {
    console.log(name, "network/timeout", e);
    throw new AiError("timeout");
  }
  console.log(`${name} ${r.status} in ${(Date.now() - t0) / 1000}s`);
  if (r.status === 429 || r.status === 529) throw new AiError("busy");
  if (!r.ok) {
    console.log(name, "error", (await r.text()).slice(0, 500));
    throw new AiError("problem");
  }
  return await r.json();
}
async function askGemini(system: string, question: string) {
  const out = await post(
    "gemini",
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    { "x-goog-api-key": GEMINI_KEY },
    {
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: question }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
    },
  );
  const text = (out?.candidates?.[0]?.content?.parts ?? [])
    .filter((p: Any) => !p.thought)
    .map((p: Any) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new AiError("empty");
  return text;
}
async function askClaude(system: string, question: string) {
  const out = await post(
    "claude",
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": CLAUDE_KEY, "anthropic-version": "2023-06-01" },
    {
      model: CLAUDE_MODEL,
      max_tokens: 1024,
      temperature: 0.3,
      system,
      messages: [{ role: "user", content: question }],
    },
  );
  const text = (out?.content ?? [])
    .filter((b: Any) => b.type === "text")
    .map((b: Any) => b.text)
    .join("")
    .trim();
  if (!text) throw new AiError("empty");
  return text;
}
async function ask(question: string, loc: [number, number] | null) {
  if (!GEMINI_KEY && !CLAUDE_KEY) throw new AiError("no_key");
  const system =
    PROMPT + "\n\nDATA:\n" + (await buildContext(await loadRoutes(), loc));
  question = question.slice(0, 1000);
  if (GEMINI_KEY) {
    try {
      return await askGemini(system, question);
    } catch (e) {
      if (!CLAUDE_KEY) throw e;
      console.log("gemini failed, trying claude");
    }
  }
  return await askClaude(system, question);
}

// ---------- handlers ----------
async function sendWelcome(chatId: number, from: Any, lang: string) {
  const phone = (await getUser(from.id)).phone;
  await send(chatId, t("welcome", lang), mapButton(lang));
  await send(
    chatId,
    t(phone ? "menu_below" : "share_phone", lang),
    keyboard(lang, !!phone),
  );
}

async function showSettings(chatId: number, from: Any, editId?: number) {
  const lang = await langOf(from);
  const tu = await getUser(from.id);
  const { data: prof } = await admin
    .from("profiles")
    .select("role,full_name,phone")
    .eq("telegram_id", from.id)
    .maybeSingle();
  const fullName = [from.first_name, from.last_name].filter(Boolean).join(" ");
  const text = t("settings", lang, {
    name: tu.full_name || prof?.full_name || fullName || t("not_set", lang),
    phone: tu.phone || prof?.phone || t("not_set", lang),
    role: prof?.role || t("no_role", lang),
    language: LANGS[lang],
  });
  const buttons = {
    inline_keyboard: [
      [{ text: t("s_lang", lang), callback_data: "set:lang" }],
      [
        { text: t("s_name", lang), callback_data: "set:name" },
        { text: t("s_phone", lang), callback_data: "set:phone" },
      ],
      [{ text: t("s_close", lang), callback_data: "set:close" }],
    ],
  };
  if (editId)
    await tg("editMessageText", {
      chat_id: chatId,
      message_id: editId,
      text,
      reply_markup: buttons,
    });
  else await send(chatId, text, buttons);
}

async function aiReply(msg: Any, question: string) {
  const from = msg.from,
    chatId = msg.chat.id;
  const lang = await langOf(from);
  const stop = limited(from.id);
  if (stop) return send(chatId, t(stop, lang));
  await tg("sendChatAction", { chat_id: chatId, action: "typing" });
  // ignore location older than 30 min
  const l = lastLoc.get(from.id);
  const loc: [number, number] | null =
    l && Date.now() - l.at < 30 * 60e3 ? [l.lat, l.lng] : null;
  let answer: string;
  try {
    answer = await ask(question, loc);
  } catch (e) {
    console.log("assistant error:", e);
    answer = t(e instanceof AiError ? e.message : "error", lang);
  }
  await send(chatId, answer.slice(0, 3500)); // telegram limit 4096
}

async function onMessage(msg: Any) {
  const from = msg.from,
    chatId = msg.chat.id;
  if (!from) return;
  const text = String(msg.text ?? "").trim();

  // phone shared
  if (msg.contact) {
    const lang = await langOf(from);
    if (msg.contact.user_id !== from.id)
      return send(chatId, t("phone_not_yours", lang), keyboard(lang, false));
    let phone = String(msg.contact.phone_number);
    if (!phone.startsWith("+")) phone = "+" + phone;
    const err = await saveUser(from.id, {
      phone,
      first_name: from.first_name,
      username: from.username,
    });
    if (err)
      return send(chatId, t("save_error", lang, { code: err.code ?? "db" }));
    await admin.from("profiles").update({ phone }).eq("telegram_id", from.id);
    await send(chatId, t("phone_saved", lang, { phone }), keyboard(lang, true));
    return send(chatId, t("map_hint", lang), mapButton(lang));
  }

  // location shared
  if (msg.location) {
    lastLoc.set(from.id, {
      lat: msg.location.latitude,
      lng: msg.location.longitude,
      at: Date.now(),
    });
    return aiReply(msg, t("near_me_q", await langOf(from)));
  }

  if (!text) return;

  // reply to "type your new name" = new name
  const replyTo = String(msg.reply_to_message?.text ?? "");
  if (
    msg.reply_to_message?.from?.is_bot &&
    labels("ask_name").includes(replyTo) &&
    !text.startsWith("/")
  ) {
    const lang = await langOf(from);
    if (text.length < 2 || text.length > 60) {
      await send(chatId, t("name_bad", lang));
      return send(chatId, t("ask_name", lang), { force_reply: true });
    }
    const err = await saveUser(from.id, { full_name: text });
    if (err)
      return send(chatId, t("save_error", lang, { code: err.code ?? "db" }));
    await admin
      .from("profiles")
      .update({ full_name: text })
      .eq("telegram_id", from.id);
    return send(chatId, t("name_saved", lang, { name: text }));
  }

  // commands
  if (text.startsWith("/")) {
    const [cmd, ...rest] = text.split(/\s+/);
    const name = cmd.slice(1).split("@")[0].toLowerCase();
    const lang = await langOf(from);
    if (name === "start") {
      if (!(await getUser(from.id)).lang)
        return send(
          chatId,
          "🌐 Tilni tanlang / Выберите язык / Choose language:",
          langPicker("start"),
        );
      return sendWelcome(chatId, from, lang);
    }
    if (name === "help") return send(chatId, t("help", lang), mapButton(lang));
    if (name === "settings" || name === "me") return showSettings(chatId, from);
    if (name === "cancel") {
      const phone = (await getUser(from.id)).phone;
      return send(chatId, t("cancelled", lang), keyboard(lang, !!phone));
    }
    if (name === "ask") {
      const q = rest.join(" ").trim();
      return q ? aiReply(msg, q) : send(chatId, t("ask_usage", lang));
    }
    return; // unknown command
  }

  // menu buttons, else a question for the AI
  if (labels("btn_settings").includes(text)) return showSettings(chatId, from);
  if (labels("btn_help").includes(text)) {
    const lang = await langOf(from);
    return send(chatId, t("help", lang), mapButton(lang));
  }
  return aiReply(msg, text);
}

async function onButton(q: Any) {
  await tg("answerCallbackQuery", { callback_query_id: q.id });
  const from = q.from,
    chatId = q.message?.chat?.id,
    msgId = q.message?.message_id;
  if (!chatId) return;
  const parts = String(q.data ?? "").split(":");

  if (parts[0] === "lang") {
    // lang:<code>:<start|set>
    const [, code, after] = parts;
    if (!(code in LANGS)) return;
    await saveUser(from.id, { lang: code });
    if (after === "start") {
      await tg("editMessageText", {
        chat_id: chatId,
        message_id: msgId,
        text: t("lang_set", code),
      });
      return sendWelcome(chatId, from, code);
    }
    await showSettings(chatId, from, msgId);
    const phone = (await getUser(from.id)).phone;
    return send(chatId, t("lang_set", code), keyboard(code, !!phone)); // keyboard in the new language
  }

  const lang = await langOf(from);
  const action = parts[1];
  if (action === "lang")
    await tg("editMessageText", {
      chat_id: chatId,
      message_id: msgId,
      text: t("choose_lang", lang),
      reply_markup: langPicker("set"),
    });
  else if (action === "name")
    await send(chatId, t("ask_name", lang), { force_reply: true });
  else if (action === "phone")
    await send(chatId, t("ask_phone", lang), {
      keyboard: [[{ text: t("btn_phone", lang), request_contact: true }]],
      resize_keyboard: true,
      one_time_keyboard: true,
    });
  else if (action === "close")
    await tg("deleteMessage", { chat_id: chatId, message_id: msgId });
}

// one time: connect telegram to this function, menu button, "/" commands
async function setup(selfUrl: string) {
  const out: Record<string, unknown> = {};
  out.webhook = await tg("setWebhook", {
    url: selfUrl,
    secret_token: SECRET,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  out.menu = await tg("setChatMenuButton", {
    menu_button: { type: "web_app", text: "Map", web_app: { url: WEBAPP_URL } },
  });
  const cmds: Record<string, [string, string][]> = {
    en: [
      ["start", "Start / open the map"],
      ["settings", "Language, name, phone"],
      ["help", "What I can do"],
      ["ask", "Ask the AI"],
    ],
    ru: [
      ["start", "Старт / открыть карту"],
      ["settings", "Язык, имя, телефон"],
      ["help", "Что я умею"],
      ["ask", "Спросить AI"],
    ],
    uz: [
      ["start", "Boshlash / xaritani ochish"],
      ["settings", "Til, ism, telefon"],
      ["help", "Nima qila olaman"],
      ["ask", "AI ga savol"],
    ],
  };
  for (const [code, list] of Object.entries(cmds))
    out["commands_" + code] = await tg("setMyCommands", {
      commands: list.map(([command, description]) => ({
        command,
        description,
      })),
      ...(code === "en" ? {} : { language_code: code }),
    });
  return out;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (!TOKEN || !SECRET || !WEBAPP_URL)
    return new Response(
      "missing BOT_TOKEN / TG_WEBHOOK_SECRET / WEBAPP_URL secret",
      { status: 500 },
    );

  if (req.method === "GET") {
    if (url.searchParams.get("setup") !== SECRET)
      return new Response("Karvon bot is running.");
    // public address of this function (behind supabase's proxy)
    const self = `${Deno.env.get("SUPABASE_URL")}/functions/v1/telegram-bot`;
    return new Response(JSON.stringify(await setup(self), null, 1), {
      headers: { "Content-Type": "application/json" },
    });
  }

  // only telegram knows the secret
  if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== SECRET)
    return new Response("forbidden", { status: 403 });
  const update = await req.json().catch(() => null);
  if (!update) return new Response("ok");

  // answer telegram right away, do the work in the background (AI can take a while)
  const work = (
    update.callback_query
      ? onButton(update.callback_query)
      : update.message
        ? onMessage(update.message)
        : Promise.resolve()
  ).catch((e) => console.log("bot error:", e));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(work);
  else await work;
  return new Response("ok");
});
