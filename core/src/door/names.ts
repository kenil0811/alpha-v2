// The name of a person's space on a hosted Alpha, in front of what is carried to it without a session:
// a one-time sign-in link's token, a computer's pairing code (ann.<token>). The door reads the name
// to know whose it is; the space takes it off and proves the rest itself. Neither has a dot of its own.
const NAME = /^[a-z][a-z0-9]{1,19}$/
export const isSpaceName = (s: string): boolean => NAME.test(s)

export const saidFor = (space: string | null | undefined, token: string): string =>
  space ? `${space}.${token}` : token

// The space a token names, or none.
export const spaceIn = (given: string): string | null => {
  const at = given.indexOf('.')
  const name = at > 0 ? given.slice(0, at) : ''
  return isSpaceName(name) ? name : null
}

// What is left for this space to prove; one that names another is left as it is, and proves nothing.
export const ownPart = (space: string | null | undefined, given: string): string =>
  space && given.startsWith(`${space}.`) ? given.slice(space.length + 1) : given

// What the door tells a space of a request it vouches for, never taken from outside.
export const DOOR_KEY = 'x-alpha-door'
export const DOOR_CHALLENGE = 'x-alpha-challenge'
