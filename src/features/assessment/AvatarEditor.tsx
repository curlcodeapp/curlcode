'use client';

/* eslint-disable @next/next/no-img-element -- A local file preview and its saved crop use blob URLs. */

import { useEffect, useRef, useState } from 'react';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { saveAvatar } from './avatar';

const previewSize = 240;
const outputSize = 512;

export function AvatarEditor({ photo }: { photo: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const [fileUrl, setFileUrl] = useState('');
  const [savedUrl, setSavedUrl] = useState('');
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [horizontal, setHorizontal] = useState(0);
  const [vertical, setVertical] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(
    () => () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    },
    [fileUrl],
  );
  useEffect(
    () => () => {
      if (savedUrl) URL.revokeObjectURL(savedUrl);
    },
    [savedUrl],
  );

  const scale =
    dimensions.width && dimensions.height
      ? (previewSize / Math.min(dimensions.width, dimensions.height)) * zoom
      : 0;
  const width = dimensions.width * scale;
  const height = dimensions.height * scale;
  const left = ((previewSize - width) * (1 - horizontal / 100)) / 2;
  const top = ((previewSize - height) * (1 - vertical / 100)) / 2;
  const canPan = !saving && (width > previewSize || height > previewSize);

  function sliderPosition(offset: number, imageSize: number) {
    const overflow = imageSize - previewSize;
    return overflow > 0 ? Math.max(-100, Math.min(100, 100 + (200 * offset) / overflow)) : 0;
  }

  function choose(file?: File) {
    if (!file) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 20 * 1024 * 1024
    ) {
      setError('Choose a JPG, PNG or WebP under 20 MB.');
      return;
    }
    setMessage('');
    setError('');
    setDimensions({ width: 0, height: 0 });
    setZoom(1);
    setHorizontal(0);
    setVertical(0);
    setFileUrl(URL.createObjectURL(file));
    dialog.current?.showModal();
  }

  async function save() {
    const current = image.current;
    if (!current || !scale || saving) return;
    setSaving(true);
    setError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = outputSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error();
      const ratio = outputSize / previewSize;
      ctx.fillStyle = '#211611';
      ctx.fillRect(0, 0, outputSize, outputSize);
      ctx.drawImage(current, left * ratio, top * ratio, width * ratio, height * ratio);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.88),
      );
      if (!blob) throw Error();
      const form = new FormData();
      form.set('avatar', blob, 'profile.jpg');
      const result = await saveAvatar(form);
      if (result.error) {
        setError(result.error);
        return;
      }
      setSavedUrl(URL.createObjectURL(blob));
      setMessage('Profile photo saved.');
      dialog.current?.close();
    } catch {
      setError('Couldn’t save your photo. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="alerith-panel grid gap-3">
      <h2 className="text-xl font-semibold">Profile photo</h2>
      <div className="flex items-center gap-3">
        {(savedUrl || photo) && <ProfilePhoto src={savedUrl || photo!} alt="Your profile photo" />}
        <button type="button" className="alerith-primary" onClick={() => input.current?.click()}>
          {savedUrl || photo ? 'Change photo' : 'Add a photo'}
        </button>
        <input
          ref={input}
          type="file"
          aria-label="Choose profile photo"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            choose(event.currentTarget.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
      </div>
      {message && (
        <p role="status" className="alerith-muted text-sm">
          {message}
        </p>
      )}
      {error && !fileUrl && (
        <p role="alert" className="alerith-error">
          {error}
        </p>
      )}
      <dialog
        ref={dialog}
        className="alerith-panel alerith-photo-dialog"
        aria-labelledby="photo-title"
        onCancel={(event) => {
          if (saving) event.preventDefault();
        }}
        onClose={() => {
          setFileUrl('');
          setError('');
          const trigger = input.current?.previousElementSibling;
          if (trigger instanceof HTMLElement) trigger.focus();
        }}
      >
        <div className="grid gap-3">
          <h2 id="photo-title" className="text-xl font-semibold">
            Crop your photo
          </h2>
          <p className="alerith-muted text-sm">
            Drag to frame your photo. Use the sliders to fine-tune the crop.
          </p>
          <div
            className={`relative mx-auto overflow-hidden rounded-full bg-[#211611] ${canPan ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}
            style={{ width: previewSize, height: previewSize }}
            onPointerDown={(event) => {
              if (!canPan || !event.isPrimary || event.button !== 0) return;
              drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left, top };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const start = drag.current;
              if (!canPan || !start || start.id !== event.pointerId) return;
              setHorizontal(sliderPosition(start.left + event.clientX - start.x, width));
              setVertical(sliderPosition(start.top + event.clientY - start.y, height));
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
          >
            {fileUrl && (
              <img
                ref={image}
                alt="Circular crop preview"
                src={fileUrl}
                className="pointer-events-none absolute max-w-none select-none"
                draggable={false}
                style={{ width, height, left, top }}
                onLoad={(event) =>
                  setDimensions({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  })
                }
                onError={() => setError('This photo couldn’t be opened. Try another.')}
              />
            )}
          </div>
          <label className="grid gap-1">
            Zoom
            <input
              type="range"
              min="1"
              max="3"
              step=".01"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              disabled={saving}
            />
          </label>
          <label className="grid gap-1">
            Left and right
            <input
              type="range"
              min="-100"
              max="100"
              value={horizontal}
              onChange={(event) => setHorizontal(Number(event.target.value))}
              disabled={saving || width <= previewSize}
            />
          </label>
          <label className="grid gap-1">
            Up and down
            <input
              type="range"
              min="-100"
              max="100"
              value={vertical}
              onChange={(event) => setVertical(Number(event.target.value))}
              disabled={saving || height <= previewSize}
            />
          </label>
          {error && fileUrl && (
            <p role="alert" className="alerith-error">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="alerith-secondary"
              disabled={saving}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="alerith-primary"
              disabled={saving || !scale}
              onClick={save}
            >
              {saving ? 'Saving…' : 'Save photo'}
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
