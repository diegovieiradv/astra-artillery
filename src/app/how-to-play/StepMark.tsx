export function StepMark({ id }: { id: string }) {
  const shapes: Record<string, React.ReactNode> = {
    objective: <><circle cx="24" cy="25" r="14"/><circle cx="24" cy="25" r="7" fill="#b75d51"/><path d="m24 25 17-17m-1 7 1-7-7 1" fill="none" stroke="#fceab0"/></>,
    movement: <path d="M21 9h15l-3 15 8 7-3 7H9l-2-8 11-7Z"/>,
    aim: <><path d="m12 35 6-13 23-10 2 5-20 14-4 8z"/><path d="M10 26q7-20 28-15" stroke="#ffe4ae" strokeDasharray="3 4" fill="none"/></>,
    power: <path d="m28 7-13 17 8 3-4 15 16-19-9-3z"/>,
    wind: <path d="M8 19h24c8 0 9-10 1-10m-23 16h26c8 0 8 10 0 10M8 31h15" stroke="#ffdf9b" fill="none"/>,
    special: <path d="m24 7 6 11 13 2-9 9 2 12-12-6-12 6 2-12-9-9 13-2z"/>,
    projectiles: <><circle cx="22" cy="29" r="12"/><path d="m27 18 5-7 7 3m-6-6 2-4m6 6 4-2" stroke="#ffdf9b" fill="none"/></>,
    tactical: <path d="M18 8h13l-3 11 10 13q4 8-9 8H18q-13 0-8-8l10-13Z"/>,
    terrain: <path d="m6 37 14-22 6 8 8-12 11 26z"/>,
    campaign: <path d="M9 11l11 4 10-4 10 4v24l-10-4-10 4-11-4Zm11 4v24m10-28v24"/>,
  };
  return <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><g fill="#edb66c" stroke="#322536" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">{shapes[id]}</g></svg>;
}
