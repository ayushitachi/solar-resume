/**
 * Heavy graphics work, cut into slices and spread over many frames, so no single frame has to wait for all of it.
 * The frame loop calls tick() once a frame.
 */
export class Jobs {
  /** Slices to run each frame. Raised while the screen is black, when nobody can see a slow frame. */
  rate = 1;
  private queue: (() => void)[] = [];

  get busy(): boolean {
    return this.queue.length > 0;
  }

  /** Resolves once every slice has run. */
  add(slices: (() => void)[]): Promise<void> {
    return new Promise((done) => {
      this.queue.push(...slices, done);
    });
  }

  tick(): void {
    for (let i = 0; i < this.rate; i++) this.queue.shift()?.();
  }

  /** Run everything now. */
  flush(): void {
    while (this.queue.length) this.queue.shift()!();
  }

  /** Run one slice a frame until the promise settles, for use before the frame loop has started. */
  async pumpUntil<T>(promise: Promise<T>): Promise<T> {
    let waiting = true;
    const step = () => {
      if (!waiting) return;
      this.tick();
      requestAnimationFrame(step);
    };
    step();
    try {
      return await promise;
    } finally {
      waiting = false;
    }
  }
}

/** Give up waiting after a while. A driver that never answers must not leave the visitor on a black screen. */
export const within = <T>(ms: number, promise: Promise<T>): Promise<T | void> =>
  Promise.race([promise, new Promise<void>((done) => setTimeout(done, ms))]);
