export const powers = {
  double: { name: 'Double Dare', kind: 'attack', text: 'Double the task and the points.' },
  swap: { name: 'Swap', kind: 'attack', text: 'Choose someone else to perform.' },
  steal: { name: 'Steal', kind: 'attack', text: 'Take a random card from the performer.' },
  block: { name: 'Block', kind: 'defense', text: 'Cancel this box. Nobody scores.' },
  reflect: { name: 'Reflect', kind: 'defense', text: 'Send Swap or Double Dare back.' },
  peek: { name: 'Peek', kind: 'utility', text: 'Read a box in secret before you choose.' },
  reroll: { name: 'Reroll', kind: 'utility', text: 'Spend one point to draw again.' },
  twist: { name: 'Twist', kind: 'both', text: 'Give the dare a new spin.' },
} as const
export type Power = keyof typeof powers
export const powerIds = Object.keys(powers) as Power[]
