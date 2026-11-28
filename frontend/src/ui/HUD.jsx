import { useEffect, useState } from 'react';
import { net } from '../net/netState';

export default function HUD({ me, players, code, horde, onLeave }) {
  const [monsterNearby, setMonsterNearby] = useState(false);
  const name = players.find((p) => p.id === me.id)?.name;

  useEffect(() => {
    const updateWarning = () => {
      const { x, z } = net.self;
      const nearby = Object.values(net.zombies).some((zombie) => (
        Math.hypot((zombie.tx ?? zombie.x) - x, (zombie.tz ?? zombie.z) - z) <= 10
      ));
      setMonsterNearby((current) => current === nearby ? current : nearby);
    };
    updateWarning();
    const timer = window.setInterval(updateWarning, 200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="hud">
      <div className="hud-panel">
        <div>
          <strong>{name}</strong>
          <span>Room {code} · {players.length}/8 players</span>
        </div>
        <button className="btn leave-button" onClick={onLeave}>Leave room</button>
      </div>
      <div className="horde-panel">
        <strong>Round {horde?.round || 1}</strong>
        <span>{horde?.killsThisRound || 0}/10 this round · {horde?.kills || 0} total kills</span>
      </div>
      {!horde?.gameOver && <div className="crosshair" aria-hidden="true" />}
      {monsterNearby && !horde?.gameOver && (
        <div className="monster-warning" role="status">MONSTER NEARBY</div>
      )}
      <div className="hud-help">
        W/S: forward/back · Q/E: strafe · arrows: move · Space: jump · Enter or left-click: shoot · C: switch camera · A/D or right-drag: look
      </div>
      {horde?.gameOver && (
        <div className="game-over">
          <div className="game-over-card">
            <h1>Game Over</h1>
            <p>The horde caught up. You killed {horde.kills} zombies.</p>
            <button className="btn primary" onClick={onLeave}>Leave room</button>
          </div>
        </div>
      )}
    </div>
  );
}
