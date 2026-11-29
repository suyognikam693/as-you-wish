import { useEffect, useRef, useState } from 'react';
import { net } from '../net/netState';

function TouchJoystick({ touchControls }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const radius = 42;

  const updatePosition = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    const x = dx * scale;
    const y = dy * scale;
    setOffset({ x, y });
    touchControls.current.moveX = x / radius;
    touchControls.current.moveY = -y / radius;
  };

  const release = () => {
    setOffset({ x: 0, y: 0 });
    touchControls.current.moveX = 0;
    touchControls.current.moveY = 0;
  };

  return (
    <div
      className="touch-joystick"
      role="group"
      aria-label="Movement joystick"
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        updatePosition(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) updatePosition(event);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span className="touch-joystick-knob" style={{ left: `calc(50% + ${offset.x}px)`, top: `calc(50% + ${offset.y}px)` }} />
    </div>
  );
}

export default function HUD({ me, players, code, horde, onLeave, onToggleCamera, onShoot, touchControls }) {
  const [monsterNearby, setMonsterNearby] = useState(false);
  const jumpPointer = useRef(null);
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
    <div
      className="hud"
      onPointerDown={(event) => event.stopPropagation()}
      onPointerMove={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onPointerCancel={(event) => event.stopPropagation()}
    >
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
        WASD: move · Space: jump · Enter or left-click: shoot · C: switch camera
      </div>
      {!horde?.gameOver && (
        <div className="mobile-controls">
          <TouchJoystick touchControls={touchControls} />
          <div className="mobile-top-actions">
            <button className="mobile-action exit-action" onClick={onLeave} aria-label="Exit game">EXIT</button>
            <button className="mobile-action" onClick={onToggleCamera} aria-label="Switch camera">CAMERA</button>
          </div>
          <div className="mobile-actions">
            <button
              className="touch-action-button"
              aria-label="Jump"
              onPointerDown={(event) => {
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                jumpPointer.current = event.pointerId;
                touchControls.current.jump = true;
              }}
              onPointerUp={(event) => {
                if (jumpPointer.current === event.pointerId) {
                  jumpPointer.current = null;
                  touchControls.current.jump = false;
                }
              }}
              onPointerCancel={() => {
                jumpPointer.current = null;
                touchControls.current.jump = false;
              }}
            >
              JUMP
            </button>
            <button className="touch-action-button shoot-action" onClick={onShoot} aria-label="Shoot">
              SHOOT
            </button>
          </div>
        </div>
      )}
      <div className="rotate-prompt">
        <div>
          <strong>Rotate your phone</strong>
          <span>Play in landscape for the best view.</span>
          <button
            className="btn primary"
            onClick={() => {
              const orientation = window.screen.orientation;
              if (orientation?.lock) orientation.lock('landscape').catch(() => {});
            }}
          >
            Use landscape
          </button>
        </div>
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
