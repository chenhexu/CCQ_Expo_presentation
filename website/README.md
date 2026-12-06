# Expo culturelle

The site is in `public/`. Open `public/index.html` in a browser to preview it locally. Each culture has a shareable page in `public/cultures/` with its two topics and their sources.

On the homepage, **Mode présentation** covers all 12 topics. On a culture page, **Présenter cette culture** covers its two topics. Use the left and right arrow keys to navigate and Escape to close. The **Repère pour l’oral** panel gives a cue for each topic. Edit the French exhibit text and individual references in `public/content.js`.

The culture pages change color as you scroll from topic to topic. Each topic has its own panel, including the GTA VI logo and a background from Rockstar’s official screenshot gallery. The **À découvrir** facts open in photo popups. Local photos, including the Rockstar image, are in `public/assets/decouvrir/`. Their credits are grouped in the homepage’s Médiagraphie.

The phonk panel shuffles the four supplied tracks and uses the corresponding supplied art. The web copies use matched loudness and play from the beginning, including their original intros. The selected track preloads on the culture page. The volume fades around the phonk topic and stays silent at the top of the page. It drops when presenting and returns three seconds after the last interaction if the phonk topic is still nearby. If the browser blocks audible autoplay, the panel shows a message and a normal click or key press on the page retries playback. Reduced motion uses still images. Assets are in `public/assets/phonk/`.

The character cutout was made with built-in ImageGen. The edit brief was to isolate the same girl from the supplied screenshot, keeping the pose, expression, yellow jersey, dark hair and lime rim light on a transparent background.

## Vercel

Run `vercel` from the `website` folder to create a preview, then run `vercel --prod` for the shareable production site. If importing a Git repository through Vercel, set **Root Directory** to `website`. The Framework Preset is **Other** and the output directory is `public`. No build command or dependencies are required.

Original school documents and reference media are grouped in `../project-materials/`, outside the deployment directory. The site uses its own optimized copies in `public/assets/`.

## Editorial notes

- Chenhe’s six topics come from the text outline. The six topics with developed slides in Henry’s PowerPoint are Genesis, Eurocom, Indian culture in Canada, Montréal’s Chinatown, Raëlism, and Jediism. The original agenda’s Minecraft reference was replaced by phonk in the shared exhibit to follow Chenhe’s outline.
- Henry’s topics, personal examples, and arguments are adapted from the PowerPoint. The site replaces unsupported product superlatives and statistics with claims that can be linked to a source. The Indian immigration entry uses the documented 1914 Komagata Maru incident while keeping Henry’s poutine example.
- Chenhe’s first-person text uses the outline as a starting point. Review any personal wording before presenting.
- The cover at `public/assets/montreal.webp` is an illustration created with the built-in ImageGen tool. The brief was a contemporary, text-free screenprint collage of Montréal, Mount Royal and the Saint-Laurent at dusk in navy, cobalt, cream and marigold.
