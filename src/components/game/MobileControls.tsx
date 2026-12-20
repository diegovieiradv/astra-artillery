'use client';

import { useEffect, type PointerEvent } from 'react';

type Control = 'left' | 'right' | 'angleUp' | 'angleDown' | 'fire' | 'ability';

interface MobileControlsProps {
  disabled?: boolean;
  setMobileInput?: (input: Partial<Record<Control, boolean>>) => void;
}

const icons: Record<Control, string> = {
  left: '‹', right: '›', angleUp: '▲', angleDown: '▼', fire: '✦', ability: '★',
};

export function MobileControls({ disabled = false, setMobileInput }: MobileControlsProps) {
  useEffect(() => {
    const releaseAll = () => setMobileInput?.({
      left: false, right: false, angleUp: false, angleDown: false, fire: false, ability: false,
    });
    if (disabled) releaseAll();
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('blur', releaseAll);
      releaseAll();
    };
  }, [disabled, setMobileInput]);

  function button(control: Control, label: string, className: string) {
    const start = (event: PointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setMobileInput?.({ [control]: true });
    };
    const end = () => setMobileInput?.({ [control]: false });
    return (
      <button type="button" className={`control-btn ${className}`} aria-label={label} disabled={disabled}
        onPointerDown={start} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
        onKeyDown={event => {
          if (!disabled && (event.key === ' ' || event.key === 'Enter')) {
            event.preventDefault();
            setMobileInput?.({ [control]: true });
          }
        }}
        onKeyUp={event => { if (event.key === ' ' || event.key === 'Enter') end(); }}
        onBlur={end}>
        <span aria-hidden="true">{icons[control]}</span>
      </button>
    );
  }

  return (
    <div className="mobile-controls" role="group" aria-label="Controles do jogo">
      <div className="move-controls">
        {button('left', 'Mover para esquerda', 'move-btn')}
        {button('right', 'Mover para direita', 'move-btn')}
      </div>
      <div className="action-controls">
        <div className="angle-controls">
          {button('angleUp', 'Aumentar ângulo', 'angle-btn')}
          {button('angleDown', 'Diminuir ângulo', 'angle-btn')}
        </div>
        {button('fire', 'Carregar e disparar', 'fire-btn')}
        {button('ability', 'Habilidade especial', 'ability-btn')}
      </div>
    </div>
  );
}
