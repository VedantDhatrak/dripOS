import type {
  AllowedImageMimeType,
  MediaVariant,
  UploadMediaResponse,
} from '@dripos/shared';

export interface SaveMediaInput {
  ownerId: string;
  buffer: Buffer;
  mimeType: AllowedImageMimeType;
  thumbBuffer?: Buffer;
  thumbMimeType?: AllowedImageMimeType;
  width?: number;
  height?: number;
}

export interface LoadedMediaBinary {
  buffer: Buffer;
  mimeType: AllowedImageMimeType;
}

export interface MediaStore {
  saveCompressedImage(input: SaveMediaInput): Promise<UploadMediaResponse>;
  getBinary(
    ownerId: string,
    mediaId: string,
    variant: MediaVariant
  ): Promise<LoadedMediaBinary | null>;
  deleteMedia(ownerId: string, mediaId: string): Promise<void>;
}
