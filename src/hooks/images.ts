import { Skia, SkImage } from "@shopify/react-native-skia";
import { useEffect, useState } from "react";
import { ImageSource, Image as RnImage } from "react-native";

export type ImageSources = { [k: string]: ImageSource };
export type Images = { [k: string]: SkImage };

async function loadImage(source: ImageSource) {
  const asset = RnImage.resolveAssetSource(source);
  if (!asset) return null;
  const data = await Skia.Data.fromURI(asset.uri);
  return Skia.Image.MakeImageFromEncoded(data);
}

export function useImages(sources: ImageSources) {
  const total = Object.keys(sources).length;
  const [state, setState] = useState<{
    sources: ImageSources;
    ready: number;
    error?: string;
    images: Images;
  }>({
    sources,
    ready: 0,
    images: {},
  });

  useEffect(() => {
    let cancelled = false;
    const entries = Object.entries(sources);

    const fetchAll = async () => {
      let loaded: Images = {};
      let count = 0;
      for (const [key, source] of entries) {
        if (cancelled) return;
        const image = await loadImage(source);
        if (cancelled) return;
        if (image) {
          loaded = { ...loaded, [key]: image };
          count += 1;
          setState({ sources, ready: count, images: loaded });
        } else {
          setState({
            sources,
            ready: count,
            error: source.toString(),
            images: loaded,
          });
          return;
        }
      }
    };

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [sources]);

  const isCurrent = state.sources === sources;
  return {
    total,
    ready: isCurrent ? state.ready : 0,
    error: isCurrent ? state.error : undefined,
    images: isCurrent ? state.images : {},
  };
}