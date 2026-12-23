/* Film player: one clear play button over the poster, then the browser's own controls */

(function () {
  "use strict";

  document.querySelectorAll("[data-film]").forEach((frame) => {
    const video = frame.querySelector("video");
    const play = document.createElement("button");
    play.type = "button";
    play.className = "film-play";
    play.innerHTML = `<span class="btn"><svg width="16" height="18" viewBox="0 0 16 18" fill="currentColor" aria-hidden="true"><path d="M1 1.8v14.4a1 1 0 0 0 1.5.9l12-7.2a1 1 0 0 0 0-1.8L2.5.9A1 1 0 0 0 1 1.8Z"/></svg>Play with sound</span>`;
    video.controls = false;
    frame.classList.add("has-cover");
    frame.append(play);

    play.addEventListener("click", () => {
      play.hidden = true;
      frame.classList.replace("has-cover", "is-playing");
      video.controls = true;
      video.play();
      video.focus();
    });
    video.addEventListener("ended", () => {
      video.controls = false;
      video.load();
      frame.classList.replace("is-playing", "has-cover");
      play.hidden = false;
    });
  });
})();
