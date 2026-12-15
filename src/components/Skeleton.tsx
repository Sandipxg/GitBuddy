import type { CSSProperties } from "react";

interface Props {
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
  style?: CSSProperties;
}

export default function Skeleton({ width = "100%", height = "20px", style = {} }: Props) {
  return <div className="skeleton" aria-hidden="true" style={{ width, height, ...style }} />;
}
