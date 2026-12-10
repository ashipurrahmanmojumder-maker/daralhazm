"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { getResponsiveImageUrls, uploadToCloudinary } from "@/src/lib/cloudinary";
import { maxMediaBytes, mediaTypes, type MediaPurpose } from "@/src/lib/media-upload";
import { Button } from "./button";

interface CloudinaryFileUploadProps {
  onFilesUploaded: (files: Array<{
    url: string;
    publicId: string;
    optimizedUrls: ReturnType<typeof getResponsiveImageUrls>;
  }>) => void;
  maxFiles?: number;
  existingFiles?: Array<{ url: string; publicId: string }>;
  className?: string;
  purpose: MediaPurpose;
  fingerprints?: Map<string, string>;
  label?: string;
  replace?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

export function CloudinaryFileUpload({
  onFilesUploaded, maxFiles = 10, existingFiles = [], className = "", purpose, fingerprints, label = "Choose images", replace = false, onUploadingChange,
}: CloudinaryFileUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const inProgress = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState({ complete: 0, total: 0 });

  async function upload(files: File[]) {
    if (inProgress.current || !files.length) return;
    if (replace ? files.length !== 1 : existingFiles.length + files.length > maxFiles) {
      setStatus(replace ? "Choose one replacement image." : `Choose up to ${maxFiles} images in total.`);
      return;
    }
    inProgress.current = true;
    setUploading(true);
    onUploadingChange?.(true);
    setStatus("");
    setProgress({ complete: 0, total: files.length });
    const uploaded: Parameters<typeof onFilesUploaded>[0] = [];
    const failures: string[] = [];
    try {
      const seen = fingerprints ?? new Map<string, string>();
      const currentIds = new Set(existingFiles.map(file => file.publicId));
      for (const [index, file] of files.entries()) {
        setStatus(`Uploading image ${index + 1} of ${files.length}…`);
        try {
          if (!file.size || file.size > maxMediaBytes || !mediaTypes.some(type => type === file.type)) {
            throw new Error("Choose a JPEG, PNG or WebP image up to 4 MiB.");
          }
          const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
          const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
          const existingId = seen.get(fingerprint);
          if (existingId && currentIds.has(existingId)) throw new Error("This image is already in the gallery.");
          const result = await uploadToCloudinary(file, purpose);
          seen.set(fingerprint, result.public_id);
          currentIds.add(result.public_id);
          uploaded.push({
            url: result.secure_url,
            publicId: result.public_id,
            optimizedUrls: getResponsiveImageUrls(result.secure_url),
          });
        } catch (error) {
          failures.push(error instanceof Error ? error.message : "Upload failed.");
        }
        setProgress({ complete: index + 1, total: files.length });
      }
      if (uploaded.length) onFilesUploaded(uploaded);
      if (failures.length) setStatus(`${failures.length} upload(s) failed. ${failures[0]}`);
      else setStatus(`${uploaded.length} image(s) uploaded.`);
    } finally {
      inProgress.current = false;
      setUploading(false);
      onUploadingChange?.(false);
    }
  }

  return (
    <div
      className={`rounded-lg border border-dashed border-border p-5 text-center ${className}`}
      onDragOver={event => event.preventDefault()}
      onDrop={event => {
        event.preventDefault();
        void upload(Array.from(event.dataTransfer.files));
      }}
    >
      <input
        ref={input}
        type="file"
        className="hidden"
        accept={mediaTypes.join(",")}
        multiple={!replace && maxFiles > 1}
        disabled={uploading}
        onChange={event => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void upload(files);
        }}
      />
      <Button type="button" variant="outline" disabled={uploading} onClick={() => input.current?.click()}>
        <Upload aria-hidden="true" className="mr-2 h-4 w-4" />
        {uploading ? "Uploading…" : label}
      </Button>
      {uploading && (
        <progress className="mx-auto mt-3 block w-full max-w-xs" aria-label="Images processed"
          max={progress.total} value={progress.complete} />
      )}
      <p className="mt-2 text-sm text-muted-foreground">JPEG, PNG or WebP. Up to 4 MiB per image.</p>
      <p role="status" className="mt-2 text-sm">{status}</p>
    </div>
  );
}
