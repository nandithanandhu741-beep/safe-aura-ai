import React, { useEffect, useRef } from 'react';

export default function CyberBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Particle and connection setup
    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      color: string;
    }> = [];

    const numParticles = Math.min(60, Math.floor((width * height) / 25000));
    
    // Premium soft sky blue, cyan, and light slate highlights
    const colors = [
      'rgba(96, 165, 250, 0.45)',  // Soft sky blue
      'rgba(103, 232, 249, 0.5)',   // Soft cyan highlight
      'rgba(148, 163, 184, 0.3)',   // Slate grey
      'rgba(255, 255, 255, 0.9)',   // Clean white highlight
    ];

    for (let i = 0; i < numParticles; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: Math.random() * 2 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Holographic wave offset
    let waveOffset = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Light modern sky-blue and silver background gradient
      const mainGrad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        10,
        width / 2,
        height / 2,
        Math.max(width, height)
      );
      mainGrad.addColorStop(0, '#E0F2FE'); // Soft pale sky blue
      mainGrad.addColorStop(0.6, '#F8FAFC'); // Light slate backdrop
      mainGrad.addColorStop(1, '#FFFFFF'); // Pure white edges
      ctx.fillStyle = mainGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft light-blue and cyan glowing radial lights in corners for friendly warmth
      const glowTopRight = ctx.createRadialGradient(width, 0, 50, width, 0, 500);
      glowTopRight.addColorStop(0, 'rgba(103, 232, 249, 0.12)'); // soft cyan highlight
      glowTopRight.addColorStop(1, 'transparent');
      ctx.fillStyle = glowTopRight;
      ctx.fillRect(0, 0, width, height);

      const glowBottomLeft = ctx.createRadialGradient(0, height, 50, 0, height, 600);
      glowBottomLeft.addColorStop(0, 'rgba(96, 165, 250, 0.1)'); // minimal sky blue glow
      glowBottomLeft.addColorStop(1, 'transparent');
      ctx.fillStyle = glowBottomLeft;
      ctx.fillRect(0, 0, width, height);

      // 2. Subtle digital grid patterns (in soft Slate blue)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)';
      ctx.lineWidth = 1;
      const gridSize = 65;
      
      // Vertical grid lines
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      // Horizontal grid lines
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 3. Floating elegant waves (sine waves)
      waveOffset += 0.0025;
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.07)';
      ctx.lineWidth = 1.0;
      
      // Draw first soft sky-blue wave
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = height * 0.72 + Math.sin(x * 0.0035 + waveOffset) * 50 + Math.cos(x * 0.0012 + waveOffset * 1.4) * 20;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Draw second wave with soft cyan
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.05)';
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const y = height * 0.42 + Math.sin(x * 0.0028 - waveOffset * 0.8) * 40 + Math.cos(x * 0.0016 + waveOffset) * 15;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 4. Moving abstract particles & connection lines
      particles.forEach((p, index) => {
        // Move particle
        p.x += p.vx;
        p.y += p.vy;

        // Boundaries
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        // Draw particle
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        
        // Glow effect for sky blue / cyan highlights
        if (p.color.includes('96, 165, 250') || p.color.includes('103, 232, 249')) {
          ctx.shadowBlur = 6;
          ctx.shadowColor = 'rgba(103, 232, 249, 0.5)';
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fill();
        ctx.shadowBlur = 0; // reset

        // Draw network connections (soft sky blue connections)
        for (let j = index + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
          if (dist < 110) {
            const alpha = (1 - dist / 110) * 0.12;
            ctx.strokeStyle = `rgba(96, 165, 250, ${alpha * 0.5})`;
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none -z-50"
      style={{ mixBlendMode: 'normal' }}
    />
  );
}
