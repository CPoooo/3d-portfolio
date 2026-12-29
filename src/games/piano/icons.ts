/** Small line drawings for the buttons, in a 24 by 24 box. */
const svg = (inside: string) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inside}</svg>`

export const ICONS = {
  play: svg('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
  stop: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>'),
  tunes: svg('<ellipse cx="7.5" cy="17.5" rx="3" ry="2.4" fill="currentColor"/><path d="M10.5 17V5.5l8-1.5v11"/><ellipse cx="15.5" cy="15.5" rx="3" ry="2.4" fill="currentColor"/>'),
  fresh: svg('<circle cx="6.5" cy="7" r="2.6"/><circle cx="6.5" cy="17" r="2.6"/><path d="M8.8 8.6 20 17.5M8.8 15.4 20 6.5"/>'),
  only: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  paper: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  pedal: svg('<path d="M12 4v7"/><path d="M7.5 11h9l1.5 6a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z"/>'),
  left: svg('<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>'),
  right: svg('<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
}
