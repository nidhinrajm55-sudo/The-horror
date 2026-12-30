// Pure stealth rule shared by runtime and regression tests.
export function canGrabPlayer(hidden, hideCompromised) {
  return !hidden || hideCompromised;
}
