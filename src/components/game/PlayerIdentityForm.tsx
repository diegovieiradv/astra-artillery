'use client';

import { useId, useState, type FormEvent } from 'react';
import { ProfileEmblem } from './ProfileEmblem';
import { PROFILE_EMBLEMS, type ProfileEmblemId } from '@/game/online/emblems';
import { isPlayerName, normalizePlayerName, PLAYER_NAME_ERROR, type PlayerIdentity } from '@/game/online/playerIdentity';
import styles from './PlayerIdentityForm.module.css';

export function PlayerIdentityForm({ initial, onSave, onCancel, busy, error }: {
  initial?: PlayerIdentity;
  onSave: (identity: PlayerIdentity) => void;
  onCancel?: () => void;
  busy?: boolean;
  error?: string;
}) {
  const id = useId();
  const [name, setName] = useState(initial?.name ?? '');
  const [emblem, setEmblem] = useState<ProfileEmblemId | undefined>(initial?.emblem);
  const [validation, setValidation] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !emblem) return;
    if (!isPlayerName(name)) { setValidation(PLAYER_NAME_ERROR); return; }
    onSave({ name: normalizePlayerName(name), emblem });
  }

  return <form className={styles.card} onSubmit={submit} aria-labelledby={id + '-title'}>
    <h2 id={id + '-title'}>{onCancel ? 'Editar perfil' : 'Seu perfil de jogador'}</h2>
    <label className={styles.name} htmlFor={id + '-name'}>Nome de jogador
      <input id={id + '-name'} autoComplete="nickname" minLength={2} maxLength={22} required value={name}
        onChange={(event) => { setName(event.target.value); setValidation(''); }} />
    </label>
    <fieldset className={styles.emblems}>
      <legend>Emblema do perfil</legend>
      {PROFILE_EMBLEMS.map((item) => <label key={item.id} title={item.name}>
        <input type="radio" name={id + '-emblem'} value={item.id} checked={emblem === item.id}
          onChange={() => setEmblem(item.id)} />
        <ProfileEmblem id={item.id} size={42} /><span>{item.name}</span>
      </label>)}
    </fieldset>
    {(error || validation) && <p className={styles.error} role="alert">{error || validation}</p>}
    <div className={styles.actions}>
      <button disabled={busy || !emblem || name.trim().length < 2} type="submit">Salvar perfil</button>
      {onCancel && <button disabled={busy} type="button" onClick={onCancel}>Cancelar</button>}
    </div>
  </form>;
}
