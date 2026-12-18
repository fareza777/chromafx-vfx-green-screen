import React from 'react';
import { Composition, Still } from 'remotion';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import '@fontsource/outfit/800.css';
import '@fontsource/outfit/900.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import { AppIcon512, FeatureBanner, PlayStoreScreenshot } from './PlayStoreAssets';
import { ChromaFXPromoVideo } from './PromoVideo';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Google Play App Icon & Feature Graphic Banner */}
      <Still id="AppIcon512" component={AppIcon512} width={512} height={512} />
      <Still id="FeatureBanner" component={FeatureBanner} width={1024} height={500} />

      {/* 8 Bespoke Google Play Store Phone Screenshots (1080 × 1920) */}
      <Still id="Shot01" component={PlayStoreScreenshot} width={1080} height={1920} defaultProps={{ shotKey: 'shot01' }} />
      <Still id="Shot02" component={PlayStoreScreenshot} width={1080} height={1920} defaultProps={{ shotKey: 'shot02' }} />
      <Still id="Shot03" component={PlayStoreScreenshot} width={1080} height={1920} defaultProps={{ shotKey: 'shot03' }} />
      <Still id="Shot04" component={PlayStoreScreenshot} width={1080} height={1920} defaultProps={{ shotKey: 'shot04' }} />
      <Still id="Shot05" component={PlayStoreScreenshot} width={1080} height={1920} defaultProps={{ shotKey: 'shot05' }} />
      <Still id="Shot06" component={PlayStoreScreenshot} width={1080} height={1920} defaultProps={{ shotKey: 'shot06' }} />
      <Still id="Shot07" component={PlayStoreScreenshot} width={1080} height={1920} defaultProps={{ shotKey: 'shot07' }} />
      <Still id="Shot08" component={PlayStoreScreenshot} width={1080} height={1920} defaultProps={{ shotKey: 'shot08' }} />

      {/* Full-Hook Remotion Promo Videos (22s = 660 frames @ 30fps) */}
      <Composition
        id="PromoLandscape"
        component={ChromaFXPromoVideo}
        durationInFrames={660}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ vertical: false }}
      />
      <Composition
        id="PromoVertical"
        component={ChromaFXPromoVideo}
        durationInFrames={660}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ vertical: true }}
      />
    </>
  );
};
