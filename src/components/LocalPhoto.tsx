import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getPhotoRecord } from '../lib/db';

interface LocalPhotoProps {
  photoId: string | null | undefined;
  alt: string;
  className?: string;
  imgClassName?: string;
  onClick?: () => void;
}

export const LocalPhoto: React.FC<LocalPhotoProps> = ({
  photoId,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-contain',
  onClick,
}) => {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);

    if (!photoId) {
      setUrl(null);
      return;
    }

    getPhotoRecord(photoId)
      .then((rec) => {
        if (!active) return;
        if (!rec) {
          setUrl(null);
          setFailed(true);
          return;
        }
        objectUrl = URL.createObjectURL(rec.blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) {
          setUrl(null);
          setFailed(true);
        }
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [photoId]);

  if (!url) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 text-slate-400 ${className}`}
      >
        <ImageOff className="h-5 w-5" aria-hidden="true" />
        {failed && <span className="sr-only">Foto tidak ditemukan</span>}
      </div>
    );
  }

  return (
    <div className={className} onClick={onClick}>
      <img
        src={url}
        alt={alt}
        className={imgClassName}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </div>
  );
};
