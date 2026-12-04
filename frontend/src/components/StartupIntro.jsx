import { useEffect, useState } from 'react';
import './StartupIntro.css';

export default function StartupIntro() {
  const [visible, setVisible] = useState(() => !sessionStorage.getItem('bikego-intro-seen'));

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      setVisible(false);
      sessionStorage.setItem('bikego-intro-seen', '1');
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="bikego-intro" role="status" aria-label="BikeGo cargando">
      <div className="intro-grid" />
      <div className="intro-sun" />
      <div className="intro-speed speed-one" />
      <div className="intro-speed speed-two" />
      <div className="intro-speed speed-three" />
      <div className="intro-scene">
        <svg className="intro-bike" viewBox="0 0 640 360" aria-hidden="true">
          <defs>
            <linearGradient id="bike-red" x1="0" x2="1">
              <stop offset="0" stopColor="#ff3b36" />
              <stop offset="1" stopColor="#b80920" />
            </linearGradient>
          </defs>
          <g className="bike-wheel">
            <circle cx="165" cy="258" r="72" />
            <circle cx="165" cy="258" r="5" />
            {Array.from({ length: 12 }, (_, i) => <line key={i} x1="165" y1="186" x2="165" y2="330" transform={`rotate(${i * 30} 165 258)`} />)}
          </g>
          <g className="bike-wheel">
            <circle cx="474" cy="258" r="72" />
            <circle cx="474" cy="258" r="5" />
            {Array.from({ length: 12 }, (_, i) => <line key={i} x1="474" y1="186" x2="474" y2="330" transform={`rotate(${i * 30} 474 258)`} />)}
          </g>
          <g className="bike-frame">
            <path d="M165 258 L255 155 L330 258 L165 258 L295 258 L385 145 L474 258" />
            <path d="M255 155 L295 258 M385 145 L430 145 L474 258" />
            <path d="M238 145 L282 145 M375 130 L412 130" />
          </g>
          <g className="rider">
            <path className="rider-body" d="M263 151 L314 105 L373 124 L397 167 L351 181 L321 145 L291 188 Z" />
            <path className="rider-arm" d="M311 110 L382 143 L424 139" />
            <path className="rider-leg" d="M293 184 L330 230 L295 258 M350 179 L383 224 L330 258" />
            <path className="rider-head" d="M290 66 C315 54 338 68 338 91 L326 111 L302 103 L284 86 Z" />
            <path className="helmet" d="M279 82 C279 48 322 42 340 73 L329 81 L296 76 L286 91 Z" />
          </g>
          <path className="bike-fairing" d="M345 154 L426 125 L455 169 L411 202 L355 192 Z" />
          <path className="bike-light" d="M433 145 L450 151 L438 160 Z" />
        </svg>
      </div>
      <div className="intro-copy">
        <span className="intro-kicker">RIDE INTO THE FUTURE</span>
        <div className="intro-wordmark">BIKE<span>GO</span><b>®</b></div>
        <div className="intro-loader"><i /></div>
        <span className="intro-loading-text">PREPARANDO TU RUTA</span>
      </div>
      <span className="intro-credit">TWO WHEELS. ONE WORLD.</span>
    </div>
  );
}
