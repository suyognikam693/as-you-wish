export default function Results({ me, results, isHost, onBack, onLeave }) {
  const won = results.winnerId === me.id;
  const fmt = (t) => (t == null ? '—' : `${t.toFixed(2)}s`);

  return (
    <div className="screen">
      <h2 className="heading">
        {results.winnerName ? (won ? 'You won!' : `${results.winnerName} wins!`) : "Time's up"}
      </h2>
      {results.winnerName && <p className="subtitle">Winning time: {fmt(results.time)}</p>}

      <div className="card">
        <ol className="results">
          {results.results.map((r) => (
            <li key={r.id} className={r.id === me.id ? 'me' : ''}>
              <span className="rank">{r.rank}</span>
              <span className="grow">{r.name}{r.id === me.id ? ' (you)' : ''}</span>
              <span>{r.finished ? fmt(r.time) : 'Did not finish'}</span>
            </li>
          ))}
        </ol>

        {isHost ? (
          <button className="btn primary" onClick={onBack}>Back to lobby</button>
        ) : (
          <p className="muted">Waiting for the host to return to the lobby…</p>
        )}
        <button className="btn ghost" onClick={onLeave}>Leave room</button>
      </div>
    </div>
  );
}
