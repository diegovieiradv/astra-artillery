import { GUIDED_TRAINING, type GuidedFeedback, type GuidedSkill } from '@/game/data/guidedTraining';
import styles from './GuidedPractice.module.css';

export function GuidedPractice({ skill, title, feedback }: { skill: GuidedSkill; title: string; feedback?: GuidedFeedback }) {
  const lesson = GUIDED_TRAINING[skill];
  return (
    <aside className={styles.card} aria-label="Instrutor da arena">
      <div className={styles.title}>
        <strong>{title}</strong><span>Acertos: {feedback?.hits ?? 0}/{lesson.hits}</span>
      </div>
      <p role="status" data-kind={feedback ? feedback.hit ? 'hit' : 'miss' : 'intro'}>
        {feedback ? <>Tiro {feedback.attempt}: {feedback.message}</> : lesson.instruction}
      </p>
    </aside>
  );
}
