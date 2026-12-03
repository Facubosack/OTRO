// OTRO - Geolocation, Autocomplete & Distance Calculation Engine
const Geo = {
  userCoords: null, // { lat: number, lng: number, zone: string }

  // Barrios oficiales de Villa Carlos Paz con coordenadas verificadas (OpenStreetMap)
  VCP_BARRIOS: [
    { name: 'Centro', lat: -31.42152, lng: -64.49653 },
    { name: 'Centro Este', lat: -31.42060, lng: -64.49257 },
    { name: 'Centro Oeste', lat: -31.41952, lng: -64.50450 },
    { name: 'Costa Azul', lat: -31.39478, lng: -64.46589 },
    { name: 'Costa Azul Sur', lat: -31.40394, lng: -64.46812 },
    { name: 'Santa Rita del Lago', lat: -31.40239, lng: -64.47829 },
    { name: 'Sol y Lago', lat: -31.40907, lng: -64.48382 },
    { name: 'Los Eucaliptos', lat: -31.41007, lng: -64.48902 },
    { name: 'La Cuesta', lat: -31.41198, lng: -64.47942 },
    { name: 'Altos de las Vertientes', lat: -31.40880, lng: -64.47540 },
    { name: 'Villa Domínguez', lat: -31.41099, lng: -64.49233 },
    { name: 'José Muñoz', lat: -31.41845, lng: -64.48674 },
    { name: 'Sarmiento', lat: -31.42390, lng: -64.49211 },
    { name: 'Las Malvinas', lat: -31.43302, lng: -64.49584 },
    { name: 'General Belgrano', lat: -31.42716, lng: -64.49987 },
    { name: 'Cu-Cú', lat: -31.41565, lng: -64.50351 },
    { name: 'Becciú', lat: -31.41160, lng: -64.50558 },
    { name: 'Villa Suiza', lat: -31.41325, lng: -64.50102 },
    { name: 'Saladillo', lat: -31.41407, lng: -64.50904 },
    { name: 'Villa del Lago', lat: -31.39657, lng: -64.50340 },
    { name: 'Playa Perelli', lat: -31.39313, lng: -64.50081 },
    { name: 'Carlos Paz Sierras', lat: -31.40636, lng: -64.51344 },
    { name: 'Colinas', lat: -31.41127, lng: -64.52764 },
    { name: 'Las 400 Viviendas', lat: -31.40950, lng: -64.53100 },
    { name: 'La Quinta 1ª Sección', lat: -31.41650, lng: -64.51217 },
    { name: 'La Quinta 2ª Sección', lat: -31.42709, lng: -64.51335 },
    { name: 'La Quinta 3ª Sección', lat: -31.41517, lng: -64.52062 },
    { name: 'La Quinta 4ª Sección', lat: -31.42037, lng: -64.51940 },
    { name: 'Altos del Valle', lat: -31.42328, lng: -64.53824 },
    { name: 'Los Manantiales', lat: -31.42414, lng: -64.50702 },
    { name: 'El Fantasio', lat: -31.43119, lng: -64.51427 },
    { name: 'Miguel Muñoz A', lat: -31.43231, lng: -64.50436 },
    { name: 'Miguel Muñoz B', lat: -31.43718, lng: -64.50912 },
    { name: 'Altos de San Pedro', lat: -31.43972, lng: -64.49949 },
    { name: 'Altos de San Antonio', lat: -31.43829, lng: -64.51833 },
    { name: 'Centro de Inquilinos', lat: -31.44598, lng: -64.50286 },
    { name: 'Las Rosas Norte', lat: -31.44439, lng: -64.50225 },
    { name: 'Las Rosas Centro', lat: -31.44904, lng: -64.50413 },
    { name: 'Los Algarrobos', lat: -31.44496, lng: -64.51026 },
    { name: 'El Canal', lat: -31.44972, lng: -64.51155 },
    { name: 'Solares de las Ensenadas', lat: -31.45008, lng: -64.52004 },
    { name: 'Villa del Río', lat: -31.45314, lng: -64.50614 },
    { name: 'Playas de Oro', lat: -31.45638, lng: -64.51485 },
    { name: 'Villa Independencia', lat: -31.45835, lng: -64.50783 },
    { name: 'Sol y Río', lat: -31.46220, lng: -64.51301 },
    { name: 'El Dorado', lat: -31.47216, lng: -64.52004 },
    { name: 'Country Tierralta', lat: -31.42429, lng: -64.46297 },
    { name: 'Bella Vista', lat: -31.41346, lng: -64.49125 },
    { name: 'Los Carolinos', lat: -31.41350, lng: -64.51362 },
    { name: 'Atalaya', lat: -31.41674, lng: -64.47573 },
    { name: 'Mi Refugio', lat: -31.40752, lng: -64.48227 },
    { name: 'Rosario Parque', lat: -31.41650, lng: -64.48234 }
  ],

  init() {
    try {
      const cached = localStorage.getItem('otro_user_geo');
      if (cached) {
        this.userCoords = JSON.parse(cached);
      }
    } catch (e) {}
  },

  normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  },

  isValidBarrioName(name) {
    if (!name) return false;
    const clean = name.trim();
    if (clean.length < 2) return false;
    // Filter out administrative divisions (Pedanía, Departamento, Partido, Comuna generic) and street addresses
    if (/^(pedan[ií]a|departamento|municipio de|partido de)\b/i.test(clean)) return false;
    if (/\d{3,}/.test(clean)) return false;
    return true;
  },

  isInsideCarlosPaz(lat, lng) {
    const nLat = parseFloat(lat);
    const nLng = parseFloat(lng);
    return nLat >= -31.485 && nLat <= -31.380 && nLng >= -64.550 && nLng <= -64.445;
  },

  findNearestVcpBarrio(lat, lng) {
    if (!this.isInsideCarlosPaz(lat, lng)) return null;
    let best = null;
    let bestDist = Infinity;

    for (const b of this.VCP_BARRIOS) {
      const dist = this.calculateDistanceKm(lat, lng, b.lat, b.lng);
      if (dist !== null && dist < bestDist) {
        bestDist = dist;
        best = b;
      }
    }

    return (best && bestDist <= 2.5) ? best : null;
  },

  getUserCoords() {
    return this.userCoords;
  },

  setUserCoords(coords) {
    this.userCoords = coords;
    localStorage.setItem('otro_user_geo', JSON.stringify(coords));
    window.dispatchEvent(new CustomEvent('userLocationUpdated', { detail: coords }));
  },

  async getCurrentPosition() {
    if (!navigator.geolocation) {
      throw new Error('La geolocalización no está soportada en tu dispositivo.');
    }

    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy
          });
        },
        (err) => {
          let msg = 'No se pudo obtener tu ubicación actual.';
          if (err.code === 1) {
            msg = 'Permiso de ubicación denegado. Habilitalo en los ajustes del navegador.';
          } else if (err.code === 2) {
            msg = 'Señal de GPS o ubicación no disponible.';
          } else if (err.code === 3) {
            msg = 'Tiempo de espera de ubicación agotado.';
          }
          reject(new Error(msg));
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  },

  async reverseGeocode(lat, lng) {
    const insideVcp = this.isInsideCarlosPaz(lat, lng);

    // 1. Primary: OpenStreetMap Nominatim at zoom=18 (full barrio/neighbourhood precision!)
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        { headers: { 'Accept-Language': 'es' } }
      );
      if (resp.ok) {
        const data = await resp.json();
        const addr = data.address || {};

        const rawBarrio =
          addr.neighbourhood ||
          addr.suburb ||
          addr.quarter ||
          addr.residential ||
          addr.city_district ||
          addr.hamlet ||
          '';

        const rawCity =
          addr.city ||
          addr.town ||
          addr.village ||
          (addr.municipality ? addr.municipality.replace(/^Municipio de\s+/i, '') : '') ||
          '';

        const barrio = this.isValidBarrioName(rawBarrio) ? rawBarrio.trim() : '';
        const city = this.isValidBarrioName(rawCity) ? rawCity.trim() : (insideVcp ? 'Villa Carlos Paz' : '');

        if (barrio && city && this.normalizeText(barrio) !== this.normalizeText(city)) {
          return `${barrio}, ${city}`;
        }

        // If inside Villa Carlos Paz and OSM didn't return a specific barrio, match our exact VCP barrio list
        if (insideVcp) {
          const nearestVcp = this.findNearestVcpBarrio(lat, lng);
          if (nearestVcp) {
            return `${nearestVcp.name}, Villa Carlos Paz`;
          }
        }

        if (barrio) return barrio;
        if (city) {
          const state = addr.state || '';
          return (state && this.normalizeText(state) !== this.normalizeText(city))
            ? `${city}, ${state}`
            : city;
        }
      }
    } catch (e) {
      console.warn("Reverse geocode (Nominatim zoom=18) falló:", e);
    }

    // 2. Exact local fallback for Villa Carlos Paz barrios if offline or Nominatim failed
    if (insideVcp) {
      const nearestVcp = this.findNearestVcpBarrio(lat, lng);
      if (nearestVcp) {
        return `${nearestVcp.name}, Villa Carlos Paz`;
      }
      return 'Villa Carlos Paz, Córdoba';
    }

    // 3. Clean fallback to BigDataCloud (never using Pedanía/Departamento administrative indices!)
    try {
      const resp = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=es`
      );
      if (resp.ok) {
        const data = await resp.json();
        const locality = this.isValidBarrioName(data.locality) ? data.locality : '';
        const city = this.isValidBarrioName(data.city) ? data.city : '';
        const state = data.principalSubdivision || '';

        if (locality && city && this.normalizeText(locality) !== this.normalizeText(city)) {
          return `${locality}, ${city}`;
        }
        if (locality && state && this.normalizeText(locality) !== this.normalizeText(state)) {
          return `${locality}, ${state}`;
        }
        if (locality) return locality;
        if (city) return state ? `${city}, ${state}` : city;
      }
    } catch (e) {
      console.warn("Reverse geocode (BigDataCloud) falló:", e);
    }

    return 'Mi ubicación';
  },

  calculateDistanceKm(lat1, lon1, lat2, lon2) {
    if (lat1 === null || lat1 === undefined || lon1 === null || lon1 === undefined ||
        lat2 === null || lat2 === undefined || lon2 === null || lon2 === undefined) return null;
    const nLat1 = parseFloat(lat1);
    const nLon1 = parseFloat(lon1);
    const nLat2 = parseFloat(lat2);
    const nLon2 = parseFloat(lon2);
    if (isNaN(nLat1) || isNaN(nLon1) || isNaN(nLat2) || isNaN(nLon2)) return null;

    const R = 6371; // Earth's radius in km
    const dLat = (nLat2 - nLat1) * Math.PI / 180;
    const dLon = (nLon2 - nLon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(nLat1 * Math.PI / 180) * Math.cos(nLat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  },

  formatDistance(distanceKm) {
    if (distanceKm === null || distanceKm === undefined) return '';
    if (distanceKm < 1) {
      const meters = Math.round(distanceKm * 1000);
      return `a ${meters} m`;
    }
    return `a ${distanceKm.toFixed(1)} km`;
  },

  /* -------------------------------------------------------------
     AUTOCOMPLETE & SEARCH LOCATIONS (Barrios de Carlos Paz + Argentina)
     ------------------------------------------------------------- */
  searchLocalVcpBarrios(query) {
    const qNorm = this.normalizeText(query);
    if (!qNorm || qNorm.length < 2) return [];

    // Check if user is typing "carlos paz" or "vcp" or a specific barrio name
    const isTypingVcp = qNorm.includes('carlos paz') || qNorm === 'vcp';
    const cleanedBarrioQuery = qNorm
      .replace(/villa carlos paz/g, '')
      .replace(/carlos paz/g, '')
      .replace(/cordoba/g, '')
      .replace(/,/g, '')
      .trim();

    let matches = [];
    if (cleanedBarrioQuery.length >= 2) {
      matches = this.VCP_BARRIOS.filter(b =>
        this.normalizeText(b.name).includes(cleanedBarrioQuery)
      );
    } else if (isTypingVcp) {
      matches = this.VCP_BARRIOS.slice(0, 6);
    }

    return matches.slice(0, 6).map(b => ({
      name: b.name,
      detail: 'Villa Carlos Paz, Córdoba',
      label: `${b.name}, Villa Carlos Paz`,
      lat: b.lat,
      lng: b.lng,
      isAr: true,
      isLocal: true
    }));
  },

  async searchLocations(query) {
    if (!query || query.trim().length < 2) return [];
    const q = query.trim();

    const localResults = this.searchLocalVcpBarrios(q);
    const results = [...localResults];
    const seenLabels = new Set(localResults.map(r => this.normalizeText(r.label)));

    if (q.length < 3) {
      return results;
    }

    // 1. Try Nominatim Search restricted to Argentina (most accurate for Argentine barrios)
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&countrycodes=ar&limit=6&addressdetails=1`;
      const resp = await fetch(url, { headers: { 'Accept-Language': 'es' } });
      if (resp.ok) {
        const items = await resp.json();
        items.forEach(item => {
          const addr = item.address || {};
          const rawName = item.name || addr.neighbourhood || addr.suburb || addr.quarter || addr.city || addr.town || addr.village || '';
          const city = addr.city || addr.town || addr.village || (addr.municipality ? addr.municipality.replace(/^Municipio de\s+/i, '') : '') || '';
          const state = addr.state || '';

          if (!this.isValidBarrioName(rawName)) return;

          let detailParts = [];
          if (city && this.normalizeText(city) !== this.normalizeText(rawName)) detailParts.push(city);
          if (state && this.normalizeText(state) !== this.normalizeText(rawName) && this.normalizeText(state) !== this.normalizeText(city)) {
            detailParts.push(state);
          }

          const detail = detailParts.length > 0 ? detailParts.join(', ') : 'Argentina';
          const label = city && this.normalizeText(city) !== this.normalizeText(rawName)
            ? `${rawName}, ${city}`
            : `${rawName}${state ? ', ' + state : ''}`;

          const key = this.normalizeText(label);
          if (!seenLabels.has(key)) {
            seenLabels.add(key);
            results.push({
              name: rawName,
              detail,
              label,
              lat: parseFloat(item.lat),
              lng: parseFloat(item.lon),
              isAr: true
            });
          }
        });
      }
    } catch (err) {
      console.warn("Nominatim autocomplete falló:", err);
    }

    if (results.length >= 4) {
      return results.slice(0, 6);
    }

    // 2. Secondary fallback: Photon Geocoder biased towards Argentina
    try {
      const biasLat = this.userCoords?.lat || -31.42;
      const biasLng = this.userCoords?.lng || -64.50;
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${biasLat}&lon=${biasLng}&limit=6`;
      const resp = await fetch(url);
      if (resp.ok) {
        const data = await resp.json();
        (data.features || []).forEach(f => {
          const props = f.properties || {};
          const coords = f.geometry?.coordinates || [];
          const isAr = props.countrycode === 'AR' || (props.country && props.country.toLowerCase().includes('argentina'));
          if (!isAr || coords.length < 2) return;

          const name = props.name || props.district || props.city || '';
          const city = props.city || props.locality || '';
          const state = props.state || '';
          if (!this.isValidBarrioName(name)) return;

          let detailParts = [];
          if (city && this.normalizeText(city) !== this.normalizeText(name)) detailParts.push(city);
          if (state && this.normalizeText(state) !== this.normalizeText(city)) detailParts.push(state);

          const detail = detailParts.length > 0 ? detailParts.join(', ') : 'Argentina';
          const label = city && this.normalizeText(city) !== this.normalizeText(name)
            ? `${name}, ${city}`
            : `${name}${state ? ', ' + state : ''}`;

          const key = this.normalizeText(label);
          if (!seenLabels.has(key)) {
            seenLabels.add(key);
            results.push({
              name,
              detail,
              label,
              lat: coords[1],
              lng: coords[0],
              isAr: true
            });
          }
        });
      }
    } catch (err) {
      console.warn("Photon autocomplete falló:", err);
    }

    return results.slice(0, 6);
  },

  attachAutocomplete(inputEl, onSelect) {
    if (!inputEl) return;

    let debounceTimer = null;
    let dropdown = null;

    // Ensure parent has position relative
    const parent = inputEl.parentElement;
    if (parent && window.getComputedStyle(parent).position === 'static') {
      parent.style.position = 'relative';
    }

    const removeDropdown = () => {
      if (dropdown) {
        dropdown.remove();
        dropdown = null;
      }
    };

    inputEl.addEventListener('input', (e) => {
      const query = e.target.value.trim();
      clearTimeout(debounceTimer);

      if (query.length < 2) {
        removeDropdown();
        return;
      }

      debounceTimer = setTimeout(async () => {
        const results = await Geo.searchLocations(query);
        if (results.length === 0) {
          removeDropdown();
          return;
        }

        if (!dropdown) {
          dropdown = document.createElement('div');
          dropdown.className = 'geo-autocomplete-dropdown';
          parent.appendChild(dropdown);
        }

        dropdown.innerHTML = results.map((r, idx) => `
          <div class="geo-autocomplete-item" data-idx="${idx}">
            <span class="geo-autocomplete-icon">📍</span>
            <div class="geo-autocomplete-info">
              <span class="geo-autocomplete-main">${Geo.escapeHTML(r.name)}</span>
              <span class="geo-autocomplete-sub">${Geo.escapeHTML(r.detail)}</span>
            </div>
          </div>
        `).join('');

        dropdown.querySelectorAll('.geo-autocomplete-item').forEach(itemEl => {
          const selectHandler = (evt) => {
            evt.preventDefault();
            const idx = parseInt(itemEl.dataset.idx, 10);
            const selected = results[idx];
            if (selected) {
              inputEl.value = selected.label;
              if (typeof onSelect === 'function') {
                onSelect(selected);
              }
            }
            removeDropdown();
          };
          itemEl.addEventListener('mousedown', selectHandler);
          itemEl.addEventListener('touchstart', selectHandler, { passive: false });
        });
      }, 220);
    });

    inputEl.addEventListener('blur', () => {
      setTimeout(removeDropdown, 220);
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') removeDropdown();
    });
  },

  escapeHTML(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};

Geo.init();
