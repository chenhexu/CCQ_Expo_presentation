const { categories, topics, factVisuals, topicVisuals } = window.expo;
const factImages = window.factImages ?? {};
const pageCategory = categories.find((category) => category.id === document.body.dataset.category);
if (pageCategory) document.documentElement.dataset.category = pageCategory.id;
const assetDirectory = pageCategory ? "../assets/" : "assets/";
const phonkAssets = assetDirectory + "phonk/";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const phonkPlayer = createPhonkPlayer(phonkAssets, (track) => {
  document.documentElement.dataset.track = track.id;
  if (pageCategory?.id === "masse") document.body.dataset.track = track.id;
  document.querySelectorAll('[data-topic="phonk"]').forEach((surface) => {
    surface.dataset.track = track.id;
  });
  document.querySelectorAll(".phonk-stage").forEach((stage) => updatePhonkStage(stage, track));
}, {
  enabled: !pageCategory || pageCategory.id === "masse",
  preloadTrack: pageCategory?.id === "masse",
  onStatusChange: (message) => {
    document.querySelectorAll(".phonk-status").forEach((status) => {
      status.textContent = message;
      status.hidden = !message;
    });
  },
});
const gtaPlayer = !pageCategory || pageCategory.id === "masse" ? createAmbientPlayer(assetDirectory + "gta/", [
  { file: "starting-from-zero.mp3" },
  { file: "flower-in-a-hurricane.mp3" },
], { volume: .42, quietVolume: .095 }) : null;
const celinePlayer = !pageCategory || pageCategory.id === "populaire" ? createAmbientPlayer(assetDirectory + "celine/", [
  { file: "my-heart-will-go-on.mp3", title: "My Heart Will Go On" },
  { file: "pour-que-tu-maimes-encore-slow.mp3", title: "Pour que tu m’aimes encore (version ralentie)" },
], {
  volume: .36,
  quietVolume: .08,
  onTrackChange(track) {
    document.querySelectorAll(".celine-song").forEach((label) => { label.textContent = track.title; });
  },
}) : null;
const ambientPlayers = [gtaPlayer, celinePlayer].filter(Boolean);
let activePhonkDemo;
let factCount = 0;
const disclosureAnimations = new WeakMap();

document.addEventListener("click", (event) => {
  const summary = event.target.closest("summary");
  const details = summary?.parentElement;
  if (details?.matches("details:not(.bibliography)") && !event.target.closest("a, button, input")) {
    event.preventDefault();
    toggleDisclosure(details, summary);
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && activePhonkDemo) syncBackgroundMusic();
});

document.addEventListener("click", (event) => {
  if (event.target.closest(".culture-topic :is(button, summary, a), #topic-dialog :is(button, summary, a)")
    && !event.target.closest(".phonk-controls")) {
    phonkPlayer.interaction();
    ambientPlayers.forEach((player) => player.interaction());
  }
});

