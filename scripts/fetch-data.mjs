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

import { writeFile } from "node:fs/promises";
import path from "node:path";

const OPENDOTA_BASE = "https://api.opendota.com/api";
const OUT_DIR = path.join(process.cwd(), "data");

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Ошибка запроса ${url}: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

async function main() {
  console.log("Загружаю список героев...");
  const heroesRaw = await fetchJson(`${OPENDOTA_BASE}/heroes`);

  const heroes = heroesRaw.map((h) => ({
    id: h.id,
    name: h.name, // например npc_dota_hero_axe
    localized_name: h.localized_name,
    primary_attr: h.primary_attr,
    roles: h.roles,
    img: `https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/${h.name.replace(
      "npc_dota_hero_",
      ""
    )}.png`,
  }));

  await writeFile(
    path.join(OUT_DIR, "heroes.json"),
    JSON.stringify(heroes, null, 2)
  );
  console.log(`Сохранено ${heroes.length} героев -> data/heroes.json`);

  console.log("Загружаю матчапы по каждому герою (это займёт минуту)...");
  const matchups = {};

  // OpenDota просит не долбить API слишком часто — делаем с небольшой паузой
  for (const hero of heroes) {
    try {
      const data = await fetchJson(
        `${OPENDOTA_BASE}/heroes/${hero.id}/matchups`
      );
      matchups[hero.id] = data.map((m) => ({
        hero_id: m.hero_id,
        games_played: m.games_played,
        wins: m.wins,
      }));
      process.stdout.write(".");
    } catch (err) {
      console.warn(`\nНе удалось получить матчапы для ${hero.localized_name}:`, err.message);
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  await writeFile(
    path.join(OUT_DIR, "matchups.json"),
    JSON.stringify(matchups, null, 2)
  );
  console.log(`\nСохранены матчапы -> data/matchups.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
