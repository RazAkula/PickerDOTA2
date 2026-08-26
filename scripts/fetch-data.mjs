// Тянет актуальные данные по героям и матчапам с OpenDota и складывает
// их в data/heroes.json и data/matchups.json.
//
// Запускать там, где есть доступ в интернет к api.opendota.com
// (локально, на CI, или как build-step на Vercel):
//
//   node scripts/fetch-data.mjs
//
// Рекомендуется гонять раз в сутки по крону (Vercel Cron / GitHub Actions),
// чтобы данные не устаревали.

import { writeFile, readFile } from "node:fs/promises";
import path from "node:path";

const OPENDOTA_BASE = "https://api.opendota.com/api";
const OUT_DIR = path.join(process.cwd(), "data");
const MAX_RETRIES = 4;
const RETRY_DELAY_MS = 2000;
const REQUEST_DELAY_MS = 400; // пауза между запросами, чтобы не словить 524/500

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Ошибка запроса ${url}: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

async function fetchWithRetry(url, retries = MAX_RETRIES) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetchJson(url);
    } catch (err) {
      if (attempt === retries) throw err;
      const delay = RETRY_DELAY_MS * attempt; // растущая пауза между попытками
      console.warn(
        `  попытка ${attempt} не удалась (${err.message}), жду ${delay}мс...`
      );
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}

async function loadExistingMatchups() {
  try {
    const raw = await readFile(path.join(OUT_DIR, "matchups.json"), "utf-8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function main() {
  console.log("Загружаю список героев...");
  const heroesRaw = await fetchJson(`${OPENDOTA_BASE}/heroes`);

  console.log("Загружаю статистику пиков (для сортировки по популярности)...");
  const statsRaw = await fetchJson(`${OPENDOTA_BASE}/heroStats`);
  const pickCountByHero = new Map();
  for (const s of statsRaw) {
    // Суммируем пики по всем бракетам ммр (X_pick поля) — грубая оценка
    // общей популярности героя в паблик-матчах.
    const totalPicks = Object.keys(s)
      .filter((k) => /^\d+_pick$/.test(k))
      .reduce((sum, k) => sum + (s[k] || 0), 0);
    pickCountByHero.set(s.id, totalPicks);
  }

  const heroes = heroesRaw
    .map((h) => ({
      id: h.id,
      name: h.name, // например npc_dota_hero_axe
      localized_name: h.localized_name,
      primary_attr: h.primary_attr,
      roles: h.roles,
      img: `https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/${h.name.replace(
        "npc_dota_hero_",
        ""
      )}.png`,
      picks: pickCountByHero.get(h.id) || 0,
    }))
    // Сортируем по убыванию популярности и проставляем ранг —
    // фронт использует это поле, чтобы по умолчанию показывать
    // только топ-N героев, а остальных отдавать по поиску.
    .sort((a, b) => b.picks - a.picks)
    .map((h, i) => ({ ...h, popularity: i }));

  await writeFile(
    path.join(OUT_DIR, "heroes.json"),
    JSON.stringify(heroes, null, 2)
  );
  console.log(`Сохранено ${heroes.length} героев -> data/heroes.json`);

  console.log("Загружаю матчапы по каждому герою (это займёт пару минут)...");

  // Подхватываем то, что уже успешно скачано в прошлый раз — если у скрипта
  // что-то не получилось из-за таймаутов OpenDota, повторный запуск дозальёт
  // только недостающих героев, а не будет качать всё с нуля.
  const matchups = await loadExistingMatchups();
  const failed = [];

  for (const hero of heroes) {
    if (matchups[hero.id] && matchups[hero.id].length > 0) {
      process.stdout.write(".");
      continue; // уже есть данные с прошлого запуска — пропускаем
    }
    try {
      const data = await fetchWithRetry(
        `${OPENDOTA_BASE}/heroes/${hero.id}/matchups`
      );
      matchups[hero.id] = data.map((m) => ({
        hero_id: m.hero_id,
        games_played: m.games_played,
        wins: m.wins,
      }));
      process.stdout.write(".");
    } catch (err) {
      failed.push(hero.localized_name);
      console.warn(`\nНе удалось получить матчапы для ${hero.localized_name}: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, REQUEST_DELAY_MS));
  }

  await writeFile(
    path.join(OUT_DIR, "matchups.json"),
    JSON.stringify(matchups, null, 2)
  );
  console.log(`\nСохранены матчапы -> data/matchups.json`);

  if (failed.length > 0) {
    console.log(
      `\n${failed.length} героев не удалось загрузить (${failed.join(", ")}).`
    );
    console.log("Просто запусти скрипт ещё раз — он дозальёт только их.");
  } else {
    console.log("Все герои загружены успешно.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

