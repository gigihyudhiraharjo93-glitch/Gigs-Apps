import React from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ size = 44, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 96 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="96" height="96" rx="20" fill="#1D3C85" />
    <path d="M0 70L96 47V58L0 81V70Z" fill="#EE6C2D" fillOpacity="0.28" />
    <path d="M0 79L96 56V64L0 87V79Z" fill="#EE6C2D" />
    <rect x="24" y="18" width="48" height="58" rx="6" fill="#FFFFFF" />
    <rect x="31" y="27" width="34" height="5" rx="2.5" fill="#1D3C85" />
    <rect x="31" y="37" width="22" height="4" rx="2" fill="#CBD5E1" />
    <rect x="31" y="45" width="28" height="4" rx="2" fill="#CBD5E1" />
    <path
      d="M34 60L41 67L60 49"
      stroke="#EE6C2D"
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