function createAmbientPlayer(directory, tracks, { volume: fullVolume, quietVolume, onTrackChange }) {
  const audio = new Audio();
  let currentIndex = Math.floor(Math.random() * tracks.length);
  let proximity = 0;
  let quiet = false;
  let focused = false;
  let restoreTimer;
  let volume = 0;
  let fadeFrame = 0;
  let previousTime = 0;
  let pending;
  let waitingForGesture = false;
  audio.preload = pageCategory ? "metadata" : "none";
  audio.volume = 0;
  audio.src = directory + tracks[currentIndex].file;
  document.body.append(audio);

  function desiredVolume() {
    if (document.hidden) return 0;
    const curve = proximity * proximity * (3 - 2 * proximity);
    return (quiet ? quietVolume : fullVolume) * curve;
  }

  function fade(time) {
    fadeFrame = 0;
    const target = pending || audio.paused ? 0 : desiredVolume();
    const elapsed = previousTime ? Math.min(80, time - previousTime) : 16;
    const delta = target - volume;
    volume += Math.abs(delta) < .003 ? delta : delta * (1 - Math.exp(-elapsed / 130));
    audio.volume = volume;
    previousTime = time;
    if (Math.abs(volume - target) >= .003) fadeFrame = requestAnimationFrame(fade);
    else {
      previousTime = 0;
      if (!volume && !pending) audio.pause();
    }
  }

  function refresh(fromGesture = false) {
    const target = desiredVolume();
    if (target > 0 && audio.paused && !pending && (fromGesture || !waitingForGesture)) {
      waitingForGesture = false;
      const attempt = audio.play();
      pending = attempt;
      attempt.then(() => {
        if (pending !== attempt) return;
        pending = null;
        waitingForGesture = false;
        refresh();
      }, () => {
        if (pending !== attempt) return;
        pending = null;
        waitingForGesture = true;
        refresh();
      });
    }
    if (!fadeFrame && Math.abs((audio.paused ? 0 : target) - volume) > .002) {
      fadeFrame = requestAnimationFrame(fade);
    } else if (!target && !volume && !pending && !audio.paused) {
      audio.pause();
    }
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

  function gesture(event) {
    if (event.isTrusted && !event.altKey && !event.ctrlKey && !event.metaKey && !event.repeat) refresh(true);
  }

  audio.addEventListener("ended", () => {
    let next = Math.floor(Math.random() * (tracks.length - 1));
    if (next >= currentIndex) next++;
    currentIndex = next;
    const track = tracks[currentIndex];
    audio.src = directory + track.file;
    onTrackChange?.(track);
    refresh();
  });
  audio.addEventListener("error", () => {
    audio.pause();
    proximity = 0;
  });
  document.addEventListener("click", gesture, true);
  document.addEventListener("keydown", gesture, true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (fadeFrame) cancelAnimationFrame(fadeFrame);
      fadeFrame = 0;
      volume = 0;
      audio.volume = 0;
      audio.pause();
    } else refresh();
  });

  return {
    get track() { return tracks[currentIndex]; },
    approach(level) { proximity = Math.max(0, Math.min(1, level)); refresh(); },
    focus(active) {
      if (active === focused) return;
      focused = active;
      if (focused) holdQuiet();
      else restoreWhenIdle();
    },
    interaction() {
      holdQuiet();
      if (!focused) restoreWhenIdle();
    },
  };
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function sourceLink([label, url]) {
  const link = element("a", label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

const referenceCollator = new Intl.Collator("fr-CA", { sensitivity: "base", ignorePunctuation: true });
const originalConsultation = "5 décembre 2026";

function sourceList(sources) {
  const list = element("ul", "", "reference-list");
  list.setAttribute("role", "list");
  const sorted = [...sources].sort(([authorA, titleA], [authorB, titleB]) =>
    referenceCollator.compare(authorA, authorB) || referenceCollator.compare(titleA, titleB));
  for (const [author, title, url, reference = {}] of sorted) {
    const { kind = "sites", publication, details, date, format, license, licenseUrl } = reference;
    const item = element("li", "", "reference-entry");
    if (author.endsWith(" et al.")) {
      item.append(author.slice(0, -6), element("i", "et al."), " ");
    } else {
      item.append(`${author}. `);
    }
    if (publication) {
      item.append(`« ${title} », `, element("cite", publication));
    } else {
      item.append(element("cite", title));
    }
    if (format) item.append(`, [${format}]`);
    if (details) item.append(`, ${details}`);
    if (date || kind === "documents") item.append(`, ${date ?? "[s.d.]"}`);
    if (url) {
      if (kind === "sites" || kind === "periodicals") item.append(", [En ligne]");
      item.append(", ", sourceLink([url, url]), ` (Page consultée le ${reference.consulted ?? originalConsultation})`);
    } else {
      item.append(".");
    }
    if (license) {
      const credit = element("span", "", "reference-license");
      const label = license === "Public domain" ? "Domaine public" : license;
      credit.append(licenseUrl ? sourceLink([label, licenseUrl]) : label);
      item.append(credit);
    }
    list.append(item);
  }
  return list;
}

function disclosure(label, content, className) {
  const details = element("details", "", className);
  details.append(element("summary", label), content);
  return details;
}

function toggleDisclosure(details, summary) {
  let panel = summary.nextElementSibling;
  if (!panel?.classList.contains("disclosure-panel")) {
    panel = element("div", "", "disclosure-panel");
    const content = element("div", "", "disclosure-content");
    while (summary.nextSibling) content.append(summary.nextSibling);
    panel.append(content);
    details.append(panel);
  }

  const running = disclosureAnimations.get(details);
  const opening = running ? !running.opening : !details.open;
  const from = details.open ? panel.getBoundingClientRect().height : 0;
  running?.animation.cancel();
  disclosureAnimations.delete(details);

  if (!opening && panel.contains(document.activeElement)) summary.focus({ preventScroll: true });
  panel.inert = !opening;
  details.toggleAttribute("data-closing", !opening);
  if (reduceMotion.matches) {
    details.open = opening;
    details.removeAttribute("data-closing");
    return;
  }

  details.open = true;
  const to = opening ? panel.firstElementChild.getBoundingClientRect().height : 0;
  const animation = panel.animate(
    [{ height: `${from}px` }, { height: `${to}px` }],
    { duration: 320, easing: "cubic-bezier(.22,.72,.26,1)" }
  );
  disclosureAnimations.set(details, { animation, opening });
  animation.onfinish = () => {
    if (disclosureAnimations.get(details)?.animation !== animation) return;
    details.open = opening;
    details.removeAttribute("data-closing");
    disclosureAnimations.delete(details);
  };
}

function categoryUrl(id) {
  return pageCategory ? `${id}.html` : `cultures/${id}.html`;
}

function anchor(label, href, className) {
  const link = element("a", label, className);
  link.href = href;
  return link;
}

function imageReference(photo) {
  const numbers = new Intl.NumberFormat("fr-CA");
  const commons = photo.source?.startsWith("https://commons.wikimedia.org/");
  const details = [
    "image numérique",
    photo.width && photo.height ? `${numbers.format(photo.width)} × ${numbers.format(photo.height)} pixels` : "",
    photo.date || "[s.d.]",
    photo.collection || (commons ? "Wikimedia Commons" : ""),
    photo.fromDeck ? "image du diaporama de Henry" : "",
  ].filter(Boolean).join(", ");
  return [photo.author || "[ANONYME]", photo.caption.replace(/\.$/, ""), photo.source, {
    kind: "images",
    details,
    consulted: photo.consulted || (photo.fromDeck ? "6 décembre 2026" : undefined),
    license: photo.license,
    licenseUrl: photo.licenseUrl,
  }];
}

function renderMediagraphy() {
  const references = [
    ...topics.flatMap((topic) => topic.sources),
    ...window.expo.otherReferences,
    ...Object.values(factImages).map(imageReference),
  ];
  const kinds = [
    ["periodicals", "Périodiques"],
    ["sites", "Sites Internet"],
    ["documents", "Documents numérisés"],
    ["audiovisual", "Documents audiovisuels"],
    ["images", "Images, illustrations et photographies"],
    ["tools", "Outils d’intelligence artificielle"],
  ];
  const groups = document.querySelector("#source-groups");
  for (const [kind, title] of kinds) {
    const entries = references.filter((reference) => (reference[3]?.kind ?? "sites") === kind);
    const section = element("section", "", "reference-group");
    section.append(element("h3", `${groups.childElementCount + 1}. ${title}`), sourceList(entries));
    groups.append(section);
  }

  const bibliography = document.querySelector("#bibliography");
  let wasOpen;
  window.addEventListener("beforeprint", () => {
    wasOpen ??= bibliography.open;
    bibliography.open = true;
  });
  window.addEventListener("afterprint", () => {
    if (wasOpen !== undefined) bibliography.open = wasOpen;
    wasOpen = undefined;
  });
}

function photoImage(photo, className) {
  const img = element("img", "", className);
  img.src = assetDirectory + (photo.asset ?? "decouvrir/" + photo.file);
  img.alt = photo.caption;
  if (photo.width) img.width = photo.width;
  if (photo.height) img.height = photo.height;
  return img;
}

function setTopicTheme(surface, topic) {
  surface.dataset.topic = topic;
  if (surface === document.body) document.documentElement.dataset.topic = topic;
  if (topic === "phonk" || (surface === document.body && pageCategory?.id === "masse")) surface.dataset.track = phonkPlayer.track.id;
  else delete surface.dataset.track;
  if (surface === document.body) document.documentElement.dataset.track = phonkPlayer.track.id;
}

function syncBackgroundMusic() {
  const presentation = document.querySelector("#topic-dialog[open]");
  if (activePhonkDemo) {
    const { audio, button } = activePhonkDemo;
    const bounds = button.getBoundingClientRect();
    const showingDemo = presentation
      ? presentation.contains(button)
      : document.body.dataset.topic === "phonk" || (bounds.bottom > 0 && bounds.top < window.innerHeight);
    if (document.hidden || !showingDemo || !button.isConnected) {
      audio.pause();
      activePhonkDemo = null;
    }
  }
  const isReading = Boolean(presentation || document.querySelector(".fact-morph[open]"));
  phonkPlayer.focus(isReading);
  ambientPlayers.forEach((player) => player.focus(isReading));

  if (presentation) {
    const level = Number(presentation.dataset.phonkProximity);
    if (level > 0) phonkPlayer.prepare();
    phonkPlayer.approach(level);
    const gtaLevel = presentation.dataset.topic === "gta" ? 1 : 0;
    phonkPlayer.mix(activePhonkDemo ? 0 : 1 - gtaLevel, Boolean(activePhonkDemo));
    gtaPlayer?.approach(gtaLevel);
    celinePlayer?.approach(presentation.dataset.topic === "celine" ? 1 : 0);
    return;
  }
  if (window.scrollY <= 24) {
    phonkPlayer.approach(0, true);
    phonkPlayer.mix(1);
    ambientPlayers.forEach((player) => player.approach(0));
    return;
  }
  const levelFor = (topic) => {
    const section = document.getElementById(topic);
    if (!section) return 0;
    const bounds = section.getBoundingClientRect();
    const center = window.innerHeight * .52;
    const distance = Math.max(0, bounds.top - center, center - bounds.bottom);
    const fadeDistance = Math.min(112, window.innerHeight * .12);
    return Math.max(0, Math.min(1, 1 - distance / fadeDistance));
  };
  const gtaLevel = levelFor("gta");
  phonkPlayer.mix(activePhonkDemo ? 0 : 1 - gtaLevel, Boolean(activePhonkDemo));
  gtaPlayer?.approach(activePhonkDemo ? 0 : gtaLevel);
  celinePlayer?.approach(levelFor("celine"));
  phonkPlayer.approach(levelFor("phonk"));
}

function phonkArtwork(track) {
  const layer = element("div", "", "phonk-artwork");
  layer.dataset.track = track.id;
  const figure = element("img", "", track.cutout ? "phonk-figure" : "phonk-figure phonk-figure-poster");
  figure.alt = track.cutout ? "Personnage en maillot jaune de la référence PASSO BEM SOLTO." : `Visuel de ${track.title}.`;
  figure.src = phonkAssets + track.art;

  const reel = element("figure", "", "phonk-reel");
  const label = element("figcaption", track.video ? "Montage" : "Visuel du morceau", "phonk-reel-label");
  if (track.video && !reduceMotion.matches) {
    const video = element("video");
    video.poster = phonkAssets + "montagem-pegadora.webp";
    video.muted = true;
    video.autoplay = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("aria-hidden", "true");
    video.src = phonkAssets + "montagem-reel.mp4";
    reel.append(video, label);
  } else {
    const image = element("img");
    image.alt = "";
    image.src = phonkAssets + (track.reel || track.art);
    reel.append(image, label);
  }
  layer.append(figure, reel);
  return layer;
}

function updatePhonkStage(stage, track) {
  const changed = stage.dataset.track !== track.id;
  stage.dataset.track = track.id;
  stage.dataset.motion = reduceMotion.matches ? "off" : "on";
  stage.querySelector(".phonk-artwork.is-leaving")?.remove();
  const previous = stage.querySelector(".phonk-artwork");
  const artwork = phonkArtwork(track);
  const intro = stage.querySelector(".topic-intro");
  const label = stage.querySelector(".phonk-track");
  const fly = changed && previous && stage.classList.contains("is-visible")
    && !reduceMotion.matches && typeof artwork.animate === "function";
  label.textContent = track.title;
  stage.insertBefore(artwork, intro);

  if (!fly) {
    previous?.remove();
    return;
  }

  previous.classList.add("is-leaving");
  previous.setAttribute("aria-hidden", "true");
  artwork.classList.add("is-arriving");
  const leaving = previous.animate([
    { transform: "translateX(0) rotate(0)", opacity: 1 },
    { transform: "translateX(32%) rotate(6deg)", opacity: 0 },
  ], { duration: 280, easing: "cubic-bezier(.5,.05,.8,.48)", fill: "forwards" });
  const removePrevious = () => previous.remove();
  leaving.finished.then(removePrevious, removePrevious);
  artwork.animate([
    { transform: "translateX(-24%) rotate(-6deg)", opacity: 0 },
    { transform: "translateX(2%) rotate(1deg)", opacity: 1, offset: 0.82 },
    { transform: "translateX(0) rotate(0)", opacity: 1 },
  ], { duration: 460, delay: 65, easing: "cubic-bezier(.2,.7,.33,1)", fill: "backwards" });
  label.animate([
    { transform: "translateX(-.9rem)", opacity: 0 },
    { transform: "translateX(0)", opacity: 1 },
  ], { duration: 320, easing: "ease-out" });
}

reduceMotion.addEventListener("change", () => {
  document.querySelectorAll(".phonk-stage").forEach((stage) => updatePhonkStage(stage, phonkPlayer.track));
});

function phonkStage(intro) {
  const stage = element("div", "", "phonk-stage");
  const sparks = element("div", "", "phonk-sparks");
  sparks.setAttribute("aria-hidden", "true");

  const status = element("p", phonkPlayer.status, "phonk-status");
  status.hidden = !phonkPlayer.status;
  status.setAttribute("role", "status");
  const controls = element("div", "", "phonk-controls");
  const previous = element("button", "⏮", "phonk-control");
  const toggle = element("button", "⏸", "phonk-control phonk-control-main");
  const next = element("button", "⏭", "phonk-control");
  previous.type = toggle.type = next.type = "button";
  previous.setAttribute("aria-label", "Piste phonk précédente");
  previous.title = "Piste précédente";
  toggle.setAttribute("aria-label", "Mettre en pause la piste phonk");
  toggle.title = "Mettre en pause";
  next.setAttribute("aria-label", "Piste phonk suivante");
  next.title = "Piste suivante";
  previous.addEventListener("click", () => phonkPlayer.previous());
  toggle.addEventListener("click", () => {
    const paused = phonkPlayer.togglePlayback();
    toggle.textContent = paused ? "▶" : "⏸";
    toggle.setAttribute("aria-label", paused ? "Reprendre la piste phonk" : "Mettre en pause la piste phonk");
    toggle.title = paused ? "Reprendre" : "Mettre en pause";
  });
  next.addEventListener("click", () => phonkPlayer.next());
  controls.append(previous, toggle, next);
  intro.querySelector(".topic-intro-copy").append(element("p", "", "phonk-track"), controls, status);
  stage.append(sparks, intro);
  updatePhonkStage(stage, phonkPlayer.track);
  const entrance = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    stage.classList.add("is-visible");
    entrance.disconnect();
  }, { threshold: 0.15 });
  entrance.observe(stage);
  return stage;
}

