/** Pip, the seedling guide. Flat shapes only. */
export function Pip({ size = 64, mood = 'calm', label = 'Pip, the seedling guide' }: { size?: number; mood?: 'calm' | 'cheer' | 'rest'; label?: string }) {
  const h = (size * 72) / 64;
  return (
    <svg width={size} height={h} viewBox="0 0 64 72" role="img" aria-label={label}>
      <path d="M32 26 C32 18 30 12 26 8" stroke="#2E7D4F" stroke-width="3" fill="none" stroke-linecap="round" />
      <path d="M27 10 C18 4 9 8 8 14 C16 18 24 16 27 10 Z" fill="#4FA36B" />
      <path d="M28 12 C34 2 46 2 50 8 C44 16 34 17 28 12 Z" fill="#2E7D4F" />
      <ellipse cx="32" cy="44" rx="20" ry="19" fill="#F2B880" />
      <ellipse cx="32" cy="48" rx="13" ry="10" fill="#F8D3AC" />
      {mood === 'rest' ? (
        <>
          <path d="M22 40 Q25 42 28 40" stroke="#1F3A2C" stroke-width="2" fill="none" stroke-linecap="round" />
          <path d="M36 40 Q39 42 42 40" stroke="#1F3A2C" stroke-width="2" fill="none" stroke-linecap="round" />
        </>
      ) : (
        <>
          <circle cx="25" cy="40" r="2.6" fill="#1F3A2C" />
          <circle cx="39" cy="40" r="2.6" fill="#1F3A2C" />
        </>
      )}
      <path d={mood === 'cheer' ? 'M26 46 Q32 53 38 46' : 'M28 47 Q32 50 36 47'} stroke="#1F3A2C" stroke-width="2" fill="none" stroke-linecap="round" />
      {mood === 'cheer' ? (
        <path d="M12 36 L4 26 M52 36 L60 26" stroke="#1F3A2C" stroke-width="3" stroke-linecap="round" />
      ) : null}
      <path d="M24 62 L22 70 M40 62 L42 70" stroke="#1F3A2C" stroke-width="3" stroke-linecap="round" />
    </svg>
  );
}
