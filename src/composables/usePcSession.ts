/**
 * Session of the cybercafé computer, shared by every village and kept until
 * the page reloads: the player types the password once per game session.
 */
export const usePcSession = createGlobalState(() => {
  /** Whether the player is logged in on the cybercafé computer. */
  const loggedIn = ref(false)
  return { loggedIn }
})