function appendPhonkDemo(personal, { audio: file, note, inspiration }) {
  const audio = element("audio");
  audio.hidden = true;
  audio.preload = "none";
  audio.src = phonkAssets + file;

  const button = element("button", "▶ Blast Phonk", "button phonk-demo-button");
  button.type = "button";
  const status = element("p", "Impossible de lire l’extrait audio.");
  status.hidden = true;
  status.setAttribute("role", "status");
  const demo = { audio, button };

  button.addEventListener("click", () => {
    status.hidden = true;
    audio.currentTime = 0;
    audio.play().catch((error) => {
      if (error.name !== "AbortError") status.hidden = false;
    });
  });
  audio.addEventListener("play", () => {
    if (activePhonkDemo !== demo) activePhonkDemo?.audio.pause();
    activePhonkDemo = demo;
    syncBackgroundMusic();
  });
  const releaseBackgroundMusic = () => {
    if (activePhonkDemo !== demo || !(audio.paused || audio.ended || audio.error)) return;
    activePhonkDemo = null;
    syncBackgroundMusic();
  };
  audio.addEventListener("pause", releaseBackgroundMusic);
  audio.addEventListener("ended", releaseBackgroundMusic);
  audio.addEventListener("error", releaseBackgroundMusic);

  const credit = element("p", note);
  credit.append(" ", sourceLink(inspiration));
  personal.append(button, audio, status, credit);
}

