// js/components/map-filter-bar.js
document.addEventListener('alpine:init', () => {
  Alpine.data('mapFilterBar', () => ({
    get settings() { return Alpine.store('app').filterSettings; },
    typeOptions: [
      { id: 'flora', name: 'Flora' },
      { id: 'fauna', name: 'Fauna' }
    ],
    trailOptions: [
      { id: 'all', name: 'All trails' },
      { id: 'trail-01', name: 'Jing Xian' },
      { id: 'trail-02', name: 'Kong Chian' },
      { id: 'trail-03', name: 'Kah Kee' }
    ],
    toggleType(id) {
      const t = this.settings.type;
      if (t[id] && !t[id === 'flora' ? 'fauna' : 'flora']) return;
      this._commit({ type: { [id]: !t[id] } });
    },
    setTrail(id) {
      this._commit({ trail: id });
    },
    _commit(patch) { Alpine.store('app').commitFilterSettings(patch); }
  }));
});
