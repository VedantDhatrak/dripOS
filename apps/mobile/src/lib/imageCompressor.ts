import * as ImageManipulator from 'expo-image-manipulator';

export interface CompressedImageResult {
  uri: string;
  width: number;
  height: number;
}

/**
 * Resizes an image so its width is at most 1024px and compresses it as JPEG,
 * keeping MongoDB MediaAsset storage lean and Vision API uploads fast.
 */
export async function compressGarmentImage(
  sourceUri: string,
  originalWidth?: number
): Promise<CompressedImageResult> {
  const actions: ImageManipulator.Action[] = [];
  if (!originalWidth || originalWidth > 1024) {
    actions.push({ resize: { width: 1024 } });
  }

  const result = await ImageManipulator.manipulateAsync(sourceUri, actions, {
    compress: 0.75,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
  };
}

