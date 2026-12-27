// Runs first. The resume is plain HTML, so it opens at once; the solar system loads only when someone wants it.
import '../style.css';

/**
 * Phones get the resume and nothing else, so they never download the solar system. This goes by the size of the screen, not
 * the window, so turning a phone changes nothing. The same sizes are in style.css and on the preload in index.html.
 */
const PHONE = '(pointer: coarse) and (max-device-width: 700px), (pointer: coarse) and (max-device-height: 700px)';

const $ = (id: string) => document.getElementById(id)!,
  body = document.body;
let system: Promise<unknown> | null = null,
  back: Element | null = null;

/** Load the solar system, once. If this device can't draw it, the resume stands in. */
function loadSystem() {
  system ||= import('./main').catch((error) => {
    console.error(error);
    $('noSystem').hidden = false;
    $('leaveResume').hidden = true;
    openResume();
  });
  return system;
}
function openResume() {
  back = document.activeElement;
  $('resume').hidden = false;
  body.classList.add('reading');
  $('resume').scrollTop = 0;
  $('resume').focus({ preventScroll: true });
  dispatchEvent(new CustomEvent('reading', { detail: true }));
}
function closeResume() {
  $('resume').hidden = true;
  body.classList.remove('reading');
  dispatchEvent(new CustomEvent('reading', { detail: false }));
  loadSystem();
  (back instanceof HTMLElement && back.isConnected && back !== body ? back : $('openResume')).focus({
    preventScroll: true,
  });
}
for (const b of document.querySelectorAll('[data-resume]')) b.addEventListener('click', openResume);
$('leaveResume').addEventListener('click', closeResume);
$('resume').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Escape' && !$('leaveResume').hidden) closeResume();
});

if (matchMedia(PHONE).matches) {
  $('leaveResume').hidden = true;
  openResume();
} else if (location.hash === '#resume') openResume();
else loadSystem();
