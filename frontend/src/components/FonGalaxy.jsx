import { memo } from "react";
import Galaxy from "./Galaxy";

// Bintang biru pucat yang redup dan jarang: langit malam di sampul buku
function FonGalaxy() {
  return (
    <Galaxy
      density={0.6}
      hueShift={228}
      saturation={0.35}
      glowIntensity={0.12}
      twinkleIntensity={0.25}
      starSpeed={0.25}
      speed={0.5}
      rotationSpeed={0.02}
      mouseInteraction={false}
      mouseRepulsion={false}
      transparent
    />
  );
}

export default memo(FonGalaxy);