import heroes from "@/data/heroes.json";
import matchups from "@/data/matchups.json";

const heroById = new Map(heroes.map((h) => [h.id, h]));

const MIN_GAMES = 100; // отсекаем статистически незначимые пары

/**
 * Считает топ контрпиков против списка вражеских героев.
 * enemyIds: number[] — id героев соперника
 * excludeIds: number[] — герои, которых нельзя рекомендовать (уже выбраны кем-то)
 */
export function getCounters(enemyIds, excludeIds = [], limit = 10) {
  if (!enemyIds || enemyIds.length === 0) return [];

  const excluded = new Set([...enemyIds, ...excludeIds]);
  const candidates = heroes.filter((h) => !excluded.has(h.id));

  const scored = candidates.map((candidate) => {
    let totalGames = 0;
    let totalWins = 0;
    const against = [];

    for (const enemyId of enemyIds) {
      const row = (matchups[candidate.id] || []).find(
        (m) => m.hero_id === enemyId
      );
      if (row && row.games_played >= MIN_GAMES) {
        totalGames += row.games_played;
        totalWins += row.wins;
        against.push({
          hero: heroById.get(enemyId),
          winRate: row.wins / row.games_played,
        });
      }
    }

    const winRate = totalGames > 0 ? totalWins / totalGames : null;

    return {
      hero: candidate,
      winRate,
      games: totalGames,
      against,
    };
  });

  return scored
    .filter((s) => s.winRate !== null)
    .sort((a, b) => b.winRate - a.winRate)
    .slice(0, limit);
}

export function getAllHeroes() {
  return heroes;
}