function syncDialogScroll() {
  const dialogOpen = Boolean(document.querySelector("dialog[open]"));
  document.documentElement.classList.toggle("dialog-open", dialogOpen);
  syncBackgroundMusic();
}

function showMorphFact(button, heading, description, photo, topic, sourceIndexes, reference) {
  const dialog = element("dialog", "", "fact-morph");
  dialog.setAttribute("aria-labelledby", `${button.id}-heading`);
  dialog.dataset.category = topic.category;
  setTopicTheme(dialog, topic.id);
  const panel = element("div", "", "fact-morph-panel");
  const surface = element("div", "", "fact-morph-surface");
  surface.setAttribute("aria-hidden", "true");
  const header = element("header", "", "fact-morph-header");
  const title = element("h2", heading);
  title.id = `${button.id}-heading`;
  const close = element("button", "Fermer ×", "close-button");
  close.type = "button";
  const copy = element("div", "", "fact-morph-copy");
  copy.append(element("p", description));
  if (photo) {
    const figure = element("figure", "", "fact-figure");
    const image = photoImage(photo);
    image.decoding = "async";
    if (photo.crop) {
      const frame = element("div", "", "fact-photo-crop");
      frame.style.aspectRatio = `${photo.width} / ${photo.crop.height}`;
      image.style.top = `${-100 * photo.crop.top / photo.crop.height}%`;
      frame.append(image);
      figure.append(frame);
    } else {
      figure.append(image);
    }
    const caption = element("figcaption", photo.caption);
    if (photo.detailUrl) caption.append(" ", sourceLink(["Voir le document en entier", photo.detailUrl]));
    figure.append(caption);
    copy.append(figure);
  }
  if (reference) {
    const figure = element("figure", "", "fact-reference");
    const list = element("ul");
    reference.items.forEach((item) => list.append(element("li", item)));
    figure.append(element("figcaption", reference.heading), list, sourceLink(reference.source));
    copy.append(figure);
  }
  const sources = element("ul", "", "fact-sources");
  for (const index of sourceIndexes) {
    const [author, title, url] = topic.sources[index];
    const item = element("li");
    item.append(sourceLink([`${author} · ${title.trim()}`, url]));
    sources.append(item);
  }
  copy.append(element("h3", sourceIndexes.length === 1 ? "Source" : "Sources"), sources);
  header.append(title, close);
  panel.append(surface, header, copy);
  dialog.append(panel);
  document.body.append(dialog);

  const duration = 480;
  const motion = { duration, easing: "cubic-bezier(.22,.72,.26,1)", fill: "both" };
  let animations = [];
  let closing = false;

  function createMorph() {
    const source = button.getBoundingClientRect();
    const destination = panel.getBoundingClientRect();
    const label = button.firstElementChild;
    const labelBounds = label.getBoundingClientRect();
    const titleBounds = title.getBoundingClientRect();
    const buttonStyle = getComputedStyle(button);
    const surfaceStyle = getComputedStyle(surface);
    const labelStyle = getComputedStyle(label);
    const titleStyle = getComputedStyle(title);
    const scale = parseFloat(labelStyle.fontSize) / parseFloat(titleStyle.fontSize);
    const titleX = labelBounds.left - titleBounds.left;
    const titleY = labelBounds.top + labelBounds.height / 2 - titleBounds.top - titleBounds.height / 2;
    const fadeIn = [{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }];

    return [
      surface.animate([
        {
          left: `${source.left - destination.left}px`, top: `${source.top - destination.top}px`,
          width: `${source.width}px`, height: `${source.height}px`,
          backgroundColor: buttonStyle.backgroundColor, borderColor: buttonStyle.borderColor,
          borderRadius: buttonStyle.borderRadius, boxShadow: "none",
        },
        {
          left: "0px", top: "0px", width: `${destination.width}px`, height: `${destination.height}px`,
          backgroundColor: surfaceStyle.backgroundColor, borderColor: surfaceStyle.borderColor,
          borderRadius: surfaceStyle.borderRadius, boxShadow: surfaceStyle.boxShadow,
        },
      ], motion),
      title.animate([
        { transform: `translate(${titleX}px, ${titleY}px) scale(${scale})`, color: labelStyle.color },
        { transform: "none", color: titleStyle.color },
      ], motion),
      copy.animate([
        { opacity: 0, clipPath: "inset(0 0 100% 0)" },
        { opacity: 0, clipPath: "inset(0 0 35% 0)", offset: .5 },
        { opacity: 1, clipPath: "inset(0 0 0% 0)" },
      ], { ...motion, easing: "linear" }),
      close.animate(fadeIn, { ...motion, easing: "linear" }),
    ];
  }

  function dismiss() {
    if (closing) return;
    closing = true;
    dialog.classList.remove("is-visible");
    if (reduceMotion.matches) {
      dialog.close();
      return;
    }
    if (animations.length) {
      animations.forEach((animation) => animation.reverse());
    } else {
      animations = createMorph();
      animations.forEach((animation) => {
        animation.playbackRate = -1;
        animation.currentTime = duration;
        animation.play();
      });
    }
    animations[0].onfinish = () => dialog.close();
  }

  close.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dismiss();
  });
  dialog.addEventListener("close", () => {
    animations.forEach((animation) => animation.cancel());
    button.classList.remove("fact-morph-source");
    dialog.remove();
    syncDialogScroll();
    button.focus({ preventScroll: true });
  });

  dialog.showModal();
  button.classList.add("fact-morph-source");
  syncDialogScroll();
  if (!reduceMotion.matches) {
    animations = createMorph();
    animations[0].onfinish = () => {
      animations.forEach((animation) => animation.cancel());
      animations = [];
    };
  }
  dialog.classList.add("is-visible");
}

