import React from 'react';
import { Icon as IconifyIcon } from '@iconify/react';

const makeSolar = (iconName) => {
    const SolarIcon = ({ size = 18, className = '', ...props }) => (
        <IconifyIcon icon={iconName} width={size} height={size} className={className} {...props} />
    );
    SolarIcon.displayName = `Solar(${iconName})`;
    return SolarIcon;
};

// Navigation & Arrows
export const ArrowLeft = makeSolar('solar:arrow-left-bold-duotone');
export const ArrowRight = makeSolar('solar:arrow-right-bold-duotone');
export const ChevronDown = makeSolar('solar:alt-arrow-down-bold-duotone');
export const ChevronLeft = makeSolar('solar:alt-arrow-left-bold-duotone');
export const ChevronRight = makeSolar('solar:alt-arrow-right-bold-duotone');
export const Menu = makeSolar('solar:hamburger-menu-bold-duotone');
export const LogIn = makeSolar('solar:login-2-bold-duotone');
export const LogOut = makeSolar('solar:logout-2-bold-duotone');

// Actions & Controls
export const Search = makeSolar('solar:magnifer-bold-duotone');
export const Plus = makeSolar('solar:add-circle-bold-duotone');
export const Minus = makeSolar('solar:minus-circle-bold-duotone');
export const X = makeSolar('solar:close-circle-bold-duotone');
export const Check = makeSolar('solar:check-circle-bold-duotone');
export const CheckCircle2 = makeSolar('solar:check-circle-bold-duotone');
export const CheckSquare = makeSolar('solar:check-square-bold-duotone');
export const Edit2 = makeSolar('solar:pen-new-square-bold-duotone');
export const Edit3 = makeSolar('solar:pen-new-square-bold-duotone');
export const Trash2 = makeSolar('solar:trash-bin-trash-bold-duotone');
export const Save = makeSolar('solar:diskette-bold-duotone');
export const RefreshCw = makeSolar('solar:refresh-circle-bold-duotone');
export const Filter = makeSolar('solar:filter-bold-duotone');
export const SlidersHorizontal = makeSolar('solar:tuning-2-bold-duotone');
export const PauseCircle = makeSolar('solar:pause-circle-bold-duotone');
export const Delete = makeSolar('solar:backspace-bold-duotone');
export const Upload = makeSolar('solar:upload-bold-duotone');
export const FileDown = makeSolar('solar:download-minimalistic-bold-duotone');
export const Eye = makeSolar('solar:eye-bold-duotone');
export const EyeOff = makeSolar('solar:eye-closed-bold-duotone');

// Commerce, POS & Inventory
export const ShoppingCart = makeSolar('solar:cart-large-4-bold-duotone');
export const Store = makeSolar('solar:shop-2-bold-duotone');
export const Package = makeSolar('solar:box-bold-duotone');
export const Truck = makeSolar('solar:delivery-bold-duotone');
export const Tag = makeSolar('solar:tag-bold-duotone');
export const Tags = makeSolar('solar:tag-price-bold-duotone');
export const Gift = makeSolar('solar:gift-bold-duotone');
export const Barcode = makeSolar('solar:scanner-bold-duotone');
export const Scan = makeSolar('solar:scanner-bold-duotone');
export const QrCode = makeSolar('solar:qr-code-bold-duotone');
export const Camera = makeSolar('solar:camera-bold-duotone');
export const Printer = makeSolar('solar:printer-bold-duotone');
export const ClipboardList = makeSolar('solar:clipboard-list-bold-duotone');
export const ListChecks = makeSolar('solar:checklist-minimalistic-bold-duotone');
export const Layers = makeSolar('solar:layers-bold-duotone');
export const Database = makeSolar('solar:database-bold-duotone');

// Finance & Analytics
export const Wallet = makeSolar('solar:wallet-money-bold-duotone');
export const DollarSign = makeSolar('solar:dollar-minimalistic-bold-duotone');
export const CreditCard = makeSolar('solar:card-2-bold-duotone');
export const TrendingUp = makeSolar('solar:graph-up-bold-duotone');
export const TrendingDown = makeSolar('solar:graph-down-bold-duotone');
export const BarChart3 = makeSolar('solar:chart-2-bold-duotone');
export const BookOpen = makeSolar('solar:notebook-bold-duotone');
export const FileText = makeSolar('solar:document-text-bold-duotone');
export const History = makeSolar('solar:history-bold-duotone');
export const Clock = makeSolar('solar:clock-circle-bold-duotone');
export const Calendar = makeSolar('solar:calendar-bold-duotone');

// People & Contact
export const User = makeSolar('solar:user-circle-bold-duotone');
export const Users = makeSolar('solar:users-group-rounded-bold-duotone');
export const Phone = makeSolar('solar:phone-calling-rounded-bold-duotone');
export const MapPin = makeSolar('solar:map-point-bold-duotone');

// System, Security & Theme
export const Sun = makeSolar('solar:sun-2-bold-duotone');
export const Moon = makeSolar('solar:moon-stars-bold-duotone');
export const Palette = makeSolar('solar:palette-bold-duotone');
export const Sparkles = makeSolar('solar:stars-minimalistic-bold-duotone');
export const Zap = makeSolar('solar:bolt-circle-bold-duotone');
export const Bell = makeSolar('solar:bell-bing-bold-duotone');
export const AlertCircle = makeSolar('solar:danger-circle-bold-duotone');
export const AlertTriangle = makeSolar('solar:danger-triangle-bold-duotone');
export const Lock = makeSolar('solar:lock-password-bold-duotone');
export const KeyRound = makeSolar('solar:key-minimalistic-bold-duotone');
export const Shield = makeSolar('solar:shield-bold-duotone');
export const ShieldCheck = makeSolar('solar:shield-check-bold-duotone');
export const Wifi = makeSolar('solar:wi-fi-router-bold-duotone');
export const WifiOff = makeSolar('solar:wi-fi-router-minimalistic-bold-duotone');
export const Monitor = makeSolar('solar:monitor-bold-duotone');
export const Globe = makeSolar('solar:global-bold-duotone');
export const Github = makeSolar('solar:code-circle-bold-duotone');
export const Keyboard = makeSolar('solar:keyboard-bold-duotone');
export const Grid3X3 = makeSolar('solar:widget-2-bold-duotone');

