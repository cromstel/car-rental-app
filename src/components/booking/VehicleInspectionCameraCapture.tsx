'use client';

import { useCallback, useRef, useState } from 'react';
import { Camera, Upload, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export type InspectionPhoto = {
  /** Stable id for React keys and removal. */
  id: string;
  /** Stored URL of the optimised image (what goes into InspectionReport.photos). */
  url: string;
  /** Local object URL for the preview — revoked when the photo is removed. */
  previewUrl: string;
};

type VehicleInspectionCameraCaptureProps = {
  label: string;
  /** Called with the stored URLs of every photo currently attached. */
  onPhotosCaptured: (photos: string[]) => void;
  /** Receives one file to upload. Returns the stored URL(s). */
  uploadPhoto: (file: File) => Promise<string>;
  maxPhotos?: number;
  disabled?: boolean;
};

/**
 * Inspection photo capture — PRD §6.10.
 *
 * Photos go through the Sharp optimisation pipeline before they are ever
 * attached to an inspection report (CLAUDE.md §9): the caller supplies an
 * `uploadPhoto` function that POSTs to the inspection-photos endpoint and
 * resolves with the stored URL. This component never handles image bytes
 * itself — it only owns the local preview, the file input, and the
 * photo list.
 *
 * Two capture paths are offered because `capture="environment"` opens the
 * camera directly and cannot select multiple files, while a plain file
 * input cannot open the camera on most mobile browsers:
 *
 *  - "Take photo"  — `capture="environment"`, single file.
 *  - "Upload"      — file picker, multiple files.
 */
export const VehicleInspectionCameraCapture = ({
  label,
  onPhotosCaptured,
  uploadPhoto,
  maxPhotos = 6,
  disabled = false,
}: VehicleInspectionCameraCaptureProps) => {
  const [photos, setPhotos] = useState<InspectionPhoto[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;

      setIsUploading(true);
      const failures: string[] = [];

      // Uploads run sequentially rather than in parallel: the caller's
      // uploadPhoto wraps a single mutation, and firing several at once
      // would race each other. `reduce` over a promise chain keeps that
      // ordering without a for..of loop.
      const results = await files.reduce<Promise<{ url: string; previewUrl: string }[]>>(
        (chain, file) =>
          chain.then(async (acc) => {
            try {
              const url = await uploadPhoto(file);
              return [...acc, { url, previewUrl: URL.createObjectURL(file) }];
            } catch (error) {
              failures.push(
                error instanceof Error ? error.message : `Could not upload ${file.name || 'photo'}`,
              );
              return acc;
            }
          }),
        Promise.resolve([]),
      );

      setPhotos((prev) => {
        const next = [
          ...prev,
          ...results.map((result) => ({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            url: result.url,
            previewUrl: result.previewUrl,
          })),
        ].slice(0, maxPhotos);
        onPhotosCaptured(next.map((photo) => photo.url));
        return next;
      });

      setIsUploading(false);

      if (results.length > 0) {
        toast.success(`Added ${results.length} photo${results.length === 1 ? '' : 's'}`);
      }
      // Report every failure, not just the first — one bad file must not
      // hide the fact that the others worked.
      failures.forEach((message) => toast.error(message));
    },
    [maxPhotos, onPhotosCaptured, uploadPhoto],
  );

  const removePhoto = useCallback(
    (id: string) => {
      setPhotos((prev) => {
        const target = prev.find((photo) => photo.id === id);
        if (target) URL.revokeObjectURL(target.previewUrl);
        const next = prev.filter((photo) => photo.id !== id);
        onPhotosCaptured(next.map((photo) => photo.url));
        return next;
      });
    },
    [onPhotosCaptured],
  );

  const remaining = maxPhotos - photos.length;

  /**
   * Shared by both file inputs. The input's value is cleared afterwards so
   * re-picking the same file still fires a change event — without that, a
   * staff member who re-takes the same shot sees nothing happen.
   */
  const handleFilesPicked = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const input = event.target;
      const { files } = input;
      if (files && files.length > 0) {
        addFiles(Array.from(files).slice(0, remaining)).catch(() => {
          // addFiles reports its own failures via toasts.
        });
      }
      input.value = '';
    },
    [addFiles, remaining],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Camera className="w-4 h-4 text-primary" aria-hidden="true" /> {label}
        </span>
        <span className="text-xs text-muted-foreground">
          {photos.length} / {maxPhotos} photos
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="relative aspect-video rounded-xl border border-border overflow-hidden bg-muted group"
          >
            {/* Local object URL preview — not a stored URL, so next/image's
                remote-pattern config does not apply here. The stored URL is
                what gets persisted. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.previewUrl}
              alt={`Inspection capture ${photos.indexOf(photo) + 1}`}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => removePhoto(photo.id)}
              className="absolute top-2 right-2 p-1 rounded-full bg-black/70 text-white hover:bg-destructive transition-colors"
              aria-label={`Remove inspection photo ${photos.indexOf(photo) + 1}`}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}

        {remaining > 0 && (
          <div className="col-span-2 sm:col-span-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={disabled || isUploading}
              className="flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border hover:border-primary/60 bg-muted/30 hover:bg-muted/60 transition-all text-muted-foreground hover:text-foreground disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isUploading ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <Camera className="w-5 h-5" aria-hidden="true" />
              )}
              <span className="text-xs font-medium">Take photo</span>
            </button>

            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={disabled || isUploading}
              className="flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border hover:border-primary/60 bg-muted/30 hover:bg-muted/60 transition-all text-muted-foreground hover:text-foreground disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Upload className="w-5 h-5" aria-hidden="true" />
              <span className="text-xs font-medium">
                Upload{remaining > 1 ? ` (up to ${remaining})` : ''}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Camera capture — single file, opens the rear camera on mobile. */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-label={`Take ${label.toLowerCase()} photo`}
        onChange={handleFilesPicked}
      />

      {/* File picker — multiple files, no camera constraint. */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label={`Upload ${label.toLowerCase()} photos`}
        onChange={handleFilesPicked}
      />
    </div>
  );
};
