export const avatars = [
  'tiger',
  'frog',
  'bunny',
  'panda',
  'duck',
  'fox',
  'bear',
  'cat',
  'owl',
  'monkey',
] as const
export type Avatar = (typeof avatars)[number]
