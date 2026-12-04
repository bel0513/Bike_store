import { useEffect, useState } from 'react';
import './StartupIntro.css';

export default function StartupIntro() {
  const [visible, setVisible] = useState(() => !sessionStorage.getItem('bikego-intro-seen'));

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      sessionStorage.setItem('bikego-intro-seen', '1');
      setVisible(false);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="bikego-intro" role="status" aria-label="BikeGo">
      <div className="intro-scene">
        <svg className="intro-bike" viewBox="0 0 640 360" aria-hidden="true">
          <g className="wheel">
            <circle cx="165" cy="258" r="72" />
            <circle cx="165" cy="258" r="5" />
            {Array.from({ length: 12 }, (_, i) => <line key={i} x1="165" y1="186" x2="165" y2="330" transform={`rotate(${i * 30} 165 258)`} />)}
          </g>
          <g className="wheel">
            <circle cx="474" cy="258" r="72" />
            <circle cx="474" cy="258" r="5" />
            {Array.from({ length: 12 }, (_, i) => <line key={i} x1="474" y1="186" x2="474" y2="330" transform={`rotate(${i * 30} 474 258)`} />)}
          </g>
          <g className="frame">
            <path d="M165 258 L255 155 L330 258 L165 258 L295 258 L385 145 L474 258 M255 155 L295 258 M385 145 L430 145 L474 258" />
            <path d="M238 145 L282 145 M375 130 L412 130" />
          </g>
          <g className="rider">
            <path className="body" d="M263 151 L314 105 L373 124 L397 167 L351 181 L321 145 L291 188 Z" />
            <path className="arm" d="M311 110 L382 143 L424 139" />
            <path className="leg" d="M293 184 L330 230 L295 258 M350 179 L383 224 L330 258" />
            <g className="head-turn">
              <path className="head" d="M290 66 C315 54 338 68 338 91 L326 111 L302 103 L284 86 Z" />
              <path className="helmet" d="M279 82 C279 48 322 42 340 73 L329 81 L296 76 L286 91 Z" />
              <path className="visor" d="M287 83 Q313 70 333 82 L325 91 L294 91 Z" />
            </g>
          </g>
          <path className="fairing" d="M345 154 L426 125 L455 169 L411 202 L355 192 Z" />
          <path className="light" d="M433 145 L450 151 L438 160 Z" />
        </svg>
      </div>
      <div className="intro-brand">BIKE<span>GO</span></div>
    </div>
  );
}
