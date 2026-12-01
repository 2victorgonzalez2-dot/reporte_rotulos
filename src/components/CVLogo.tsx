import React from 'react';

interface CVLogoProps {
  variant?: 'header' | 'hero';
  className?: string;
}

export const CVLogo: React.FC<CVLogoProps> = ({ variant = 'header', className = '' }) => {
  if (variant === 'hero') {
    return (
      <div className={`inline-flex items-center gap-3.5 ${className}`}>
        <svg
          width="52"
          height="52"
          viewBox="0 0 512 512"
          fill="none"
          aria-hidden="true"
          className="shrink-0 shadow-sm rounded-xl"
        >
          <rect width="512" height="512" rx="112" fill="#C8102E" />
          <rect
            x="24"
            y="24"
            width="464"
            height="464"
            rx="92"
            stroke="#FFFFFF"
            strokeOpacity="0.25"
            strokeWidth="8"
          />
          <path
            d="M226 164H152C116 164 92 188 92 224V288C92 324 116 348 152 348H226V304H158C144 304 136 296 136 282V230C136 216 144 208 158 208H226V164Z"
            fill="#FFFFFF"
          />
          <path
            d="M250 164H298L334 294L370 164H418L358 348H310L250 164Z"
            fill="#FFFFFF"
          />
          <rect x="92" y="380" width="328" height="22" rx="11" fill="#FFFFFF" fillOpacity="0.92" />
        </svg>
        <div className="min-w-0">
          <div className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 leading-none">
            CV SIGNS
          </div>
          <div className="text-xs sm:text-sm font-semibold text-[#C8102E] mt-1 tracking-tight">
            Comunicación Visual S.A.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 512 512"
        fill="none"
        aria-hidden="true"
        className="shrink-0 rounded-lg"
      >
        <rect width="512" height="512" rx="112" fill="#FFFFFF" />
        <path
          d="M226 164H152C116 164 92 188 92 224V288C92 324 116 348 152 348H226V304H158C144 304 136 296 136 282V230C136 216 144 208 158 208H226V164Z"
          fill="#C8102E"
        />
        <path
          d="M250 164H298L334 294L370 164H418L358 348H310L250 164Z"
          fill="#C8102E"
        />
        <rect x="92" y="380" width="328" height="22" rx="11" fill="#C8102E" />
      </svg>
      <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
        CV Signs
      </span>
    </div>
  );
};
