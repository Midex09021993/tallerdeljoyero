/**
 * Lingotes de 18K, 14K y 9K. El tono se apaga al bajar la ley y la barra
 * inferior muestra la proporción de oro fino (75 %, 58,5 % y 37,5 %).
 */
export function LingotesKilataje() {
  return (
    <svg viewBox="0 0 316 128" className="relative w-full max-w-[316px]" aria-hidden="true">
    <defs>
    <linearGradient id="kt-top-0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0b8"/><stop offset="1" stopColor="#f2d071"/></linearGradient>
    <linearGradient id="kt-front-0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6d97f"/><stop offset="0.42" stopColor="#d6a834"/><stop offset="0.62" stopColor="#e9c25a"/><stop offset="1" stopColor="#a87715"/></linearGradient>
    <linearGradient id="kt-top-1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fbf0c4"/><stop offset="1" stopColor="#e9d38c"/></linearGradient>
    <linearGradient id="kt-front-1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ecd58c"/><stop offset="0.42" stopColor="#c9a548"/><stop offset="0.62" stopColor="#dcc070"/><stop offset="1" stopColor="#9a7a2a"/></linearGradient>
    <linearGradient id="kt-top-2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6efd6"/><stop offset="1" stopColor="#ded0a0"/></linearGradient>
    <linearGradient id="kt-front-2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e0d2a4"/><stop offset="0.42" stopColor="#b9a266"/><stop offset="0.62" stopColor="#cdba83"/><stop offset="1" stopColor="#8c7743"/></linearGradient>
    <radialGradient id="kt-sombra"><stop offset="0" stopColor="#5a430c" stopOpacity="0.28"/><stop offset="1" stopColor="#5a430c" stopOpacity="0"/></radialGradient>
    </defs>
    <g transform="translate(6 0)">
    <ellipse cx="46" cy="86" rx="52" ry="7" fill="url(#kt-sombra)"/>
    <path d="M19 18h54l9 15H10z" fill="url(#kt-top-0)"/>
    <path d="M10 33h72l10 50q.6 3-2.5 3h-87q-3.1 0-2.5-3z" fill="url(#kt-front-0)"/>
    <path d="M10 33h72" stroke="#fff8dc" strokeOpacity="0.85" strokeWidth="1" fill="none"/>
    <path d="M1 85h90" stroke="#a87715" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
    <rect x="22" y="47" width="48" height="25" rx="5" fill="none" stroke="#6b4a0b" strokeOpacity="0.28"/>
    <text x="46" y="66" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1" fill="#fff6d0" fillOpacity=".8">18K</text>
    <text x="46" y="65" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1" fill="#6b4a0b" fillOpacity="1">18K</text>
    <rect x="14" y="104" width="64" height="4" rx="2" fill="#e4dcc4"/>
    <rect x="14" y="104" width="48.0" height="4" rx="2" fill="#a87715"/>
    </g>
    <g transform="translate(112 0)">
    <ellipse cx="46" cy="86" rx="52" ry="7" fill="url(#kt-sombra)"/>
    <path d="M19 18h54l9 15H10z" fill="url(#kt-top-1)"/>
    <path d="M10 33h72l10 50q.6 3-2.5 3h-87q-3.1 0-2.5-3z" fill="url(#kt-front-1)"/>
    <path d="M10 33h72" stroke="#fff8dc" strokeOpacity="0.85" strokeWidth="1" fill="none"/>
    <path d="M1 85h90" stroke="#9a7a2a" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
    <rect x="22" y="47" width="48" height="25" rx="5" fill="none" stroke="#5f4a17" strokeOpacity="0.28"/>
    <text x="46" y="66" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1" fill="#fff6d0" fillOpacity=".8">14K</text>
    <text x="46" y="65" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1" fill="#5f4a17" fillOpacity="1">14K</text>
    <rect x="14" y="104" width="64" height="4" rx="2" fill="#e4dcc4"/>
    <rect x="14" y="104" width="37.4" height="4" rx="2" fill="#9a7a2a"/>
    </g>
    <g transform="translate(218 0)">
    <ellipse cx="46" cy="86" rx="52" ry="7" fill="url(#kt-sombra)"/>
    <path d="M19 18h54l9 15H10z" fill="url(#kt-top-2)"/>
    <path d="M10 33h72l10 50q.6 3-2.5 3h-87q-3.1 0-2.5-3z" fill="url(#kt-front-2)"/>
    <path d="M10 33h72" stroke="#fff8dc" strokeOpacity="0.85" strokeWidth="1" fill="none"/>
    <path d="M1 85h90" stroke="#8c7743" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
    <rect x="22" y="47" width="48" height="25" rx="5" fill="none" stroke="#514321" strokeOpacity="0.28"/>
    <text x="46" y="66" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1" fill="#fff6d0" fillOpacity=".8">9K</text>
    <text x="46" y="65" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="1" fill="#514321" fillOpacity="1">9K</text>
    <rect x="14" y="104" width="64" height="4" rx="2" fill="#e4dcc4"/>
    <rect x="14" y="104" width="24.0" height="4" rx="2" fill="#8c7743"/>
    </g>
    </svg>
  );
}
