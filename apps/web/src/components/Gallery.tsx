import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { sized } from '../lib/api';

const TILES = 5;

/**
 * Offer photos as a mosaic (one large, four small; the last small one says how many more there are).
 * Any tile opens the lightbox at that photo. On phones only the large tile shows, with a counter.
 */
export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  if (images.length === 0) return <div className="mosaic mosaic--empty" role="img" aria-label="No photos" />;

  const show = (i: number, from: HTMLElement) => {
    returnTo.current = from;
    setOpen(i);
  };
  const tiles = images.slice(0, TILES);
  const more = images.length - TILES;

  return (
    <>
      <div className="mosaic" data-count={tiles.length}>
        {tiles.map((src, i) => {
          const last = i === TILES - 1 && more > 0;
          return (
            <button
              type="button"
              key={src}
              className="mosaic__tile"
              onClick={(e) => show(i, e.currentTarget)}
              aria-label={last ? `Show all ${images.length} photos` : `Open photo ${i + 1} of ${images.length}`}
            >
              <img
                src={sized(src, i === 0 ? 960 : 480, i === 0 ? 720 : 360)}
                alt={i === 0 ? `${title}, photo 1 of ${images.length}` : ''}
                referrerPolicy="no-referrer"
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchPriority={i === 0 ? 'high' : undefined}
                width={i === 0 ? 960 : 480}
                height={i === 0 ? 720 : 360}
              />
              {last && (
                <span className="mosaic__more" aria-hidden="true">
                  +{more} photos
                </span>
              )}
            </button>
          );
        })}
        {images.length > 1 && (
          <button type="button" className="mosaic__all" onClick={(e) => show(0, e.currentTarget)}>
            <Images size={16} aria-hidden="true" />
            {images.length} photos
          </button>
        )}
      </div>
      {open !== null && (
        <Lightbox
          images={images}
          title={title}
          start={open}
          onClose={() => {
            setOpen(null);
            // After the dialog leaves the DOM, so its own focus handling does not win.
            requestAnimationFrame(() => returnTo.current?.focus());
          }}
        />
      )}
    </>
  );
}

/** Full-screen photo viewer: a modal dialog (focus kept inside, Esc closes), arrow keys and swipe to move. */
function Lightbox({ images, title, start, onClose }: { images: string[]; title: string; start: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  const swipe = useRef<number | null>(null);
  const n = images.length;
  const go = (d: number) => setIndex((i) => (i + d + n) % n);

  useEffect(() => {
    // No close() on cleanup: removing the element ends the modal, and a close event here would unmount it
    // again under StrictMode's double effect run.
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  };
  const onPointerDown = (e: PointerEvent) => {
    swipe.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (swipe.current === null) return;
    const dx = e.clientX - swipe.current;
    swipe.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };
  // A gesture taken over by the browser (scroll, zoom, system swipe) must not count as a later swipe.
  const onPointerCancel = () => {
    swipe.current = null;
  };

  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={`Photos: ${title}`}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div className="lightbox__bar">
        <span className="lightbox__count" aria-live="polite">
          {index + 1} / {n}
        </span>
        <button type="button" className="lightbox__close" onClick={onClose} aria-label="Close photos">
          <X size={22} aria-hidden="true" />
        </button>
      </div>
      <div className="lightbox__stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
        <img
          key={index}
          src={sized(images[index] ?? null, 1600, 1200)}
          alt={`${title}, photo ${index + 1} of ${n}`}
          referrerPolicy="no-referrer"
          draggable={false}
        />
      </div>
      {n > 1 && (
        <>
          <button type="button" className="lightbox__nav lightbox__nav--prev" onClick={() => go(-1)} aria-label="Previous photo">
            <ChevronLeft size={26} aria-hidden="true" />
          </button>
          <button type="button" className="lightbox__nav lightbox__nav--next" onClick={() => go(1)} aria-label="Next photo">
            <ChevronRight size={26} aria-hidden="true" />
          </button>
        </>
      )}
    </dialog>
  );
}
