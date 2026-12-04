// Pantalla breve de despedida (~1.5 s) al cerrar sesión, con personaje animado saludando.
export default function LogoutFarewell({ nombre }) {
  if (!nombre) return null

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-fondo/95 p-6 text-center backdrop-blur-sm"
      role="status"
      aria-live="polite"
    >
      <div className="despedida-entrar flex max-w-xs flex-col items-center gap-4 rounded-2xl border border-oro/30 bg-card px-8 py-7 shadow-brillo">
        <svg
          width="96"
          height="96"
          viewBox="0 0 96 96"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="text-oro"
        >
          {/* Gorro de panadero / quesero */}
          <path
            d="M32 30C27 30 24 25 27 20C30 16 36 17 38 19C40 14 48 13 53 17C57 14 65 16 67 21C70 25 66 30 62 30H32Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="33" y="30" width="28" height="6" rx="2" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="2" />

          {/* Cabeza */}
          <circle cx="47" cy="48" r="13" fill="var(--c-campo)" stroke="currentColor" strokeWidth="2.5" />
          {/* Ojos y sonrisa */}
          <circle cx="42.5" cy="46.5" r="1.7" fill="currentColor" />
          <circle cx="51.5" cy="46.5" r="1.7" fill="currentColor" />
          <path d="M42.5 52C44.5 54.5 49.5 54.5 51.5 52" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />

          {/* Cuerpo / delantal */}
          <path
            d="M34 82C34 69 39 63 47 63C55 63 60 69 60 82"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Brazo izquierdo en reposo */}
          <path d="M35 67L27 75" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />

          {/* Brazo derecho saludando animado */}
          <g className="mano-saludando" style={{ transformOrigin: '60px 66px' }}>
            <path d="M60 66L73 50" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="75" cy="48" r="4" fill="currentColor" />
            <path d="M79 42C82 44 83 47 82 50" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          </g>
        </svg>

        <div className="space-y-1">
          <p className="font-title text-xl font-bold text-oro-claro">¡Hasta pronto, {nombre}!</p>
          <p className="text-xs text-apagado">Cerrando tu sesión en LA QUESERÍA…</p>
        </div>
      </div>
    </div>
  )
}
