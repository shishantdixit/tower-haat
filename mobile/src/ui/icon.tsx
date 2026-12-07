import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { colors } from './theme';

// Food icons Feather does not have come from Material Community Icons.
const FOOD = [
  'chef-hat',
  'leaf',
  'moped',
  'cash',
  'qrcode',
  'silverware-fork-knife',
  'storefront-outline',
  'fire',
  'bowl-mix-outline',
  'whatsapp',
] as const;

type FoodIcon = (typeof FOOD)[number];
export type IconName = ComponentProps<typeof Feather>['name'] | FoodIcon;

/** Line icons: Feather for everything general, a few food icons alongside. */
export function Icon({
  name,
  size = 20,
  color = colors.text,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  if ((FOOD as readonly string[]).includes(name)) {
    return <MaterialCommunityIcons name={name as FoodIcon} size={size} color={color} />;
  }
  return <Feather name={name as ComponentProps<typeof Feather>['name']} size={size} color={color} />;
}
