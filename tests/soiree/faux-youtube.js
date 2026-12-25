/* Faux lecteur YouTube : avance tout seul, sans réseau. */
(() => {
  class Player {
    constructor(el, o) {
      this.st = 5; this.t = 0; this.at = 0; this.m = false;
      setTimeout(() => o.events && o.events.onReady && o.events.onReady({ target: this }), 50);
    }
    getPlayerState() { return this.st; }
    getCurrentTime() { return this.st === 1 ? this.t + (Date.now() - this.at) / 1000 : this.t; }
    playVideo() { this.at = Date.now(); this.st = 1; }
    pauseVideo() { this.t = this.getCurrentTime(); this.st = 2; }
    seekTo(t) { this.t = t; this.at = Date.now(); }
    cueVideoById(o) { this.t = o.startSeconds || 0; this.st = 5; }
    mute() { this.m = true; }
    unMute() { this.m = false; }
    isMuted() { return this.m; }
    setVolume() {}
  }
  window.YT = { Player };
  window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady();
})();
