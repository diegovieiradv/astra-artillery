import { CAMPAIGN_CHALLENGES } from '@/game/data/campaignChallenges';

export function CampaignEmblems({ completed }: { completed: Record<string, { challengeCompleted?: true }> }) {
  return (
    <section aria-label="Emblemas da campanha">
      <h3>Emblemas da campanha</h3>
      {CAMPAIGN_CHALLENGES.map(challenge => {
        const earned = completed[challenge.arenaId]?.challengeCompleted === true;
        return (
          <figure key={challenge.emblemId} style={{ display: 'inline-grid', maxWidth: 235, verticalAlign: 'top', opacity: earned ? 1 : .72 }}>
            <svg viewBox="0 0 80 83" width="72" height="75" aria-hidden="true">
              <path d="M40 3 72 15 72 58 40 79 8 58 8 15Z" fill={earned ? '#44304c' : '#594e53'} stroke="#d5a66f" strokeWidth="4"/>
              <circle cx="40" cy="39" r="22" fill="#2f243e" stroke="#e9c688" strokeWidth="2"/>
              {challenge.id === 'solo' ? <path d="M40 17 49 34 62 39 49 45 40 61 32 45 18 39 32 33Z" fill="#f3cd7a" stroke="#FFF1CA" strokeWidth="2"/>
                : <path d="M18 50c6 6 26 10 37-3 10-13 1-27-11-24-8 2-11 10-7 16 4 6 13 5 17-1" fill="none" stroke="#87e5d4" strokeWidth="5" strokeLinecap="round"/>}
            </svg>
            <figcaption><strong>{challenge.emblemName}</strong><br /><span>{earned ? 'Conquistado' : 'Não conquistado'}</span><br />{challenge.description}</figcaption>
          </figure>
        );
      })}
    </section>
  );
}
