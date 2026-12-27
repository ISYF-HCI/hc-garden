// Build a separate index before Leaflet adds marker references to the data.
function indexWalks(data) {
  const covers = {
    'trail-01': ['route-10','route-03','route-06'],
    'trail-02': ['route-08','route-04','route-03'],
    'trail-03': ['route-01','route-08','route-13']
  };
  return Object.entries(data.map).map(([id, trail]) => {
    const [title, area] = trail.name.replace(/\)$/, '').split(' (');
    const plants = new Set();
    const stops = Object.entries(trail.route).map(([key, stop]) => {
      const names = new Set();
      for (const point of stop.points || []) {
        const code = point.params?.name;
        const entry = data['flora&fauna'][code];
        if (!entry) continue;
        if (code.startsWith('flora-')) plants.add(code);
        names.add(entry.name);
      }
      return { key, title:stop.title, image:stop.imageRef, count:names.size,
        names:[...names].join(' '), href:'#map/overview/' + id + '/' + key };
    });
    const photos = (covers[id] || Object.keys(trail.route).slice(0,3))
      .map(key => trail.route[key]).filter(Boolean);
    return {id, title, area, stops, photos, plantCount:plants.size, color:trail.color,
      search:[trail.name,...stops.map(s => s.title+' '+s.names)].join(' ').toLowerCase()};
  });
}

document.addEventListener('alpine:init', () => {
  Alpine.data('walkExplorer', () => ({
    area:'All', query:'', saved:[], onlySaved:false,
    init() {
      try {
        const saved = JSON.parse(localStorage.getItem('hc.savedTrails'));
        if (Array.isArray(saved)) this.saved = saved;
      } catch { /* Storage may be unavailable in a private webview. */ }
    },
    get selected() { return this.$store.app.trailId; },
    get visibleWalks() {
      return this.$store.app.walks.filter(w => this.selected ? w.id === this.selected :
        (this.area === 'All' || w.area === this.area) &&
        (!this.onlySaved || this.saved.includes(w.id)) &&
        w.search.includes(this.query.trim().toLowerCase()));
    },
    toggleSaved(id) {
      this.saved = this.saved.includes(id) ? this.saved.filter(s => s !== id) : [...this.saved,id];
      try { localStorage.setItem('hc.savedTrails', JSON.stringify(this.saved)); } catch {}
    }
  }));
});