function renderFact(heading, description, photo, topic, sourceIndexes, reference) {
  const card = element("li");
  const label = element("h4");
  const button = element("button", "", "fact-button");
  const icon = element("span", "", "fact-icon");
  icon.setAttribute("aria-hidden", "true");
  button.append(element("span", heading), icon);
  button.id = `fact-${++factCount}`;
  button.type = "button";
  button.setAttribute("aria-haspopup", "dialog");
  button.addEventListener("click", () => showMorphFact(button, heading, description, photo, topic, sourceIndexes, reference));
  label.append(button);
  card.append(label, element("p", description, "fact-print"));
  return card;
}

function renderGallery() {
  const grid = document.querySelector("#category-grid");
  categories.forEach((category) => {
    const card = element("article", "", "category-card");
    card.dataset.category = category.id;
    const mark = element("span", category.mark, "category-mark");
    mark.setAttribute("aria-hidden", "true");
    const heading = element("h3");
    const page = categoryUrl(category.id);
    heading.append(anchor(category.name, page, "category-link"));
    const list = element("ul", "", "topic-list");
    topics.forEach((topic) => {
      if (topic.category !== category.id) return;
      const item = element("li");
      item.append(anchor(topic.title, `${page}#${topic.id}`, "topic-link"));
      list.append(item);
    });
    card.append(mark, heading, element("p", category.intro), list);
    grid.append(card);
  });
}

function revealWhenVisible(surface) {
  if (reduceMotion.matches) return;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    surface.classList.add("is-in-view");
    observer.disconnect();
  }, { threshold: .25 });
  observer.observe(surface);
}

