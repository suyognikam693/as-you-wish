export default function HUD({ me, players, code, onLeave }) {
  const name = players.find((p) => p.id === me.id)?.name;
  return (
    <div className="hud">
      <div className="hud-panel">
        <div>
          <strong>{name}</strong>
          <span>Room {code} · {players.length}/8 players</span>
        </div>
        <button className="btn leave-button" onClick={onLeave}>Leave room</button>
      </div>
      <div className="hud-help">WASD / arrows to move · Space to jump · Q/E or drag to turn</div>
    </div>
  );
}
