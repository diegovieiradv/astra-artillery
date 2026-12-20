'use client';

import dynamic from 'next/dynamic';
import { IllustratedLoading } from '@/components/loading/IllustratedLoading';

const GameClient = dynamic(() => import('./GameClient'), {
  ssr: false,
  loading: () => <IllustratedLoading title="Preparando a arena" progress={0} />,
});

export default function GamePage() {
  return <GameClient />;
}