function castorStage(article) {
  const stage = element("div", "", "castor-stage");
  const surround = element("div", "", "castor-surround");
  surround.setAttribute("aria-hidden", "true");

  const stickSizes = [[47, 407], [72, 402], [88, 331], [83, 384], [116, 423], [163, 412], [42, 386], [164, 433], [144, 423]];
  const broadSticks = [2, 4, 5, 6, 8, 9];
  const slimSticks = [1, 3, 4, 7];

  function addRow(edge, count, kind, sprites) {
    const row = element("div", "", `castor-row castor-row-${kind}`);
    for (let index = 0; index < count; index += 1) {
      const stick = element("img", "", "castor-stick");
      const direction = Math.random() < .5 ? -1 : 1;
      // Place each twig within its own stretch of the edge to keep the coverage even.
      const jitter = .12 + Math.random() * .76;
      const position = kind === "back"
        ? (index + jitter * .55) / (count - .45)
        : (index + jitter) / count;
      const sprite = sprites[Math.floor(Math.random() * sprites.length)];
      const [width, height] = stickSizes[sprite - 1];
      stick.src = `${assetDirectory}populaire/sticks/stick-${sprite}.webp`;
      stick.alt = "";
      stick.decoding = "async";
      stick.draggable = false;
      stick.width = width;
      stick.height = height;
      stick.style.setProperty("--sprite-ratio", width / height);
      stick.style.setProperty("--along", `${position * 100}%`);
      stick.style.setProperty("--length", .72 + Math.random() * .49);
      stick.style.setProperty("--lean", `${Math.random() * 17}deg`);
      stick.style.setProperty("--direction", direction);
      stick.style.setProperty("--tone", .93 + Math.random() * .17);
      stick.style.setProperty("--delay", `${Math.round(position * 165 + Math.random() * 230)}ms`);
      row.append(stick);
    }
    edge.append(row);
  }

  for (const [side, count] of [["top", 37], ["right", 31], ["bottom", 37], ["left", 31]]) {
    const edge = element("div", "", "castor-edge");
    edge.dataset.side = side;
    addRow(edge, count, "back", broadSticks);
    addRow(edge, count - 5, "front", [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    addRow(edge, 3, "loose", slimSticks);
    surround.append(edge);
  }

  stage.append(surround, article);
  return stage;
}

function immigrationScene(intro, photo, image, topic) {
  intro.classList.add("immigration-intro");
  const visual = element("figure", "", "immigration-photo");
  visual.append(image, element("figcaption", photo.caption));
  intro.append(visual);

  if (topic.id === "quartier-chinois") {
    const street = factImages.gauchetiere;
    const postcard = element("figure", "", "immigration-postcard");
    const streetImage = photoImage(street);
    streetImage.loading = "lazy";
    streetImage.decoding = "async";
    postcard.append(streetImage, element("figcaption", "Rue De La Gauchetière"));
    intro.append(postcard);
  }
  revealWhenVisible(intro);
}

function immigrationTimeline({ title, stops }) {
  const section = element("section", "", "immigration-timeline");
  const track = element("ol", "", "immigration-stops");
  stops.forEach(([name, label], index) => {
    const stop = element("li", "", "immigration-stop");
    stop.style.setProperty("--stop-index", index);
    stop.append(element("b", name), element("span", label));
    track.append(stop);
  });
  section.append(element("h3", title), track);
  revealWhenVisible(section);
  return section;
}

function religionScene(intro, photo, image) {
  intro.classList.add("religion-intro");
  const atmosphere = element("div", "", "religion-atmosphere");
  atmosphere.setAttribute("aria-hidden", "true");
  const visual = element("figure", "", "religion-photo");
  visual.append(image, element("figcaption", photo.caption));
  intro.append(atmosphere, visual);
  revealWhenVisible(intro);
}

function buildGenesisScene(intro) {
  intro.classList.add("alternative-intro", "genesis-intro");
  const rig = element("div", "", "genesis-rig");
  rig.setAttribute("role", "img");
  rig.setAttribute("aria-label", "Illustration d’une Genesis G90 verte sur une route en forêt.");
  const carPoses = [
    ["approach", "genesis-g90-approach.webp"],
    ["gentle", "genesis-g90-gentle.webp"],
    ["pivot", "genesis-g90.png"],
  ];
  const roadLight = element("div", "", "genesis-road-glow");
  const shadow = element("div", "", "genesis-contact-shadow");
  const suspension = element("div", "", "genesis-suspension");
  const animateDrive = !reduceMotion.matches;
  const frames = carPoses.map(([pose, file]) => {
    const frame = element("div", "", `genesis-car genesis-car-${pose}`);
    const image = element("img");
    image.alt = "";
    image.decoding = "async";
    if (pose === "pivot" || animateDrive) image.src = assetDirectory + "alternative/" + file;
    frame.append(image);
    if (animateDrive) {
      const wheelMotion = element("div", "", "genesis-wheel-motion");
      wheelMotion.setAttribute("aria-hidden", "true");
      wheelMotion.append(image.cloneNode());
      frame.append(wheelMotion);
    }
    return frame;
  });
  suspension.append(...frames);
  for (const side of ["near", "far"]) {
    suspension.append(element("span", "", `genesis-headlight genesis-headlight-${side}`));
  }
  rig.append(roadLight, shadow, suspension);

  const particles = element("div", "", "genesis-particles");
  particles.setAttribute("aria-hidden", "true");
  const between = (min, max) => min + Math.random() * (max - min);
  for (let index = 0; index < 27; index++) {
    const fly = element("i", "", index < 12 ? "genesis-firefly is-bright" : "genesis-firefly");
    fly.style.setProperty("--firefly-x", `${between(3, 96)}%`);
    fly.style.setProperty("--firefly-y", `${between(12, 87)}%`);
    fly.style.setProperty("--flight-x", `${between(-48, 52)}px`);
    fly.style.setProperty("--flight-y", `${between(-42, 24)}px`);
    fly.style.setProperty("--flight-time", `${between(4, 8)}s`);
    fly.style.setProperty("--flight-delay", `${between(-8, 0)}s`);
    particles.append(fly);
  }
  intro.append(rig, particles);

  if (animateDrive) {
    intro.classList.add("is-drive-pending");
    const ready = Promise.all(frames.map((frame) => frame.firstElementChild.decode())).then(() => true, () => false);
    ready.then((canAnimate) => {
      if (!canAnimate) intro.classList.remove("is-drive-pending");
    });
    const observer = new IntersectionObserver(([entry]) => {
      intro.classList.toggle("is-live", entry.isIntersecting);
      if (entry.isIntersecting) {
        ready.then((canAnimate) => {
          if (canAnimate && intro.isConnected && intro.classList.contains("is-live")) {
            intro.classList.add("is-in-view");
            intro.classList.remove("is-drive-pending");
          }
        });
      } else if (!intro.isConnected) {
        observer.disconnect();
      }
    }, { threshold: .18 });
    observer.observe(intro);
  }
}

function katajjaniqDiagram(media) {
  const diagram = element("figure", "", "katajjaniq-diagram");
  diagram.append(element("figcaption", "Deux voix en alternance"));
  const voices = element("div", "", "katajjaniq-voices");
  voices.setAttribute("role", "img");
  voices.setAttribute("aria-label", "Schéma du rythme : une voix lance le son, l’autre lui répond, et l’alternance se répète.");
  ["Voix A", "Voix B"].forEach((label, voiceIndex) => {
    const voice = element("div", "", "katajjaniq-voice");
    voice.setAttribute("aria-hidden", "true");
    voice.append(element("span", label));
    for (let beat = 0; beat < 8; beat++) {
      const pulse = element("i", "", "katajjaniq-beat");
      if (beat % 2 === voiceIndex) {
        pulse.classList.add("katajjaniq-accent");
        pulse.style.setProperty("--beat-delay", `${beat * .36}s`);
      }
      voice.append(pulse);
    }
    voices.append(voice);
  });
  diagram.append(voices);
  if (media) {
    const video = sourceLink(media);
    video.className = "heritage-action";
    diagram.append(video);
  }
  revealWhenVisible(diagram);
  return diagram;
}

function wendakePlaces() {
  const section = element("section", "", "wendake-places");
  const places = element("div", "", "wendake-views");
  const entries = [
    ["wendake", "Onhoüa Chetek8e", "Maison longue au site traditionnel"],
    ["maison", "Ekionkiestha’", "Maison longue nationale près du musée"],
  ];
  entries.forEach(([photo, name, description]) => {
    const figure = element("figure", "", "wendake-view");
    const image = photoImage(factImages[photo]);
    image.loading = "lazy";
    image.decoding = "async";
    const caption = element("figcaption");
    caption.append(element("strong", name), element("span", description));
    figure.append(image, caption);
    places.append(figure);
  });
  section.append(element("h3", "Deux lieux à Wendake"), places);
  revealWhenVisible(section);
  return section;
}

function topicSignal(topic) {
  const signal = element("div", "", "topic-signal");
  signal.append(element("strong", topic.signal), element("span", topic.signalText));
  if (topic.scores) {
    const scores = element("ol", "", "eurovision-scores");
    scores.setAttribute("aria-label", "Résultats de la finale");
    topic.scores.forEach(([name, points]) => {
      const entry = element("li");
      entry.append(element("span", name), element("b", `${points} pts`));
      scores.append(entry);
    });
    signal.append(scores);
  } else if (topic.stops) {
    const route = element("ol", "", "castor-route");
    route.setAttribute("aria-label", "Parcours de la pâtisserie");
    topic.stops.forEach(([city, stop]) => {
      const entry = element("li");
      entry.append(element("b", city), element("span", stop));
      route.append(entry);
    });
    signal.append(route);
  }
  return signal;
}

function renderTopic(container, topic, titleId, includeOral) {
  setTopicTheme(container, topic.id);
  const intro = element("header", "", "topic-intro");
  const introCopy = element("div", "", "topic-intro-copy");
  const title = element("h2", topic.title);
  title.id = titleId;
  title.tabIndex = -1;
  introCopy.append(element("p", topic.place, "eyebrow"), title, element("p", topic.tagline, "topic-tagline"));
  intro.append(introCopy);
  if (topic.id === "celine" && celinePlayer) {
    introCopy.append(element("p", celinePlayer.track.title, "celine-song"));
  }
  if (topic.id === "gta") {
    const logo = element("img", "", "gta-logo");
    logo.src = assetDirectory + "gta-vi-logo.svg";
    logo.alt = "";
    logo.width = 512;
    logo.height = 389;
    intro.classList.add("topic-intro-gta");
    intro.append(logo);
  } else if (topic.id === "genesis") {
    buildGenesisScene(intro);
  } else {
    const photo = topic.heroPhoto ?? factImages[topicVisuals[topic.id]];
    if (photo) {
      const image = photoImage(photo, "topic-portrait");
      image.loading = includeOral || topic.id === "celine" ? "eager" : "lazy";
      image.decoding = "async";
      if (topic.category === "populaire") {
        intro.classList.add("popular-intro");
        const visual = element("div", "", "popular-visual");
        visual.append(image);
        intro.append(visual);
        revealWhenVisible(intro);
      } else if (topic.category === "autochtone") {
        intro.classList.add("heritage-intro");
        const visual = element("figure", "", "heritage-visual");
        visual.append(image);
        if (topic.id === "wendake") {
          visual.append(element("figcaption", "Hôtel-Musée des Premières Nations"));
        }
        intro.append(visual);
        revealWhenVisible(intro);
      } else if (topic.category === "immigrante") {
        immigrationScene(intro, photo, image, topic);
      } else if (topic.category === "religieuse") {
        religionScene(intro, photo, image);
      } else if (topic.id === "eurocom") {
        intro.classList.add("alternative-intro", "eurocom-intro");
        const visual = element("div", "", "eurocom-visual");
        visual.append(image);
        intro.append(visual);
        revealWhenVisible(intro);
      } else {
        intro.append(image);
      }
    }
  }

  const signal = topicSignal(topic);

  const facts = element("section", "", "topic-facts");
  const factsList = element("ul", "", "facts-list");
  topic.facts.forEach(([heading, description, sourceIndexes, reference], index) => {
    const photo = factImages[factVisuals[topic.id]?.[index]] ?? window.expo.topicFactVisuals?.[topic.id]?.[index];
    factsList.append(renderFact(heading, description, photo, topic, sourceIndexes, reference));
  });
  facts.append(element("h3", "À découvrir"), factsList);

  const connection = element("section", "", "topic-connection");
  connection.append(element("h3", topic.connectionHeading ?? "Au Québec et au Canada"), element("p", topic.local));

  const personal = element("aside", "", "topic-personal");
  personal.append(element("h3", `Lien personnel · ${topic.author}`));
  for (const paragraph of [topic.personal].flat()) {
    personal.append(element("p", paragraph));
  }
  if (topic.demo) appendPhonkDemo(personal, topic.demo);

  const lead = topic.id === "phonk" ? phonkStage(intro) : intro;
  const heritageDetail = topic.id === "katajjaniq"
    ? katajjaniqDiagram(topic.media)
    : topic.id === "wendake" ? wendakePlaces() : null;
  container.replaceChildren(lead, signal);
  if (heritageDetail) container.append(heritageDetail);
  if (topic.timeline) container.append(immigrationTimeline(topic.timeline));
  container.append(connection, facts, personal);
  if (topic.media && topic.id !== "katajjaniq") {
    const link = sourceLink(topic.media);
    link.className = "media-link";
    container.append(link);
  }
  if (includeOral) container.append(disclosure("Repère pour l’oral", element("p", topic.oral), "topic-extra"));
  container.append(disclosure("Sources de cette fiche", sourceList(topic.sources), "topic-extra"));
  return title;
}

function renderCategoryPage(category, entries) {
  const page = document.querySelector("#culture-topics");
  const jumpLinks = document.querySelector("#topic-jump-links");
  const navigation = document.querySelector("#culture-navigation");
  document.querySelector("#culture-intro").textContent = category.intro;
  document.querySelector("#culture-mark").textContent = category.mark;

  entries.forEach((topic) => {
    const article = element("article", "", "culture-topic");
    article.id = topic.id;
    const titleId = `${topic.id}-titre`;
    article.setAttribute("aria-labelledby", titleId);
    renderTopic(article, topic, titleId, false);
    if (topic.id === "gta") {
      const stage = element("div", "", "gta-stage");
      const cast = element("div", "", "gta-cast");
      cast.setAttribute("aria-hidden", "true");
      stage.append(cast, article);
      page.append(stage);
    } else if (topic.id === "queues-de-castor") {
      page.append(castorStage(article));
    } else {
      page.append(article);
    }
    jumpLinks.append(anchor(topic.title, `#${topic.id}`, "button button-ghost"));
  });
  updateThemeOnScroll(page);

  categories.forEach((entry) => {
    const link = anchor(entry.name, categoryUrl(entry.id));
    if (entry === category) link.setAttribute("aria-current", "page");
    navigation.append(link);
  });

  const linkedTopic = entries.find((topic) => `#${topic.id}` === location.hash);
  if (linkedTopic) {
    requestAnimationFrame(() => {
      if (location.hash === `#${linkedTopic.id}`) document.getElementById(linkedTopic.id).scrollIntoView();
    });
  }
}

function updateThemeOnScroll(page) {
  const articles = page.querySelectorAll(".culture-topic");
  const gtaStage = page.querySelector(".gta-stage");
  const cast = gtaStage?.querySelector(".gta-cast");
  let progress = 0;
  let destination = 0;
  let animationFrame = 0;
  let previousTime = 0;

  function paintCast() {
    const ease = (value) => value * value * (3 - 2 * value);
    const slide = progress < .52
      ? ease(progress / .52)
      : 1 - .45 * ease((progress - .52) / .48);
    gtaStage.style.setProperty("--slide", slide.toFixed(4));
    gtaStage.style.setProperty("--lift", progress.toFixed(4));
    gtaStage.dataset.layer = progress >= .64 ? "front" : "back";
    const pose = progress < .66 ? 0 : progress < .86 ? 1 : 2;
    gtaStage.style.setProperty("--pose", (pose * 50) + "%");
  }

  function animateCast(time) {
    const step = Math.min(time - previousTime, 64) / 1600;
    previousTime = time;
    progress += Math.sign(destination - progress) * Math.min(step, Math.abs(destination - progress));
    paintCast();
    animationFrame = progress === destination ? 0 : requestAnimationFrame(animateCast);
  }

  function syncCast() {
    const { top, bottom, height } = cast.getBoundingClientRect();
    const viewport = window.innerHeight;
    const center = top + height / 2;
    if (center > viewport * .15 && center < viewport * .68) destination = 1;
    else if (center > viewport * .84 || center < viewport * .03) destination = 0;

    if (bottom <= 0 || top >= viewport || reduceMotion.matches) {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      progress = destination;
      paintCast();
    } else if (!animationFrame && progress !== destination) {
      previousTime = performance.now();
      animationFrame = requestAnimationFrame(animateCast);
    }
  }
  const phonk = document.querySelector("#phonk");
  let scheduled = false;

  function applyTheme() {
    scheduled = false;
    const readingLine = window.innerHeight * 0.42;
    if (cast) syncCast();
    let active;
    for (const article of articles) {
      if (article.getBoundingClientRect().top > readingLine) break;
      active = article.dataset.topic;
    }
    const theme = active ?? "";
    if (document.body.dataset.topic !== theme) setTopicTheme(document.body, theme);
    if (phonk) {
      const bounds = phonk.getBoundingClientRect();
      const center = window.innerHeight * 0.42;
      const distance = Math.max(0, bounds.top - center, center - bounds.bottom);
      const blend = Math.max(0, Math.min(1, 1 - distance / Math.max(1, window.innerHeight * 2.5)));
      document.body.style.setProperty("--phonk-blend", `${Math.round(blend * 100)}%`);
    } else {
      document.body.style.removeProperty("--phonk-blend");
    }
    syncBackgroundMusic();
  }

  function scheduleTheme() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(applyTheme);
  }

  window.addEventListener("scroll", scheduleTheme, { passive: true });
  window.addEventListener("resize", scheduleTheme);
  new ResizeObserver(scheduleTheme).observe(page);
  scheduleTheme();
}

function setupPresentation(entries) {
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="topic-dialog" class="is-presenting" aria-labelledby="topic-title">
      <div class="dialog-shell">
        <header class="dialog-header">
          <p id="topic-context"></p>
          <button id="close-topic" class="close-button" type="button">Fermer <span aria-hidden="true">×</span></button>
        </header>
        <div class="dialog-body" id="topic-body"></div>
        <footer class="dialog-footer">
          <button type="button" id="previous-topic" class="button button-small">Précédent</button>
          <span id="topic-position" aria-live="polite"></span>
          <button type="button" id="next-topic" class="button button-small">Suivant</button>
        </footer>
      </div>
    </dialog>`);
  const dialog = document.querySelector("#topic-dialog");
  const body = document.querySelector("#topic-body");
  const context = document.querySelector("#topic-context");
  const position = document.querySelector("#topic-position");
  const previous = document.querySelector("#previous-topic");
  const next = document.querySelector("#next-topic");
  const presentation = document.querySelector("#start-presentation");
  const phonkIndex = entries.findIndex((topic) => topic.id === "phonk");
  let current = 0;

  function showTopic() {
    const topic = entries[current];
    const category = categories.find((entry) => entry.id === topic.category);
    dialog.dataset.category = category.id;
    setTopicTheme(dialog, topic.id);
    dialog.dataset.phonkProximity = phonkIndex < 0 ? 0 : Math.max(0, 1 - Math.abs(current - phonkIndex) / 1.5);
    context.textContent = `Présentation · ${category.name}`;
    position.textContent = `${current + 1} / ${entries.length}`;
    previous.setAttribute("aria-disabled", current === 0);
    next.textContent = current === entries.length - 1 ? "Terminer" : "Suivant";
    body.scrollTop = 0;
    return renderTopic(body, topic, "topic-title", true);
  }

  function step(offset) {
    const target = current + offset;
    if (target === entries.length) dialog.close();
    else if (target >= 0) {
      current = target;
      showTopic().focus({ preventScroll: true });
      if (!reduceMotion.matches) {
        body.getAnimations().filter((animation) => animation.id === "topic-arrival").forEach((animation) => animation.cancel());
        const arrival = body.animate(
          [{ opacity: .35, translate: `${offset * .65}rem 0` }, { opacity: 1, translate: "0" }],
          { duration: 270, easing: "ease-out" }
        );
        arrival.id = "topic-arrival";
      }
      syncBackgroundMusic();
    }
  }

  presentation.hidden = false;
  presentation.addEventListener("click", () => {
    current = 0;
    const title = showTopic();
    dialog.showModal();
    body.scrollTop = 0;
    syncDialogScroll();
    title.focus({ preventScroll: true });
  });
  document.querySelector("#close-topic").addEventListener("click", () => dialog.close());
  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  dialog.addEventListener("close", syncDialogScroll);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!offset) return;
    event.preventDefault();
    step(offset);
  });
}

if (pageCategory) {
  const entries = topics.filter((topic) => topic.category === pageCategory.id);
  renderCategoryPage(pageCategory, entries);
} else {
  renderGallery();
  renderMediagraphy();
}
