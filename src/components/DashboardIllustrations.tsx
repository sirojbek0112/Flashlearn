export function FlashLearnLogoMark({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="flCapGrad" x1="8" y1="8" x2="56" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F7DF9" />
          <stop offset="0.55" stopColor="#7C4DFF" />
          <stop offset="1" stopColor="#A855F7" />
        </linearGradient>
        <linearGradient id="flBookGrad" x1="12" y1="30" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2563EB" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      {/* Open Book */}
      <path
        d="M12 34C18 32 26 33 32 37C38 33 46 32 52 34V51C46 49 38 50 32 54C26 50 18 49 12 51V34Z"
        fill="url(#flBookGrad)"
      />
      <path
        d="M15 36.5C20 35 26 35.8 32 39.2C38 35.8 44 35 49 36.5V48C44 46.6 38 47.4 32 50.8C26 47.4 20 46.6 15 48V36.5Z"
        fill="#FFFFFF"
        fillOpacity="0.92"
      />
      <path d="M32 39.2V51" stroke="#6366F1" strokeWidth="1.5" strokeLinecap="round" />
      {/* Graduation Cap */}
      <path d="M32 10L56 21L32 31L8 21L32 10Z" fill="url(#flCapGrad)" />
      <path
        d="M19 25.5V31.5C19 34 25 36.5 32 36.5C39 36.5 45 34 45 31.5V25.5L32 31L19 25.5Z"
        fill="#5B3FE5"
      />
      <path d="M51 23V34" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="51" cy="35.5" r="2.8" fill="#8B5CF6" />
    </svg>
  );
}

export function HeroLondonIllustration({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 380 200"
      fill="none"
      className={className}
      aria-hidden="true"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id="heroSky" x1="0" y1="0" x2="380" y2="200" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F79F8" stopOpacity="0.15" />
          <stop offset="1" stopColor="#7C3AED" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="heroBook" x1="230" y1="90" x2="315" y2="180" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#312E81" />
        </linearGradient>
      </defs>

      {/* Soft clouds */}
      <path
        d="M0 155C22 145 48 148 64 158C80 142 115 144 134 160C152 148 188 150 206 164C230 140 278 142 300 162C325 145 360 150 380 162V200H0V155Z"
        fill="#FFFFFF"
        fillOpacity="0.18"
      />
      <ellipse cx="62" cy="54" rx="34" ry="12" fill="#FFFFFF" fillOpacity="0.18" />
      <ellipse cx="145" cy="36" rx="46" ry="13" fill="#FFFFFF" fillOpacity="0.16" />

      {/* Tower Bridge silhouette */}
      <g opacity="0.55" fill="#DCE8FF">
        <rect x="26" y="102" width="16" height="72" rx="2" />
        <polygon points="34,84 25,103 43,103" />
        <rect x="108" y="102" width="16" height="72" rx="2" />
        <polygon points="116,84 107,103 125,103" />
        <rect x="42" y="122" width="66" height="5" />
        <rect x="16" y="146" width="120" height="7" />
        <path d="M42 122Q75 150 108 122" stroke="#DCE8FF" strokeWidth="3" fill="none" />
      </g>

      {/* Big Ben clock tower */}
      <g transform="translate(152, 22)">
        <polygon points="18,0 8,32 28,32" fill="#C7D7FE" />
        <rect x="8" y="32" width="20" height="10" fill="#93B4FB" />
        <rect x="4" y="42" width="28" height="30" rx="2" fill="#FDE68A" fillOpacity="0.92" />
        <circle cx="18" cy="57" r="9" fill="#FFFFFF" />
        <path d="M18 57V51M18 57L22 59" stroke="#1E3A8A" strokeWidth="2" strokeLinecap="round" />
        <rect x="6" y="72" width="24" height="100" fill="#C7A87D" />
        <rect x="10" y="78" width="3" height="84" fill="#A8895F" fillOpacity="0.5" />
        <rect x="16.5" y="78" width="3" height="84" fill="#A8895F" fillOpacity="0.5" />
        <rect x="23" y="78" width="3" height="84" fill="#A8895F" fillOpacity="0.5" />
      </g>

      {/* Subtle UK flag pennant */}
      <g transform="translate(206, 42) rotate(-10)">
        <rect x="0" y="0" width="3" height="90" rx="1.5" fill="#E2E8F0" />
        <rect x="3" y="3" width="54" height="32" rx="3" fill="#1E40AF" />
        <path d="M3 3L57 35M57 3L3 35" stroke="#FFFFFF" strokeWidth="5" />
        <path d="M3 3L57 35M57 3L3 35" stroke="#DC2626" strokeWidth="2" />
        <path d="M30 3V35M3 19H57" stroke="#FFFFFF" strokeWidth="7" />
        <path d="M30 3V35M3 19H57" stroke="#DC2626" strokeWidth="3.5" />
      </g>

      {/* Floating English Book + Cap */}
      <g transform="translate(230, 82) rotate(7)">
        <rect x="0" y="22" width="76" height="88" rx="7" fill="url(#heroBook)" />
        <rect x="6" y="22" width="70" height="80" rx="5" fill="#4338CA" />
        <rect x="14" y="38" width="54" height="30" rx="5" fill="#FFFFFF" fillOpacity="0.16" />
        <text
          x="41"
          y="58"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          English
        </text>
        <rect x="6" y="96" width="66" height="7" rx="3" fill="#F8FAFC" />
        {/* Cap perched on book */}
        <path d="M40 -2L74 12L40 25L6 12L40 -2Z" fill="#312E81" />
        <path d="M40 -2L74 12L40 25L6 12L40 -2Z" fill="#818CF8" fillOpacity="0.45" />
        <path d="M68 14V26" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
        <circle cx="68" cy="27.5" r="2.5" fill="#FBBF24" />
      </g>
    </svg>
  );
}

