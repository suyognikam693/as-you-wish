import { useState } from 'react';

export default function Lobby({ me, lobby, onStart, onLeave }) {
  const [copied, setCopied] = useState(false);
  if (!lobby) return <div className="screen"><p>Joining…</p></div>;

  const isHost = lobby.hostId === me.id;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(lobby.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable on plain http; the code is on screen anyway */ }
  };

  return (
    <div className="screen">
      <h2 className="heading">Lobby</h2>
      <div className="card">
        <p className="muted">Share this code with your friends</p>
        <button className="roomcode" onClick={copy} title="Copy code">
          {lobby.code}
        </button>
        <p className="muted small">{copied ? 'Copied!' : 'Click the code to copy it'}</p>

        <h3 className="count">Players {lobby.players.length}/{lobby.maxPlayers}</h3>
        <ul className="players">
          {lobby.players.map((p) => (
            <li key={p.id}>
              <span>{p.name}{p.id === me.id ? ' (you)' : ''}</span>
              {p.id === lobby.hostId && <span className="badge">Host</span>}
            </li>
          ))}
        </ul>

        {isHost ? (
          <button className="btn primary" onClick={onStart}>Start exploring</button>
        ) : (
          <p className="muted">Waiting for the host to open the world…</p>
        )}
        <button className="btn ghost" onClick={onLeave}>Leave room</button>
      </div>
    </div>
  );
}
