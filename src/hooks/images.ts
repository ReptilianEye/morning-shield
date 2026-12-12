import { Skia, SkImage } from "@shopify/react-native-skia";
import { useEffect, useState } from "react";
import { ImageSource, Image as RnImage } from "react-native";

export type ImageSources = { [k: string]: ImageSource };
export type Images = { [k: string]: SkImage };

export function useImages(sources: ImageSources) {
  const entries = Object.entries(sources);
  const total = entries.length;
  const [ready, setReady] = useState(0);
  const [error, setError] = useState<string>();
  const [images, setImages] = useState<Images>({});

  const loadImage = async (source: ImageSource) => {
    const asset = RnImage.resolveAssetSource(source);
    if (!asset) return null;
    const data = await Skia.Data.fromURI(asset.uri);
    return Skia.Image.MakeImageFromEncoded(data);
  };

  useEffect(() => {
    let cancelled = false;
    setReady(0);
    setError(undefined);
    setImages({});

    const fetchAll = async () => {
      for (const entry of entries) {
        if (cancelled) break;
        const [key, source] = entry;
        console.log("load: " + key);
        const image = await loadImage(source);
        if (image) {
          setImages((prevImages) => ({
            ...prevImages, [key]: image
          }));
          setReady((prevReady) => prevReady + 1);
        } else {
          setError(source.toString());
          break;
        }
      }
    };

    fetchAll();
    return () => {
      cancelled = true;
    }
  }, [sources]);

  return { total, ready, error, images }
}