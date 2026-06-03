import { useState } from 'react';
import { socket, getPlayerToken } from '../socket.ts';
import { useStore } from '../store/store.ts';

export function Home() {
  const { name, setName, setCode, pushToast } = useStore();
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);

  const create = () => {
    if (!name.trim()) return pushToast('Choisis un pseudo.', 'error');
    setBusy(true);
    socket.emit('createRoom', { name: name.trim(), token: getPlayerToken() }, (res) => {
      setBusy(false);
      if (res.ok) {
        localStorage.setItem('trio-seat', res.data.seatId);
        setCode(res.data.code);
      } else pushToast(res.error, 'error');
    });
  };

  const join = () => {
    if (!name.trim()) return pushToast('Choisis un pseudo.', 'error');
    if (!joinCode.trim()) return pushToast('Entre un code de salon.', 'error');
    setBusy(true);
    socket.emit(
      'joinRoom',
      { code: joinCode.trim().toUpperCase(), name: name.trim(), token: getPlayerToken() },
      (res) => {
        setBusy(false);
        if (res.ok) {
          localStorage.setItem('trio-seat', res.data.seatId);
          setCode(res.data.code);
        } else pushToast(res.error, 'error');
      }
    );
  };

  return (
    <div className="center-screen">
      <div className="card-surface" style={{ width: 'min(420px, 92vw)' }}>
        <h1 className="title">TRIO</h1>
        <p className="subtitle">Collecte des trios, joue entre amis en temps réel.</p>
        <div className="stack">
          <input
            placeholder="Ton pseudo"
            value={name}
            maxLength={16}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn-primary" onClick={create} disabled={busy}>
            Créer un salon
          </button>
          <div className="row" style={{ margin: '8px 0', color: 'var(--muted)' }}>
            <hr style={{ flex: 1, borderColor: 'var(--panel-2)' }} />
            ou
            <hr style={{ flex: 1, borderColor: 'var(--panel-2)' }} />
          </div>
          <div className="row">
            <input
              placeholder="Code (ex: ABCD)"
              value={joinCode}
              maxLength={4}
              style={{ flex: 1, textTransform: 'uppercase' }}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && join()}
            />
            <button className="btn-secondary" onClick={join} disabled={busy}>
              Rejoindre
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
