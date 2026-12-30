import type { ModuleKey } from '../types/sst';

export type MenuLogoKey = ModuleKey | 'sheets';

interface ModuleLogoProps {
  module: MenuLogoKey;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-7 h-7',
  md: 'w-11 h-11',
  lg: 'w-12 h-12',
};

export const BRAND_LOGO_PATH =
  '/assets/aistudio/WhatsApp_Image_2024-10-03_at_10.08.55_4ffabdb5.jpeg';

export function ModuleLogo({ module, size = 'md', className = '' }: ModuleLogoProps) {
  const dim = SIZE_CLASSES[size];
  const baseClass = `${dim} shrink-0 ${className}`.trim();

  switch (module) {
    case 'overview':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#0D2630"
            stroke="#14B8A6"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <rect x="11" y="11" width="11" height="11" rx="2.5" fill="#2DD4BF" />
          <rect x="26" y="11" width="11" height="7" rx="2" fill="#0F766E" stroke="#5EEAD4" strokeWidth="1.5" />
          <rect x="11" y="26" width="11" height="11" rx="2.5" fill="#115E59" stroke="#2DD4BF" strokeWidth="1.5" />
          <rect x="26" y="22" width="11" height="15" rx="2.5" fill="#14B8A6" fillOpacity="0.25" stroke="#2DD4BF" strokeWidth="1.5" />
          <path d="M29 31.5L31.5 29L34 30.5" stroke="#99F6E4" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'diretoria':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#171936"
            stroke="#818CF8"
            strokeOpacity="0.52"
            strokeWidth="1.5"
          />
          <rect x="11" y="25" width="5.5" height="11" rx="1.5" fill="#6366F1" fillOpacity="0.65" stroke="#A5B4FC" strokeWidth="1.2" />
          <rect x="21.25" y="19" width="5.5" height="17" rx="1.5" fill="#818CF8" fillOpacity="0.8" stroke="#C7D2FE" strokeWidth="1.2" />
          <rect x="31.5" y="13" width="5.5" height="23" rx="1.5" fill="#2DD4BF" fillOpacity="0.85" stroke="#99F6E4" strokeWidth="1.2" />
          <path
            d="M12 18L20 14L27 16L36 10.5"
            stroke="#E0E7FF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="36" cy="10.5" r="2" fill="#5EEAD4" />
        </svg>
      );

    case 'manutencao':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#2B1B0E"
            stroke="#F97316"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <circle
            cx="24"
            cy="24"
            r="12"
            fill="#F97316"
            fillOpacity="0.14"
            stroke="#FB923C"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <path
            d="M31.8 16.2C29.4 13.8 25.7 13.6 23.1 15.6L26.2 18.7L24.7 21.8L21.6 23.3L18.5 20.2C16.5 22.8 16.7 26.5 19.1 28.9C20.5 30.3 22.4 31 24.3 30.9L29.6 36.2C30.6 37.2 32.2 37.2 33.2 36.2L36.2 33.2C37.2 32.2 37.2 30.6 36.2 29.6L30.9 24.3C31 22.4 30.3 20.5 28.9 19.1"
            fill="#FB923C"
            fillOpacity="0.22"
            stroke="#FDBA74"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 33L21.5 26.5"
            stroke="#F97316"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="31.5" cy="31.5" r="1.75" fill="#FED7AA" />
        </svg>
      );

    case 'treinamentos':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#0C2238"
            stroke="#38BDF8"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <path
            d="M24 12L37 18.5L24 25L11 18.5L24 12Z"
            fill="#38BDF8"
            fillOpacity="0.28"
            stroke="#7DD3FC"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M16 21.5V29.5C16 31.8 19.6 34 24 34C28.4 34 32 31.8 32 29.5V21.5"
            fill="#0284C7"
            fillOpacity="0.25"
            stroke="#38BDF8"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M36 19.5V28.5"
            stroke="#7DD3FC"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="36" cy="30.5" r="2" fill="#38BDF8" />
          <path
            d="M21 28.5L23.2 30.7L27.5 26.4"
            stroke="#BAE6FD"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'cipa':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#092920"
            stroke="#10B981"
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
          <circle
            cx="24"
            cy="24"
            r="13.5"
            fill="#10B981"
            fillOpacity="0.16"
            stroke="#34D399"
            strokeWidth="1.75"
          />
          {/* Authentic Brazilian CIPA Green Cross Emblem */}
          <path
            d="M21 15H27V21H33V27H27V33H21V27H15V21H21V15Z"
            fill="#34D399"
            stroke="#A7F3D0"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'acidentes':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#2D1019"
            stroke="#F43F5E"
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
          <path
            d="M24 11.5L37.5 34.5H10.5L24 11.5Z"
            fill="#F43F5E"
            fillOpacity="0.22"
            stroke="#FB7185"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M24 20V26.5"
            stroke="#FECDD3"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="24" cy="30.5" r="1.5" fill="#FECDD3" />
        </svg>
      );

    case 'epi':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#28210B"
            stroke="#EAB308"
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
          {/* Safety Hard Hat Emblem */}
          <path
            d="M13 28.5C13 21.6 17.9 16 24 16C30.1 16 35 21.6 35 28.5H13Z"
            fill="#EAB308"
            fillOpacity="0.26"
            stroke="#FACC15"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M21.5 16V13.5C21.5 12.7 22.2 12 23 12H25C25.8 12 26.5 12.7 26.5 13.5V16"
            fill="#FACC15"
            stroke="#FEF08A"
            strokeWidth="1.4"
          />
          <path
            d="M24 16V28.5"
            stroke="#FDE047"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <rect
            x="10"
            y="28.5"
            width="28"
            height="4"
            rx="2"
            fill="#FACC15"
            stroke="#FEF08A"
            strokeWidth="1.2"
          />
        </svg>
      );

    case 'brigadistas':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#2B1114"
            stroke="#EF4444"
            strokeOpacity="0.52"
            strokeWidth="1.5"
          />
          {/* Protective Shield Outline */}
          <path
            d="M24 9.5L35 13.8V23.4C35 30.3 30.3 35.8 24 38.2C17.7 35.8 13 30.3 13 23.4V13.8L24 9.5Z"
            fill="#EF4444"
            fillOpacity="0.16"
            stroke="#F87171"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          {/* Fire Brigade Flame */}
          <path
            d="M24.2 14.8C24.2 14.8 29.4 18.8 29.4 24.1C29.4 27.3 27 29.8 24 29.8C21 29.8 18.6 27.3 18.6 24.1C18.6 21.8 19.9 19.9 21.1 18.6C21.1 20.1 22 21.1 22.8 21.5C22.4 19.2 23.2 16.7 24.2 14.8Z"
            fill="#F97316"
            stroke="#FDBA74"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M24 22.5C25.3 23.8 26 25.1 26 26.4C26 27.7 25.1 28.7 24 28.7C22.9 28.7 22 27.7 22 26.4C22 25.3 22.7 23.9 24 22.5Z"
            fill="#FEF08A"
          />
        </svg>
      );

    case 'nr23':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#2A0F12"
            stroke="#DC2626"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          {/* Extinguisher Cylinder */}
          <rect
            x="18"
            y="18"
            width="13"
            height="19.5"
            rx="4"
            fill="#DC2626"
            fillOpacity="0.88"
            stroke="#FCA5A5"
            strokeWidth="1.5"
          />
          {/* Label Stripe */}
          <rect x="20.5" y="24" width="8" height="6" rx="1" fill="#FEF2F2" fillOpacity="0.88" />
          {/* Valve & Handle */}
          <path
            d="M21.5 18V14.5H27.5V18"
            stroke="#E2E8F0"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M24.5 14.5L32.5 11.5"
            stroke="#F8FAFC"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Hose & Nozzle */}
          <path
            d="M21.5 15.5H16C14.3 15.5 13 16.8 13 18.5V26.5"
            stroke="#CBD5E1"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M11 26.5H15L14 31H12L11 26.5Z"
            fill="#F97316"
            stroke="#FED7AA"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'saude':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#0A2530"
            stroke="#06B6D4"
            strokeOpacity="0.52"
            strokeWidth="1.5"
          />
          <path
            d="M24 35.5C24 35.5 12 28.4 12 19.6C12 15.6 15.1 12.5 18.8 12.5C21.1 12.5 23 13.7 24 15.5C25 13.7 26.9 12.5 29.2 12.5C32.9 12.5 36 15.6 36 19.6C36 28.4 24 35.5 24 35.5Z"
            fill="#06B6D4"
            fillOpacity="0.18"
            stroke="#22D3EE"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 23H19.5L21.5 18.8L24.8 26.6L26.8 23H32.5"
            stroke="#A5F3FC"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'meio_ambiente':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#0A2916"
            stroke="#22C55E"
            strokeOpacity="0.52"
            strokeWidth="1.5"
          />
          <path
            d="M35.5 12.5C23.5 12.5 14 18.5 14 30.5C14 33 14.8 34.8 16 36C28 36 35.5 27.5 35.5 12.5Z"
            fill="#22C55E"
            fillOpacity="0.22"
            stroke="#4ADE80"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M13 36.5C17.5 31.5 23.5 25.5 31.5 18.5"
            stroke="#BBF7D0"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
          <path
            d="M21 28.5H27.5"
            stroke="#86EFAC"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'sheets':
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={baseClass}
          aria-hidden="true"
        >
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="11"
            fill="#141C2F"
            stroke="#94A3B8"
            strokeOpacity="0.4"
            strokeWidth="1.5"
          />
          <rect
            x="12"
            y="12"
            width="24"
            height="24"
            rx="3.5"
            fill="#38BDF8"
            fillOpacity="0.14"
            stroke="#CBD5E1"
            strokeWidth="1.6"
          />
          <path d="M12 19H36" stroke="#CBD5E1" strokeWidth="1.5" />
          <path d="M12 27H36" stroke="#64748B" strokeWidth="1.2" />
          <path d="M21 19V36" stroke="#64748B" strokeWidth="1.2" />
          <circle cx="16.5" cy="15.5" r="1.2" fill="#2DD4BF" />
        </svg>
      );
  }
}
