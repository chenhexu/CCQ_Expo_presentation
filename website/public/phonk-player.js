const phonkTracks = [
  { id: "passo", title: "PASSO BEM SOLTO · ATLXS", audio: "passo-bem-solto.m4a", art: "passo-cutout.webp", reel: "passo-reference.webp", cutout: true },
  { id: "abnormal", title: "FUNK ABNORMAL (Slowed) · DJ V12", audio: "funk-abnormal.mp3", art: "funk-abnormal.webp" },
  { id: "pegadora", title: "MONTAGEM PEGADORA", audio: "montagem-pegadora.mp3", art: "montagem-pegadora.webp", video: true },
  { id: "revenge", title: "REVENGE (Super Slowed)", audio: "revenge.m4a", art: "revenge.webp" },
];

function createPhonkPlayer(directory, onTrackChange, { enabled, preloadTrack, onStatusChange }) {
  const audio = new Audio();
  const skipped = new Set();
  const historyKey = "ccq:last-phonk-track";
  let queue = [];
  let history = [];
  let historyIndex = -1;
  let previousId = "";
  try {
    previousId = sessionStorage.getItem(historyKey) ?? "";
  } catch {
    // Playback still works when storage is unavailable.
  }
  let current;
  let proximity = 0;
  let volume = 0;
  let fadeFrame = 0;
  let lastFrameTime = 0;
  let waitingForGesture = false;
  let pending;
  let status = "";
  let quiet = false;
  let userPaused = false;
  let focused = false;
  let mixLevel = 1;
  let restoreTimer;
  audio.preload = preloadTrack ? "auto" : "metadata";
  audio.volume = 0;

  function setTrack(track, remember) {
    current = track;
    if (remember) {
      history = history.slice(0, historyIndex + 1);
      history.push(track);
      historyIndex = history.length - 1;
    }
    pending = null;
    if (!current) {
      showStatus();
      return;
    }
    previousId = current.id;
    try {
      sessionStorage.setItem(historyKey, previousId);
    } catch {
      // Playback still works when storage is unavailable.
    }
    volume = 0;
    audio.volume = 0;
    audio.src = directory + current.audio;
    onTrackChange(current);
  }

  function nextTrack() {
    if (!queue.length) {
      queue = phonkTracks.filter((track) => !skipped.has(track.id));
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      if (queue.length > 1 && queue[0].id === previousId) queue.push(queue.shift());
    }
    setTrack(queue.shift(), true);
  }

  function desiredVolume() {
    if (document.hidden || userPaused) return 0;
    const curve = proximity * proximity * (3 - 2 * proximity);
    return (quiet ? 0.095 : 0.45) * curve * mixLevel;
  }

  function showStatus() {
    let message = "";
    if (proximity > 0 && !document.hidden) {
      if (!current) message = "Impossible de lire les pistes audio.";
      else if (waitingForGesture) message = "Clique dans la page pour activer le son.";
      else if (pending) message = "Chargement du son…";
    }
    if (message === status) return;
    status = message;
    onStatusChange(status);
  }

  function muteNow() {
    if (fadeFrame) cancelAnimationFrame(fadeFrame);
    fadeFrame = 0;
    lastFrameTime = 0;
    volume = 0;
    audio.volume = 0;
    if (!pending) audio.pause();
    showStatus();
  }

  function fade(time) {
    fadeFrame = 0;
    const target = pending || audio.paused ? 0 : desiredVolume();
    const elapsed = lastFrameTime ? Math.min(80, time - lastFrameTime) : 16;
    const delta = target - volume;
    // Follow the scroll quickly without making small jumps audible.
    const response = delta < 0 ? 64 : 78;
    if (Math.abs(delta) < 0.003) volume = target;
    else volume += delta * (1 - Math.exp(-elapsed / response));
    audio.volume = volume;
    if (volume !== target) {
      lastFrameTime = time;
      fadeFrame = requestAnimationFrame(fade);
    } else {
      lastFrameTime = 0;
      if (!volume && !pending) audio.pause();
    }
  }

  function refresh(fromGesture = false) {
    if (!enabled) return;
    if (!current) {
      showStatus();
      return;
    }
    const target = desiredVolume();
    const retryWithClick = fromGesture && (audio.paused || pending);
    if (retryWithClick || (target > 0 && audio.paused && !pending && !waitingForGesture)) {
      waitingForGesture = false;
      const attempt = audio.play();
      pending = attempt;
      attempt.then(() => {
        if (pending !== attempt) return;
        pending = null;
        waitingForGesture = false;
        if (!desiredVolume() && !volume) audio.pause();
        refresh();
      }, (error) => {
        if (pending !== attempt) return;
        pending = null;
        if (error.name === "NotAllowedError") waitingForGesture = true;
        showStatus();
      });
    }
    const fadeTarget = pending || audio.paused ? 0 : target;
    if (!fadeFrame && Math.abs(fadeTarget - volume) > 0) fadeFrame = requestAnimationFrame(fade);
    showStatus();
  }

  function holdQuiet() {
    clearTimeout(restoreTimer);
    quiet = true;
    refresh();
  }

  function restoreWhenIdle() {
    clearTimeout(restoreTimer);
    restoreTimer = setTimeout(() => {
      quiet = false;
      refresh();
    }, 3000);
  }

  function onGesture(event) {
    if (!event.isTrusted || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    refresh(true);
  }

  function skip(offset) {
    if (!enabled || !history.length) return;
    const target = historyIndex + offset;
    if (target >= 0 && target < history.length) {
      historyIndex = target;
      userPaused = false;
      setTrack(history[historyIndex], false);
      refresh(true);
    } else if (offset > 0) {
      userPaused = false;
      nextTrack();
      refresh(true);
    }
  }

  if (enabled) {
    audio.id = "phonk-audio";
    document.body.append(audio);
    nextTrack();
    audio.addEventListener("ended", () => {
      nextTrack();
      refresh();
    });
    audio.addEventListener("error", () => {
      if (current) skipped.add(current.id);
      queue = queue.filter((track) => !skipped.has(track.id));
      nextTrack();
      refresh();
    });
    document.addEventListener("click", onGesture, true);
    document.addEventListener("keydown", onGesture, true);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        muteNow();
      } else {
        refresh();
      }
    });
  }

  return {
    get track() { return current ?? phonkTracks[0]; },
    get status() { return status; },
    prepare() {
      if (!enabled || !current || audio.preload === "auto") return;
      audio.preload = "auto";
      if (!pending && audio.paused && !audio.currentTime && audio.readyState < 2) audio.load();
    },
    approach(level, immediate = false) {
      proximity = Math.max(0, Math.min(1, level));
      if (immediate && !proximity) muteNow();
      else refresh();
    },
    focus(active) {
      if (!enabled || active === focused) return;
      focused = active;
      if (focused) holdQuiet();
      else restoreWhenIdle();
    },
    interaction() {
      if (!enabled) return;
      holdQuiet();
      if (!focused) restoreWhenIdle();
    },
    previous() { skip(-1); },
    next() { skip(1); },
    togglePlayback() {
      if (!enabled || !current) return userPaused;
      userPaused = !userPaused;
      if (userPaused) refresh();
      else refresh(true);
      return userPaused;
    },
    mix(level, immediate = false) {
      mixLevel = Math.max(0, Math.min(1, level));
      if (immediate && !mixLevel) muteNow();
      else refresh();
    },
  };
}
