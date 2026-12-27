// js/utils.js — Helper functions

function haversineDistance(lat1, lon1, lat2, lon2) {
  var p = 0.017453292519943295; // Math.PI / 180
  var c = Math.cos;
  var a = 0.5 - c((lat2 - lat1) * p) / 2 +
    c(lat1 * p) * c(lat2 * p) *
    (1 - c((lon2 - lon1) * p)) / 2;
  return 12742 * Math.asin(Math.sqrt(a)); // 2 * R; R = 6371 km
}

function formatSciName(sciname) {
  sciname = sciname.charAt(0).toUpperCase() + sciname.toLowerCase().slice(1);
  sciname = sciname.trim();
  if (sciname.endsWith("L.")) {
    sciname = sciname.substr(0, sciname.length - 2);
  }
  let sections = sciname.split(" ");
  let italicise = true;
  let html = '';
  sections.forEach((section) => {
    if (section.startsWith("'")) {
      italicise = !italicise;
    } else if (section.startsWith("(")) {
      italicise = false;
    }
    if (!italicise || section === "var.") {
      html += section + " ";
    } else {
      html += '<i>' + section + ' </i>';
    }
    if (section.endsWith("'")) {
      italicise = !italicise;
    } else if (section.endsWith(")")) {
      italicise = true;
    }
  });
  return html.trim();
}

function convertImgurURL(url, size) {
  if (!url || typeof url !== 'string' || !size) return url;
  if (!url.includes('imgur.com')) return url;
  const dotIndex = url.lastIndexOf('.');
  if (dotIndex === -1) return url;
  const ext = url.slice(dotIndex);
  return url.slice(0, dotIndex) + size + ext;
}

function getFFEntryDetails(dbName, floraFaunaData) {
  if (!floraFaunaData || !dbName) return undefined;
  return floraFaunaData[dbName] || undefined;
}

function parseRoute(hash) {
  if (!hash || hash === '#' || hash === '#map') return { screen: 'map' };
  hash = hash.replace(/^#/, '');
  const parts = hash.split('/');
  if (parts[0] === 'map') {
    if (parts[1] === 'overview' && parts[2] && parts[3]) {
      return { screen: 'overview', parent: 'map', trailId: parts[2], routeId: parts[3] };
    }
    return { screen: 'map' };
  }
  if (parts[0] === 'trails') return { screen: 'trails', trailId: parts[1] };
  if (parts[0] === 'catalog') return { screen: 'catalog' };
  if (parts[0] === 'campus') return { screen: 'campus' };
  if (parts[0] === 'species' && parts[1]) return { screen: 'species', id: parts[1] };
  if (parts[0] === 'history') return { screen: 'history' };
  if (parts[0] === 'info') return { screen: 'info' };
  return { screen: 'map' };
}

const HEADER_TITLES = {
  'trails': 'HC Garden',
  'map': 'Map',
  'overview': '',
  'catalog': 'Catalog',
  'campus': 'Campus',
  'species': '',
  'history': 'Historical Photos',
  'info': 'Info'
};
