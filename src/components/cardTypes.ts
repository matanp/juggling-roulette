import { CardType } from '../../lib/cards';

/** How each card type is named and coloured. Written out in full so that Tailwind finds the classes. */
export const TYPE_STYLES: Record<
  CardType,
  { label: string; solid: string; /** For buttons only */ hover: string; outline: string }
> = {
  TRICK: {
    label: 'Trick',
    solid: 'border-blue-800 bg-blue-600 text-white',
    hover: 'hover:bg-blue-700',
    outline: 'border-blue-500',
  },
  STYLE: {
    label: 'Style',
    solid: 'border-green-900 bg-green-700 text-white',
    hover: 'hover:bg-green-800',
    outline: 'border-green-600',
  },
  FINISH: {
    label: 'Finish',
    solid: 'border-amber-700 bg-amber-400 text-black',
    hover: 'hover:bg-amber-500',
    outline: 'border-amber-500',
  },
  WEIRD: {
    label: 'Weird',
    solid: 'border-purple-900 bg-purple-600 text-white',
    hover: 'hover:bg-purple-700',
    outline: 'border-purple-500',
  },
};
