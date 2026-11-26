import { useEffect, useState } from 'react';
import * as api from './net/api';
import { net, resetNet } from './net/netState';
import { socket } from './net/socket';
import GameScene from './game/GameScene';
import HUD from './ui/HUD';
import Lobby from './ui/Lobby';
import MainMenu from './ui/MainMenu';
import Results from './ui/Results';

export default function App() {
  const [screen, setScreen] = useState('menu'); // menu | lobby | game | results
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [me, setMe] = useState(null); // { id, code }
  const [lobby, setLobby] = useState(null); // { hostId, status, players, maxPlayers }
  const [game, setGame] = useState(null); // { startAt, spawns, phase }
  const [results, setResults] = useState(null);

  const backToMenu = (message = '') => {
    socket.close();
    resetNet();
    setMe(null); setLobby(null); setGame(null); setResults(null);
    setScreen('menu');
    setError(message);
  };

  useEffect(() => {
    return socket.on((msg) => {
      switch (msg.type) {
        case 'joined':
          net.selfId = msg.id;
          setMe({ id: msg.id, code: msg.code });
          break;
        case 'lobby':
          setLobby(msg);
          if (msg.status === 'LOBBY') { setScreen('lobby'); setGame(null); setResults(null); }
          break;
        case 'countdown':
          net.remote = {};
          for (const pl of msg.players) {
            if (pl.id === net.selfId) continue; // show everyone else at their spawn during the countdown
            const [x, y, z] = pl.spawn;
            net.remote[pl.id] = { x, y, z, ry: 0, tx: x, ty: y, tz: z, tr: 0, j: false };
          }
          setResults(null);
          setGame({ startAt: msg.startAt, spawns: msg.players, phase: 'countdown' });
          setScreen('game');
          break;
        case 'go':
          setGame((g) => (g ? { ...g, phase: 'racing' } : g));
          break;
        case 'raceEnd':
          setResults(msg);
          setScreen('results');
          break;
        case 'error':
          setError(msg.message);
          if (!net.selfId) socket.close(); // failed to join: drop the connection
          break;
        case 'closed':
          backToMenu('Disconnected from the server.');
          break;
        default:
      }
    });
  }, []);

  useEffect(() => {
    if (!error) return undefined;
    const t = setTimeout(() => setError(''), 6000);
    return () => clearTimeout(t);
  }, [error]);

  const enter = async (name, resolveCode) => {
    setBusy(true);
    setError('');
    try {
      const code = await resolveCode(); // validates the room via REST first
      await socket.connect();
      socket.send({ type: 'join', code, name: name.trim() });
    } catch (e) {
      socket.close();
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const onCreate = (name) => enter(name, async () => (await api.createRoom()).code);
  const onJoin = (name, code) =>
    enter(name, async () => {
      await api.checkRoom(code);
      return code.trim().toUpperCase();
    });

  const isHost = !!(me && lobby && lobby.hostId === me.id);

  return (
    <>
      {error && <div className="toast" onClick={() => setError('')}>{error}</div>}

      {screen === 'menu' && <MainMenu busy={busy} onCreate={onCreate} onJoin={onJoin} />}

      {screen === 'lobby' && me && (
        <Lobby me={me} lobby={lobby} onStart={() => socket.send({ type: 'start' })} onLeave={() => backToMenu()} />
      )}

      {screen === 'game' && me && lobby && game && (
        <>
          <GameScene key={game.startAt} me={me} players={lobby.players} game={game} />
          <HUD me={me} players={lobby.players} game={game} maxPlayers={lobby.maxPlayers} />
        </>
      )}

      {screen === 'results' && me && results && (
        <Results
          me={me}
          results={results}
          isHost={isHost}
          onBack={() => socket.send({ type: 'reset' })}
          onLeave={() => backToMenu()}
        />
      )}
    </>
  );
}
