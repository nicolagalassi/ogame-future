/**
 * One part of the page mounted on its own: an error in it is logged and the parts after it still mount.
 * A game page Future does not expect (another universe, an update of the game) then costs one feature,
 * not every feature mounted after it.
 */
export function safely(name: string, mount: () => void): void {
  try {
    mount();
  } catch (error) {
    console.warn('[Future]', name, error);
  }
}
