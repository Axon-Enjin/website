document.querySelectorAll(".embed-facade").forEach((button) => {
  button.addEventListener("click", () => {
    const { provider, videoId } = button.dataset;
    const frame = document.createElement("iframe");
    frame.src =
      provider === "vimeo"
        ? `https://player.vimeo.com/video/${videoId}?autoplay=1`
        : `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`;
    frame.title = "Video";
    frame.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    button.replaceWith(frame);
  });
});
