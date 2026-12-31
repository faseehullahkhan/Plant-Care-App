import React from 'react';

// Peave's icon set: rounded lines with a soft tint of the same colour behind them.
// Every icon takes its colour from the text colour, so it works in light and dark mode.
interface IconProps {
  className?: string;
}

const Icon: React.FC<IconProps & { children: React.ReactNode }> = ({ className, children }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"
    strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

/** The soft tint shape behind an icon. */
const Tint: React.FC<{ d: string }> = ({ d }) => <path d={d} fill="currentColor" fillOpacity={0.18} stroke="none" />;

export const PlusIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const LeafIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M5 19C3.5 10 9 4.5 20 4c.5 10.5-5 16.5-15 15Z" />
    <path d="M5 19C3.5 10 9 4.5 20 4c.5 10.5-5 16.5-15 15Z" />
    <path d="M4 21c2-5.5 5.5-9 10.5-11.5" />
  </Icon>
);

export const WaterDropIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 3c3.2 3.6 6 7 6 10.6a6 6 0 0 1-12 0C6 10 8.8 6.6 12 3Z" />
    <path d="M12 3c3.2 3.6 6 7 6 10.6a6 6 0 0 1-12 0C6 10 8.8 6.6 12 3Z" />
    <path d="M9.2 14.2a3 3 0 0 0 2.3 2.6" />
  </Icon>
);

export const SunIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" />
    <path d="M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" />
    <path d="M12 2.5v1.8M12 19.7v1.8M2.5 12h1.8M19.7 12h1.8M5.3 5.3l1.2 1.2M17.5 17.5l1.2 1.2M18.7 5.3l-1.2 1.2M6.5 17.5l-1.2 1.2" />
  </Icon>
);

export const ThermometerIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 14.2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
    <path d="M9.5 13.4V5.5a2.5 2.5 0 0 1 5 0v7.9a4.5 4.5 0 1 1-5 0Z" />
    <path d="M12 9v8.2M17.5 6h2M17.5 9.5h2" />
  </Icon>
);

export const SparklesIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M11 5c.9 4.3 2.7 6.1 7 7-4.3.9-6.1 2.7-7 7-.9-4.3-2.7-6.1-7-7 4.3-.9 6.1-2.7 7-7Z" />
    <path d="M11 5c.9 4.3 2.7 6.1 7 7-4.3.9-6.1 2.7-7 7-.9-4.3-2.7-6.1-7-7 4.3-.9 6.1-2.7 7-7Z" />
    <path d="M19 3v4M17 5h4M19.5 17.5v3M18 19h3" />
  </Icon>
);

export const XIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Icon>
);

export const WarningIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M10.3 4.5 3 17.3A2 2 0 0 0 4.7 20.3h14.6a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z" />
    <path d="M10.3 4.5 3 17.3A2 2 0 0 0 4.7 20.3h14.6a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9.5v4M12 16.8h.01" />
  </Icon>
);

export const TrashIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M6 7h12l-.9 12a2 2 0 0 1-2 1.9H8.9a2 2 0 0 1-2-1.9L6 7Z" />
    <path d="M6 7l.9 12a2 2 0 0 0 2 1.9h6.2a2 2 0 0 0 2-1.9L18 7M4 7h16M9 7V5a1.8 1.8 0 0 1 1.8-1.8h2.4A1.8 1.8 0 0 1 15 5v2M10 11v5.5M14 11v5.5" />
  </Icon>
);

export const HomeIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M6 12.5h12l-1.3 7.2a1.6 1.6 0 0 1-1.6 1.3H8.9a1.6 1.6 0 0 1-1.6-1.3L6 12.5Z" />
    <path d="M6 12.5h12l-1.3 7.2a1.6 1.6 0 0 1-1.6 1.3H8.9a1.6 1.6 0 0 1-1.6-1.3L6 12.5Z" />
    <path d="M12 12.5V8" />
    <path d="M12 8.5C12 5.5 9.8 3.5 6.5 3.5c0 3.2 2.2 5 5.5 5ZM12 10c0-2.5 1.9-4.2 5-4.2 0 2.7-2 4.2-5 4.2Z" />
  </Icon>
);

export const CompassIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
    <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
    <path d="M15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5 5.5-2.1Z" />
  </Icon>
);

