const playButton = document.querySelector("#play-button");
const notice = document.querySelector("#menu-notice");

playButton?.addEventListener("click", () => {
  if (notice) {
    notice.textContent = "Le jeu 3D arrive à l'étape suivante. Merci de patienter !";
  }
  playButton.innerHTML = '<span class="play-icon">✓</span> BIENTÔT DISPONIBLE';
  playButton.setAttribute("aria-label", "Le jeu sera bientôt disponible");
  playButton.disabled = true;
});

console.info("Los Santos Reborn — menu principal chargé.");
