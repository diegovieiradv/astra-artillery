import styles from './IllustratedLoading.module.css';

interface IllustratedLoadingProps {
  title: string;
  progress: number;
  error?: boolean;
  onRetry?: () => void;
  reduceMotion?: boolean;
}

export function IllustratedLoading({ title, progress, error, onRetry, reduceMotion }: IllustratedLoadingProps) {
  return (
    <section className={styles.overlay} aria-label={title} aria-busy={!error && progress < 100}>
      <div className={styles.panel}>
        <p className="astra-kicker">Astra Artillery</p>
        <h2>{title}</h2>
        {error
          ? <button type="button" className="astra-button" onClick={onRetry}>Tentar novamente</button>
          : (
            <div className={styles.track} role="progressbar" aria-label={title}
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
              <span className={styles.fill} data-reduce-motion={!!reduceMotion} style={{ width: `${progress}%` }} />
              <span className={styles.number}>{progress}%</span>
            </div>
          )}
      </div>
    </section>
  );
}
