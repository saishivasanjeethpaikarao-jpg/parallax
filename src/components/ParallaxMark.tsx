/** The mark: the sprout from the eight characters, drawn from the same paths, with the ball in cream so it reads as a
 * face on the cream page and on ink alike. Nothing here is a new drawing: it is the approved geometry with the ball
 * filled in the page colour instead of the accent. */
export function ParallaxMark({ size = 56, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Parallax" className={className}
      style={{ width: size, height: size }} data-parallax-mark="">
      <path d="M18 53 C16 36 28 24 48 25 C69 22 85 36 84 55 C87 74 71 84 51 85 C30 87 15 73 18 53Z" fill="#F2EEE4" transform="translate(0.8 -0.4)" />
      <path d="M49 27 C48 18 35 12 27 7 C25 19 34 27 49 30 C53 18 63 9 74 7 C75 21 64 29 49 30" fill="#0E6E74" stroke="#151A1F" strokeWidth="5.5" strokeLinejoin="round" />
      <path d="M18 53 C16 36 28 24 48 25 C69 22 85 36 84 55 C87 74 71 84 51 85 C30 87 15 73 18 53Z" fill="none" stroke="#151A1F" strokeWidth="6.5" strokeLinejoin="round" />
      <path d="M28 73 Q48 89 72 77" fill="none" stroke="#151A1F" strokeWidth="7.5" strokeLinecap="round" />
      <circle cx="37" cy="49" r="3.5" fill="#151A1F" />
      <circle cx="64" cy="49" r="3.5" fill="#151A1F" />
      <path d="M44 61 Q50 66 56 61" fill="none" stroke="#151A1F" strokeWidth="3.8" strokeLinecap="round" />
    </svg>
  );
}
