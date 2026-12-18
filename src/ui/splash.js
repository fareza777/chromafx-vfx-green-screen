/**
 * Dual Sequential Splash Screens (Standar F7 Developer):
 * 1) ChromaFX (VFX Green Screen: 3D Overlay) featuring bespoke 3D titanium-spark emblem
 * 2) F7 Developer official silent animated ident on solid #07060C background
 */
export function runDualSplash(container) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'splash-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Application intro');
    container.appendChild(overlay);

    let finished = false;
    let stage = 1;
    let timerId = null;

    function finishAll() {
      if (finished) return;
      finished = true;
      clearTimeout(timerId);
      overlay.classList.add('fade-out');
      setTimeout(() => {
        overlay.remove();
        resolve();
      }, 340);
    }

    function showSplash2F7() {
      if (finished || stage === 2) return;
      stage = 2;
      clearTimeout(timerId);
      overlay.innerHTML = '';

      const video = document.createElement('video');
      video.className = 'splash-video';
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.preload = 'auto';
      video.poster = './brand/f7_splash_poster.png';

      const srcMp4 = document.createElement('source');
      srcMp4.src = './brand/f7_splash_portrait_silent.mp4';
      srcMp4.type = 'video/mp4';

      const srcWebm = document.createElement('source');
      srcWebm.src = './brand/f7_splash_portrait_silent.webm';
      srcWebm.type = 'video/webm';

      video.append(srcMp4, srcWebm);

      const hint = document.createElement('div');
      hint.className = 'splash-skip-hint';
      hint.textContent = 'Tap to continue';

      overlay.append(video, hint);

      const showStaticFallback = () => {
        if (finished) return;
        overlay.innerHTML = `
          <div class="splash-f7-fallback">
            <img src="./brand/f7_mark.svg" alt="F7 Developer" />
            <span>DEVELOPER</span>
          </div>
          <div class="splash-skip-hint">Tap to continue</div>
        `;
        clearTimeout(timerId);
        timerId = setTimeout(finishAll, 1600);
      };

      video.addEventListener('ended', finishAll, { once: true });
      video.addEventListener('error', showStaticFallback, { once: true });

      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(showStaticFallback);
      }

      // 5-second safety timeout per F7 Brand README guidelines
      timerId = setTimeout(finishAll, 5000);
    }

    // Splash 1: ChromaFX with bespoke 3D studio hero emblem
    overlay.innerHTML = `
      <div class="splash-chroma-wrap">
        <div class="splash-logo-ring">
          <img src="./gui/chromafx_hero_icon.jpg" alt="ChromaFX" />
        </div>
        <h1 class="splash-brand-title">ChromaFX</h1>
        <p class="splash-brand-sub">VFX Green Screen · 3D Overlay</p>
      </div>
      <div class="splash-skip-hint">Tap to skip</div>
    `;

    overlay.addEventListener('click', () => {
      if (stage === 1) showSplash2F7();
      else finishAll();
    });

    timerId = setTimeout(showSplash2F7, 1650);
  });
}
