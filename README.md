# Matrix News 3D

A 3D global news viewport that visualizes real-time news stories as interactive particles orbiting a virtual Earth using Three.js and WebGL.

<!-- ![Screenshot](screenshot.png) -->

## Features

- 3D Earth with orbiting news story particles
- Real-time news visualization with category-based coloring
- Interactive controls: speed, story count, altitude, auto-orbit
- Hover to preview news stories
- Mapbox geocoding integration for location-based placement
- Breaking news highlighting with priority thresholds
- Story collision avoidance with repulsion physics
- Responsive design with control panel

## Tech Stack

- HTML5 Canvas / WebGL
- Three.js (3D rendering)
- Vanilla JavaScript
- Mapbox Geocoding API (optional)
- CSS3

## Getting Started

### Prerequisites

- A modern browser with WebGL support
- (Optional) A Mapbox API token for geocoding

### Run

Open `index.html` in your browser, or serve it with any static file server:

```bash
# Using Python
python3 -m http.server 8000

# Using Node
npx serve .
```

Then open `http://localhost:8000` in your browser.

### Environment Variables

| Variable | Description |
|----------|-------------|
| `MAPBOX_TOKEN` | Mapbox API token for geocoding news locations |
| `MAPBOX_STYLE` | Mapbox style URL (default: dark-v11) |

## Project Structure

```
matrix_background/
  index.html       # Main HTML page with canvas and controls
  script.js        # 3D scene setup, news visualization logic
  style.css        # UI styling and control panel
  newssample.png   # Sample news image asset
```

## Contributing

PRs welcome.

## License

MIT

---

Built by Armando Diaz Silverio
