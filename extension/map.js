// Runs in the page's main world. DoorDash paints its Mapbox route layers with
// a theme token, which dark mode flips to near-white; dark.css then inverts
// the map canvas, turning the route dark gray. Paint those overlay lines black
// in dark mode so the inverted canvas shows them white.
(() => {
  window.__ddDarkMapStop?.();

  const ROUTE_DARK = '#000000';
  const ROUTE_LIGHT = '#191919';
  const maps = new WeakMap();

  function findMap(el) {
    const fiberKey = Object.keys(el).find((k) => k.startsWith('__reactFiber'));
    const seen = new Set();
    let found = null;
    const visit = (o, depth) => {
      if (found || !o || typeof o !== 'object' || seen.has(o) || depth > 6) return;
      seen.add(o);
      if (typeof o.getStyle === 'function' && typeof o.setPaintProperty === 'function') {
        found = o;
        return;
      }
      for (const k of Object.keys(o)) {
        if (k === 'return' || k === '_owner') continue;
        try {
          visit(o[k], depth + 1);
        } catch {}
      }
    };
    for (let f = el[fiberKey], i = 0; f && i < 30 && !found; f = f.return, i++) {
      visit(f.memoizedProps, 0);
      visit(f.memoizedState, 0);
      visit(f.stateNode, 0);
    }
    return found;
  }

  const routeColor = () =>
    document.documentElement.classList.contains('dd-dark') ? ROUTE_DARK : ROUTE_LIGHT;

  function isOverlayLine(map, layerId) {
    try {
      const layer = map.getLayer(layerId);
      return layer?.type === 'line' && layer.source !== 'composite';
    } catch {
      return false;
    }
  }

  // DoorDash re-sets the route color several times a second; rewrite it inside
  // the call so no frame renders with the wrong color.
  function intercept(map) {
    const setPaintProperty = map.setPaintProperty;
    map.setPaintProperty = function (layerId, name, value, ...rest) {
      if (name === 'line-color' && isOverlayLine(this, layerId)) value = routeColor();
      return setPaintProperty.call(this, layerId, name, value, ...rest);
    };
    const addLayer = map.addLayer;
    map.addLayer = function (layer, ...rest) {
      if (layer?.type === 'line' && layer.source !== 'composite' && layer.paint) {
        layer = { ...layer, paint: { ...layer.paint, 'line-color': routeColor() } };
      }
      return addLayer.call(this, layer, ...rest);
    };
  }

  function paint(map) {
    const color = routeColor();
    let layers;
    try {
      layers = map.getStyle()?.layers ?? [];
    } catch {
      return;
    }
    for (const layer of layers) {
      // Basemap layers come from the "composite" tileset; overlays like the route use their own sources.
      if (layer.type !== 'line' || layer.source === 'composite') continue;
      if (map.getPaintProperty(layer.id, 'line-color') !== color) {
        map.setPaintProperty(layer.id, 'line-color', color);
      }
    }
  }

  function scan() {
    for (const el of document.querySelectorAll('.mapboxgl-map')) {
      let map = maps.get(el);
      if (!map) {
        map = findMap(el);
        if (!map) continue;
        maps.set(el, map);
        if (!map.__ddDarkIntercepted) {
          map.__ddDarkIntercepted = true;
          intercept(map);
        }
      }
      paint(map);
    }
  }

  const timer = setInterval(scan, 1000);
  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  scan();

  window.__ddDarkMapStop = () => {
    clearInterval(timer);
    observer.disconnect();
  };
})();
