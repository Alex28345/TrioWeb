import { useState, useEffect } from 'react';
import type { GameConfig } from '@trioweb/shared';
import { socket } from '../socket.ts';
import { useStore } from '../store/store.ts';

interface Props {
  config: GameConfig;
  editable: boolean;
}

type NumKey =
  | 'minPlayers'
  | 'maxPlayers'
  | 'maxCardValue'
  | 'copiesPerValue'
  | 'cardsPerHand'
  | 'triosToWin'
  | 'specialTrioValue'
  | 'turnTimerSeconds';

const NUM_FIELDS: Array<{ key: NumKey; label: string }> = [
  { key: 'minPlayers', label: 'Joueurs min.' },
  { key: 'maxPlayers', label: 'Joueurs max.' },
  { key: 'maxCardValue', label: 'Valeur max des cartes' },
  { key: 'copiesPerValue', label: 'Exemplaires / valeur (taille du trio)' },
  { key: 'cardsPerHand', label: 'Cartes en main' },
  { key: 'triosToWin', label: 'Trios pour gagner' },
  { key: 'specialTrioValue', label: 'Valeur du trio spécial' },
  { key: 'turnTimerSeconds', label: 'Minuteur / tour (s, 0=off)' },
];

/** Panneau d'édition des réglages — seul l'hôte peut modifier. */
export function SettingsPanel({ config, editable }: Props) {
  const pushToast = useStore((s) => s.pushToast);
  const [local, setLocal] = useState<GameConfig>(config);

  useEffect(() => setLocal(config), [config]);

  const patch = (p: Partial<GameConfig>) => {
    if (!editable) return;
    const next = { ...local, ...p };
    setLocal(next);
    socket.emit('updateSettings', { patch: p }, (res) => {
      if (!res.ok) {
        pushToast(res.error, 'error');
        setLocal(config); // rollback visuel
      }
    });
  };

  const centerAuto = local.cardsInCenter === 'auto';

  return (
    <div className="card-surface">
      <h3 style={{ marginTop: 0 }}>Réglages {editable ? '' : '(hôte uniquement)'}</h3>
      <div className="settings-grid">
        {NUM_FIELDS.map(({ key, label }) => (
          <Field
            key={key}
            label={label}
            value={local[key]}
            editable={editable}
            onChange={(v) => patch({ [key]: v } as Partial<GameConfig>)}
          />
        ))}

        <label>Cartes au centre</label>
        <div className="row">
          <select
            disabled={!editable}
            value={centerAuto ? 'auto' : 'fixed'}
            onChange={(e) => patch({ cardsInCenter: e.target.value === 'auto' ? 'auto' : 0 })}
          >
            <option value="auto">Auto</option>
            <option value="fixed">Fixe</option>
          </select>
          {!centerAuto && (
            <input
              type="number"
              disabled={!editable}
              value={local.cardsInCenter as number}
              onChange={(e) => patch({ cardsInCenter: Number(e.target.value) })}
            />
          )}
        </div>

        <label>Trio spécial (victoire éclair)</label>
        <input
          type="checkbox"
          disabled={!editable}
          checked={local.specialTrioEnabled}
          onChange={(e) => patch({ specialTrioEnabled: e.target.checked })}
        />

        <label>Mode équipes</label>
        <input
          type="checkbox"
          disabled={!editable}
          checked={local.teamMode}
          onChange={(e) => patch({ teamMode: e.target.checked })}
        />
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  editable,
  onChange,
}: {
  label: string;
  value: number;
  editable: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <>
      <label>{label}</label>
      <input
        type="number"
        disabled={!editable}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </>
  );
}
