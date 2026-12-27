import Image from 'next/image';

export function ProfilePhoto({
  src,
  alt,
  cover = false,
}: {
  src: string;
  alt: string;
  cover?: boolean;
}) {
  return (
    <Image
      unoptimized
      src={src}
      alt={alt}
      width={480}
      height={320}
      className={
        cover ? 'aspect-[3/2] w-full rounded-2xl object-cover' : 'size-20 rounded-full object-cover'
      }
    />
  );
}
