import { motion } from 'framer-motion';
import type { CardView } from '@trioweb/shared';

interface CardProps {
  card: CardView;
  specialValue?: number;
  onClick?: () => void;
  clickable?: boolean;
}

/** Carte avec animation de retournement (flip 3D). */
export function Card({ card, specialValue, onClick, clickable }: CardProps) {
  const isSpecial = card.value != null && card.value === specialValue;
  // La carte montre sa face (chiffre lisible) dès que sa valeur est visible
  // pour le joueur : ses propres cartes en main, ou n'importe quelle carte révélée.
  const showFront = card.value != null;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85 }}
      className={[
        'game-card',
        showFront ? 'flipped' : '',
        clickable ? 'clickable' : '',
        isSpecial ? 'special' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={clickable ? onClick : undefined}
      title={clickable ? 'Révéler cette carte' : undefined}
    >
      <div className="game-card-inner">
        <div className="game-card-face game-card-back" />
        <div className="game-card-front">{card.value ?? '?'}</div>
      </div>
    </motion.div>
  );
}
