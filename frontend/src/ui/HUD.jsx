import { useEffect, useState } from 'react';
import { FINISH } from '../game/course';
import { net, serverNow } from '../net/netState';

const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export default function HUD({ me, players, game, maxPlayers }) {
  const [, rerender] = useState(0);
  useEffect(() => {
    const i = setInterval(() => rerender((n) => n + 1), 100);
    return () => clearInterval(i);
  }, []);

  const remaining = game.startAt - serverNow();
  const elapsed = Math.max(0, -remaining) / 1000;
  const racing = game.phase === 'racing';

  const board = players
    .map((p) => ({
      id: p.id,
      name: p.name,
      z: p.id === me.id ? net.self.z : net.remote[p.id]?.z ?? 0,
    }))
    .sort((a, b) => b.z - a.z);

  let big = null;
  if (remaining > 0) big = Math.ceil(remaining / 1000);
  else if (elapsed < 1) big = 'GO!';

  return (
    <div className="hud">
      <div className="hud-box hud-left">
        <strong>{players.find((p) => p.id === me.id)?.name}</strong>
        <span>Players: {players.length}/{maxPlayers}</span>
        <span>{racing ? 'Race in progress' : 'Get ready…'}</span>
      </div>

      <div className="hud-box hud-timer">{fmt(elapsed)}</div>

      <div className="hud-box hud-board">
        <strong>Positions</strong>
        <ol>
          {board.map((p) => (
            <li key={p.id} className={p.id === me.id ? 'me' : ''}>
              <span>{p.name}</span>
              <span>{Math.max(0, Math.min(100, Math.round((p.z / FINISH.z) * 100)))}%</span>
            </li>
          ))}
        </ol>
      </div>

      {big !== null && <div className="hud-big" key={big}>{big}</div>}
      <div className="hud-help">WASD / arrows move · Space jump · Q/E or drag to turn the camera</div>
    </div>
  );
}
