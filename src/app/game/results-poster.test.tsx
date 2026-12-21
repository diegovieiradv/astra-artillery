import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { BattleResultsPoster } from './GameClient';

vi.mock('@/hooks/usePhaserGame', () => ({ usePhaserGame: vi.fn() }));

describe('resultado da campanha', () => {
  it('expõe desafio, emblema e tentativa direta sem chamar as saídas', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    const root = createRoot(container);
    const onRetry = vi.fn();
    const onCharacters = vi.fn();
    const onMap = vi.fn();
    try {
      act(() => root.render(<BattleResultsPoster winner="cpu" turns={8} damageDealt={12} damageTaken={100}
        opponent="Rival" stageName="Colina de Aether" stageNumber={1} finalStage={false} reduceMotion
        challenge={{ title: 'Por conta própria', status: 'Não concluído.', emblem: 'Bússola de Aether', earned: false }}
        onRetry={onRetry} onMap={onMap} onCharacters={onCharacters} />));
      expect(container).toHaveTextContent('Desafio opcional: Por conta própria.');
      expect(container).toHaveTextContent('Recompensa: Bússola de Aether.');
      const retry = Array.from(container.querySelectorAll('button')).find(button => button.textContent === 'Tentar de novo');
      expect(retry).toBeDefined();
      act(() => retry?.click());
      expect(onRetry).toHaveBeenCalledOnce();
      expect(onCharacters).not.toHaveBeenCalled();
      expect(onMap).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
