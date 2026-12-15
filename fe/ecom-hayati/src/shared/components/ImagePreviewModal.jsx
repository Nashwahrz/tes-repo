import { useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const STEP_ZOOM = 0.25;

export default function ImagePreviewModal({ src, alt = 'Pratinjau Foto', title = 'Pratinjau Foto', onClose }) {
  const [zoom, setZoom] = useState(1);

  if (!src) return null;

  const zoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, Number((z - STEP_ZOOM).toFixed(2))));
  const zoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, Number((z + STEP_ZOOM).toFixed(2))));
  const resetZoom = () => setZoom(1);

  const handleWheel = (e) => {
    e.preventDefault();
    if (e.deltaY < 0) zoomIn();
    else zoomOut();
  };

  return (
    <Modal onClose={onClose} dismissOnBackdrop style={{ maxWidth: 840, width: '95vw' }}>
      <div className="dash-modal-head">
        <h3>{title}</h3>
        <div className="img-preview-controls">
          <button
            type="button"
            className="dash-btn outline sm"
            onClick={zoomOut}
            disabled={zoom <= MIN_ZOOM}
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            -
          </button>
          <span className="img-preview-pct">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="dash-btn outline sm"
            onClick={zoomIn}
            disabled={zoom >= MAX_ZOOM}
            title="Zoom In"
            aria-label="Zoom In"
          >
            +
          </button>
          <button
            type="button"
            className="dash-btn outline sm"
            onClick={resetZoom}
            disabled={zoom === 1}
          >
            Reset
          </button>
          <button
            type="button"
            className="dash-modal-close"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup"
          >
            <Icon name="close" size={16} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="img-preview-viewport" onWheel={handleWheel}>
        <img
          src={src}
          alt={alt}
          className="img-preview-photo"
          style={{ width: `${zoom * 100}%` }}
          onClick={() => (zoom < MAX_ZOOM ? zoomIn() : resetZoom())}
          title="Klik untuk zoom in / scroll mouse untuk zoom"
        />
      </div>
    </Modal>
  );
}
