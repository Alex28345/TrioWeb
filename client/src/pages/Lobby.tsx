import { socket } from '../socket.ts';
import { useStore } from '../store/store.ts';
import { SettingsPanel } from '../components/SettingsPanel.tsx';

export function Lobby() {
  const { room, code, pushToast, reset } = useStore();
  if (!room || !code) return null;

  const mySeatId = localStorage.getItem('trio-seat');
  const amHost = room.players.find((p) => p.id === mySeatId)?.isHost ?? false;

  const start = () => {
    socket.emit('startGame', (res) => {
      if (!res.ok) pushToast(res.error, 'error');
    });
  };

  const leave = () => {
    socket.emit('leave');
    reset();
  };

  const copyCode = () => {
    navigator.clipboard?.writeText(code).then(
      () => pushToast('Code copié !', 'success'),
      () => pushToast(code, 'info')
    );
  };

  const setTeam = (team: number | null) => {
    socket.emit('setTeam', { team }, (res) => {
      if (!res.ok) pushToast(res.error, 'error');
    });
  };

  return (
    <div className="board">
      <div className="row spread" style={{ marginBottom: 16 }}>
        <h1 className="title" style={{ fontSize: 38 }}>
          TRIO
        </h1>
        <button className="btn-ghost" onClick={leave}>
          Quitter
        </button>
      </div>

      <div className="card-surface" style={{ textAlign: 'center', marginBottom: 16 }}>
        <p className="subtitle" style={{ margin: 0 }}>
          Partage ce code avec tes amis
        </p>
        <div className="code-display" onClick={copyCode} style={{ cursor: 'pointer' }}>
          {code}
        </div>
        <small style={{ color: 'var(--muted)' }}>(clique pour copier)</small>
      </div>

      <div
        style={{
          display: 'grid',
          gap: 16,
          gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.2fr)',
        }}
      >
        <div className="card-surface">
          <h3 style={{ marginTop: 0 }}>Joueurs ({room.players.length})</h3>
          <div className="stack">
            {room.players.map((p) => (
              <div key={p.id} className="row spread">
                <span>
                  {p.name} {p.isHost && <span className="tag host">hôte</span>}{' '}
                  {!p.connected && <span className="tag">déconnecté</span>}
                </span>
                {room.config.teamMode && (
                  <span className={`tag team${p.team ?? ''}`}>
                    {p.team != null ? `Équipe ${p.team + 1}` : 'sans équipe'}
                  </span>
                )}
              </div>
            ))}
          </div>

          {room.config.teamMode && (
            <div style={{ marginTop: 16 }}>
              <p className="subtitle" style={{ margin: '0 0 8px' }}>
                Choisis ton équipe
              </p>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                {[0, 1, 2, 3].map((t) => (
                  <button key={t} className="btn-secondary" onClick={() => setTeam(t)}>
                    Équipe {t + 1}
                  </button>
                ))}
                <button className="btn-ghost" onClick={() => setTeam(null)}>
                  Aucune
                </button>
              </div>
            </div>
          )}

          {amHost ? (
            <button
              className="btn-primary"
              style={{ marginTop: 20, width: '100%' }}
              onClick={start}
            >
              Démarrer la partie
            </button>
          ) : (
            <p className="subtitle" style={{ marginTop: 20 }}>
              En attente du démarrage par l'hôte…
            </p>
          )}
        </div>

        <SettingsPanel config={room.config} editable={amHost} />
      </div>
    </div>
  );
}
