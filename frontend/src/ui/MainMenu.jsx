import { useState } from 'react';

export default function MainMenu({ busy, onCreate, onJoin }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const ready = name.trim().length > 0 && !busy;

  return (
    <div className="screen">
      <h1 className="title">Wobble Run</h1>
      <p className="subtitle">Race up to 8 friends across floating platforms. First to the finish wins.</p>

      <div className="card">
        <label className="field">
          <span>Username</span>
          <input
            className="input"
            value={name}
            maxLength={16}
            placeholder="e.g. Wobbler"
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>

        <button className="btn primary" disabled={!ready} onClick={() => onCreate(name)}>
          Create room
        </button>

        <div className="divider"><span>or join a friend</span></div>

        <form
          className="row"
          onSubmit={(e) => { e.preventDefault(); if (ready && code.trim()) onJoin(name, code); }}
        >
          <input
            className="input code"
            value={code}
            maxLength={5}
            placeholder="Room code"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button className="btn" type="submit" disabled={!ready || !code.trim()}>
            Join room
          </button>
        </form>
      </div>
    </div>
  );
}
