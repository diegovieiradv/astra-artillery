'use client';

import Link from 'next/link';
import { useI18n } from '@/hooks/useI18n';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-[#412940] p-4 text-[var(--astra-ink)]">
      <div className="w-[min(100%,35rem)] rounded-[23px] border-[3px] border-[var(--astra-ink)] bg-[var(--astra-paper)] p-6 text-center shadow-[0_6px_0_var(--astra-rust)]">
        <div className="mb-2 text-6xl font-black text-[#894839]" aria-hidden="true">404</div>
        <h1 className="mb-3 text-2xl font-black">{t('notFound.title')}</h1>
        <p className="mx-auto mb-5 max-w-md text-[#61434a]">
          {t('notFound.description')}
        </p>

        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="astra-button"
          >
            {t('notFound.backToHome')}
          </Link>
          <Link
            href="/characters"
            className="astra-button astra-button-light"
          >
            {t('notFound.play')}
          </Link>
        </div>
      </div>
    </div>
  );
}
