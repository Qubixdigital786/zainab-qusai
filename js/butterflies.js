/**
 * Ambient Sky & Particle Simulation (Stars, Butterflies & Petals)
 */

(function () {
  const canvas = document.getElementById('ambient-sky');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let W = 0, H = 0;
  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize, { passive: true });
  resize();

  // Stars Simulation
  const STAR_COUNT = 65;
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.5 + 0.5,
      alpha: Math.random() * 0.7 + 0.3,
      speed: Math.random() * 0.02 + 0.01,
      phase: Math.random() * Math.PI * 2
    });
  }

  // Floating Butterflies
  const BUTTERFLY_COUNT = window.innerWidth < 768 ? 2 : 4;
  const butterflies = [];
  for (let i = 0; i < BUTTERFLY_COUNT; i++) {
    butterflies.push({
      x: Math.random() * W,
      y: 60 + Math.random() * (H * 0.7),
      size: 14 + Math.random() * 8,
      speedX: (Math.random() * 0.9 + 0.5) * (Math.random() < 0.5 ? 1 : -1),
      speedY: (Math.random() - 0.5) * 0.6,
      wingAngle: Math.random() * Math.PI,
      wingSpeed: 0.2 + Math.random() * 0.08
    });
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);

    // Draw Stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.phase += s.speed;
      const a = s.alpha * (0.6 + 0.4 * Math.sin(s.phase));
      ctx.fillStyle = `rgba(255, 245, 210, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Butterflies
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i];
      b.x += b.speedX;
      b.y += b.speedY + Math.sin(b.wingAngle * 0.5) * 0.4;
      b.wingAngle += b.wingSpeed;

      if (b.x < -40) b.x = W + 40;
      if (b.x > W + 40) b.x = -40;
      if (b.y < -30) b.y = H * 0.8;
      if (b.y > H + 30) b.y = 80;

      ctx.save();
      ctx.translate(b.x, b.y);
      if (b.speedX < 0) ctx.scale(-1, 1);

      const flap = Math.abs(Math.sin(b.wingAngle)) * 0.85 + 0.15;
      ctx.scale(1, flap);

      // Top wing
      ctx.fillStyle = '#b794e6';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-b.size * 0.3, -b.size * 0.9, b.size * 0.8, -b.size * 1.3, b.size * 1.2, -b.size * 0.6);
      ctx.bezierCurveTo(b.size * 1.3, -b.size * 0.2, b.size * 0.8, 0, 0, 0);
      ctx.fill();

      // Lower wing
      ctx.fillStyle = '#8a62c6';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(b.size * 0.7, 0, b.size * 1.1, b.size * 0.6, b.size * 0.6, b.size * 1.1);
      ctx.bezierCurveTo(b.size * 0.2, b.size * 1.2, 0, b.size * 0.5, 0, 0);
      ctx.fill();

      // Thorax
      ctx.fillStyle = '#ffd200';
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.8, b.size * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    requestAnimationFrame(loop);
  }

  loop();
})();
