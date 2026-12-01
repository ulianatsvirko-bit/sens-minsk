// Keeps the running game in data/quiz/current.json (data/ is never served or committed),
// and archives every finished or reset game next to it, so results survive a restart.
import fs from 'node:fs';
import path from 'node:path';

export function createStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'current.json');
  return {
    load() {
      try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (error) {
        if (error.code !== 'ENOENT') console.error('quiz: cannot read saved game, starting a new one', error);
        return null;
      }
    },
    save(game) {
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(game));
      fs.renameSync(tmp, file);
    },
    archive(game) {
      const stamp = new Date(game.createdAt).toISOString().replace(/[:.]/g, '-');
      fs.writeFileSync(path.join(dir, `game-${stamp}-${game.id}.json`), JSON.stringify(game, null, 1));
    },
  };
}
