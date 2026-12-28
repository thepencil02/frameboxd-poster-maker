# FrameBoxd — Movie, Show & Anime Poster Maker

Turn any still from a movie, TV show, or anime into a clean cinema poster with:
- Automatic **title, release year, director/creator, and complete-sentence description**
  - Movies: Letterboxd (when running local `start-server.ps1`), iTunes Film DB, Wikipedia
  - Anime: **MyAnimeList (Jikan API)**
  - Shows: **TVMaze**
- **Auto-matched movie typography** (20 curated Google Fonts paired to iconic titles & genres)
- **Gradient background engine** (choose between **Image Colors**, **Movie Theme**, or **Custom** with Linear, Radial, or Ambient Mesh gradients)
- **Top-center color palette bar** adapting cleanly across `2:3`, `4:5`, and `1:1` aspect ratios with zero text overlap
- Subtle **`AKSHAY PATGAR`** bottom-center watermark (`Times New Roman`, 50% opacity)
- High-resolution **PNG export** & native Android share sheet

## Download Android APK
Go to the **[Releases](https://github.com/thepencil02/frameboxd-poster-maker/releases/latest)** page and download **`FrameBoxd.apk`**.

1. Tap `FrameBoxd.apk` to download on your Android phone.
2. Open it and allow **Install from unknown sources** if prompted.
3. Tap **Install** and launch **FrameBoxd**!

## Run on PC
- **Quick launch:** Double-click `index.html`.
- **Full live Letterboxd mode:** Run `powershell -ExecutionPolicy Bypass -File .\start-server.ps1` and open `http://localhost:8080/`.
