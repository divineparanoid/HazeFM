const heights = [42, 82, 125, 78, 166, 125, 42, 83, 125];
const bands = [1200, 650, 330, 160, 65, 100, 300, 650, 1300];

export class Visualizer {
  private readonly drawing: CanvasRenderingContext2D | null;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private context?: AudioContext;
  private analyser?: AnalyserNode;
  private source?: MediaElementAudioSourceNode;
  private frame = 0;
  private running = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.drawing = canvas.getContext('2d');
    this.draw(heights);
  }

  prepare() {
    if (this.reducedMotion.matches || !this.drawing || !window.AudioContext) return;

    this.context ??= new AudioContext();
    void this.context.resume().catch(() => {});
  }

  connect(audio: HTMLAudioElement) {
    if (!this.context || this.context.state !== 'running' || this.source) return;

    const analyser = this.context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.6;
    analyser.connect(this.context.destination);

    try {
      this.source = this.context.createMediaElementSource(audio);
      this.source.connect(analyser);
      this.analyser = analyser;
    } catch {
      analyser.disconnect();
    }
  }

  start() {
    if (!this.analyser || this.running || this.reducedMotion.matches) return;

    this.running = true;
    const analyser = this.analyser;
    const spectrum = new Uint8Array(analyser.frequencyBinCount);
    const sampleRate = analyser.context.sampleRate;
    const bins = bands.map(frequency => Math.max(1, Math.round(frequency * analyser.fftSize / sampleRate)));
    const levels = [...heights];

    const animate = () => {
      if (!this.reducedMotion.matches) {
        analyser.getByteFrequencyData(spectrum);
        const bass = Math.max(spectrum[1] ?? 0, spectrum[2] ?? 0, spectrum[3] ?? 0) / 255;

        bins.forEach((bin, index) => {
          const energy = Math.max(spectrum[bin] ?? 0, spectrum[bin + 1] ?? 0) / 255;
          const target = heights[index]! * 0.25 + 83 * energy + 52 * bass;
          const current = levels[index]!;
          levels[index] = current + (target - current) * (target > current ? 0.54 : 0.21);
        });

        this.draw(levels);
      } else {
        this.draw(heights);
      }
      this.frame = requestAnimationFrame(animate);
    };

    this.frame = requestAnimationFrame(animate);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.running = false;
    this.draw(heights);
  }

  disconnect() {
    this.stop();
    this.source?.disconnect();
    this.analyser?.disconnect();
    this.source = undefined;
    this.analyser = undefined;
  }

  private draw(levels: number[]) {
    const context = this.drawing;
    if (!context) return;

    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.strokeStyle = '#c2c3ee';
    context.globalAlpha = 0.8;
    context.lineCap = 'round';
    context.lineWidth = 6;
    context.beginPath();
    levels.forEach((height, index) => {
      const x = (index - 4) * 25 + 120;
      context.moveTo(x, 120 - height / 2);
      context.lineTo(x, 120 + height / 2);
    });
    context.stroke();
  }
}