export const StoreIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M4 4.5h16l1 5a2.8 2.8 0 0 1-5.5 0 3 3 0 0 1-7 0A2.8 2.8 0 0 1 3 9.5l1-5Z" />
    <path d="M4 4.5h16l1 5a2.8 2.8 0 0 1-6 .3 3 3 0 0 1-6 0 2.8 2.8 0 0 1-6-.3l1-5Z" />
    <path d="M5 13v5.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V13M12 20.5v-4M12 16.5c0-1.8 1.2-2.8 3-2.8 0 1.8-1.2 2.8-3 2.8ZM12 17.5c0-1.5-1-2.3-2.6-2.3 0 1.5 1 2.3 2.6 2.3Z" />
  </Icon>
);

export const SearchIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z" />
    <path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.3 15.3 20 20" />
  </Icon>
);

export const CalendarIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M4 10h16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3Z" />
    <path d="M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" />
  </Icon>
);

export const ClockIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
    <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
    <path d="M12 7.5V12l3 2" />
  </Icon>
);

export const PencilIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M4 20l1-4.5L15.5 5l3.5 3.5L8.5 19 4 20Z" />
    <path d="M4 20l1-4.5L15.5 5a2.5 2.5 0 0 1 3.5 3.5L8.5 19 4 20ZM13.5 7l3.5 3.5" />
  </Icon>
);

export const DocumentTextIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M6 3.5h8l4.5 4.5v10.5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 .5-2Z" />
    <path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8L14 3.5ZM14 3.5V8h4.5M9 12.5h6M9 16h4" />
  </Icon>
);

export const SortIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M4 6h11M4 11h8M4 16h5M17 10v9M14 16.2l3 3 3-3" />
  </Icon>
);

export const MoonIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5ZM17 4v3M15.5 5.5h3" />
  </Icon>
);

export const UserIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
    <path d="M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20.5c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5" />
  </Icon>
);

export const LogoutIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M13 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6V4Z" />
    <path d="M13 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6M10 12h11M17.5 8.5 21 12l-3.5 3.5" />
  </Icon>
);

export const SettingsIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M9 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM15 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />
    <path d="M9 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM15 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM4 7h3M11 7h9M4 17h9M17 17h3" />
  </Icon>
);

export const CameraIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
    <path d="M5 7.5h2.2L8.8 5h6.4l1.6 2.5H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9.5a2 2 0 0 1 2-2ZM12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
  </Icon>
);

export const CheckIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const ClipboardCopyIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z" />
    <path d="M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </Icon>
);

export const ChartBarIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M10 5h4v15h-4V5Z" />
    <path d="M4 20h16M5.5 20v-7h3v7M10.5 20V5h3v15M15.5 20v-10h3v10" />
  </Icon>
);

export const HeartbeatIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 20C6 15.8 3.5 12.5 3.5 9A4.6 4.6 0 0 1 12 6.5 4.6 4.6 0 0 1 20.5 9c0 3.5-2.5 6.8-8.5 11Z" />
    <path d="M12 20C6 15.8 3.5 12.5 3.5 9A4.6 4.6 0 0 1 12 6.5 4.6 4.6 0 0 1 20.5 9c0 3.5-2.5 6.8-8.5 11ZM6.5 12H9l1.5-2.5L13 14l1.3-2h3.2" />
  </Icon>
);

export const ShareIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M6 11h12v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-8Z" />
    <path d="M8 11H6v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8h-2M12 15V3M8.5 6.5 12 3l3.5 3.5" />
  </Icon>
);

export const DownloadIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M4 16h16v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2Z" />
    <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M12 4v11M8 11.5l4 3.5 4-3.5" />
  </Icon>
);

export const ChartPieIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M14 3.3A8.5 8.5 0 0 1 20.7 10H14V3.3Z" />
    <path d="M10.5 4.5A8.3 8.3 0 1 0 19.5 13.5h-9v-9ZM14 3.3A8.5 8.5 0 0 1 20.7 10H14V3.3Z" />
  </Icon>
);

export const RulerIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M8 3h8v18H8V3Z" />
    <path d="M9 3h6a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM8 7h3M8 11h4.5M8 15h3" />
  </Icon>
);

export const RefreshIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4.5V9h4.5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 19.5V15h-4.5" />
  </Icon>
);

export const TrendingUpIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M4 20V15l5-4 4 3 7-8v14H4Z" />
    <path d="M4 16l5-5 4 3.5L20 7M15.5 7H20v4.5" />
  </Icon>
);

export const MenuIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M5 7h14M5 12h14M5 17h9" />
  </Icon>
);

