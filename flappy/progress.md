# Progress

## Base
- Phaser.js project scaffold (800x600 canvas, 60fps)
- "How are you feeling?" prompt on canvas
- Text input + Go button below canvas
- Background colour changes based on mood entered (happy → green, sad → blue, angry → orange, anxious → purple, excited → yellow, tired → grey, meh → cool grey, loved → pink, surprised → teal, sick → olive)
- Unrecognised moods show a fallback message
- Lava lamp animation: 7 blobs with thermal convection physics (buoyancy at bottom heat zone, cooling at top), position/velocity-based squish (flat when pooling, stretched when rising), 4-layer rendering (outer glow, mid halo, body, specular highlight), warm glow at bottom simulating heat source, smooth colour lerp between moods
