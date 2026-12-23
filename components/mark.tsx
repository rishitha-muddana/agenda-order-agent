/** A cupcake whose frosting is a loop: the product in one shape. */
export const Mark = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <path d="M8.5 23h23l-3.1 12.2A2.4 2.4 0 0 1 26 37H14a2.4 2.4 0 0 1-2.4-1.8Z" fill="var(--ink)" />
    <path d="M9 21.5a5.6 5.6 0 0 1 1.8-10.9 9.4 9.4 0 0 1 18.3-.2 5.6 5.6 0 0 1 2 11.1Z" fill="var(--berry)" />
    <path d="M25.6 12.6a6.4 6.4 0 1 0 .7 5.1" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    <path d="m27.9 9.9-.7 4.6-4.2-1.8Z" fill="#fff" />
  </svg>
)
export const Tick = ({ ok }: { ok: boolean }) => (
  <svg className={ok ? 'tick' : 'tick no'} width="20" height="20" viewBox="0 0 20 20" role="img" aria-label={ok ? 'Fine' : 'Problem'}>
    <circle cx="10" cy="10" r="10" />
    <path d={ok ? 'm5.8 10.3 2.8 2.8 5.6-6' : 'm6.8 6.8 6.4 6.4m0-6.4-6.4 6.4'} fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