export const BellIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" />
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16ZM10 20.8a2.3 2.3 0 0 0 4 0M12 5V3" />
  </Icon>
);

export const PhoneIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
    <path d="M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM11 18h2" />
  </Icon>
);

export const UndoIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M8.5 5 4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11h-3" />
  </Icon>
);

export const ChevronIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M6 9.5l6 6 6-6" />
  </Icon>
);

export const PotIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M6 12.5h12l-1.3 7.2a1.6 1.6 0 0 1-1.6 1.3H8.9a1.6 1.6 0 0 1-1.6-1.3L6 12.5Z" />
    <path d="M6 12.5h12l-1.3 7.2a1.6 1.6 0 0 1-1.6 1.3H8.9a1.6 1.6 0 0 1-1.6-1.3L6 12.5Z" />
    <path d="M5 9.5h14v3H5zM12 9.5V3M9 5.8 12 3l3 2.8" />
  </Icon>
);

export const TurnIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M8.5 14h7l-.8 5.5h-5.4L8.5 14Z" />
    <path d="M8.5 14h7l-.8 5.5a1 1 0 0 1-1 .9h-3.4a1 1 0 0 1-1-.9L8.5 14ZM12 14v-3.5M4.5 11c0-3.3 3.4-6 7.5-6 3.2 0 5.9 1.6 7 4M19.8 5.2V9.3h-4.1" />
  </Icon>
);

export const WalletIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M4 8h14.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H6a2 2 0 0 1-2-2V8Z" />
    <path d="M17 8V5.5A1.5 1.5 0 0 0 15.5 4H6a2 2 0 0 0 0 4h12.5A1.5 1.5 0 0 1 20 9.5v9a1.5 1.5 0 0 1-1.5 1.5H6a2 2 0 0 1-2-2V6M20 12.5h-4a1.75 1.75 0 0 0 0 3.5h4" />
  </Icon>
);

export const MusicIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M7 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM17 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
    <path d="M7 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM17 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10 18V6.5L20 4v12M10 10.5 20 8" />
  </Icon>
);

export const MusicOffIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M7 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10 18v-8M10 6.5 20 4v10M4 4l16 16M14.2 14.9a3 3 0 0 0 4 3.8" />
  </Icon>
);

// Where a plant lives
export const WindowIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M5 3.5h14V17H5V3.5Z" />
    <path d="M5 17V4.5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1V17M12 3.5V11M5 9.5h4M15 9.5h4M3 17h18M9.5 17l.7 3.5h3.600l.7-3.5M12 17v-3.5M12 14c0-1.7-1.200-2.7-3-2.7 0 1.7 1.200 2.7 3 2.7ZM12 14c0-1.7 1.200-2.7 3-2.7 0 1.7-1.200 2.7-3 2.7Z" />
  </Icon>
);

export const ShadeIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M5 3.5h14l2 5H3l2-5Z" />
    <path d="M5 3.5h14l2 5H3l2-5ZM9.5 3.5l-1 5M14.5 3.5l1 5M3 14.5h18M3 20.5h18M5.5 14.5v6M10 14.5v6M14 14.5v6M18.5 14.5v6" />
  </Icon>
);

export const SunnyBalconyIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M12 4.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
    <path d="M12 4.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 1.5v.5M6 7.5h.5M17.5 7.5h.5M7.800 3.300l.4.4M16.200 3.300l-.4.4M3 14.5h18M3 20.5h18M5.5 14.5v6M10 14.5v6M14 14.5v6M18.5 14.5v6" />
  </Icon>
);

export const RooftopIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <Tint d="M4 13h12v8H4v-8Z" />
    <path d="M2.5 13h15M4 13v8h12v-8M8 21v-4h4v4M18 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM13.5 5.5H13M18 10.5V11M14.800 8.7l-.4.4M7 13v-3M7 10c0-1.5-1-2.400-2.600-2.400C4.400 9.100 5.400 10 7 10ZM7 10c0-1.5 1-2.400 2.600-2.400C9.600 9.100 8.600 10 7 10Z" />
  </Icon>
);

/** Used on the light/dark switch. */
export const ThemeSunIcon = SunIcon;

export const LoaderIcon: React.FC<IconProps> = ({ className }) => (
  <Icon className={className}>
    <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z" strokeOpacity={0.25} />
    <path d="M20.5 12A8.5 8.5 0 0 0 12 3.5" />
  </Icon>
);
