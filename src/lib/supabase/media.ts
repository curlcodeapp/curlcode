import { createClient } from './server';

const bucket = 'alerith-private';
const mediaTypes = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function uploadPrivateImage(
  owner: string,
  payload: FormDataEntryValue | null,
  client?: Awaited<ReturnType<typeof createClient>>,
) {
  if (!(payload instanceof File) || !payload.size) return { error: 'Choose a photo.' };
  const extension = mediaTypes[payload.type as keyof typeof mediaTypes];
  if (!extension || payload.size > 3 * 1024 * 1024)
    return { error: 'Choose a JPG, PNG or WebP under 3 MB.' };
  const bytes = new Uint8Array(await payload.arrayBuffer());
  const startsWith = (signature: number[]) =>
    signature.every((byte, index) => byte === bytes[index]);
  if (
    (extension === 'jpg' && !startsWith([255, 216, 255])) ||
    (extension === 'png' && !startsWith([137, 80, 78, 71, 13, 10, 26, 10])) ||
    (extension === 'webp' &&
      (!startsWith([82, 73, 70, 70]) || new TextDecoder().decode(bytes.slice(8, 12)) !== 'WEBP'))
  ) {
    return { error: 'That photo type could not be verified.' };
  }
  const supabase = client ?? (await createClient());
  const path = `${owner}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, bytes, { contentType: payload.type });
  return error ? { error: 'The photo could not be uploaded.' } : { path };
}

export async function signedPhoto(path?: string | null, seconds = 3600) {
  if (!path) return null;
  const supabase = await createClient();
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}

export async function removePrivateImage(
  path?: string | null,
  client?: Awaited<ReturnType<typeof createClient>>,
) {
  if (!path) return;
  const supabase = client ?? (await createClient());
  await supabase.storage.from(bucket).remove([path]);
}
