// js/app.js — Alpine store, routing, data loading

document.addEventListener('alpine:init', () => {
  Alpine.store('app', {
    data: null,
    trailId: null,
    catalogOpened: false,
    walks: [],
    loading: true,
    error: null,
    currentRoute: 'map',
    showFilter: false,
    headerTitle: 'Map',
    filterSettings: { type: { flora: true, fauna: true }, trail: 'all', sortBy: 'alphabetical' },
    _routeParams: {},
    _mapHidden: false,

    async init() {
      const templateNames = [
        'trails', 'map', 'overview', 'catalog', 'campus', 'species', 'history', 'info'
      ];

      const [dataRes, ...tplResults] = await Promise.allSettled([
        fetch('data.json'),
        ...templateNames.map(name =>
          fetch('templates/' + name + '.html').then(function(r) {
            if (!r.ok) throw new Error('Template ' + name + ': HTTP ' + r.status);
            return r.text();
          })
        )
      ]);

      if (dataRes.status === 'fulfilled' && dataRes.value.ok) {
        try {
          var text = await dataRes.value.text();
          this.data = JSON.parse(text);
        } catch (e) {
          console.error('[HC Garden] Data parse error:', e);
          this.error = 'Failed to load data. Please refresh.';
          this.loading = false;
          return;
        }
      } else {
        console.error('[HC Garden] Init error:', dataRes.reason || dataRes.value);
        this.error = 'Failed to load data. Please refresh.';
        this.loading = false;
        return;
      }

      for (const [id, trail] of Object.entries(this.data.map)) {
        for (const [key, stop] of Object.entries(trail.route)) {
          stop.imageRef = 'assets/stops/' + id + '_' + key + '.jpg';
        }
      }

      this.walks = indexWalks(this.data);
      tplResults.forEach(function(result, i) {
        const html = result.status === 'fulfilled' ? result.value : '';
        if (html) {
          const container = document.getElementById('route-' + templateNames[i]);
          if (container) {
            container.innerHTML = html;
            Alpine.initTree(container);
          }
        }
      });

      this.loading = false;
      var mapEl = document.getElementById('route-map');
      Object.assign(mapEl.style, {
        position: 'absolute',
        top: '0',
        left: '0',
        width: '100%',
        height: '100%',
        zIndex: '0'
      });
      var coverEl = document.getElementById('route-map-cover');
      Object.assign(coverEl.style, {
        position: 'absolute',
        top: '0',
        left: '0',
        width: '100%',
        height: '100%',
        background: 'white',
        zIndex: '1',
        transition: 'opacity 0.2s ease'
      });
      this._mapHidden = true;
      this._handleHash();
      window.addEventListener('popstate', () => this._handleHash());
    },

    _handleHash() {
      const hash = window.location.hash || '#trails';
      const parsed = parseRoute(hash);
      this.trailId = parsed.screen === 'trails' && this.walks.some(w => w.id === parsed.trailId)
        ? parsed.trailId : null;
      if (parsed.screen === 'catalog') this.catalogOpened = true;
      this.currentRoute = parsed.screen;
      const routeContainer = document.getElementById('route-' + parsed.screen);
      if (routeContainer) routeContainer.scrollTop = 0;
      this.showFilter = (parsed.screen === 'map' || parsed.screen === 'catalog');
      this._setMapVisible(parsed.screen === 'map' || parsed.screen === 'overview');
      if (parsed.screen === 'overview') {
        this._resolveOverviewParams(parsed);
      }
      if (parsed.screen === 'species') {
        this._resolveSpeciesParams(parsed);
      }
      if (parsed.screen === 'overview' && this._routeParams.title) {
        this.headerTitle = this._routeParams.title;
      } else if (parsed.screen === 'species' && this._routeParams.details?.name) {
        this.headerTitle = this._routeParams.details.name;
      } else {
        this.headerTitle = HEADER_TITLES[parsed.screen] || parsed.screen;
      }
    },

    focusTrail(id) {
      this.navigate('map', '#map');
      requestAnimationFrame(() => {
        window.dispatchEvent(new CustomEvent('focus-trail', {detail:id}));
      });
    },

    navigate(screen, hash) {
      window.history.pushState(null, '', hash);
      this._handleHash();
    },

    _setMapVisible(visible) {
      var cover = document.getElementById('route-map-cover');
      if (!cover) return;
      if (visible && this._mapHidden) {
        cover.style.opacity = '0';
        cover.style.pointerEvents = 'none';
        this._mapHidden = false;
        requestAnimationFrame(() => {
          window.dispatchEvent(new CustomEvent('map-visible'));
        });
      } else if (!visible && !this._mapHidden) {
        cover.style.opacity = '1';
        cover.style.pointerEvents = '';
        this._mapHidden = true;
      }
    },

    _resolveOverviewParams(parsed) {
      if (!this.data || !this.data['map']) return;
      const { trailId, routeId } = parsed;
      const trail = this.data['map'][trailId];
      if (trail && trail.route && trail.route[routeId]) {
        let route = trail.route[routeId];
        this._routeParams = {
          trailId, routeId,
          campusView: route.campusView,
          photoReview: route.campusView || ['trail-02/route-02', 'trail-03/route-15'].includes(trailId + '/' + routeId),
          keys: Object.keys(trail.route),
          index: Object.keys(trail.route).indexOf(routeId),
          title: route.title,
          url: route.imageRef,
          points: (route.points || []).map(p => ({
            ...p,
            ...(p.params || {}),
            name: p.params ? p.params.name : undefined
          }))
        };
      }
    },

    _resolveSpeciesParams(parsed) {
      const { id } = parsed;
      if (id && this.data && this.data['flora&fauna'] && this.data['flora&fauna'][id]) {
        this._routeParams = { details: this.data['flora&fauna'][id] };
      }
    }
  });
});
