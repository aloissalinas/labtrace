const base = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const I = (paths) => (props) => <svg {...base} {...props}>{paths}</svg>;

export const CheckIcon = I(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const ClockIcon = I(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
export const WarnIcon = I(<><path d="M12 3.5l9.5 16.5h-19z" /><path d="M12 10v4" /><circle cx="12" cy="17" r="0.6" fill="currentColor" /></>);
export const SearchIcon = I(<><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5L21 21" /></>);
export const ChevronRight = I(<path d="M9 5l7 7-7 7" />);
export const ChevronDown = I(<path d="M5 9l7 7 7-7" />);
export const BackIcon = I(<path d="M19 12H5M11 5l-7 7 7 7" />);
export const InfoIcon = I(<><circle cx="12" cy="12" r="9" /><path d="M12 11v6" /><circle cx="12" cy="7.5" r="0.6" fill="currentColor" /></>);
export const HomeIcon = I(<path d="M3 11l9-8 9 8M5.5 9.5V20h13V9.5" />);
export const PlusSquareIcon = I(<><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" /></>);
export const PlusIcon = I(<path d="M12 5v14M5 12h14" />);
export const UserIcon = I(<><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5" /></>);
export const SyncIcon = I(<><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" /><path d="M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" /><path d="M20 20v-4h-4" /></>);
export const ChipIcon = I(<><rect x="5" y="7" width="14" height="10" rx="2" /><path d="M8 7V4M12 7V4M16 7V4M8 17v3M12 17v3M16 17v3" /></>);
export const CalcIcon = I(<><rect x="6" y="3" width="12" height="18" rx="2.5" /><rect x="8.5" y="5.5" width="7" height="4" rx="1" /><path d="M9 13h.01M12 13h.01M15 13h.01M9 16.5h.01M12 16.5h.01M15 16.5h.01" /></>);
export const BookIcon = I(<><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v16H6.5A1.5 1.5 0 0 0 5 20.5z" /><path d="M5 20.5A1.5 1.5 0 0 0 6.5 22H19" /></>);
export const ToolIcon = I(<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2zM14.5 6.5L17 4" />);
export const BoxIcon = I(<><path d="M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5L12 12l8.5-4.5M12 12v9" /></>);
export const LogoutIcon = I(<><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 16l-4-4 4-4M6 12h10" /></>);

export function CategoryIcon({ category, ...p }) {
  const C = { Electronics: ChipIcon, Calculators: CalcIcon, Books: BookIcon, Tools: ToolIcon }[category] || BoxIcon;
  return <C {...p} />;
}