export function PlacementClipboardArt({ className = 'w-44 h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 165" fill="none" className={className} aria-hidden="true">
      {/* Soft lavender blobs */}
      <circle cx="110" cy="88" r="64" fill="#EDE9FE" />
      <circle cx="152" cy="54" r="22" fill="#DDD6FE" />
      <circle cx="62" cy="112" r="18" fill="#DBEAFE" />

      {/* Clipboard base */}
      <g transform="translate(64, 24) rotate(-8)">
        <rect x="0" y="10" width="84" height="106" rx="12" fill="#6366F1" />
        <rect x="7" y="18" width="70" height="91" rx="8" fill="#FFFFFF" />
        <rect x="26" y="2" width="32" height="15" rx="6" fill="#4338CA" />
        {/* Checklist rows */}
        {[34, 56, 78].map((y, idx) => (
          <g key={idx}>
            <circle cx="22" cy={y} r="7" fill="#DCFCE7" />
            <path
              d={`M18.5 ${y}L21 ${y + 2.5}L25.5 ${y - 2.5}`}
              stroke="#16A34A"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="35" y={y - 4} width="32" height="5" rx="2.5" fill="#C7D2FE" />
            <rect x="35" y={y + 4} width="22" height="3.5" rx="1.75" fill="#E2E8F0" />
          </g>
        ))}
      </g>

      {/* A+ Grade Badge */}
      <g transform="translate(128, 72)">
        <circle cx="26" cy="26" r="26" fill="url(#gradeBadgeGrad)" />
        <circle cx="26" cy="26" r="21" fill="#FFFFFF" fillOpacity="0.16" />
        <text
          x="26"
          y="33"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="19"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          A+
        </text>
      </g>
      <defs>
        <linearGradient id="gradeBadgeGrad" x1="0" y1="0" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F6EF7" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function AITutorMascotArt({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="botBody" x1="25" y1="20" x2="95" y2="105" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#DBEAFE" />
        </linearGradient>
        <linearGradient id="botAccent" x1="20" y1="15" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B82F6" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      {/* Antenna */}
      <line x1="60" y1="14" x2="60" y2="26" stroke="#6366F1" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="60" cy="11" r="5" fill="#60A5FA" />
      {/* Side headphones */}
      <rect x="19" y="42" width="10" height="22" rx="5" fill="url(#botAccent)" />
      <rect x="91" y="42" width="10" height="22" rx="5" fill="url(#botAccent)" />
      {/* Head */}
      <rect x="26" y="25" width="68" height="52" rx="22" fill="url(#botBody)" stroke="#C7D2FE" strokeWidth="2" />
      {/* Visor */}
      <rect x="35" y="37" width="50" height="28" rx="13" fill="#0F172A" />
      {/* Glowing friendly eyes */}
      <circle cx="49" cy="49" r="5" fill="#38BDF8" />
      <circle cx="71" cy="49" r="5" fill="#38BDF8" />
      <circle cx="51" cy="47.5" r="1.8" fill="#FFFFFF" />
      <circle cx="73" cy="47.5" r="1.8" fill="#FFFFFF" />
      {/* Smile */}
      <path d="M53 57Q60 63 67 57" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      {/* Body + tiny open book */}
      <path d="M38 80C38 76 82 76 82 80V104C82 108 38 108 38 104V80Z" fill="url(#botBody)" stroke="#C7D2FE" strokeWidth="2" />
      <path
        d="M36 92L60 99L84 92V108L60 115L36 108V92Z"
        fill="url(#botAccent)"
      />
      <line x1="60" y1="99" x2="60" y2="115" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.6" />
    </svg>
  );
}
