import React from 'react';
import { Composition } from 'remotion';
import { FeatureBanner } from './FeatureBanner';
import { MechaForgeTrailer } from './MechaForgeTrailer';
import { PLAYSTORE_SHOTS, PlayStoreScreenshot } from './PlayStoreScreenshots';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Google Play Feature Graphic Banner (exact 1024x500 spec!) */}
      <Composition
        id="FeatureBanner"
        component={FeatureBanner}
        durationInFrames={1}
        fps={30}
        width={1024}
        height={500}
      />

      {/* 8 Premium Full-Hook Google Play Store Screenshots (1080x1920 Portrait!) */}
      {PLAYSTORE_SHOTS.map((shot) => (
        <Composition
          key={shot.id}
          id={shot.id}
          component={PlayStoreScreenshot}
          durationInFrames={1}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ shotId: shot.id }}
        />
      ))}

      {/* 30-Second Premium Vertical Promo Video (1080x1920 @ 30fps — Google Play / Shorts / Reels!) */}
      <Composition
        id="MechaForgeTrailer"
        component={MechaForgeTrailer}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ orientation: 'portrait' as const }}
      />

      {/* 30-Second Premium Landscape Promo Video (1920x1080 @ 30fps — YouTube / Google Play Promo!) */}
      <Composition
        id="MechaForgeTrailerLandscape"
        component={MechaForgeTrailer}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ orientation: 'landscape' as const }}
      />
    </>
  );
};
