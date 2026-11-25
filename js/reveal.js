/**
 * Scroll Reveals & Self-Drawing Gold Frames
 * Sizing vector SVG path frames and observing intersections
 */

(function () {
  function setupFrames() {
    const panels = Array.from(document.querySelectorAll('[data-frame]'));
    const frames = panels.map((panel) => {
      const svg = panel.querySelector('.frame');
      const paths = svg ? Array.from(svg.querySelectorAll('.frame__path')) : [];
      return svg && paths.length === 2 ? { panel, svg, paths, drawn: false } : null;
    }).filter(Boolean);

    function sizeFrame(f) {
      const w = f.panel.clientWidth;
      const h = f.panel.clientHeight;
      if (!w || !h) return;

      const i = 1;
      const r = Math.max(0, Math.min(22 - i, w / 2 - i, h / 2 - i));
      const cx = w / 2;

      // Left half path: from top-center -> top-left corner -> bottom-left corner -> bottom-center
      const L = `M${cx} ${i} H${i + r} A${r} ${r} 0 0 0 ${i} ${i + r} V${h - i - r} A${r} ${r} 0 0 0 ${i + r} ${h - i} H${cx}`;
      // Right half path: from top-center -> top-right corner -> bottom-right corner -> bottom-center
      const R = `M${cx} ${i} H${w - i - r} A${r} ${r} 0 0 1 ${w - i} ${i + r} V${h - i - r} A${r} ${r} 0 0 1 ${w - i - r} ${h - i} H${cx}`;

      f.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      f.paths[0].setAttribute('d', L);
      f.paths[1].setAttribute('d', R);

      const len = (w - 2 * i) + (h - 2 * i) - 4 * r + Math.PI * r + 4;
      f.paths.forEach((p) => {
        p.style.strokeDasharray = `${len} ${len}`;
        if (!f.drawn) p.style.strokeDashoffset = `${len}`;
      });
      f.len = len;
    }

    function drawFrame(f) {
      if (f.drawn) return;
      f.drawn = true;
      requestAnimationFrame(() => {
        f.paths.forEach((p) => { p.style.strokeDashoffset = '0'; });
      });
    }

    frames.forEach(sizeFrame);
    if ('ResizeObserver' in window) {
      const byPanel = new Map(frames.map(frame => [frame.panel, frame]));
      const resize = new ResizeObserver(entries => {
        for (const entry of entries) sizeFrame(byPanel.get(entry.target));
      });
      frames.forEach(frame => resize.observe(frame.panel));
    } else {
      window.addEventListener('resize', () => frames.forEach(sizeFrame), { passive: true });
    }

    // Intersection Observer
    const targets = Array.from(document.querySelectorAll('[data-reveal]'));
    const reveal = (el) => {
      el.classList.add('is-in');
      const f = frames.find((x) => x.panel === el || x.panel.contains(el));
      if (f) drawFrame(f);
    };

    if (!('IntersectionObserver' in window)) {
      targets.forEach(reveal);
      frames.forEach(drawFrame);
      return;
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          reveal(e.target);
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });

    targets.forEach((t) => io.observe(t));

    const frameIo = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          const f = frames.find((x) => x.panel === e.target);
          if (f) drawFrame(f);
          frameIo.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.05 });

    frames.forEach((f) => frameIo.observe(f.panel));
  }

  document.addEventListener('DOMContentLoaded', setupFrames);
})();
