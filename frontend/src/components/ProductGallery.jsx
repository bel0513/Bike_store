import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';

const ZOOM = 2.5;

export default function ProductGallery({ images, alt, category }) {
  const [active, setActive] = useState(0);
  const [zoomEnabled, setZoomEnabled] = useState(true);
  const [zoom, setZoom] = useState(null); // { x, y } en porcentaje, null = sin zoom
  const frame = useRef(null);
  const total = images.length;
  const current = images[Math.min(active, total - 1)];

  useEffect(() => { setActive(0); setZoom(null); }, [images.join('|')]);

  function move(event) {
    if (!zoomEnabled || event.pointerType === 'touch') return;
    const rect = frame.current.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100));
    setZoom({ x, y });
  }
  function step(delta) { setActive((value) => (value + delta + total) % total); setZoom(null); }
  function toggleZoom() {
    setZoomEnabled((enabled) => !enabled);
    setZoom(null);
  }

  return <div className="gallery">
    {total > 1 && <div className="gallery-thumbs" role="tablist" aria-label="Imágenes del producto">
      {images.map((src, index) => <button key={src} type="button" role="tab" aria-selected={index === active} aria-label={`Ver imagen ${index + 1} de ${total}`} className={index === active ? 'selected' : ''} onClick={() => { setActive(index); setZoom(null); }}><img src={src} alt="" /></button>)}
    </div>}
    <div className="gallery-stage">
      <div className={`gallery-frame${zoomEnabled ? ' zoom-enabled' : ''}`} ref={frame} onPointerMove={move} onPointerLeave={() => setZoom(null)}>
        <img src={current} alt={alt} draggable="false" style={zoom ? { transform: `scale(${ZOOM})`, transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
        {category && <span className="detail-category">{category}</span>}
        <button type="button" className="gallery-zoom-toggle" onClick={toggleZoom} aria-pressed={zoomEnabled} aria-label={zoomEnabled ? 'Desactivar zoom' : 'Activar zoom'} title={zoomEnabled ? 'Desactivar zoom' : 'Activar zoom'}>
          {zoomEnabled ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
        </button>
        {total > 1 && <>
          <button type="button" className="gallery-nav prev" onClick={() => step(-1)} aria-label="Imagen anterior"><ChevronLeft size={20} /></button>
          <button type="button" className="gallery-nav next" onClick={() => step(1)} aria-label="Imagen siguiente"><ChevronRight size={20} /></button>
          <span className="gallery-counter">{active + 1} / {total}</span>
        </>}
      </div>
    </div>
  </div>;
}
