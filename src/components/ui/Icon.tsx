import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
// Imported one by one: the package's main entry would put all of its icons in the app.
import ArrowDown from 'lucide-react-native/icons/arrow-down';
import ArrowDownUp from 'lucide-react-native/icons/arrow-down-up';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import Bell from 'lucide-react-native/icons/bell';
import BellRing from 'lucide-react-native/icons/bell-ring';
import Bookmark from 'lucide-react-native/icons/bookmark';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import CircleHelp from 'lucide-react-native/icons/circle-help';
import CircleMinus from 'lucide-react-native/icons/circle-minus';
import CirclePlus from 'lucide-react-native/icons/circle-plus';
import Clock from 'lucide-react-native/icons/clock';
import Compass from 'lucide-react-native/icons/compass';
import Crosshair from 'lucide-react-native/icons/crosshair';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import FileText from 'lucide-react-native/icons/file-text';
import Heart from 'lucide-react-native/icons/heart';
import History from 'lucide-react-native/icons/history';
import ImageIcon from 'lucide-react-native/icons/image';
import Inbox from 'lucide-react-native/icons/inbox';
import Info from 'lucide-react-native/icons/info';
import ListChecks from 'lucide-react-native/icons/list-checks';
import ListPlus from 'lucide-react-native/icons/list-plus';
import LocateFixed from 'lucide-react-native/icons/locate-fixed';
import Lock from 'lucide-react-native/icons/lock';
import LogOut from 'lucide-react-native/icons/log-out';
import Mail from 'lucide-react-native/icons/mail';
import MapIcon from 'lucide-react-native/icons/map';
import MapPin from 'lucide-react-native/icons/map-pin';
import Menu from 'lucide-react-native/icons/menu';
import MessageSquare from 'lucide-react-native/icons/message-square';
import Minus from 'lucide-react-native/icons/minus';
import Moon from 'lucide-react-native/icons/moon';
import Navigation from 'lucide-react-native/icons/navigation';
import Newspaper from 'lucide-react-native/icons/newspaper';
import Pencil from 'lucide-react-native/icons/pencil';
import Plus from 'lucide-react-native/icons/plus';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import Search from 'lucide-react-native/icons/search';
import Settings2 from 'lucide-react-native/icons/settings-2';
import Share from 'lucide-react-native/icons/share';
import Shield from 'lucide-react-native/icons/shield';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import Store from 'lucide-react-native/icons/store';
import Sun from 'lucide-react-native/icons/sun';
import Tag from 'lucide-react-native/icons/tag';
import Trash2 from 'lucide-react-native/icons/trash-2';
import UserRound from 'lucide-react-native/icons/user-round';
import UserRoundPlus from 'lucide-react-native/icons/user-round-plus';
import WifiOff from 'lucide-react-native/icons/wifi-off';
import X from 'lucide-react-native/icons/x';
import { iconSizes, iconStroke, useTheme } from '../../theme';

const ICONS = {
  'arrow-down': ArrowDown,
  'arrow-down-up': ArrowDownUp,
  'arrow-right': ArrowRight,
  'arrow-up': ArrowUp,
  'arrow-up-right': ArrowUpRight,
  bell: Bell,
  'bell-ring': BellRing,
  bookmark: Bookmark,
  'calendar-days': CalendarDays,
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  'circle-alert': CircleAlert,
  'circle-check': CircleCheck,
  'circle-help': CircleHelp,
  'circle-minus': CircleMinus,
  'circle-plus': CirclePlus,
  clock: Clock,
  compass: Compass,
  crosshair: Crosshair,
  ellipsis: Ellipsis,
  'external-link': ExternalLink,
  eye: Eye,
  'eye-off': EyeOff,
  'file-text': FileText,
  heart: Heart,
  history: History,
  image: ImageIcon,
  inbox: Inbox,
  info: Info,
  'list-checks': ListChecks,
  'list-plus': ListPlus,
  'locate-fixed': LocateFixed,
  lock: Lock,
  'log-out': LogOut,
  mail: Mail,
  map: MapIcon,
  'map-pin': MapPin,
  menu: Menu,
  'message-square': MessageSquare,
  minus: Minus,
  moon: Moon,
  navigation: Navigation,
  newspaper: Newspaper,
  pencil: Pencil,
  plus: Plus,
  'rotate-cw': RotateCw,
  search: Search,
  'settings-2': Settings2,
  share: Share,
  shield: Shield,
  'shield-check': ShieldCheck,
  'shopping-basket': ShoppingBasket,
  store: Store,
  sun: Sun,
  tag: Tag,
  'trash-2': Trash2,
  'user-round': UserRound,
  'user-round-plus': UserRoundPlus,
  'wifi-off': WifiOff,
  x: X,
} as const;

export type IconName = keyof typeof ICONS;

interface IconProps {
  name: IconName;
  size?: number;
  /** Defaults to the theme's dark ink. */
  color?: string;
  /** Fills the shape with its own colour, for the "on" state of an icon such as the heart. */
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * The app's only icon set: Lucide, the one the Figma file is drawn with. To use a new icon, add it
 * to the list above. Icons are decoration, so the button around one carries the accessibility label.
 */
export const Icon: React.FC<IconProps> = ({ name, size = iconSizes.standard, color, filled = false, style }) => {
  const { colors } = useTheme();
  const Glyph = ICONS[name];
  const ink = color ?? colors.primaryDark;
  return (
    <Glyph
      size={size}
      color={ink}
      fill={filled ? ink : 'none'}
      strokeWidth={size < iconSizes.small ? SMALL_STROKE : iconStroke}
      absoluteStrokeWidth
      style={style}
    />
  );
};

/** Below 16pt the usual line closes up the gaps inside an icon. */
const SMALL_STROKE = 1.5;
